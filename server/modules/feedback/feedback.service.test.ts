import { beforeEach, describe, expect, it, vi } from "vitest";
import * as gradesService from "@/server/modules/grades/grades.service";
import type { EvaluationMatrix } from "@/server/modules/grades/grades.types";
import * as groupsService from "@/server/modules/groups/groups.service";
import type { Group } from "@/server/modules/groups/groups.types";
import * as studentsService from "@/server/modules/students/students.service";
import type { Student } from "@/server/modules/students/students.types";
import * as userPreferencesService from "@/server/modules/user-preferences/user-preferences.service";
import type { UserPreferences } from "@/server/modules/user-preferences/user-preferences.types";
import * as usersService from "@/server/modules/users/users.service";
import type { User } from "@/server/modules/users/users.types";
import { ConflictError } from "@/server/shared/errors";
import * as repository from "./feedback.repository";
import * as gateway from "./postmark.gateway";
import { previewFeedback, sendFeedback } from "./feedback.service";

vi.mock("@/server/modules/grades/grades.service");
vi.mock("@/server/modules/groups/groups.service");
vi.mock("@/server/modules/students/students.service");
vi.mock("@/server/modules/user-preferences/user-preferences.service");
vi.mock("@/server/modules/users/users.service");
vi.mock("./feedback.repository");
vi.mock("./postmark.gateway");

const GROUP_ID = "group-1";
const S1 = "11111111-1111-1111-1111-111111111111";
const S2 = "22222222-2222-2222-2222-222222222222";
const S3 = "33333333-3333-3333-3333-333333333333";
const S4 = "44444444-4444-4444-4444-444444444444";

const GROUP: Group = {
  id: GROUP_ID,
  name: "2n A",
  code: "2A",
  classroom: null,
  tutorId: "tutor-1",
  studyId: null,
  studyName: null,
  level: null,
};

const TUTOR: User = {
  id: "tutor-1",
  email: "tutor@example.com",
  firstName: "Tutor",
  lastName: "Exemple",
  loginMethod: "google",
  passwordHash: null,
  isAdmin: false,
  codiDocent: null,
};

function student(overrides: Partial<Student>): Student {
  return {
    id: S1,
    groupId: GROUP_ID,
    firstName: "Aina",
    lastName: "Roca",
    email: "aina@example.com",
    birthDate: null,
    locality: null,
    postalAddress: null,
    hasPhoto: false,
    promotes: false,
    ...overrides,
  };
}

const ELIGIBLE_STUDENT = student({ id: S1, email: "aina@example.com" });
const NO_EMAIL_STUDENT = student({ id: S2, firstName: "Bru", lastName: "Sala", email: null });
const NO_GRADES_STUDENT = student({ id: S3, firstName: "Carla", lastName: "Puig", email: "carla@example.com" });

const MATRIX: EvaluationMatrix = {
  columns: [{ groupCompetencyId: "gc1", name: "Comunicació", weight: 100 }],
  rows: [
    {
      studentId: S1,
      firstName: "Aina",
      lastName: "Roca",
      grades: { gc1: 8 },
      final: { raw: 8, rounded: 8 },
    },
    {
      studentId: S2,
      firstName: "Bru",
      lastName: "Sala",
      grades: { gc1: 7 },
      final: { raw: 7, rounded: 7 },
    },
    {
      studentId: S3,
      firstName: "Carla",
      lastName: "Puig",
      grades: {},
      final: null,
    },
  ],
  completeCount: 2,
  totalCount: 3,
};

const TUTOR_PREFERENCES: UserPreferences = {
  userId: "tutor-1",
  accentColor: "#1D9E75",
  density: "comfortable",
  sidebarCollapsed: false,
  feedbackSalutation: null,
  feedbackIntro: null,
  feedbackClosing: null,
};

function setupMocks() {
  vi.mocked(groupsService.getGroupById).mockResolvedValue(GROUP);
  vi.mocked(usersService.getUserById).mockResolvedValue(TUTOR);
  vi.mocked(userPreferencesService.getOrCreatePreferences).mockResolvedValue(TUTOR_PREFERENCES);
  vi.mocked(studentsService.getStudents).mockResolvedValue([
    ELIGIBLE_STUDENT,
    NO_EMAIL_STUDENT,
    NO_GRADES_STUDENT,
  ]);
  vi.mocked(gradesService.getMatrix).mockResolvedValue(MATRIX);
}

describe("previewFeedback", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setupMocks();
  });

  it("splits students into eligible and omitted with reasons", async () => {
    const preview = await previewFeedback(GROUP_ID);

    expect(preview.eligible).toHaveLength(1);
    expect(preview.eligible[0].studentId).toBe(S1);

    expect(preview.omitted).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ studentId: S2, reason: "missing-email" }),
        expect.objectContaining({ studentId: S3, reason: "missing-grades" }),
      ]),
    );
  });

  it("reflects the group's tutor's saved template in the composed body", async () => {
    vi.mocked(userPreferencesService.getOrCreatePreferences).mockResolvedValue({
      ...TUTOR_PREFERENCES,
      feedbackSalutation: "Ei {nom}!",
    });

    const preview = await previewFeedback(GROUP_ID);

    expect(preview.eligible[0].body).toContain("Ei Aina!");
  });

  it("resolves the template from the group's tutor, not any other user", async () => {
    await previewFeedback(GROUP_ID);

    expect(userPreferencesService.getOrCreatePreferences).toHaveBeenCalledWith(GROUP.tutorId);
  });
});

