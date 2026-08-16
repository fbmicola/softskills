import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import {
  clearPhoto,
  create,
  getInGroup,
  getPhoto,
  listByGroup,
  remove,
  setPhoto,
  setPromotes,
} from "./students.repository";

const TUTOR_EMAIL = "students-repo-test-tutor@insbaixcamp.cat";

let tutorId: string;
let groupId: string;
let otherGroupId: string;

beforeAll(async () => {
  const tutor = await pool.query<{ id: string }>(
    `INSERT INTO users (email, first_name, last_name, login_method, is_admin)
     VALUES ($1, 'Test', 'Tutor', 'google', false)
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    [TUTOR_EMAIL],
  );
  tutorId = tutor.rows[0].id;

  const group = await pool.query<{ id: string }>(
    "INSERT INTO groups (name, code, classroom, tutor_id) VALUES ('Students Base', 'STU-BASE', 'Aula 1', $1) RETURNING id",
    [tutorId],
  );
  groupId = group.rows[0].id;

  const other = await pool.query<{ id: string }>(
    "INSERT INTO groups (name, code, classroom, tutor_id) VALUES ('Students Other', 'STU-OTHER', 'Aula 2', $1) RETURNING id",
    [tutorId],
  );
  otherGroupId = other.rows[0].id;
});

afterAll(async () => {
  await pool.query("DELETE FROM groups WHERE id = ANY($1)", [[groupId, otherGroupId]]);
  await pool.query("DELETE FROM users WHERE email = $1", [TUTOR_EMAIL]);
  await pool.end();
});

const baseInput = {
  firstName: "Aina",
  lastName: "Roca",
  email: null,
  birthDate: null,
  locality: null,
  postalAddress: null,
  promotes: false,
};

describe("students.repository", () => {
  it("creates and lists students of a group", async () => {
    const created = await create(groupId, { ...baseInput, birthDate: "2010-05-01" });
    expect(created.groupId).toBe(groupId);
    expect(created.hasPhoto).toBe(false);
    expect(created.birthDate).toBe("2010-05-01");

    const list = await listByGroup(groupId);
    expect(list.some((s) => s.id === created.id)).toBe(true);

    await remove(groupId, created.id);
  });

  it("defaults promotes to false and toggles it per student", async () => {
    const created = await create(groupId, baseInput);
    expect(created.promotes).toBe(false);

    expect(await setPromotes(groupId, created.id, true)).toBe(true);
    expect((await getInGroup(groupId, created.id))?.promotes).toBe(true);

    expect(await setPromotes(otherGroupId, created.id, false)).toBe(false); // wrong group

    await remove(groupId, created.id);
  });

  it("allows two students in a group to share an email", async () => {
    const a = await create(groupId, { ...baseInput, email: "shared@example.com" });
    const b = await create(groupId, { ...baseInput, email: "shared@example.com" });
    expect(a.id).not.toBe(b.id);

    await remove(groupId, a.id);
    await remove(groupId, b.id);
  });

  it("isolates students to their group (getInGroup returns null for the wrong group)", async () => {
    const created = await create(groupId, baseInput);

    expect(await getInGroup(otherGroupId, created.id)).toBeNull();
    expect(await getInGroup(groupId, created.id)).not.toBeNull();

    await remove(groupId, created.id);
  });

  it("stores, reads, and clears a photo", async () => {
    const created = await create(groupId, baseInput);
    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0x01, 0x02]);

    await setPhoto(groupId, created.id, { bytes, mime: "image/jpeg" });

    const photo = await getPhoto(groupId, created.id);
    expect(photo?.mime).toBe("image/jpeg");
    expect(photo?.bytes.equals(bytes)).toBe(true);
    expect((await getInGroup(groupId, created.id))?.hasPhoto).toBe(true);

    await clearPhoto(groupId, created.id);
    expect(await getPhoto(groupId, created.id)).toBeNull();
    expect((await getInGroup(groupId, created.id))?.hasPhoto).toBe(false);

    await remove(groupId, created.id);
  });

  it("cascade-deletes students when their group is deleted", async () => {
    const temp = await pool.query<{ id: string }>(
      "INSERT INTO groups (name, code, classroom, tutor_id) VALUES ('Cascade', 'STU-CASCADE', NULL, $1) RETURNING id",
      [tutorId],
    );
    const tempGroupId = temp.rows[0].id;
    const student = await create(tempGroupId, baseInput);

    await pool.query("DELETE FROM groups WHERE id = $1", [tempGroupId]);

    const orphan = await pool.query("SELECT 1 FROM students WHERE id = $1", [student.id]);
    expect(orphan.rowCount).toBe(0);
  });
});
