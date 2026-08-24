// Pure, DB-free email composition (mirrors how evaluation-export.builder.ts
// keeps xlsx formatting DB-free). Every user-facing string lives here —
// never inline in feedback.service.ts — so the wording stays centralized and
// is trivially testable without a database or network call.

import { applyPlaceholders } from "@/lib/feedback-template";
import type { MatrixColumn, MatrixRow } from "@/server/modules/grades/grades.types";

const FOOTER =
  "Aquest és un correu automàtic; no responguis a aquesta adreça. " +
  "Per a qualsevol dubte, contacta amb el tutor o la tutora del grup.";

function subject(groupName: string): string {
  return `Resum de capacitats clau — ${groupName}`;
}

function salutation(firstName: string): string {
  return `Hola ${firstName},`;
}

function intro(groupName: string): string {
  return `Aquest és el resum de les teves capacitats clau al grup ${groupName}:`;
}

function competencyLine(name: string, grade: number): string {
  return `- ${name}: ${grade}`;
}

function finalLine(rounded: number): string {
  return `Nota final: ${rounded}`;
}

export interface FeedbackStudent {
  firstName: string;
  lastName: string;
}

export interface FeedbackEmail {
  subject: string;
  body: string;
}

/**
 * A tutor's saved prose, resolved from their preferences (NULL/empty means
 * "use the system default" for that slot — see feedback.eligibility.ts's
 * sibling `user-preferences` capability). `closing` has no forced default:
 * left unset, it simply adds nothing extra to the body.
 */
export interface FeedbackTemplate {
  salutation: string | null;
  intro: string | null;
  closing: string | null;
}

/** Resolves a template slot: the tutor's text (placeholders substituted) if set, else `fallback()`. */
function resolveSlot(
  value: string | null | undefined,
  placeholders: { nom: string; grup: string },
  fallback: () => string,
): string {
  const trimmed = value?.trim();
  return trimmed ? applyPlaceholders(trimmed, placeholders) : fallback();
}

/**
 * Composes the feedback email for one student. Callers are expected to only
 * call this for eligible students (a complete final score and an email on
 * file — see feedback.eligibility.ts); this function itself doesn't
 * re-validate eligibility, it just renders whatever row it's given.
 *
 * `template` seeds the salutation/intro/closing prose from the group's
 * tutor's own preferences, falling back to the system defaults for any slot
 * they haven't set. The fixed blocks below (competency scores, final score,
 * footer) are always code-rendered and are never affected by `template` —
 * there is no template hook that can alter or omit them.
 */
export function buildFeedbackEmail(
  student: FeedbackStudent,
  groupName: string,
  columns: MatrixColumn[],
  row: MatrixRow,
  template?: FeedbackTemplate,
): FeedbackEmail {
  const placeholders = { nom: student.firstName, grup: groupName };

  const lines: string[] = [
    resolveSlot(template?.salutation, placeholders, () => salutation(student.firstName)),
    "",
    resolveSlot(template?.intro, placeholders, () => intro(groupName)),
    "",
  ];

  for (const column of columns) {
    const grade = row.grades[column.groupCompetencyId];
    if (grade !== undefined) lines.push(competencyLine(column.name, grade));
  }

  lines.push("");
  if (row.final) lines.push(finalLine(row.final.rounded));

  const closing = template?.closing?.trim();
  if (closing) lines.push("", applyPlaceholders(closing, placeholders));

  lines.push("", FOOTER);

  return { subject: subject(groupName), body: lines.join("\n") };
}