describe("sendFeedback", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setupMocks();
    vi.mocked(repository.latestSendAt).mockResolvedValue(null);
  });

  it("rejects with the next-available time when sent less than an hour ago", async () => {
    vi.mocked(repository.latestSendAt).mockResolvedValue(new Date());

    await expect(sendFeedback(GROUP_ID, "sender-1")).rejects.toThrow(ConflictError);
    expect(gateway.sendBatch).not.toHaveBeenCalled();
  });

  it("proceeds when the last send was over an hour ago", async () => {
    vi.mocked(repository.latestSendAt).mockResolvedValue(
      new Date(Date.now() - 2 * 60 * 60 * 1000),
    );
    vi.mocked(gateway.sendBatch).mockResolvedValue([
      { studentId: S1, ok: true, postmarkId: "pm-1" },
    ]);

    const result = await sendFeedback(GROUP_ID, "sender-1");
    expect(result.sentCount).toBe(1);
  });

  it("only sends to eligible students, never the omitted ones", async () => {
    vi.mocked(gateway.sendBatch).mockResolvedValue([
      { studentId: S1, ok: true, postmarkId: "pm-1" },
    ]);

    await sendFeedback(GROUP_ID, "sender-1");

    const sentMessages = vi.mocked(gateway.sendBatch).mock.calls[0][0];
    expect(sentMessages).toHaveLength(1);
    expect(sentMessages[0].studentId).toBe(S1);
  });

  it("records a sent row for a successful send", async () => {
    vi.mocked(gateway.sendBatch).mockResolvedValue([
      { studentId: S1, ok: true, postmarkId: "pm-1" },
    ]);

    await sendFeedback(GROUP_ID, "sender-1");

    expect(repository.insertSend).toHaveBeenCalledWith(
      expect.objectContaining({
        groupId: GROUP_ID,
        studentId: S1,
        sentByUserId: "sender-1",
        recipientEmail: "aina@example.com",
        status: "sent",
        postmarkMessageId: "pm-1",
        errorMessage: null,
      }),
    );
  });

  it("records a failed row and surfaces the failure without throwing", async () => {
    vi.mocked(gateway.sendBatch).mockResolvedValue([
      { studentId: S1, ok: false, error: "inactive recipient" },
    ]);

    const result = await sendFeedback(GROUP_ID, "sender-1");

    expect(result.sentCount).toBe(0);
    expect(result.failed).toEqual([
      { studentId: S1, firstName: "Aina", lastName: "Roca", error: "inactive recipient" },
    ]);
    expect(repository.insertSend).toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed", errorMessage: "inactive recipient" }),
    );
  });

  it("includes omitted students in the result without attempting to send them", async () => {
    vi.mocked(gateway.sendBatch).mockResolvedValue([
      { studentId: S1, ok: true, postmarkId: "pm-1" },
    ]);

    const result = await sendFeedback(GROUP_ID, "sender-1");

    expect(result.omitted).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ studentId: S2, reason: "missing-email" }),
        expect.objectContaining({ studentId: S3, reason: "missing-grades" }),
      ]),
    );
  });

  it("uses an eligible student's override body instead of the template body", async () => {
    vi.mocked(gateway.sendBatch).mockResolvedValue([
      { studentId: S1, ok: true, postmarkId: "pm-1" },
    ]);

    await sendFeedback(GROUP_ID, "sender-1", {
      overrides: [{ studentId: S1, body: "Text personalitzat pel tutor." }],
    });

    const sentMessages = vi.mocked(gateway.sendBatch).mock.calls[0][0];
    expect(sentMessages[0].textBody).toBe("Text personalitzat pel tutor.");
  });

  it("uses the template body when no override is supplied for an eligible student", async () => {
    vi.mocked(gateway.sendBatch).mockResolvedValue([
      { studentId: S1, ok: true, postmarkId: "pm-1" },
    ]);

    await sendFeedback(GROUP_ID, "sender-1", { overrides: [] });

    const sentMessages = vi.mocked(gateway.sendBatch).mock.calls[0][0];
    expect(sentMessages[0].textBody).not.toBe("Text personalitzat pel tutor.");
    expect(sentMessages[0].textBody.length).toBeGreaterThan(0);
  });

  it("ignores an override for a student who is not eligible", async () => {
    vi.mocked(gateway.sendBatch).mockResolvedValue([
      { studentId: S1, ok: true, postmarkId: "pm-1" },
    ]);

    await sendFeedback(GROUP_ID, "sender-1", {
      // s2 is omitted (missing email); s4 doesn't exist at all.
      overrides: [
        { studentId: S2, body: "Hauria d'ignorar-se." },
        { studentId: S4, body: "Tampoc hauria d'enviar-se enlloc." },
      ],
    });

    const sentMessages = vi.mocked(gateway.sendBatch).mock.calls[0][0];
    expect(sentMessages).toHaveLength(1);
    expect(sentMessages[0].studentId).toBe(S1);
    expect(sentMessages.some((m) => m.studentId === S2 || m.studentId === S4)).toBe(false);
  });

  it("uses the group's tutor's template even when an admin (a different user) sends", async () => {
    vi.mocked(userPreferencesService.getOrCreatePreferences).mockResolvedValue({
      ...TUTOR_PREFERENCES,
      feedbackSalutation: "Ei {nom}!",
    });
    vi.mocked(gateway.sendBatch).mockResolvedValue([
      { studentId: S1, ok: true, postmarkId: "pm-1" },
    ]);

    // "admin-1" is not the group's tutor ("tutor-1") — the resolved template
    // must still come from the group's own tutor, not from the sender.
    await sendFeedback(GROUP_ID, "admin-1");

    expect(userPreferencesService.getOrCreatePreferences).toHaveBeenCalledWith(GROUP.tutorId);
    const sentMessages = vi.mocked(gateway.sendBatch).mock.calls[0][0];
    expect(sentMessages[0].textBody).toContain("Ei Aina!");
  });
});
