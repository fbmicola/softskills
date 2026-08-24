import { beforeEach, describe, expect, it, vi } from "vitest";
import * as evaluationExportService from "@/server/modules/evaluation-export/evaluation-export.service";
import * as groupsService from "@/server/modules/groups/groups.service";
import type { GroupSummary } from "@/server/modules/groups/groups.types";
import { buildEvaluationBackupZip } from "./evaluation-backup.service";

vi.mock("@/server/modules/evaluation-export/evaluation-export.service");
vi.mock("@/server/modules/groups/groups.service");

function group(id: string, code: string): GroupSummary {
  return {
    id,
    name: code,
    code,
    classroom: null,
    tutorId: "t1",
    tutorName: "Tutor",
    observerCount: 0,
    studyId: null,
    studyName: null,
    level: null,
  };
}

describe("buildEvaluationBackupZip", () => {
  beforeEach(() => vi.resetAllMocks());

  it("exports every group and zips the results", async () => {
    vi.mocked(groupsService.listGroups).mockResolvedValue([group("g1", "1A"), group("g2", "1B")]);
    vi.mocked(evaluationExportService.exportEvaluationXlsx).mockImplementation(async (id) => ({
      buffer: Buffer.from(id),
      filename: `avaluacio-${id}.xlsx`,
    }));

    const result = await buildEvaluationBackupZip();

    expect(evaluationExportService.exportEvaluationXlsx).toHaveBeenCalledTimes(2);
    expect(evaluationExportService.exportEvaluationXlsx).toHaveBeenNthCalledWith(1, "g1");
    expect(evaluationExportService.exportEvaluationXlsx).toHaveBeenNthCalledWith(2, "g2");
    expect(result.buffer).toBeInstanceOf(Buffer);
    expect(result.filename).toMatch(/^backup-avaluacions-\d{4}-\d{2}-\d{2}\.zip$/);
  });

  it("produces a valid empty zip when there are no groups", async () => {
    vi.mocked(groupsService.listGroups).mockResolvedValue([]);

    const result = await buildEvaluationBackupZip();

    expect(evaluationExportService.exportEvaluationXlsx).not.toHaveBeenCalled();
    expect(result.buffer).toBeInstanceOf(Buffer);
    expect(result.buffer.length).toBeGreaterThan(0);
  });
});
