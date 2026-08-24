import { describe, expect, it } from "vitest";
import { userPreferencesUpdateSchema } from "./user-preferences.schema";

describe("userPreferencesUpdateSchema — feedback template fields", () => {
  it("accepts a valid template with {nom}/{grup}", () => {
    const result = userPreferencesUpdateSchema.safeParse({
      feedbackSalutation: "Hola {nom}!",
      feedbackIntro: "Aquest és el resum de {grup}.",
    });
    expect(result.success).toBe(true);
  });

  it("accepts null (reset to default)", () => {
    const result = userPreferencesUpdateSchema.safeParse({ feedbackClosing: null });
    expect(result.success).toBe(true);
  });

  it("rejects an unknown placeholder", () => {
    const result = userPreferencesUpdateSchema.safeParse({
      feedbackSalutation: "Hola {nombre}!",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a field over the length limit", () => {
    const result = userPreferencesUpdateSchema.safeParse({
      feedbackIntro: "a".repeat(501),
    });
    expect(result.success).toBe(false);
  });

  it("accepts a field right at the length limit", () => {
    const result = userPreferencesUpdateSchema.safeParse({
      feedbackIntro: "a".repeat(500),
    });
    expect(result.success).toBe(true);
  });

  it("distinguishes an omitted field from an explicitly null one", () => {
    const omitted = userPreferencesUpdateSchema.safeParse({ density: "compact" });
    const nulled = userPreferencesUpdateSchema.safeParse({ feedbackIntro: null });

    expect(omitted.success && "feedbackIntro" in omitted.data).toBe(false);
    expect(nulled.success && nulled.data.feedbackIntro === null).toBe(true);
  });
});
