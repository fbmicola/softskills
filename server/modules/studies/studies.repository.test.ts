import { afterAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import {
  createStudy,
  deleteStudy,
  findStudyByName,
  isStudyAssignedToAnyGroup,
} from "./studies.repository";

const TUTOR_EMAIL = "studies-repo-test-tutor@insbaixcamp.cat";

afterAll(async () => {
  await pool.query("UPDATE groups SET study_id = NULL WHERE code = 'STUDY-REPO-BASE'");
  await pool.query("DELETE FROM groups WHERE code = 'STUDY-REPO-BASE'");
  await pool.query("DELETE FROM studies WHERE name LIKE 'ZZ Test %'");
  await pool.query("DELETE FROM users WHERE email = $1", [TUTOR_EMAIL]);
  await pool.end();
});

describe("studies.repository", () => {
  it("creates a study and finds it by name (case-insensitive)", async () => {
    const study = await createStudy({ name: "ZZ Test ESO", numCourses: 4 });
    expect(study.numCourses).toBe(4);

    const found = await findStudyByName("zz test eso");
    expect(found?.id).toBe(study.id);

    await deleteStudy(study.id);
  });

  it("isStudyAssignedToAnyGroup reflects whether a group references the study", async () => {
    const study = await createStudy({ name: "ZZ Test BAT", numCourses: 2 });
    expect(await isStudyAssignedToAnyGroup(study.id)).toBe(false);

    const tutor = await pool.query<{ id: string }>(
      `INSERT INTO users (email, first_name, last_name, login_method, is_admin)
       VALUES ($1, 'Test', 'Tutor', 'google', false)
       ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`,
      [TUTOR_EMAIL],
    );
    const tutorId = tutor.rows[0].id;

    await pool.query(
      `INSERT INTO groups (name, code, classroom, tutor_id, study_id, level)
       VALUES ('Study Repo Base', 'STUDY-REPO-BASE', NULL, $1, $2, 1)`,
      [tutorId, study.id],
    );

    expect(await isStudyAssignedToAnyGroup(study.id)).toBe(true);

    // Deleting an in-use study is blocked at the DB level (ON DELETE RESTRICT).
    await expect(deleteStudy(study.id)).rejects.toThrow();

    await pool.query("DELETE FROM groups WHERE code = 'STUDY-REPO-BASE'");
    expect(await isStudyAssignedToAnyGroup(study.id)).toBe(false);
    await deleteStudy(study.id);
  });
});
