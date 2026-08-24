import { describe, expect, it } from "vitest";
import {
  detectDelimiter,
  hasSuspiciousEncoding,
  parseCsv,
  parseUserImportRows,
  repairMojibake,
} from "./user-import.parser";

describe("detectDelimiter", () => {
  it("detects comma for a comma-delimited file", () => {
    expect(detectDelimiter("First Name,Last Name,Email Address,Password")).toBe(",");
  });

  it("detects semicolon for a semicolon-delimited file", () => {
    expect(detectDelimiter("First Name;Last Name;Email Address;Password")).toBe(";");
  });

  it("defaults to comma on a tie", () => {
    expect(detectDelimiter("a,b;c")).toBe(",");
  });
});

describe("parseCsv", () => {
  it("parses simple comma-delimited rows", () => {
    const result = parseCsv("Aina,Roca,aina@example.com,secret123\n", ",");
    expect(result).toEqual([["Aina", "Roca", "aina@example.com", "secret123"]]);
  });

  it("parses simple semicolon-delimited rows", () => {
    const result = parseCsv("Aina;Roca;aina@example.com;secret123\n", ";");
    expect(result).toEqual([["Aina", "Roca", "aina@example.com", "secret123"]]);
  });

  it("reads a quoted field containing the delimiter as a single value", () => {
    const result = parseCsv('Aina,Roca,aina@example.com,"C/ Mineta, 9"\n', ",");
    expect(result[0]).toEqual(["Aina", "Roca", "aina@example.com", "C/ Mineta, 9"]);
  });

  it("unescapes a doubled quote inside a quoted field", () => {
    const result = parseCsv('Aina,Roca,aina@example.com,"She said ""hi"""\n', ",");
    expect(result[0][3]).toBe('She said "hi"');
  });

  it("handles multiple rows", () => {
    const result = parseCsv("a,b,c,d\ne,f,g,h\n", ",");
    expect(result).toEqual([
      ["a", "b", "c", "d"],
      ["e", "f", "g", "h"],
    ]);
  });

  it("handles a file with no trailing newline", () => {
    const result = parseCsv("a,b,c,d", ",");
    expect(result).toEqual([["a", "b", "c", "d"]]);
  });

  it("normalizes CRLF line endings", () => {
    const result = parseCsv("a,b,c,d\r\ne,f,g,h\r\n", ",");
    expect(result).toEqual([
      ["a", "b", "c", "d"],
      ["e", "f", "g", "h"],
    ]);
  });

  it("strips a leading BOM", () => {
    const result = parseCsv("﻿a,b,c,d\n", ",");
    expect(result[0][0]).toBe("a");
  });
});

describe("repairMojibake", () => {
  it("repairs common double-encoding patterns", () => {
    expect(repairMojibake("JosÃ©")).toBe("José");
    expect(repairMojibake("NÃºria")).toBe("Núria");
    expect(repairMojibake("MuÃ±oz")).toBe("Muñoz");
  });

  it("leaves already-correct text unchanged", () => {
    expect(repairMojibake("José Núria Muñoz")).toBe("José Núria Muñoz");
  });
});

describe("hasSuspiciousEncoding", () => {
  it("returns true for leftover mojibake markers", () => {
    expect(hasSuspiciousEncoding("SomeÃWeirdText")).toBe(true);
    expect(hasSuspiciousEncoding("smart â€ quote")).toBe(true);
  });

  it("returns false for clean text", () => {
    expect(hasSuspiciousEncoding("José Núria Muñoz")).toBe(false);
  });
});

describe("parseUserImportRows", () => {
  it("detects and skips a header row when present", () => {
    const csv =
      "First Name,Last Name,Email Address,Password\nAina,Roca,aina@example.com,secret123\n";
    const { rows } = parseUserImportRows(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({
      firstName: "Aina",
      lastName: "Roca",
      email: "aina@example.com",
      password: "secret123",
    });
  });

  it("treats row 0 as data when there is no header (email in column 3)", () => {
    const csv = "Aina,Roca,aina@example.com,secret123\nBru,Sala,bru@example.com,secret456\n";
    const { rows } = parseUserImportRows(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].email).toBe("aina@example.com");
  });

  it("ignores columns beyond the first four", () => {
    const csv =
      "First Name,Last Name,Email Address,Password,Org Unit Path\nAina,Roca,aina@example.com,secret123,/Teachers\n";
    const { rows } = parseUserImportRows(csv);
    expect(rows[0]).toEqual({
      firstName: "Aina",
      lastName: "Roca",
      email: "aina@example.com",
      password: "secret123",
    });
  });

  it("repairs mojibake in the parsed fields", () => {
    const csv = "First Name,Last Name,Email Address,Password\nJosÃ©,MuÃ±oz,jose@example.com,x\n";
    const { rows, encodingWarning } = parseUserImportRows(csv);
    expect(rows[0].firstName).toBe("José");
    expect(rows[0].lastName).toBe("Muñoz");
    expect(encodingWarning).toBe(false);
  });

  it("flags encodingWarning when suspicious text remains after repair", () => {
    const csv = "First Name,Last Name,Email Address,Password\nWeirdÃName,Sala,x@example.com,x\n";
    const { encodingWarning } = parseUserImportRows(csv);
    expect(encodingWarning).toBe(true);
  });
});
