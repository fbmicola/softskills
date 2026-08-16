import { getMatrix } from "@/server/modules/grades/grades.service";
import { getGroupById } from "@/server/modules/groups/groups.service";
import { NotFoundError } from "@/server/shared/errors";
import { buildEvaluationWorkbookBuffer, buildExportFilename } from "./evaluation-export.builder";

const GROUP_NOT_FOUND_MESSAGE = "No s'ha trobat el grup.";

/**
 * Generates the group's Avaluació matrix as an xlsx file, reusing the grades
 * module's matrix data and weighted-average calculation as the single source
 * of truth (no independent recomputation).
 */
export async function exportEvaluationXlsx(
  groupId: string,
): Promise<{ buffer: Buffer; filename: string }> {
  const [group, matrix] = await Promise.all([getGroupById(groupId), getMatrix(groupId)]);
  if (!group) throw new NotFoundError(GROUP_NOT_FOUND_MESSAGE);

  const buffer = await buildEvaluationWorkbookBuffer(matrix);
  const filename = buildExportFilename(group);

  return { buffer, filename };
}
