import { describe, expect, it } from "vitest";
import { UnauthorizedError } from "@/server/shared/errors";
import { requireSelf } from "./user-preferences.guards";

describe("requireSelf", () => {
  it("returns the userId for a valid session", () => {
    const userId = requireSelf({ userId: "user-1", isAdmin: false });
    expect(userId).toBe("user-1");
  });

  it("returns the userId for an admin session too", () => {
    const userId = requireSelf({ userId: "admin-1", isAdmin: true });
    expect(userId).toBe("admin-1");
  });

  it("denies a missing session", () => {
    expect(() => requireSelf(null)).toThrow(UnauthorizedError);
  });
});
