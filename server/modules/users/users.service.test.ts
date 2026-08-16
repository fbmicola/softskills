import argon2 from "argon2";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as groupsRepository from "@/server/modules/groups/groups.repository";
import { ConflictError } from "@/server/shared/errors";
import * as repository from "./users.repository";
import {
  createUser,
  deleteUser,
  ensureBootstrapAdmin,
  getUserByEmail,
  setUserPassword,
  updateUser,
} from "./users.service";
import type { User } from "./users.types";

vi.mock("./users.repository");
vi.mock("@/server/modules/groups/groups.repository");

const GOOGLE_USER: User = {
  id: "user-1",
  email: "anna@insbaixcamp.cat",
  firstName: "Anna",
  lastName: "Puig",
  loginMethod: "google",
  passwordHash: null,
  isAdmin: false,
  codiDocent: null,
};

const LOCAL_USER: User = {
  id: "user-2",
  email: "local@insbaixcamp.cat",
  firstName: "Local",
  lastName: "User",
  loginMethod: "local",
  passwordHash: "existing-hash",
  isAdmin: false,
  codiDocent: null,
};

describe("ensureBootstrapAdmin", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("delegates to the repository with the validated input", async () => {
    vi.mocked(repository.upsertBootstrapAdmin).mockResolvedValue(undefined);

    await ensureBootstrapAdmin({
      email: "admin@insbaixcamp.cat",
      firstName: "Admin",
      lastName: "Administrador",
      passwordHash: "hash",
    });

    expect(repository.upsertBootstrapAdmin).toHaveBeenCalledWith({
      email: "admin@insbaixcamp.cat",
      firstName: "Admin",
      lastName: "Administrador",
      passwordHash: "hash",
    });
  });

  it("rejects an invalid email", async () => {
    await expect(
      ensureBootstrapAdmin({
        email: "not-an-email",
        firstName: "Admin",
        lastName: "Administrador",
        passwordHash: "hash",
      }),
    ).rejects.toThrow();

    expect(repository.upsertBootstrapAdmin).not.toHaveBeenCalled();
  });
});

describe("getUserByEmail", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns the user from the repository", async () => {
    vi.mocked(repository.findUserByEmail).mockResolvedValue({
      id: "user-1",
      email: "anna@insbaixcamp.cat",
      firstName: "Anna",
      lastName: "Puig",
      loginMethod: "google",
      passwordHash: null,
      isAdmin: false,
      codiDocent: null,
    });

    const user = await getUserByEmail("anna@insbaixcamp.cat");

    expect(user?.id).toBe("user-1");
  });

  it("returns null when the repository finds nothing", async () => {
    vi.mocked(repository.findUserByEmail).mockResolvedValue(null);

    const user = await getUserByEmail("ghost@insbaixcamp.cat");

    expect(user).toBeNull();
  });
});

describe("createUser", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("creates a local user with a hashed initial password", async () => {
    vi.mocked(repository.findUserByEmail).mockResolvedValue(null);
    vi.mocked(repository.createUser).mockResolvedValue(LOCAL_USER);

    await createUser({
      email: "local@insbaixcamp.cat",
      firstName: "Local",
      lastName: "User",
      loginMethod: "local",
      isAdmin: false,
      password: "a-strong-password",
    });

    const call = vi.mocked(repository.createUser).mock.calls[0][0];
    expect(call.passwordHash).not.toBe("a-strong-password");
    expect(await argon2.verify(call.passwordHash!, "a-strong-password")).toBe(true);
  });

  it("creates a google user with no password hash", async () => {
    vi.mocked(repository.findUserByEmail).mockResolvedValue(null);
    vi.mocked(repository.createUser).mockResolvedValue(GOOGLE_USER);

    await createUser({
      email: "anna@insbaixcamp.cat",
      firstName: "Anna",
      lastName: "Puig",
      loginMethod: "google",
      isAdmin: false,
    });

    const call = vi.mocked(repository.createUser).mock.calls[0][0];
    expect(call.passwordHash).toBeNull();
  });

  it("rejects creating a local user without a password", async () => {
    await expect(
      createUser({
        email: "local@insbaixcamp.cat",
        firstName: "Local",
        lastName: "User",
        loginMethod: "local",
        isAdmin: false,
      }),
    ).rejects.toThrow();

    expect(repository.createUser).not.toHaveBeenCalled();
  });

  it("rejects a duplicate email", async () => {
    vi.mocked(repository.findUserByEmail).mockResolvedValue(GOOGLE_USER);

    await expect(
      createUser({
        email: "anna@insbaixcamp.cat",
        firstName: "Anna",
        lastName: "Puig",
        loginMethod: "google",
        isAdmin: false,
      }),
    ).rejects.toThrow(ConflictError);
  });
});

