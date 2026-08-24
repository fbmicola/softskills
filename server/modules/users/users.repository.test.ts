import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import {
  bulkDelete,
  clearPasswordHash,
  createUser,
  deleteUser,
  findUserByCodiDocent,
  findUserByEmail,
  findUserById,
  listUsers,
  setPasswordHash,
  updateUser,
  upsertBootstrapAdmin,
} from "./users.repository";

const EMAIL = "users-repo-test@insbaixcamp.cat";
let userId: string;

beforeAll(async () => {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO users (email, first_name, last_name, login_method, password_hash, is_admin)
     VALUES ($1, 'Test', 'User', 'local', 'hash', false)
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    [EMAIL],
  );
  userId = result.rows[0].id;
});

afterAll(async () => {
  await pool.query("DELETE FROM users WHERE email = $1", [EMAIL]);
  await pool.query("DELETE FROM users WHERE email = $1", ["bootstrap-repo-test@insbaixcamp.cat"]);
  await pool.end();
});

describe("users.repository", () => {
  it("finds a user by email", async () => {
    const user = await findUserByEmail(EMAIL);
    expect(user?.id).toBe(userId);
    expect(user?.loginMethod).toBe("local");
  });

  it("returns null when no user matches the email", async () => {
    const user = await findUserByEmail("nobody@insbaixcamp.cat");
    expect(user).toBeNull();
  });

  it("finds a user by id", async () => {
    const user = await findUserById(userId);
    expect(user?.email).toBe(EMAIL);
  });

  it("returns null when no user matches the id", async () => {
    const user = await findUserById("00000000-0000-0000-0000-000000000000");
    expect(user).toBeNull();
  });

  it("upserts a bootstrap admin idempotently", async () => {
    const input = {
      email: "bootstrap-repo-test@insbaixcamp.cat",
      firstName: "Admin",
      lastName: "Administrador",
      passwordHash: "hash",
    };

    await upsertBootstrapAdmin(input);
    await upsertBootstrapAdmin(input);

    const result = await pool.query<{ count: string }>(
      "SELECT count(*)::text FROM users WHERE email = $1",
      [input.email],
    );
    expect(result.rows[0].count).toBe("1");

    const admin = await findUserByEmail(input.email);
    expect(admin?.isAdmin).toBe(true);
  });

  it("creates a user", async () => {
    const user = await createUser({
      email: "users-repo-create-test@insbaixcamp.cat",
      firstName: "New",
      lastName: "User",
      loginMethod: "google",
      isAdmin: false,
      passwordHash: null,
      codiDocent: null,
    });

    expect(user.email).toBe("users-repo-create-test@insbaixcamp.cat");
    expect(user.passwordHash).toBeNull();
    expect(user.codiDocent).toBeNull();

    await pool.query("DELETE FROM users WHERE id = $1", [user.id]);
  });

  it("updates only the provided fields", async () => {
    const updated = await updateUser(userId, { firstName: "Updated" });

    expect(updated.firstName).toBe("Updated");
    expect(updated.email).toBe(EMAIL);
  });

  it("sets and clears a password hash", async () => {
    await setPasswordHash(userId, "new-hash");
    expect((await findUserById(userId))?.passwordHash).toBe("new-hash");

    await clearPasswordHash(userId);
    expect((await findUserById(userId))?.passwordHash).toBeNull();

    // restore for subsequent tests
    await setPasswordHash(userId, "hash");
  });

  it("lists users including the test user", async () => {
    const users = await listUsers();
    expect(users.some((user) => user.id === userId)).toBe(true);
  });

  it("deletes a user", async () => {
    const created = await createUser({
      email: "users-repo-delete-test@insbaixcamp.cat",
      firstName: "Delete",
      lastName: "Me",
      loginMethod: "google",
      isAdmin: false,
      passwordHash: null,
      codiDocent: null,
    });

    await deleteUser(created.id);

    expect(await findUserById(created.id)).toBeNull();
  });

  it("finds a user by teacher code, and sets/clears it via update", async () => {
    await updateUser(userId, { codiDocentProvided: true, codiDocent: "REPO-T-1" });
    const found = await findUserByCodiDocent("REPO-T-1");
    expect(found?.id).toBe(userId);

    await updateUser(userId, { codiDocentProvided: true, codiDocent: null });
    expect(await findUserByCodiDocent("REPO-T-1")).toBeNull();
    expect((await findUserById(userId))?.codiDocent).toBeNull();
  });

  it("bulkDelete removes exactly the given users and returns the count", async () => {
    const a = await createUser({
      email: "users-repo-bulk-a@insbaixcamp.cat",
      firstName: "Bulk",
      lastName: "A",
      loginMethod: "google",
      isAdmin: false,
      passwordHash: null,
      codiDocent: null,
    });
    const b = await createUser({
      email: "users-repo-bulk-b@insbaixcamp.cat",
      firstName: "Bulk",
      lastName: "B",
      loginMethod: "google",
      isAdmin: false,
      passwordHash: null,
      codiDocent: null,
    });

    const deletedCount = await bulkDelete([a.id, b.id]);

    expect(deletedCount).toBe(2);
    expect(await findUserById(a.id)).toBeNull();
    expect(await findUserById(b.id)).toBeNull();
  });

  it("bulkDelete returns 0 without querying for an empty input", async () => {
    expect(await bulkDelete([])).toBe(0);
  });

  it("deleting a user via bulkDelete preserves their feedback_sends row with a null sender", async () => {
    const sender = await createUser({
      email: "users-repo-bulk-sender@insbaixcamp.cat",
      firstName: "Sender",
      lastName: "Test",
      loginMethod: "google",
      isAdmin: false,
      passwordHash: null,
      codiDocent: null,
    });

    const group = await pool.query<{ id: string }>(
      "INSERT INTO groups (name, code, tutor_id) VALUES ('Bulk Delete Test', 'BD-TEST', $1) RETURNING id",
      [userId],
    );
    const groupId = group.rows[0].id;
    const student = await pool.query<{ id: string }>(
      "INSERT INTO students (group_id, first_name, last_name, promotes) VALUES ($1, 'S', 'T', false) RETURNING id",
      [groupId],
    );
    const studentId = student.rows[0].id;
    const send = await pool.query<{ id: string }>(
      `INSERT INTO feedback_sends
         (group_id, student_id, sent_by_user_id, recipient_email, status, postmark_message_id, error_message)
       VALUES ($1, $2, $3, 'recipient@example.com', 'sent', 'pm-1', NULL)
       RETURNING id`,
      [groupId, studentId, sender.id],
    );
    const sendId = send.rows[0].id;

    await bulkDelete([sender.id]);

    const row = await pool.query(
      "SELECT sent_by_user_id, recipient_email, status FROM feedback_sends WHERE id = $1",
      [sendId],
    );
    expect(row.rows[0]).toEqual({
      sent_by_user_id: null,
      recipient_email: "recipient@example.com",
      status: "sent",
    });

    await pool.query("DELETE FROM feedback_sends WHERE id = $1", [sendId]);
    await pool.query("DELETE FROM groups WHERE id = $1", [groupId]);
  });
});
