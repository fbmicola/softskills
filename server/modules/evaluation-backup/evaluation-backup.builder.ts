// Pure, DB-free zip assembly logic (mirrors how evaluation-export.builder.ts
// keeps its xlsx formatting DB-free). Takes already-generated xlsx entries and
// produces the backup zip buffer and filename — no fetching here.

import JSZip from "jszip";

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** `backup-avaluacions-[data].zip`. */
export function buildBackupZipFilename(date = new Date()): string {
  return `backup-avaluacions-${formatDate(date)}.zip`;
}

export type BackupEntry = { buffer: Buffer; filename: string };

/**
 * Builds the backup zip from already-generated per-group xlsx buffers. If two
 * entries would share the same filename, later ones are disambiguated with a
 * `-2`, `-3`, ... suffix (before the extension) so no entry is silently
 * overwritten. Zero entries produces a valid, empty zip.
 */
export async function buildEvaluationBackupZipBuffer(entries: BackupEntry[]): Promise<Buffer> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const entry of entries) {
    const uniqueName = dedupeFilename(entry.filename, usedNames);
    usedNames.add(uniqueName);
    zip.file(uniqueName, entry.buffer);
  }

  const buffer = await zip.generateAsync({ type: "nodebuffer" });
  return buffer;
}

/** Appends `-2`, `-3`, ... before the extension until the name is unused. */
function dedupeFilename(filename: string, usedNames: Set<string>): string {
  if (!usedNames.has(filename)) return filename;

  const dotIndex = filename.lastIndexOf(".");
  const base = dotIndex === -1 ? filename : filename.slice(0, dotIndex);
  const extension = dotIndex === -1 ? "" : filename.slice(dotIndex);

  let suffix = 2;
  let candidate = `${base}-${suffix}${extension}`;
  while (usedNames.has(candidate)) {
    suffix += 1;
    candidate = `${base}-${suffix}${extension}`;
  }
  return candidate;
}
