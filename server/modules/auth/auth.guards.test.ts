import { beforeEach, describe, expect, it, vi } from "vitest";
import * as groupsRepository from "@/server/modules/groups/groups.repository";
import { ForbiddenError, UnauthorizedError } from "@/server/shared/errors";
import { requireAdmin, requireGroupRead, requireGroupWrite } from "./auth.guards";

vi.mock("@/server/modules/groups/groups.repository");

describe("requireAdmin", () => {
  it("allows a session with isAdmin true", () => {
    const session = requireAdmin({ userId: "user-1", isAdmin: true });
    expect(session.userId).toBe("user-1");
  });

  it("denies a missing session", () => {
    expect(() => requireAdmin(null)).toThrow(UnauthorizedError);
  });

  it("denies a session with isAdmin false", () => {
    expect(() => requireAdmin({ userId: "user-1", isAdmin: false })).toThrow(ForbiddenError);
  });
});

describe("requireGroupWrite", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("allows an admin session regardless of tutor status", async () => {
    vi.mocked(groupsRepository.isGroupTutor).mockResolvedValue(false);

    const session = await requireGroupWrite({ userId: "admin-1", isAdmin: true }, "group-1");

    expect(session.userId).toBe("admin-1");
    expect(groupsRepository.isGroupTutor).not.toHaveBeenCalled();
  });

  it("allows the group's tutor", async () => {
    vi.mocked(groupsRepository.isGroupTutor).mockResolvedValue(true);

    const session = await requireGroupWrite({ userId: "tutor-1", isAdmin: false }, "group-1");

    expect(session.userId).toBe("tutor-1");
  });

  it("denies a non-admin, non-tutor session", async () => {
    vi.mocked(groupsRepository.isGroupTutor).mockResolvedValue(false);

    await expect(
      requireGroupWrite({ userId: "outsider-1", isAdmin: false }, "group-1"),
    ).rejects.toThrow(ForbiddenError);
  });

  it("denies a missing session", async () => {
    await expect(requireGroupWrite(null, "group-1")).rejects.toThrow(UnauthorizedError);
  });
});

describe("requireGroupRead", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("allows an admin session", async () => {
    const session = await requireGroupRead({ userId: "admin-1", isAdmin: true }, "group-1");
    expect(session.userId).toBe("admin-1");
  });

  it("allows the group's tutor", async () => {
    vi.mocked(groupsRepository.isGroupTutor).mockResolvedValue(true);

    const session = await requireGroupRead({ userId: "tutor-1", isAdmin: false }, "group-1");

    expect(session.userId).toBe("tutor-1");
  });

  it("allows the group's observer", async () => {
    vi.mocked(groupsRepository.isGroupTutor).mockResolvedValue(false);
    vi.mocked(groupsRepository.isGroupObserver).mockResolvedValue(true);

    const session = await requireGroupRead({ userId: "observer-1", isAdmin: false }, "group-1");

    expect(session.userId).toBe("observer-1");
  });

  it("denies an unrelated session", async () => {
    vi.mocked(groupsRepository.isGroupTutor).mockResolvedValue(false);
    vi.mocked(groupsRepository.isGroupObserver).mockResolvedValue(false);

    await expect(
      requireGroupRead({ userId: "outsider-1", isAdmin: false }, "group-1"),
    ).rejects.toThrow(ForbiddenError);
  });

  it("denies a missing session", async () => {
    await expect(requireGroupRead(null, "group-1")).rejects.toThrow(UnauthorizedError);
  });
});
