import { describe, expect, it } from "vitest";
import type { MatrixColumn, MatrixRow } from "@/server/modules/grades/grades.types";
import { buildFeedbackEmail } from "./feedback.template";

const COLUMNS: MatrixColumn[] = [
  { groupCompetencyId: "a", name: "Comunicació", weight: 60 },
  { groupCompetencyId: "b", name: "Autonomia", weight: 40 },
];

const ROW: MatrixRow = {
  studentId: "s1",
  firstName: "Aina",
  lastName: "Roca",
  grades: { a: 8, b: 6.5 },
  final: { raw: 7.4, rounded: 7 },
};

describe("buildFeedbackEmail", () => {
  it("includes every competency with its score", () => {
    const email = buildFeedbackEmail({ firstName: "Aina", lastName: "Roca" }, "2n A", COLUMNS, ROW);
    expect(email.body).toContain("Comunicació: 8");
    expect(email.body).toContain("Autonomia: 6.5");
  });

  it("includes the rounded final score", () => {
    const email = buildFeedbackEmail({ firstName: "Aina", lastName: "Roca" }, "2n A", COLUMNS, ROW);
    expect(email.body).toContain("Nota final: 7");
    expect(email.body).not.toContain("7.4");
  });

  it("includes a fixed non-reply footer", () => {
    const email = buildFeedbackEmail({ firstName: "Aina", lastName: "Roca" }, "2n A", COLUMNS, ROW);
    expect(email.body).toMatch(/no responguis/i);
    expect(email.body).toMatch(/tutor/i);
  });

  it("addresses the student by first name and mentions the group", () => {
    const email = buildFeedbackEmail({ firstName: "Aina", lastName: "Roca" }, "2n A", COLUMNS, ROW);
    expect(email.body).toContain("Hola Aina,");
    expect(email.subject).toContain("2n A");
  });

  it("omits an ungraded competency's line rather than inventing a score", () => {
    const incomplete: MatrixRow = { ...ROW, grades: { a: 8 }, final: null };
    const email = buildFeedbackEmail({ firstName: "Aina", lastName: "Roca" }, "2n A", COLUMNS, incomplete);
    expect(email.body).toContain("Comunicació: 8");
    expect(email.body).not.toContain("Autonomia:");
    expect(email.body).not.toContain("Nota final:");
  });

  it("produces the exact default body when no template is given", () => {
    const withoutTemplate = buildFeedbackEmail(
      { firstName: "Aina", lastName: "Roca" },
      "2n A",
      COLUMNS,
      ROW,
    );
    const withNullTemplate = buildFeedbackEmail(
      { firstName: "Aina", lastName: "Roca" },
      "2n A",
      COLUMNS,
      ROW,
      { salutation: null, intro: null, closing: null },
    );
    expect(withNullTemplate.body).toBe(withoutTemplate.body);
  });

  it("uses the tutor's custom salutation and intro, with placeholders substituted", () => {
    const email = buildFeedbackEmail({ firstName: "Aina", lastName: "Roca" }, "2n A", COLUMNS, ROW, {
      salutation: "Ei {nom}!",
      intro: "Resum de {grup} per a tu:",
      closing: null,
    });
    expect(email.body).toContain("Ei Aina!");
    expect(email.body).toContain("Resum de 2n A per a tu:");
    expect(email.body).not.toContain("Hola Aina,");
  });

  it("falls back to the default for an unset slot while using a custom one for another", () => {
    const email = buildFeedbackEmail({ firstName: "Aina", lastName: "Roca" }, "2n A", COLUMNS, ROW, {
      salutation: "Ei {nom}!",
      intro: null,
      closing: null,
    });
    expect(email.body).toContain("Ei Aina!");
    expect(email.body).toContain("Aquest és el resum de les teves capacitats clau al grup 2n A:");
  });

  it("includes an optional closing when set, with placeholders substituted", () => {
    const email = buildFeedbackEmail({ firstName: "Aina", lastName: "Roca" }, "2n A", COLUMNS, ROW, {
      salutation: null,
      intro: null,
      closing: "Fins aviat, {nom}!",
    });
    expect(email.body).toContain("Fins aviat, Aina!");
  });

  it("adds nothing extra when closing is unset", () => {
    const withClosing = buildFeedbackEmail(
      { firstName: "Aina", lastName: "Roca" },
      "2n A",
      COLUMNS,
      ROW,
      { salutation: null, intro: null, closing: "Fins aviat!" },
    );
    const withoutClosing = buildFeedbackEmail(
      { firstName: "Aina", lastName: "Roca" },
      "2n A",
      COLUMNS,
      ROW,
      { salutation: null, intro: null, closing: null },
    );
    expect(withClosing.body.length).toBeGreaterThan(withoutClosing.body.length);
    expect(withoutClosing.body).not.toContain("Fins aviat");
  });

  it("keeps the fixed blocks intact regardless of the template", () => {
    const email = buildFeedbackEmail({ firstName: "Aina", lastName: "Roca" }, "2n A", COLUMNS, ROW, {
      salutation: "Ei {nom}!",
      intro: "Intro personalitzada.",
      closing: "Adéu!",
    });
    expect(email.body).toContain("Comunicació: 8");
    expect(email.body).toContain("Autonomia: 6.5");
    expect(email.body).toContain("Nota final: 7");
    expect(email.body).toMatch(/no responguis/i);
  });

  it("treats a blank/whitespace-only slot as unset", () => {
    const email = buildFeedbackEmail({ firstName: "Aina", lastName: "Roca" }, "2n A", COLUMNS, ROW, {
      salutation: "   ",
      intro: null,
      closing: null,
    });
    expect(email.body).toContain("Hola Aina,");
  });
});
