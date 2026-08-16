import { beforeEach, describe, expect, it, vi } from "vitest";
import * as studentsRepository from "@/server/modules/students/students.repository";
import type { Student } from "@/server/modules/students/students.types";
import { importStudents } from "./student-import.service";

vi.mock("@/server/modules/students/students.repository");

function table(rows: string[][]): string {
  const header = "<tr><th>Nom complet</th><th>Correu electrònic</th></tr>";
  const body = rows
    .map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join("")}</tr>`)
    .join("");
  return `<table>${header}${body}</table>`;
}

function student(overrides: Partial<Student>): Student {
  return {
    id: "unused",
    groupId: "group-1",
    firstName: "Unused",
    lastName: "Student",
    email: null,
    birthDate: null,
    locality: null,
    postalAddress: null,
    hasPhoto: false,
    promotes: false,
    ...overrides,
  };
}

describe("importStudents", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("inserts a row with a new email and counts it as added", async () => {
    vi.mocked(studentsRepository.listByGroup).mockResolvedValue([]);
    vi.mocked(studentsRepository.create).mockResolvedValue(student({ id: "new-1" }));

    const html = table([["Abreu Sosa , Aarón", "aaron@example.com"]]);
    const summary = await importStudents("group-1", html);

    expect(studentsRepository.create).toHaveBeenCalledWith("group-1", {
      firstName: "Aarón",
      lastName: "Abreu Sosa",
      email: "aaron@example.com",
      birthDate: null,
      locality: null,
      postalAddress: null,
      promotes: false,
    });
    expect(summary).toEqual({ added: 1, skipped: 0, ignored: 0 });
  });

  it("skips a row whose email already exists in the group", async () => {
    vi.mocked(studentsRepository.listByGroup).mockResolvedValue([
      student({ email: "aaron@example.com" }),
    ]);

    const html = table([["Abreu Sosa , Aarón", "aaron@example.com"]]);
    const summary = await importStudents("group-1", html);

    expect(studentsRepository.create).not.toHaveBeenCalled();
    expect(summary).toEqual({ added: 0, skipped: 1, ignored: 0 });
  });

  it("skips the second of two uploaded rows sharing the same new email", async () => {
    vi.mocked(studentsRepository.listByGroup).mockResolvedValue([]);
    vi.mocked(studentsRepository.create).mockResolvedValue(student({ id: "new-1" }));

    const html = table([
      ["Abreu Sosa , Aarón", "aaron@example.com"],
      ["Altre Cognom , Altre Nom", "aaron@example.com"],
    ]);
    const summary = await importStudents("group-1", html);

    expect(studentsRepository.create).toHaveBeenCalledTimes(1);
    expect(summary).toEqual({ added: 1, skipped: 1, ignored: 0 });
  });

  it("always inserts rows with an empty email", async () => {
    vi.mocked(studentsRepository.listByGroup).mockResolvedValue([]);
    vi.mocked(studentsRepository.create).mockResolvedValue(student({ id: "new-1" }));

    const html = table([
      ["Abreu Sosa , Aarón", ""],
      ["Altre Cognom , Altre Nom", ""],
    ]);
    const summary = await importStudents("group-1", html);

    expect(studentsRepository.create).toHaveBeenCalledTimes(2);
    expect(summary).toEqual({ added: 2, skipped: 0, ignored: 0 });
  });

  it("ignores a row with a missing/unparseable name without aborting the import", async () => {
    vi.mocked(studentsRepository.listByGroup).mockResolvedValue([]);
    vi.mocked(studentsRepository.create).mockResolvedValue(student({ id: "new-1" }));

    const html = table([
      ["No comma here", "bad@example.com"],
      ["Abreu Sosa , Aarón", "aaron@example.com"],
    ]);
    const summary = await importStudents("group-1", html);

    expect(studentsRepository.create).toHaveBeenCalledTimes(1);
    expect(summary).toEqual({ added: 1, skipped: 0, ignored: 1 });
  });

  it("never updates or deletes an existing student", async () => {
    vi.mocked(studentsRepository.listByGroup).mockResolvedValue([
      student({ email: "existing@example.com" }),
    ]);
    vi.mocked(studentsRepository.create).mockResolvedValue(student({ id: "new-1" }));

    const html = table([["Abreu Sosa , Aarón", "aaron@example.com"]]);
    await importStudents("group-1", html);

    expect(studentsRepository.update).not.toHaveBeenCalled();
    expect(studentsRepository.remove).not.toHaveBeenCalled();
  });
});
