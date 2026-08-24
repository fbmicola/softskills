import { pool } from "@/server/db/client";
import type { LoginMethod, User } from "./users.types";
import type { BootstrapAdminInput } from "./users.schema";

interface Row {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  login_method: LoginMethod;
  password_hash: string | null;
  is_admin: boolean;
  codi_docent: string | null;
}

function toDomain(row: Row): User {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    loginMethod: row.login_method,
    passwordHash: row.password_hash,
    isAdmin: row.is_admin,
    codiDocent: row.codi_docent,
  };
}

const SELECT_COLUMNS =
  "id, email, first_name, last_name, login_method, password_hash, is_admin, codi_docent";

export async function findUserByEmail(email: string): Promise<User | null> {
  const result = await pool.query<Row>(`SELECT ${SELECT_COLUMNS} FROM users WHERE email = $1`, [
    email,
  ]);

  const row = result.rows[0];
  return row ? toDomain(row) : null;
}

export async function findUserById(id: string): Promise<User | null> {
  const result = await pool.query<Row>(`SELECT ${SELECT_COLUMNS} FROM users WHERE id = $1`, [id]);

  const row = result.rows[0];
  return row ? toDomain(row) : null;
}

export async function findUserByCodiDocent(codiDocent: string): Promise<User | null> {
  const result = await pool.query<Row>(
    `SELECT ${SELECT_COLUMNS} FROM users WHERE codi_docent = $1`,
    [codiDocent],
  );

  const row = result.rows[0];
  return row ? toDomain(row) : null;
}

export async function listUsers(): Promise<User[]> {
  const result = await pool.query<Row>(`SELECT ${SELECT_COLUMNS} FROM users ORDER BY email`);
  return result.rows.map(toDomain);
}

export async function upsertBootstrapAdmin(input: BootstrapAdminInput): Promise<void> {
  await pool.query(
    `INSERT INTO users (email, first_name, last_name, login_method, password_hash, is_admin)
     VALUES ($1, $2, $3, 'local', $4, true)
     ON CONFLICT (email) DO NOTHING`,
    [input.email, input.firstName, input.lastName, input.passwordHash],
  );
}

export interface CreateUserRow {
  email: string;
  firstName: string;
  lastName: string;
  loginMethod: LoginMethod;
  isAdmin: boolean;
  passwordHash: string | null;
  codiDocent: string | null;
}

export async function createUser(input: CreateUserRow): Promise<User> {
  const result = await pool.query<Row>(
    `INSERT INTO users (email, first_name, last_name, login_method, password_hash, is_admin, codi_docent)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${SELECT_COLUMNS}`,
    [
      input.email,
      input.firstName,
      input.lastName,
      input.loginMethod,
      input.passwordHash,
      input.isAdmin,
      input.codiDocent,
    ],
  );

  return toDomain(result.rows[0]);
}

export interface UpdateUserRow {
  email?: string;
  firstName?: string;
  lastName?: string;
  loginMethod?: LoginMethod;
  isAdmin?: boolean;
  // `codiDocent` is applied only when `codiDocentProvided` is true, so an
  // explicit null clears the value while omitting it leaves it unchanged
  // (COALESCE can't distinguish those two cases).
  codiDocentProvided?: boolean;
  codiDocent?: string | null;
}

export async function updateUser(id: string, patch: UpdateUserRow): Promise<User> {
  const result = await pool.query<Row>(
    `UPDATE users
     SET
       email = COALESCE($2, email),
       first_name = COALESCE($3, first_name),
       last_name = COALESCE($4, last_name),
       login_method = COALESCE($5, login_method),
       is_admin = COALESCE($6, is_admin),
       codi_docent = CASE WHEN $7 THEN $8 ELSE codi_docent END
     WHERE id = $1
     RETURNING ${SELECT_COLUMNS}`,
    [
      id,
      patch.email ?? null,
      patch.firstName ?? null,
      patch.lastName ?? null,
      patch.loginMethod ?? null,
      patch.isAdmin ?? null,
      patch.codiDocentProvided ?? false,
      patch.codiDocent ?? null,
    ],
  );

  return toDomain(result.rows[0]);
}

export async function setPasswordHash(id: string, passwordHash: string): Promise<void> {
  await pool.query("UPDATE users SET password_hash = $2 WHERE id = $1", [id, passwordHash]);
}

export async function clearPasswordHash(id: string): Promise<void> {
  await pool.query("UPDATE users SET password_hash = NULL WHERE id = $1", [id]);
}

export async function deleteUser(id: string): Promise<void> {
  await pool.query("DELETE FROM users WHERE id = $1", [id]);
}

/**
 * Deletes exactly the given users (already filtered by the caller — tutors
 * and the acting admin are excluded before this runs). Wrapped in an
 * explicit transaction for symmetry with this codebase's other bulk
 * operations, though a single DELETE statement is already atomic on its
 * own. Returns the number of rows actually deleted.
 */
export async function bulkDelete(userIds: string[]): Promise<number> {
  if (userIds.length === 0) return 0;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [userIds]);
    await client.query("COMMIT");
    return result.rowCount ?? 0;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
