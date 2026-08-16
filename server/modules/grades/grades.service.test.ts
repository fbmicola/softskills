import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundError } from "@/server/shared/errors";
import * as repository from "./grades.repository";
import { getMatrix, saveGradeCell } from "./grades.service";

vi.mock("./grades.repository");

const GROUP_ID = "group-1";
const S = "11111111-1111-1111-1111-111111111111";
const GC = "22222222-2222-2222-2222-222222222222";

describe("getMatrix", () => {
  beforeEach(() => vi.resetAllMocks());

  it("builds rows with computed finals and a completeness count", async () => {
    vi.mocked(repository.listStudents).mockResolvedValue([
      { id: "s1", first_name: "Aina", last_name: "Roca" },
      { id: "s2", first_name: "Bru", last_name: "Sala" },
    ]);
    vi.mocked(repository.listColumns).mockResolvedValue([
      { group_competency_id: "a", name: "Comunicació", weight: 60 },
      { group_competency_id: "b", name: "Autonomia", weight: 40 },
    ]);
    vi.mocked(repository.listGrades).mockResolvedValue([
      { student_id: "s1", group_competency_id: "a", grade: 8 },
      { student_id: "s1", group_competency_id: "b", grade: 6.5 },
      { student_id: "s2", group_competency_id: "a", grade: 7 }, // s2 incomplete
    ]);

    const matrix = await getMatrix(GROUP_ID);

    expect(matrix.columns).toHaveLength(2);
    expect(matrix.totalCount).toBe(2);
    expect(matrix.completeCount).toBe(1);

    const s1 = matrix.rows.find((r) => r.studentId === "s1");
    expect(s1?.final).toEqual({ raw: 7.4, rounded: 7 });
    const s2 = matrix.rows.find((r) => r.studentId === "s2");
    expect(s2?.final).toBeNull();
  });
});

describe("saveGradeCell", () => {
  beforeEach(() => vi.resetAllMocks());

  it("upserts a valid grade that belongs to the group", async () => {
    vi.mocked(repository.cellBelongsToGroup).mockResolvedValue(true);
    await saveGradeCell(GROUP_ID, { studentId: S, groupCompetencyId: GC, grade: 7.5 });
    expect(repository.upsertGrade).toHaveBeenCalledWith(S, GC, 7.5);
  });

  it("clears the cell when grade is null", async () => {
    vi.mocked(repository.cellBelongsToGroup).mockResolvedValue(true);
    await saveGradeCell(GROUP_ID, { studentId: S, groupCompetencyId: GC, grade: null });
    expect(repository.clearGrade).toHaveBeenCalledWith(S, GC);
  });

  it("throws NotFound when the cell does not belong to the group", async () => {
    vi.mocked(repository.cellBelongsToGroup).mockResolvedValue(false);
    await expect(
      saveGradeCell(GROUP_ID, { studentId: S, groupCompetencyId: GC, grade: 5 }),
    ).rejects.toThrow(NotFoundError);
    expect(repository.upsertGrade).not.toHaveBeenCalled();
  });

  it("rejects an out-of-scale grade before touching the repository", async () => {
    await expect(
      saveGradeCell(GROUP_ID, { studentId: S, groupCompetencyId: GC, grade: 11 }),
    ).rejects.toThrow();
    expect(repository.cellBelongsToGroup).not.toHaveBeenCalled();
  });

  it("rejects a grade with more than one decimal", async () => {
    await expect(
      saveGradeCell(GROUP_ID, { studentId: S, groupCompetencyId: GC, grade: 7.55 }),
    ).rejects.toThrow();
  });
});
