import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundError, ValidationError } from "@/server/shared/errors";
import * as repository from "./students.repository";
import {
  bulkDeleteStudents,
  createStudent,
  deleteStudent,
  getStudent,
  moveStudentsToGroup,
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

describe("moveStudentsToGroup", () => {
  const ORIGIN_ID = "00000000-0000-0000-0000-000000000001";
  const STUDENT_ID = "11111111-1111-1111-1111-111111111111";
  const DESTINATION_ID = "22222222-2222-2222-2222-222222222222";

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects a destination equal to the origin without calling the repository", async () => {
    await expect(
      moveStudentsToGroup(ORIGIN_ID, {
        studentIds: [STUDENT_ID],
        destinationGroupId: ORIGIN_ID,
      }),
    ).rejects.toThrow(ValidationError);
    expect(repository.moveStudents).not.toHaveBeenCalled();
  });

  it("delegates to the repository and resolves on success", async () => {
    vi.mocked(repository.moveStudents).mockResolvedValue({ ok: true });

    await moveStudentsToGroup(ORIGIN_ID, {
      studentIds: [STUDENT_ID],
      destinationGroupId: DESTINATION_ID,
    });

    expect(repository.moveStudents).toHaveBeenCalledWith(ORIGIN_ID, [STUDENT_ID], DESTINATION_ID);
  });

  it("throws ValidationError when a student does not belong to the origin group", async () => {
    vi.mocked(repository.moveStudents).mockResolvedValue({
      ok: false,
      reason: "students-not-in-origin",
    });

    await expect(
      moveStudentsToGroup(ORIGIN_ID, {
        studentIds: [STUDENT_ID],
        destinationGroupId: DESTINATION_ID,
      }),
    ).rejects.toThrow(ValidationError);
  });

  it("throws NotFoundError when the destination group does not exist", async () => {
    vi.mocked(repository.moveStudents).mockResolvedValue({
      ok: false,
      reason: "destination-not-found",
    });

    await expect(
      moveStudentsToGroup(ORIGIN_ID, {
        studentIds: [STUDENT_ID],
        destinationGroupId: DESTINATION_ID,
      }),
    ).rejects.toThrow(NotFoundError);
  });

  it("rejects an empty studentIds list", async () => {
    await expect(
      moveStudentsToGroup(ORIGIN_ID, { studentIds: [], destinationGroupId: DESTINATION_ID }),
    ).rejects.toThrow();
    expect(repository.moveStudents).not.toHaveBeenCalled();
  });
});

describe("bulkDeleteStudents", () => {
  const GROUP_ID = "00000000-0000-0000-0000-000000000001";
  const STUDENT_ID = "11111111-1111-1111-1111-111111111111";
  const OTHER_STUDENT_ID = "22222222-2222-2222-2222-222222222222";

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("delegates to the repository and resolves on success", async () => {
    vi.mocked(repository.bulkRemove).mockResolvedValue({ ok: true });

    await bulkDeleteStudents(GROUP_ID, { studentIds: [STUDENT_ID, OTHER_STUDENT_ID] });

    expect(repository.bulkRemove).toHaveBeenCalledWith(GROUP_ID, [STUDENT_ID, OTHER_STUDENT_ID]);
  });

  it("throws ValidationError when a student does not belong to the group", async () => {
    vi.mocked(repository.bulkRemove).mockResolvedValue({
      ok: false,
      reason: "students-not-in-group",
    });

    await expect(
      bulkDeleteStudents(GROUP_ID, { studentIds: [STUDENT_ID] }),
    ).rejects.toThrow(ValidationError);
  });

  it("rejects an empty studentIds list without calling the repository", async () => {
    await expect(bulkDeleteStudents(GROUP_ID, { studentIds: [] })).rejects.toThrow();
    expect(repository.bulkRemove).not.toHaveBeenCalled();
  });
});
