import { describe, expect, it } from "vitest";
import { sendFeedbackSchema } from "./feedback.schema";

const VALID_UUID = "11111111-1111-1111-1111-111111111111";

describe("sendFeedbackSchema", () => {
  it("accepts a payload with no overrides", () => {
    expect(sendFeedbackSchema.safeParse({}).success).toBe(true);
  });

  it("accepts a payload with valid overrides", () => {
    const result = sendFeedbackSchema.safeParse({
      overrides: [{ studentId: VALID_UUID, body: "Text personalitzat." }],
    });
    expect(result.success).toBe(true);
  });

  it("rejects a non-uuid studentId", () => {
    const result = sendFeedbackSchema.safeParse({
      overrides: [{ studentId: "not-a-uuid", body: "Text" }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an empty body", () => {
    const result = sendFeedbackSchema.safeParse({
      overrides: [{ studentId: VALID_UUID, body: "" }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a body over the length limit", () => {
    const result = sendFeedbackSchema.safeParse({
      overrides: [{ studentId: VALID_UUID, body: "a".repeat(10001) }],
    });
    expect(result.success).toBe(false);
  });

  it("accepts a body right at the length limit", () => {
    const result = sendFeedbackSchema.safeParse({
      overrides: [{ studentId: VALID_UUID, body: "a".repeat(10000) }],
    });
    expect(result.success).toBe(true);
  });
});
