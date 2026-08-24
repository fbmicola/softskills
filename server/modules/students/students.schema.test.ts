import { describe, expect, it } from "vitest";
import { bulkDeleteStudentsSchema, moveStudentsSchema } from "./students.schema";

const VALID_UUID_A = "11111111-1111-1111-1111-111111111111";
const VALID_UUID_B = "22222222-2222-2222-2222-222222222222";
const VALID_UUID_DEST = "33333333-3333-3333-3333-333333333333";

describe("moveStudentsSchema", () => {
  it("accepts a valid payload", () => {
    const result = moveStudentsSchema.safeParse({
      studentIds: [VALID_UUID_A, VALID_UUID_B],
      destinationGroupId: VALID_UUID_DEST,
    });
    expect(result.success).toBe(true);
  });

  it("rejects an empty studentIds array", () => {
    const result = moveStudentsSchema.safeParse({
      studentIds: [],
      destinationGroupId: VALID_UUID_DEST,
    });
    expect(result.success).toBe(false);
  });

  it("rejects a non-uuid destinationGroupId", () => {
    const result = moveStudentsSchema.safeParse({
      studentIds: [VALID_UUID_A],
      destinationGroupId: "not-a-uuid",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a non-uuid studentId", () => {
    const result = moveStudentsSchema.safeParse({
      studentIds: ["not-a-uuid"],
      destinationGroupId: VALID_UUID_DEST,
    });
    expect(result.success).toBe(false);
  });
});

describe("bulkDeleteStudentsSchema", () => {
  it("accepts a valid payload", () => {
    const result = bulkDeleteStudentsSchema.safeParse({
      studentIds: [VALID_UUID_A, VALID_UUID_B],
    });
    expect(result.success).toBe(true);
  });

  it("rejects an empty studentIds array", () => {
    const result = bulkDeleteStudentsSchema.safeParse({ studentIds: [] });
    expect(result.success).toBe(false);
  });

  it("rejects a non-uuid studentId", () => {
    const result = bulkDeleteStudentsSchema.safeParse({ studentIds: ["not-a-uuid"] });
    expect(result.success).toBe(false);
  });
});