describe("updateUser", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects editing a user's email to one that already belongs to another user", async () => {
    vi.mocked(repository.findUserById).mockResolvedValue(LOCAL_USER);
    vi.mocked(repository.findUserByEmail).mockResolvedValue(GOOGLE_USER);

    await expect(
      updateUser(LOCAL_USER.id, { email: "anna@insbaixcamp.cat" }),
    ).rejects.toThrow(ConflictError);

    expect(repository.updateUser).not.toHaveBeenCalled();
  });

  it("clears the password hash when switching a user from local to google", async () => {
    vi.mocked(repository.findUserById).mockResolvedValue(LOCAL_USER);
    vi.mocked(repository.updateUser).mockResolvedValue({ ...LOCAL_USER, loginMethod: "google" });

    await updateUser(LOCAL_USER.id, { loginMethod: "google" });

    expect(repository.clearPasswordHash).toHaveBeenCalledWith(LOCAL_USER.id);
  });

  it("rejects switching a user from google to local without a password", async () => {
    vi.mocked(repository.findUserById).mockResolvedValue(GOOGLE_USER);

    await expect(updateUser(GOOGLE_USER.id, { loginMethod: "local" })).rejects.toThrow(
      ConflictError,
    );

    expect(repository.updateUser).not.toHaveBeenCalled();
  });

  it("sets a hashed password when switching a user from google to local", async () => {
    vi.mocked(repository.findUserById).mockResolvedValue(GOOGLE_USER);
    vi.mocked(repository.updateUser).mockResolvedValue({ ...GOOGLE_USER, loginMethod: "local" });

    await updateUser(GOOGLE_USER.id, { loginMethod: "local", password: "a-strong-password" });

    const [, passwordHash] = vi.mocked(repository.setPasswordHash).mock.calls[0];
    expect(await argon2.verify(passwordHash, "a-strong-password")).toBe(true);
  });
});

describe("setUserPassword", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("hashes and stores a new password for a local user", async () => {
    vi.mocked(repository.findUserById).mockResolvedValue(LOCAL_USER);

    await setUserPassword(LOCAL_USER.id, { password: "a-new-password" });

    const [, passwordHash] = vi.mocked(repository.setPasswordHash).mock.calls[0];
    expect(await argon2.verify(passwordHash, "a-new-password")).toBe(true);
  });

  it("rejects setting a password for a google user", async () => {
    vi.mocked(repository.findUserById).mockResolvedValue(GOOGLE_USER);

    await expect(setUserPassword(GOOGLE_USER.id, { password: "a-new-password" })).rejects.toThrow(
      ConflictError,
    );

    expect(repository.setPasswordHash).not.toHaveBeenCalled();
  });
});

