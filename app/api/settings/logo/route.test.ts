import { describe, expect, it, vi } from "vitest";

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x11, 0x22]);

const { getServerSessionMock } = vi.hoisted(() => ({ getServerSessionMock: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession: getServerSessionMock }));
vi.mock("@/server/modules/auth/next-auth.config", () => ({ authOptions: {} }));

const {
  getInstituteLogoMock,
  setInstituteLogoMock,
  clearInstituteLogoMock,
} = vi.hoisted(() => ({
  getInstituteLogoMock: vi.fn(),
  setInstituteLogoMock: vi.fn(),
  clearInstituteLogoMock: vi.fn(),
}));
vi.mock("@/server/modules/settings/settings.service", () => ({
  getInstituteLogo: getInstituteLogoMock,
  setInstituteLogo: setInstituteLogoMock,
  clearInstituteLogo: clearInstituteLogoMock,
}));

// Import after the mocks are registered (route.ts pulls in the mocked modules).
const { GET, POST, DELETE } = await import("./route");

function adminSession() {
  return { user: { userId: "admin-1", isAdmin: true } };
}
function memberSession() {
  return { user: { userId: "user-1", isAdmin: false } };
}

describe("GET /api/settings/logo", () => {
  it("returns the logo without any session lookup", async () => {
    getInstituteLogoMock.mockResolvedValue({ bytes: JPEG, mime: "image/jpeg" });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(getServerSessionMock).not.toHaveBeenCalled();
  });

  it("returns 404 when no logo is configured", async () => {
    getInstituteLogoMock.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(404);
  });
});

describe("POST /api/settings/logo", () => {
  it("rejects a non-admin session", async () => {
    getServerSessionMock.mockResolvedValue(memberSession());

    const form = new FormData();
    form.set("logo", new File([JPEG], "logo.jpg", { type: "image/jpeg" }));
    const response = await POST(new Request("http://localhost/api/settings/logo", {
      method: "POST",
      body: form,
    }));

    expect(response.status).toBe(403);
    expect(setInstituteLogoMock).not.toHaveBeenCalled();
  });

  it("rejects a missing file for an admin session", async () => {
    getServerSessionMock.mockResolvedValue(adminSession());

    const form = new FormData();
    const response = await POST(new Request("http://localhost/api/settings/logo", {
      method: "POST",
      body: form,
    }));

    expect(response.status).toBe(400);
  });

  it("accepts a valid file for an admin session", async () => {
    getServerSessionMock.mockResolvedValue(adminSession());
    setInstituteLogoMock.mockResolvedValue(undefined);

    const form = new FormData();
    form.set("logo", new File([JPEG], "logo.jpg", { type: "image/jpeg" }));
    const response = await POST(new Request("http://localhost/api/settings/logo", {
      method: "POST",
      body: form,
    }));

    expect(response.status).toBe(204);
    expect(setInstituteLogoMock).toHaveBeenCalledWith(expect.any(Buffer));
  });
});

describe("DELETE /api/settings/logo", () => {
  it("rejects a non-admin session", async () => {
    getServerSessionMock.mockResolvedValue(memberSession());

    const response = await DELETE();

    expect(response.status).toBe(403);
    expect(clearInstituteLogoMock).not.toHaveBeenCalled();
  });

  it("clears the logo for an admin session", async () => {
    getServerSessionMock.mockResolvedValue(adminSession());
    clearInstituteLogoMock.mockResolvedValue(undefined);

    const response = await DELETE();

    expect(response.status).toBe(204);
    expect(clearInstituteLogoMock).toHaveBeenCalled();
  });
});
