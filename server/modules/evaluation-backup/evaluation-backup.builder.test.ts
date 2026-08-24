import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { buildBackupZipFilename, buildEvaluationBackupZipBuffer } from "./evaluation-backup.builder";

describe("buildBackupZipFilename", () => {
  it("formats as backup-avaluacions-[data].zip", () => {
    const date = new Date(2026, 7, 9); // 2026-08-09 (month is 0-indexed)
    expect(buildBackupZipFilename(date)).toBe("backup-avaluacions-2026-08-09.zip");
  });
});

describe("buildEvaluationBackupZipBuffer", () => {
  it("produces a valid, empty zip when there are no entries", async () => {
    const buffer = await buildEvaluationBackupZipBuffer([]);
    const zip = await JSZip.loadAsync(buffer);

    expect(Object.keys(zip.files)).toHaveLength(0);
  });

  it("adds one entry per group, keeping each buffer's content", async () => {
    const entries = [
      { buffer: Buffer.from("group-1-content"), filename: "avaluacio-1A-2026-08-09.xlsx" },
      { buffer: Buffer.from("group-2-content"), filename: "avaluacio-1B-2026-08-09.xlsx" },
    ];

    const buffer = await buildEvaluationBackupZipBuffer(entries);
    const zip = await JSZip.loadAsync(buffer);

    expect(Object.keys(zip.files).sort()).toEqual(
      ["avaluacio-1A-2026-08-09.xlsx", "avaluacio-1B-2026-08-09.xlsx"].sort(),
    );
    const content = await zip.file("avaluacio-1A-2026-08-09.xlsx")?.async("nodebuffer");
    expect(content?.toString()).toBe("group-1-content");
  });

  it("disambiguates colliding filenames instead of overwriting an entry", async () => {
    const entries = [
      { buffer: Buffer.from("first"), filename: "avaluacio-dup-2026-08-09.xlsx" },
      { buffer: Buffer.from("second"), filename: "avaluacio-dup-2026-08-09.xlsx" },
      { buffer: Buffer.from("third"), filename: "avaluacio-dup-2026-08-09.xlsx" },
    ];

    const buffer = await buildEvaluationBackupZipBuffer(entries);
    const zip = await JSZip.loadAsync(buffer);

    expect(Object.keys(zip.files).sort()).toEqual([
      "avaluacio-dup-2026-08-09-2.xlsx",
      "avaluacio-dup-2026-08-09-3.xlsx",
      "avaluacio-dup-2026-08-09.xlsx",
    ]);
    expect((await zip.file("avaluacio-dup-2026-08-09.xlsx")?.async("nodebuffer"))?.toString()).toBe(
      "first",
    );
    expect(
      (await zip.file("avaluacio-dup-2026-08-09-2.xlsx")?.async("nodebuffer"))?.toString(),
    ).toBe("second");
    expect(
      (await zip.file("avaluacio-dup-2026-08-09-3.xlsx")?.async("nodebuffer"))?.toString(),
    ).toBe("third");
  });
});
