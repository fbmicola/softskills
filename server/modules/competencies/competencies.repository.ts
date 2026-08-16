import { pool } from "@/server/db/client";
import type { Competency, GroupCompetency } from "./competencies.types";

interface CompetencyRow {
  id: string;
  name: string;
  description: string | null;
}

const COMPETENCY_COLUMNS = "id, name, description";

function toCompetency(row: CompetencyRow): Competency {
  return { id: row.id, name: row.name, description: row.description };
}

export async function listCompetencies(): Promise<Competency[]> {
  const result = await pool.query<CompetencyRow>(
    `SELECT ${COMPETENCY_COLUMNS} FROM competencies ORDER BY name`,
  );
  return result.rows.map(toCompetency);
}

export async function findCompetencyById(id: string): Promise<Competency | null> {
  const result = await pool.query<CompetencyRow>(
    `SELECT ${COMPETENCY_COLUMNS} FROM competencies WHERE id = $1`,
    [id],
  );
  const row = result.rows[0];
  return row ? toCompetency(row) : null;
}

export async function findCompetencyByName(name: string): Promise<Competency | null> {
  const result = await pool.query<CompetencyRow>(
    `SELECT ${COMPETENCY_COLUMNS} FROM competencies WHERE lower(name) = lower($1)`,
    [name],
  );
  const row = result.rows[0];
  return row ? toCompetency(row) : null;
}

export interface CompetencyInput {
  name: string;
  description: string | null;
}

export async function createCompetency(input: CompetencyInput): Promise<Competency> {
  const result = await pool.query<CompetencyRow>(
    `INSERT INTO competencies (name, description) VALUES ($1, $2) RETURNING ${COMPETENCY_COLUMNS}`,
    [input.name, input.description],
  );
  return toCompetency(result.rows[0]);
}

export async function updateCompetency(
  id: string,
  input: CompetencyInput,
): Promise<Competency | null> {
  const result = await pool.query<CompetencyRow>(
    `UPDATE competencies SET name = $2, description = $3 WHERE id = $1 RETURNING ${COMPETENCY_COLUMNS}`,
    [id, input.name, input.description],
  );
  const row = result.rows[0];
  return row ? toCompetency(row) : null;
}

export async function deleteCompetency(id: string): Promise<void> {
  await pool.query("DELETE FROM competencies WHERE id = $1", [id]);
}

export async function isAssignedToAnyGroup(competencyId: string): Promise<boolean> {
  const result = await pool.query(
    "SELECT 1 FROM group_competencies WHERE competency_id = $1 LIMIT 1",
    [competencyId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function getGroupCompetencies(groupId: string): Promise<GroupCompetency[]> {
  const result = await pool.query<{ competency_id: string; name: string; weight: number }>(
    `SELECT gc.competency_id, c.name, gc.weight
     FROM group_competencies gc
     JOIN competencies c ON c.id = gc.competency_id
     WHERE gc.group_id = $1
     ORDER BY c.name`,
    [groupId],
  );
  return result.rows.map((row) => ({
    competencyId: row.competency_id,
    name: row.name,
    weight: row.weight,
  }));
}

export interface GroupCompetencyItem {
  competencyId: string;
  weight: number;
}

/**
 * Replaces a group's entire competency assignment atomically: within one
 * transaction, delete the group's existing rows and insert the new set. The
 * sum-to-100 invariant is validated in the service before this is called.
 */
export async function replaceGroupCompetencies(
  groupId: string,
  items: GroupCompetencyItem[],
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Diff against the current assignment so rows that remain keep their id —
    // their grades (grades.group_competency_id ON DELETE CASCADE) must survive a
    // pure re-weight. Only a removed competency's grades cascade away.
    const existing = await client.query<{ competency_id: string }>(
      "SELECT competency_id FROM group_competencies WHERE group_id = $1",
      [groupId],
    );
    const existingIds = new Set(existing.rows.map((row) => row.competency_id));
    const desiredIds = new Set(items.map((item) => item.competencyId));

    // Remove competencies no longer in the set (their grades cascade — correct).
    for (const competencyId of existingIds) {
      if (!desiredIds.has(competencyId)) {
        await client.query(
          "DELETE FROM group_competencies WHERE group_id = $1 AND competency_id = $2",
          [groupId, competencyId],
        );
      }
    }

    // Update weights in place for competencies that remain; insert new ones.
    for (const item of items) {
      if (existingIds.has(item.competencyId)) {
        await client.query(
          "UPDATE group_competencies SET weight = $3 WHERE group_id = $1 AND competency_id = $2",
          [groupId, item.competencyId, item.weight],
        );
      } else {
        await client.query(
          `INSERT INTO group_competencies (group_id, competency_id, weight)
           VALUES ($1, $2, $3)`,
          [groupId, item.competencyId, item.weight],
        );
      }
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function countExistingCompetencies(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const result = await pool.query("SELECT count(*)::int AS n FROM competencies WHERE id = ANY($1)", [
    ids,
  ]);
  return result.rows[0].n as number;
}