describe("deleteUser", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("deletes a user who is not the tutor of any group", async () => {
    vi.mocked(groupsRepository.isTutorOfAnyGroup).mockResolvedValue(false);
    vi.mocked(repository.deleteUser).mockResolvedValue(undefined);

    await deleteUser(LOCAL_USER.id);

    expect(repository.deleteUser).toHaveBeenCalledWith(LOCAL_USER.id);
  });

  it("blocks deleting a user who is the tutor of a group", async () => {
    vi.mocked(groupsRepository.isTutorOfAnyGroup).mockResolvedValue(true);

    await expect(deleteUser(LOCAL_USER.id)).rejects.toThrow(ConflictError);

    expect(repository.deleteUser).not.toHaveBeenCalled();
  });
});

describe("codi_docent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("stores a teacher code on create when it is free", async () => {
    vi.mocked(repository.findUserByEmail).mockResolvedValue(null);
    vi.mocked(repository.findUserByCodiDocent).mockResolvedValue(null);
    vi.mocked(repository.createUser).mockResolvedValue({ ...GOOGLE_USER, codiDocent: "T-42" });

    await createUser({
      email: "anna@insbaixcamp.cat",
      firstName: "Anna",
      lastName: "Puig",
      loginMethod: "google",
      isAdmin: false,
      codiDocent: "T-42",
    });

    const call = vi.mocked(repository.createUser).mock.calls[0][0];
    expect(call.codiDocent).toBe("T-42");
  });

  it("rejects a duplicate teacher code on create", async () => {
    vi.mocked(repository.findUserByEmail).mockResolvedValue(null);
    vi.mocked(repository.findUserByCodiDocent).mockResolvedValue({ ...LOCAL_USER, codiDocent: "T-42" });

    await expect(
      createUser({
        email: "new@insbaixcamp.cat",
        firstName: "New",
        lastName: "User",
        loginMethod: "google",
        isAdmin: false,
        codiDocent: "T-42",
      }),
    ).rejects.toThrow(ConflictError);

    expect(repository.createUser).not.toHaveBeenCalled();
  });

  it("allows creating users without a teacher code without checking uniqueness", async () => {
    vi.mocked(repository.findUserByEmail).mockResolvedValue(null);
    vi.mocked(repository.createUser).mockResolvedValue(GOOGLE_USER);

    await createUser({
      email: "anna@insbaixcamp.cat",
      firstName: "Anna",
      lastName: "Puig",
      loginMethod: "google",
      isAdmin: false,
    });

    expect(repository.findUserByCodiDocent).not.toHaveBeenCalled();
  });

  it("clears the teacher code on update when an explicit null is provided", async () => {
    vi.mocked(repository.findUserById).mockResolvedValue({ ...LOCAL_USER, codiDocent: "T-42" });
    vi.mocked(repository.updateUser).mockResolvedValue({ ...LOCAL_USER, codiDocent: null });

    await updateUser(LOCAL_USER.id, { codiDocent: null });

    const [, patch] = vi.mocked(repository.updateUser).mock.calls[0];
    expect(patch.codiDocentProvided).toBe(true);
    expect(patch.codiDocent).toBeNull();
  });

  it("rejects updating to a teacher code owned by another user", async () => {
    vi.mocked(repository.findUserById).mockResolvedValue(LOCAL_USER);
    vi.mocked(repository.findUserByCodiDocent).mockResolvedValue({ ...GOOGLE_USER, codiDocent: "T-42" });

    await expect(updateUser(LOCAL_USER.id, { codiDocent: "T-42" })).rejects.toThrow(ConflictError);

    expect(repository.updateUser).not.toHaveBeenCalled();
  });

  it("leaves the teacher code untouched when the field is omitted from an update", async () => {
    vi.mocked(repository.findUserById).mockResolvedValue({ ...LOCAL_USER, codiDocent: "T-42" });
    vi.mocked(repository.updateUser).mockResolvedValue({ ...LOCAL_USER, codiDocent: "T-42" });

    await updateUser(LOCAL_USER.id, { firstName: "Renamed" });

    const [, patch] = vi.mocked(repository.updateUser).mock.calls[0];
    expect(patch.codiDocentProvided).toBe(false);
  });
});
