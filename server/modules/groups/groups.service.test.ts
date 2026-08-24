import { beforeEach, describe, expect, it, vi } from "vitest";
import * as studiesService from "@/server/modules/studies/studies.service";
import * as usersService from "@/server/modules/users/users.service";
import { ConflictError } from "@/server/shared/errors";
import * as repository from "./groups.repository";
import {
  addObserver,
  createGroup,
  deleteGroup,
  listObserverCandidates,
  updateGroup,
} from "./groups.service";
import type { Group, ObserverSummary } from "./groups.types";
import type { User } from "@/server/modules/users/users.types";

vi.mock("./groups.repository");
vi.mock("@/server/modules/users/users.service");
vi.mock("@/server/modules/studies/studies.service");

const TUTOR_A = "11111111-1111-1111-1111-111111111111";
const TUTOR_B = "22222222-2222-2222-2222-222222222222";
const STUDY_ID = "99999999-9999-9999-9999-999999999999";

const GROUP: Group = {
  id: "group-1",
  name: "1r ESO A",
  code: "1ESOA",
  classroom: "Aula 12",
  tutorId: TUTOR_A,
  studyId: STUDY_ID,
  studyName: "ESO",
  level: 1,
};

describe("createGroup", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(studiesService.getStudyById).mockResolvedValue({
      id: STUDY_ID,
      name: "ESO",
      numCourses: 4,
    });
  });

  it("creates a group when the code and name are free", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue(null);
    vi.mocked(repository.findGroupByName).mockResolvedValue(null);
    vi.mocked(repository.createGroup).mockResolvedValue(GROUP);

    const group = await createGroup({
      name: "1r ESO A",
      code: "1ESOA",
      classroom: "Aula 12",
      tutorId: TUTOR_A,
      studyId: STUDY_ID,
      level: 1,
    });

    expect(repository.createGroup).toHaveBeenCalledWith({
      name: "1r ESO A",
      code: "1ESOA",
      classroom: "Aula 12",
      tutorId: TUTOR_A,
      studyId: STUDY_ID,
      level: 1,
    });
    expect(group.id).toBe("group-1");
  });

  it("rejects a duplicate group code", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue(GROUP);
    vi.mocked(repository.findGroupByName).mockResolvedValue(null);

    await expect(
      createGroup({
        name: "Altre",
        code: "1ESOA",
        classroom: null,
        tutorId: TUTOR_B,
        studyId: STUDY_ID,
        level: 1,
      }),
    ).rejects.toThrow(ConflictError);

    expect(repository.createGroup).not.toHaveBeenCalled();
  });

  it("rejects a duplicate group name", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue(null);
    vi.mocked(repository.findGroupByName).mockResolvedValue(GROUP);

    await expect(
      createGroup({
        name: "1r ESO A",
        code: "ALTRE",
        classroom: null,
        tutorId: TUTOR_B,
        studyId: STUDY_ID,
        level: 1,
      }),
    ).rejects.toThrow(ConflictError);

    expect(repository.createGroup).not.toHaveBeenCalled();
  });

  it("rejects a group without a name or code", async () => {
    await expect(
      createGroup({
        name: "",
        code: "",
        classroom: null,
        tutorId: TUTOR_A,
        studyId: STUDY_ID,
        level: 1,
      }),
    ).rejects.toThrow();

    expect(repository.createGroup).not.toHaveBeenCalled();
  });

  it("rejects a level below 1", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue(null);
    vi.mocked(repository.findGroupByName).mockResolvedValue(null);

    await expect(
      createGroup({
        name: "1r ESO A",
        code: "1ESOA",
        classroom: null,
        tutorId: TUTOR_A,
        studyId: STUDY_ID,
        level: 0,
      }),
    ).rejects.toThrow();

    expect(repository.createGroup).not.toHaveBeenCalled();
  });

  it("rejects a level above the study's num_courses", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue(null);
    vi.mocked(repository.findGroupByName).mockResolvedValue(null);

    await expect(
      createGroup({
        name: "1r ESO A",
        code: "1ESOA",
        classroom: null,
        tutorId: TUTOR_A,
        studyId: STUDY_ID,
        level: 5,
      }),
    ).rejects.toThrow(ConflictError);

    expect(repository.createGroup).not.toHaveBeenCalled();
  });

  it("accepts a level within the study's num_courses range", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue(null);
    vi.mocked(repository.findGroupByName).mockResolvedValue(null);
    vi.mocked(repository.createGroup).mockResolvedValue(GROUP);

    await expect(
      createGroup({
        name: "1r ESO A",
        code: "1ESOA",
        classroom: null,
        tutorId: TUTOR_A,
        studyId: STUDY_ID,
        level: 4,
      }),
    ).resolves.toBeDefined();
  });

  it("rejects a study that does not exist", async () => {
    vi.mocked(studiesService.getStudyById).mockResolvedValue(null);
    vi.mocked(repository.findGroupByCode).mockResolvedValue(null);
    vi.mocked(repository.findGroupByName).mockResolvedValue(null);

    await expect(
      createGroup({
        name: "1r ESO A",
        code: "1ESOA",
        classroom: null,
        tutorId: TUTOR_A,
        studyId: STUDY_ID,
        level: 1,
      }),
    ).rejects.toThrow(ConflictError);

    expect(repository.createGroup).not.toHaveBeenCalled();
  });
});

