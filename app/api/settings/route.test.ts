import { describe, expect, it, vi } from "vitest";

const { getServerSessionMock } = vi.hoisted(() => ({ getServerSessionMock: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: getServerSessionMock }));
vi.mock("@/server/modules/auth/next-auth.config", () => ({ authOptions: {} }));

const { getIdleTimeoutMinutesMock, updateIdleTimeoutMinutesMock } = vi.hoisted(() => ({
  getIdleTimeoutMinutesMock: vi.fn(),
  updateIdleTimeoutMinutesMock: vi.fn(),
}));
vi.mock("@/server/modules/settings/settings.service", () => ({
  getIdleTimeoutMinutes: getIdleTimeoutMinutesMock,
  updateIdleTimeoutMinutes: updateIdleTimeoutMinutesMock,
}));

const { GET, PATCH } = await import("./route");

// Regression check for login-branding: the logo GET is meant to be the
// *only* unauthenticated read in this capability — every other setting must
// keep requiring a session, unaffected by that change.
describe("GET /api/settings (idle timeout)", () => {
  it("still requires a session", async () => {
    getServerSessionMock.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(401);
    expect(getIdleTimeoutMinutesMock).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/settings (idle timeout)", () => {
  it("still requires an admin session", async () => {
    getServerSessionMock.mockResolvedValue({ user: { userId: "user-1", isAdmin: false } });

    const response = await PATCH(
      new Request("http://localhost/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idleTimeoutMinutes: 10 }),
      }),
    );

    expect(response.status).toBe(403);
    expect(updateIdleTimeoutMinutesMock).not.toHaveBeenCalled();
  });
});
