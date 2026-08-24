import { describe, expect, it } from "vitest";
import { updateSettingsSchema } from "./settings.schema";

describe("updateSettingsSchema", () => {
  it("accepts the minimum, a mid-range, and the maximum value", () => {
    expect(updateSettingsSchema.safeParse({ idleTimeoutMinutes: 1 }).success).toBe(true);
    expect(updateSettingsSchema.safeParse({ idleTimeoutMinutes: 60 }).success).toBe(true);
    expect(updateSettingsSchema.safeParse({ idleTimeoutMinutes: 120 }).success).toBe(true);
  });

  it("rejects a value below the minimum", () => {
    expect(updateSettingsSchema.safeParse({ idleTimeoutMinutes: 0 }).success).toBe(false);
  });

  it("rejects a value above the maximum", () => {
    expect(updateSettingsSchema.safeParse({ idleTimeoutMinutes: 121 }).success).toBe(false);
  });

  it("rejects a non-integer value", () => {
    expect(updateSettingsSchema.safeParse({ idleTimeoutMinutes: 5.5 }).success).toBe(false);
  });
});
