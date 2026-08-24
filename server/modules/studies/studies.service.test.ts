import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError } from "@/server/shared/errors";
import * as repository from "./studies.repository";
import { createStudy, deleteStudy, updateStudy } from "./studies.service";
import type { Study } from "./studies.types";

vi.mock("./studies.repository");

const STUDY: Study = { id: "s1", name: "ESO", numCourses: 4 };

describe("createStudy", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("creates when the name is available", async () => {
    vi.mocked(repository.findStudyByName).mockResolvedValue(null);
    vi.mocked(repository.createStudy).mockResolvedValue(STUDY);

    await createStudy({ name: "ESO", numCourses: 4 });

    expect(repository.createStudy).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ESO", numCourses: 4 }),
    );
  });

  it("rejects a duplicate name", async () => {
    vi.mocked(repository.findStudyByName).mockResolvedValue(STUDY);

    await expect(createStudy({ name: "ESO", numCourses: 4 })).rejects.toThrow(ConflictError);
    expect(repository.createStudy).not.toHaveBeenCalled();
  });

  it("rejects a numCourses below 1", async () => {
    await expect(createStudy({ name: "ESO", numCourses: 0 })).rejects.toThrow();
    expect(repository.createStudy).not.toHaveBeenCalled();
  });
});

describe("updateStudy", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("updates when the name is available (or unchanged)", async () => {
    vi.mocked(repository.findStudyByName).mockResolvedValue(STUDY);
    vi.mocked(repository.updateStudy).mockResolvedValue({ ...STUDY, numCourses: 2 });

    const updated = await updateStudy("s1", { name: "ESO", numCourses: 2 });

    expect(updated.numCourses).toBe(2);
  });

  it("rejects a name owned by another study", async () => {
    vi.mocked(repository.findStudyByName).mockResolvedValue({ ...STUDY, id: "other" });

    await expect(updateStudy("s1", { name: "ESO", numCourses: 4 })).rejects.toThrow(ConflictError);
    expect(repository.updateStudy).not.toHaveBeenCalled();
  });
});

describe("deleteStudy", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects deleting a study that does not exist", async () => {
    vi.mocked(repository.findStudyById).mockResolvedValue(null);

    await expect(deleteStudy("s1")).rejects.toThrow(NotFoundError);
    expect(repository.deleteStudy).not.toHaveBeenCalled();
  });

  it("blocks deleting a study assigned to a group", async () => {
    vi.mocked(repository.findStudyById).mockResolvedValue(STUDY);
    vi.mocked(repository.isStudyAssignedToAnyGroup).mockResolvedValue(true);

    await expect(deleteStudy("s1")).rejects.toThrow(ConflictError);
    expect(repository.deleteStudy).not.toHaveBeenCalled();
  });

  it("deletes an unassigned study", async () => {
    vi.mocked(repository.findStudyById).mockResolvedValue(STUDY);
    vi.mocked(repository.isStudyAssignedToAnyGroup).mockResolvedValue(false);

    await deleteStudy("s1");
    expect(repository.deleteStudy).toHaveBeenCalledWith("s1");
  });
});