describe("updateGroup", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(studiesService.getStudyById).mockResolvedValue({
      id: STUDY_ID,
      name: "ESO",
      numCourses: 4,
    });
  });

  it("updates the group and clears any prior observer row for the tutor", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue(null);
    vi.mocked(repository.findGroupByName).mockResolvedValue(null);
    vi.mocked(repository.updateGroup).mockResolvedValue({ ...GROUP, tutorId: TUTOR_B });
    vi.mocked(repository.removeObserver).mockResolvedValue(undefined);

    await updateGroup("group-1", {
      name: "1r ESO A",
      code: "1ESOA",
      classroom: "Aula 12",
      tutorId: TUTOR_B,
      studyId: STUDY_ID,
      level: 1,
    });

    expect(repository.updateGroup).toHaveBeenCalledWith("group-1", {
      name: "1r ESO A",
      code: "1ESOA",
      classroom: "Aula 12",
      tutorId: TUTOR_B,
      studyId: STUDY_ID,
      level: 1,
    });
    expect(repository.removeObserver).toHaveBeenCalledWith("group-1", TUTOR_B);
  });

  it("allows keeping the group's own code and name (excludes itself from the uniqueness checks)", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue(GROUP);
    vi.mocked(repository.findGroupByName).mockResolvedValue(GROUP);
    vi.mocked(repository.updateGroup).mockResolvedValue(GROUP);
    vi.mocked(repository.removeObserver).mockResolvedValue(undefined);

    await expect(
      updateGroup("group-1", {
        name: "1r ESO A",
        code: "1ESOA",
        classroom: null,
        tutorId: TUTOR_A,
        studyId: STUDY_ID,
        level: 1,
      }),
    ).resolves.toBeDefined();
  });

  it("rejects changing to a code owned by another group", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue({ ...GROUP, id: "other-group" });
    vi.mocked(repository.findGroupByName).mockResolvedValue(null);

    await expect(
      updateGroup("group-1", {
        name: "1r ESO A",
        code: "1ESOA",
        classroom: null,
        tutorId: TUTOR_A,
        studyId: STUDY_ID,
        level: 1,
      }),
    ).rejects.toThrow(ConflictError);

    expect(repository.updateGroup).not.toHaveBeenCalled();
  });

  it("rejects changing to a name owned by another group", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue(null);
    vi.mocked(repository.findGroupByName).mockResolvedValue({ ...GROUP, id: "other-group" });

    await expect(
      updateGroup("group-1", {
        name: "1r ESO A",
        code: "1ESOA",
        classroom: null,
        tutorId: TUTOR_A,
        studyId: STUDY_ID,
        level: 1,
      }),
    ).rejects.toThrow(ConflictError);

    expect(repository.updateGroup).not.toHaveBeenCalled();
  });

  it("rejects a level outside the study's range", async () => {
    vi.mocked(repository.findGroupByCode).mockResolvedValue(null);
    vi.mocked(repository.findGroupByName).mockResolvedValue(null);

    await expect(
      updateGroup("group-1", {
        name: "1r ESO A",
        code: "1ESOA",
        classroom: null,
        tutorId: TUTOR_A,
        studyId: STUDY_ID,
        level: 10,
      }),
    ).rejects.toThrow(ConflictError);

    expect(repository.updateGroup).not.toHaveBeenCalled();
  });
});

