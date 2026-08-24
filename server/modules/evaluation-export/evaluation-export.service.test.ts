import { beforeEach, describe, expect, it, vi } from "vitest";
import * as gradesService from "@/server/modules/grades/grades.service";
import type { EvaluationMatrix } from "@/server/modules/grades/grades.types";
import * as groupsService from "@/server/modules/groups/groups.service";
import type { Group } from "@/server/modules/groups/groups.types";
import { NotFoundError } from "@/server/shared/errors";
import { exportEvaluationXlsx } from "./evaluation-export.service";

vi.mock("@/server/modules/grades/grades.service");
vi.mock("@/server/modules/groups/groups.service");

const GROUP: Group = {
  id: "group-1",
  name: "2n A",
  code: "2A",
  classroom: null,
  tutorId: "t1",
  studyId: null,
  studyName: null,
  level: null,
};
const MATRIX: EvaluationMatrix = { columns: [], rows: [], completeCount: 0, totalCount: 0 };

describe("exportEvaluationXlsx", () => {
  beforeEach(() => vi.resetAllMocks());

  it("builds an xlsx buffer with a filename derived from the group's code", async () => {
    vi.mocked(groupsService.getGroupById).mockResolvedValue(GROUP);
    vi.mocked(gradesService.getMatrix).mockResolvedValue(MATRIX);

    const result = await exportEvaluationXlsx("group-1");

    expect(result.buffer).toBeInstanceOf(Buffer);
    expect(result.buffer.length).toBeGreaterThan(0);
    expect(result.filename).toMatch(/^avaluacio-2A-\d{4}-\d{2}-\d{2}\.xlsx$/);
  });

  it("throws NotFoundError when the group doesn't exist", async () => {
    vi.mocked(groupsService.getGroupById).mockResolvedValue(null);
    vi.mocked(gradesService.getMatrix).mockResolvedValue(MATRIX);

    await expect(exportEvaluationXlsx("missing")).rejects.toThrow(NotFoundError);
  });
});
