import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import {
  addObserver,
  createGroup,
  deleteGroup,
  findGroupByCode,
  findGroupById,
  findGroupByName,
  isGroupObserver,
  isGroupTutor,
  isTutorOfAnyGroup,
  listGroups,
  listGroupsForUser,
  removeObserver,
  updateGroup,
} from "./groups.repository";

const TUTOR_EMAIL = "groups-repo-test-tutor@insbaixcamp.cat";
const OBSERVER_EMAIL = "groups-repo-test-observer@insbaixcamp.cat";
const OUTSIDER_EMAIL = "groups-repo-test-outsider@insbaixcamp.cat";

let tutorId: string;
let observerId: string;
let outsiderId: string;
let groupId: string;

async function createUser(email: string): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO users (email, first_name, last_name, login_method, is_admin)
     VALUES ($1, 'Test', 'User', 'google', false)
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    [email],
  );
  return result.rows[0].id;
}

beforeAll(async () => {
  tutorId = await createUser(TUTOR_EMAIL);
  observerId = await createUser(OBSERVER_EMAIL);
  outsiderId = await createUser(OUTSIDER_EMAIL);

  const group = await pool.query<{ id: string }>(
    "INSERT INTO groups (name, code, classroom, tutor_id) VALUES ('Repo Base', 'REPO-BASE', 'Aula 1', $1) RETURNING id",
    [tutorId],
  );
  groupId = group.rows[0].id;

  await pool.query("INSERT INTO group_observers (group_id, user_id) VALUES ($1, $2)", [
    groupId,
    observerId,
  ]);
});

afterAll(async () => {
  await pool.query("DELETE FROM group_observers WHERE group_id = $1", [groupId]);
  await pool.query("DELETE FROM groups WHERE id = $1", [groupId]);
  await pool.query("DELETE FROM users WHERE email = ANY($1)", [
    [TUTOR_EMAIL, OBSERVER_EMAIL, OUTSIDER_EMAIL],
  ]);
  await pool.end();
});

describe("groups.repository", () => {
  it("isGroupTutor returns true for the group's tutor", async () => {
    expect(await isGroupTutor(tutorId, groupId)).toBe(true);
  });

  it("isGroupTutor returns false for a non-tutor", async () => {
    expect(await isGroupTutor(observerId, groupId)).toBe(false);
  });

  it("isGroupObserver returns true for a registered observer", async () => {
    expect(await isGroupObserver(observerId, groupId)).toBe(true);
  });

  it("isGroupObserver returns false for a non-observer", async () => {
    expect(await isGroupObserver(outsiderId, groupId)).toBe(false);
  });

  it("both lookups return false for an unrelated user", async () => {
    expect(await isGroupTutor(outsiderId, groupId)).toBe(false);
    expect(await isGroupObserver(outsiderId, groupId)).toBe(false);
  });

  it("isTutorOfAnyGroup returns true for the group's tutor", async () => {
    expect(await isTutorOfAnyGroup(tutorId)).toBe(true);
  });

  it("isTutorOfAnyGroup returns false for a non-tutor", async () => {
    expect(await isTutorOfAnyGroup(observerId)).toBe(false);
    expect(await isTutorOfAnyGroup(outsiderId)).toBe(false);
  });

  it("finds a group by id", async () => {
    const group = await findGroupById(groupId);
    expect(group?.tutorId).toBe(tutorId);
  });

  it("returns null when no group matches the id", async () => {
    const group = await findGroupById("00000000-0000-0000-0000-000000000000");
    expect(group).toBeNull();
  });

  it("lists groups with name, code, tutor name and observer count", async () => {
    const groups = await listGroups();
    const found = groups.find((group) => group.id === groupId);

    expect(found?.name).toBe("Repo Base");
    expect(found?.code).toBe("REPO-BASE");
    expect(found?.tutorId).toBe(tutorId);
    expect(found?.observerCount).toBe(1);
  });

  it("finds a group by code", async () => {
    const found = await findGroupByCode("REPO-BASE");
    expect(found?.id).toBe(groupId);
    expect(await findGroupByCode("NOPE")).toBeNull();
  });

  it("finds a group by name", async () => {
    const found = await findGroupByName("Repo Base");
    expect(found?.id).toBe(groupId);
    expect(await findGroupByName("Nope")).toBeNull();
  });

  it("creates, updates, and deletes a group", async () => {
    const created = await createGroup({
      name: "Repo C1",
      code: "REPO-C1",
      classroom: null,
      tutorId,
    });
    expect(created.tutorId).toBe(tutorId);
    expect(created.name).toBe("Repo C1");

    const updated = await updateGroup(created.id, {
      name: "Repo C1 renamed",
      code: "REPO-C1B",
      classroom: "Aula 9",
      tutorId: outsiderId,
    });
    expect(updated.tutorId).toBe(outsiderId);
    expect(updated.code).toBe("REPO-C1B");
    expect(updated.classroom).toBe("Aula 9");

    await deleteGroup(created.id);
    expect(await findGroupById(created.id)).toBeNull();
  });

  it("adds and removes an observer", async () => {
    const created = await createGroup({
      name: "Repo C2",
      code: "REPO-C2",
      classroom: null,
      tutorId,
    });

    await addObserver(created.id, outsiderId);
    expect(await isGroupObserver(outsiderId, created.id)).toBe(true);

    await removeObserver(created.id, outsiderId);
    expect(await isGroupObserver(outsiderId, created.id)).toBe(false);

    await deleteGroup(created.id);
  });

  it("listGroupsForUser returns the groups a user tutors or observes", async () => {
    const asTutor = await listGroupsForUser(tutorId);
    expect(asTutor.some((g) => g.id === groupId)).toBe(true);

    const asObserver = await listGroupsForUser(observerId);
    expect(asObserver.some((g) => g.id === groupId)).toBe(true);
  });

  it("listGroupsForUser excludes groups the user has no role on", async () => {
    const freshId = await createUser("groups-repo-test-norole@insbaixcamp.cat");
    try {
      expect(await listGroupsForUser(freshId)).toEqual([]);
    } finally {
      await pool.query("DELETE FROM users WHERE id = $1", [freshId]);
    }
  });

  it("listGroupsForUser does not duplicate a group where the user is both tutor and observer", async () => {
    const created = await createGroup({
      name: "Repo Dup",
      code: "REPO-DUP",
      classroom: null,
      tutorId,
    });
    // Insert an observer row for the tutor directly (the service would forbid
    // this, but the repository dedup must hold regardless).
    await pool.query(
      "INSERT INTO group_observers (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [created.id, tutorId],
    );

    const groups = await listGroupsForUser(tutorId);
    const matches = groups.filter((g) => g.id === created.id);
    expect(matches).toHaveLength(1);

    await deleteGroup(created.id);
  });
});