describe("deleteGroup", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("deletes the group", async () => {
    vi.mocked(repository.deleteGroup).mockResolvedValue(undefined);

    await deleteGroup("group-1");

    expect(repository.deleteGroup).toHaveBeenCalledWith("group-1");
  });
});

describe("addObserver", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("adds an observer who is not the group's tutor", async () => {
    vi.mocked(repository.findGroupById).mockResolvedValue(GROUP);
    vi.mocked(repository.isGroupTutor).mockResolvedValue(false);
    vi.mocked(repository.addObserver).mockResolvedValue(undefined);

    await addObserver("group-1", { userId: "33333333-3333-3333-3333-333333333333" });

    expect(repository.addObserver).toHaveBeenCalledWith(
      "group-1",
      "33333333-3333-3333-3333-333333333333",
    );
  });

  it("rejects adding the group's own tutor as an observer", async () => {
    vi.mocked(repository.findGroupById).mockResolvedValue(GROUP);
    vi.mocked(repository.isGroupTutor).mockResolvedValue(true);

    await expect(
      addObserver("group-1", { userId: "33333333-3333-3333-3333-333333333333" }),
    ).rejects.toThrow(ConflictError);

    expect(repository.addObserver).not.toHaveBeenCalled();
  });

  it("rejects adding an observer to a group that does not exist", async () => {
    vi.mocked(repository.findGroupById).mockResolvedValue(null);

    await expect(
      addObserver("ghost-group", { userId: "33333333-3333-3333-3333-333333333333" }),
    ).rejects.toThrow(ConflictError);
  });
});

describe("listObserverCandidates", () => {
  const OBSERVER_ID = "44444444-4444-4444-4444-444444444444";
  const CANDIDATE_ID = "55555555-5555-5555-5555-555555555555";

  function user(overrides: Partial<User>): User {
    return {
      id: "unused",
      email: "unused@example.com",
      firstName: "Unused",
      lastName: "User",
      loginMethod: "local",
      passwordHash: null,
      isAdmin: false,
      codiDocent: null,
      ...overrides,
    };
  }

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("excludes the tutor and existing observers, returning only id and name", async () => {
    vi.mocked(repository.findGroupById).mockResolvedValue(GROUP);
    vi.mocked(repository.listObserversForGroup).mockResolvedValue([
      { id: OBSERVER_ID, name: "Observer Existing", email: "observer@example.com" },
    ] satisfies ObserverSummary[]);
    vi.mocked(usersService.listUsers).mockResolvedValue([
      user({ id: TUTOR_A, firstName: "Tutor", lastName: "A" }),
      user({ id: OBSERVER_ID, firstName: "Observer", lastName: "Existing" }),
      user({
        id: CANDIDATE_ID,
        firstName: "Candidate",
        lastName: "Eligible",
        email: "candidate@example.com",
        isAdmin: true,
        passwordHash: "should-not-leak",
      }),
    ]);

    const candidates = await listObserverCandidates("group-1");

    expect(candidates).toEqual([{ id: CANDIDATE_ID, name: "Candidate Eligible" }]);
  });

  it("rejects when the group does not exist", async () => {
    vi.mocked(repository.findGroupById).mockResolvedValue(null);

    await expect(listObserverCandidates("ghost-group")).rejects.toThrow(ConflictError);
    expect(usersService.listUsers).not.toHaveBeenCalled();
  });
});
