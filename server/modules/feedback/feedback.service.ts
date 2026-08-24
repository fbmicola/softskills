import { getMatrix } from "@/server/modules/grades/grades.service";
import { getGroupById } from "@/server/modules/groups/groups.service";
import { getStudents } from "@/server/modules/students/students.service";
import { getOrCreatePreferences } from "@/server/modules/user-preferences/user-preferences.service";
import { getUserById } from "@/server/modules/users/users.service";
import { ConflictError, NotFoundError } from "@/server/shared/errors";
import { checkEligibility, type EligibilityReason } from "./feedback.eligibility";
import { insertSend, latestSendAt } from "./feedback.repository";
import { sendBatch, type FeedbackMessage } from "./postmark.gateway";
import { buildFeedbackEmail, type FeedbackTemplate } from "./feedback.template";
import { sendFeedbackSchema, type SendFeedbackInput } from "./feedback.schema";

const RATE_LIMIT_MS = 60 * 60 * 1000; // 1 send per group per hour
const GROUP_NOT_FOUND_MESSAGE = "No s'ha trobat el grup.";

export interface PreviewEntry {
  studentId: string;
  firstName: string;
  lastName: string;
  subject: string;
  body: string;
}

export interface OmittedEntry {
  studentId: string;
  firstName: string;
  lastName: string;
  reason: EligibilityReason;
}

export interface FeedbackPreview {
  eligible: PreviewEntry[];
  omitted: OmittedEntry[];
}

export interface SendFailure {
  studentId: string;
  firstName: string;
  lastName: string;
  error: string;
}

export interface FeedbackSendResult {
  sentCount: number;
  failed: SendFailure[];
  omitted: OmittedEntry[];
}

/** `HH:MM` in the server's local time, for the rate-limit message. */
function formatTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

async function buildPreview(groupId: string): Promise<{
  groupName: string;
  tutorEmail: string;
  eligible: (PreviewEntry & { email: string })[];
  omitted: OmittedEntry[];
}> {
  const group = await getGroupById(groupId);
  if (!group) throw new NotFoundError(GROUP_NOT_FOUND_MESSAGE);

  const tutor = await getUserById(group.tutorId);
  if (!tutor) throw new NotFoundError("No s'ha trobat el tutor del grup.");

  // Resolved from the group's tutor, not whoever triggers the send (which
  // may be an admin sending on the tutor's behalf) — the recipient gets
  // "their" tutor's voice regardless of who pressed send.
  const tutorPreferences = await getOrCreatePreferences(group.tutorId);
  const template: FeedbackTemplate = {
    salutation: tutorPreferences.feedbackSalutation,
    intro: tutorPreferences.feedbackIntro,
    closing: tutorPreferences.feedbackClosing,
  };

  const [students, matrix] = await Promise.all([getStudents(groupId), getMatrix(groupId)]);
  const studentsById = new Map(students.map((s) => [s.id, s]));

  const eligible: (PreviewEntry & { email: string })[] = [];
  const omitted: OmittedEntry[] = [];

  for (const row of matrix.rows) {
    const student = studentsById.get(row.studentId);
    if (!student) continue; // defensive: matrix rows come from the same group's students

    const eligibility = checkEligibility(row, student.email);
    if (!eligibility.eligible) {
      omitted.push({
        studentId: student.id,
        firstName: student.firstName,
        lastName: student.lastName,
        reason: eligibility.reason,
      });
      continue;
    }

    const email = buildFeedbackEmail(student, group.name, matrix.columns, row, template);
    eligible.push({
      studentId: student.id,
      firstName: student.firstName,
      lastName: student.lastName,
      subject: email.subject,
      body: email.body,
      email: student.email!,
    });
  }

  return { groupName: group.name, tutorEmail: tutor.email, eligible, omitted };
}

/** The eligible/omitted lists for the tab's preview — recomputed on demand. */
export async function previewFeedback(groupId: string): Promise<FeedbackPreview> {
  const { eligible, omitted } = await buildPreview(groupId);
  return {
    eligible: eligible.map((s) => ({
      studentId: s.studentId,
      firstName: s.firstName,
      lastName: s.lastName,
      subject: s.subject,
      body: s.body,
    })),
    omitted,
  };
}

/**
 * Sends feedback to every currently eligible student in the group, subject
 * to the group's 1-per-hour rate limit. Eligibility is always recomputed
 * here from current DB state — never trusts a client-supplied list. `input`
 * may carry per-student body overrides (an ephemeral, browser-only edit);
 * an override for a student who isn't among the recomputed eligible
 * students is simply never read, since the override lookup is only
 * consulted while iterating that already-eligible list.
 */
export async function sendFeedback(
  groupId: string,
  sentByUserId: string,
  input: SendFeedbackInput = {},
): Promise<FeedbackSendResult> {
  const parsed = sendFeedbackSchema.parse(input);
  const overrides = new Map((parsed.overrides ?? []).map((o) => [o.studentId, o.body]));

  const latest = await latestSendAt(groupId);
  if (latest) {
    const nextAvailableAt = new Date(latest.getTime() + RATE_LIMIT_MS);
    if (Date.now() < nextAvailableAt.getTime()) {
      throw new ConflictError(
        `Ja s'ha enviat feedback a aquest grup fa menys d'una hora. Podràs tornar a enviar a partir de les ${formatTime(nextAvailableAt)}.`,
      );
    }
  }

  const { tutorEmail, eligible, omitted } = await buildPreview(groupId);

  const messages: FeedbackMessage[] = eligible.map((s) => ({
    studentId: s.studentId,
    to: s.email,
    bcc: tutorEmail,
    subject: s.subject,
    textBody: overrides.get(s.studentId) ?? s.body,
  }));

  const results = await sendBatch(messages);
  const resultByStudent = new Map(results.map((r) => [r.studentId, r]));

  const failed: SendFailure[] = [];
  let sentCount = 0;

  for (const student of eligible) {
    const result = resultByStudent.get(student.studentId);
    const ok = result?.ok ?? false;

    await insertSend({
      groupId,
      studentId: student.studentId,
      sentByUserId,
      recipientEmail: student.email,
      status: ok ? "sent" : "failed",
      postmarkMessageId: ok ? (result?.postmarkId ?? null) : null,
      errorMessage: ok ? null : (result?.error ?? "Error desconegut en enviar."),
    });

    if (ok) {
      sentCount++;
    } else {
      failed.push({
        studentId: student.studentId,
        firstName: student.firstName,
        lastName: student.lastName,
        error: result?.error ?? "Error desconegut en enviar.",
      });
    }
  }

  return { sentCount, failed, omitted };
}
