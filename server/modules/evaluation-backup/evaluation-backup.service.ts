import { exportEvaluationXlsx } from "@/server/modules/evaluation-export/evaluation-export.service";
import { listGroups } from "@/server/modules/groups/groups.service";
import { buildBackupZipFilename, buildEvaluationBackupZipBuffer } from "./evaluation-backup.builder";

/**
 * Generates the system-wide backup zip: one xlsx per group, each produced by
 * the existing evaluation-export service (no independent recomputation).
 * Groups are exported sequentially to keep peak DB connection usage bounded.
 * Zero groups still produces a valid, empty zip.
 */
export async function buildEvaluationBackupZip(): Promise<{ buffer: Buffer; filename: string }> {
  const groups = await listGroups();

  const entries = [];
  for (const group of groups) {
    entries.push(await exportEvaluationXlsx(group.id));
  }

  const buffer = await buildEvaluationBackupZipBuffer(entries);
  const filename = buildBackupZipFilename();

  return { buffer, filename };
}
