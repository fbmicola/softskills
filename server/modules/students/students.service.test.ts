import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundError, ValidationError } from "@/server/shared/errors";
import * as repository from "./students.repository";
import {
  createStudent,
  deleteStudent,
  getStudent,
  setStudentPhoto,
  setStudentPromotes,
  updateStudent,
  validatePhoto,
} from "./students.service";
import type { Student } from "./students.types";

vi.mock("./students.repository");

const GROUP_ID = "group-1";

const STUDENT: Student = {
  id: "student-1",
  groupId: GROUP_ID,
  firstName: "Aina",
  lastName: "Roca",
  email: null,
  birthDate: null,
  locality: null,
  postalAddress: null,
  hasPhoto: false,
  promotes: false,
};

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x11, 0x22]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

describe("validatePhoto", () => {
  it("accepts a JPEG by its magic bytes and returns image/jpeg", () => {
    expect(validatePhoto(JPEG)).toEqual({ bytes: JPEG, mime: "image/jpeg" });
  });

  it("accepts a PNG by its magic bytes and returns image/png", () => {
    expect(validatePhoto(PNG)).toEqual({ bytes: PNG, mime: "image/png" });
  });

  it("rejects a file whose content is not JPEG or PNG", () => {
    const gif = Buffer.from("GIF89a");
    expect(() => validatePhoto(gif)).toThrow(ValidationError);
  });

  it("rejects an image larger than 2 MB", () => {
    const tooBig = Buffer.concat([JPEG, Buffer.alloc(2 * 1024 * 1024)]);
    expect(() => validatePhoto(tooBig)).toThrow(ValidationError);
  });
});

describe("createStudent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("creates a student with only the required fields", async () => {
    vi.mocked(repository.create).mockResolvedValue(STUDENT);

    await createStudent(GROUP_ID, {
      firstName: "Aina",
      lastName: "Roca",
      email: null,
      birthDate: null,
      locality: null,
      postalAddress: null,
    });

    expect(repository.create).toHaveBeenCalledWith(
      GROUP_ID,
      expect.objectContaining({ firstName: "Aina", lastName: "Roca" }),
    );
  });

  it("rejects a student missing a required name", async () => {
    await expect(
      createStudent(GROUP_ID, {
        firstName: "",
        lastName: "Roca",
        email: null,
        birthDate: null,
        locality: null,
        postalAddress: null,
      }),
    ).rejects.toThrow();

    expect(repository.create).not.toHaveBeenCalled();
  });
});

describe("updateStudent / getStudent / deleteStudent cross-group isolation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("getStudent throws NotFound when the student is not in the group", async () => {
    vi.mocked(repository.getInGroup).mockResolvedValue(null);
    await expect(getStudent(GROUP_ID, "student-x")).rejects.toThrow(NotFoundError);
  });

  it("updateStudent throws NotFound when the student is not in the group", async () => {
    vi.mocked(repository.update).mockResolvedValue(null);
    await expect(
      updateStudent(GROUP_ID, "student-x", {
        firstName: "Aina",
        lastName: "Roca",
        email: null,
        birthDate: null,
        locality: null,
        postalAddress: null,
      }),
    ).rejects.toThrow(NotFoundError);
  });

  it("deleteStudent throws NotFound when the student is not in the group", async () => {
    vi.mocked(repository.remove).mockResolvedValue(false);
    await expect(deleteStudent(GROUP_ID, "student-x")).rejects.toThrow(NotFoundError);
  });
});

describe("setStudentPhoto", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("validates before storing and throws NotFound when the student is missing", async () => {
    vi.mocked(repository.setPhoto).mockResolvedValue(false);
    await expect(setStudentPhoto(GROUP_ID, "student-x", JPEG)).rejects.toThrow(NotFoundError);
  });

  it("rejects an invalid photo without touching the repository", async () => {
    await expect(setStudentPhoto(GROUP_ID, "student-1", Buffer.from("nope"))).rejects.toThrow(
      ValidationError,
    );
    expect(repository.setPhoto).not.toHaveBeenCalled();
  });
});

describe("setStudentPromotes", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("persists the flag when the student is in the group", async () => {
    vi.mocked(repository.setPromotes).mockResolvedValue(true);
    await setStudentPromotes(GROUP_ID, "student-1", true);
    expect(repository.setPromotes).toHaveBeenCalledWith(GROUP_ID, "student-1", true);
  });

  it("throws NotFound when the student is not in the group", async () => {
    vi.mocked(repository.setPromotes).mockResolvedValue(false);
    await expect(setStudentPromotes(GROUP_ID, "student-x", true)).rejects.toThrow(NotFoundError);
  });
});
