import { describe, expect, it } from "vitest";
import type { Study } from "@/server/modules/studies/studies.types";
import type { User } from "@/server/modules/users/users.types";
import { emptyForm } from "./groups-admin";

// Regression test for a bug where creating a group without touching the
// level <select> sent level: "" (Number("") = 0) even though the select
// visibly showed "1", because emptyForm didn't seed a default level to
// match the preselected study — see handleStudyChange, which always keeps
// them in sync.

const USERS: User[] = [
  {
    id: "u1",
    email: "tutor@example.com",
    firstName: "Tutor",
    lastName: "U",
    loginMethod: "local",
    passwordHash: null,
    isAdmin: false,
    codiDocent: null,
  },
];

const STUDIES: Study[] = [{ id: "s1", name: "ESO", numCourses: 4 }];

describe("emptyForm", () => {
  it("seeds level to 1 when a study is preselected", () => {
    const form = emptyForm(USERS, STUDIES);
    expect(form.studyId).toBe("s1");
    expect(form.level).toBe("1");
  });

  it("leaves level empty when there is no study to preselect", () => {
    const form = emptyForm(USERS, []);
    expect(form.studyId).toBe("");
    expect(form.level).toBe("");
  });
});
