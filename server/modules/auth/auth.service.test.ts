import argon2 from "argon2";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as usersService from "@/server/modules/users/users.service";
import { authorizeGoogleSignIn, verifyLocalCredentials } from "./auth.service";

vi.mock("@/server/modules/users/users.service");

describe("verifyLocalCredentials", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns the user when the password matches the stored hash", async () => {
    const passwordHash = await argon2.hash("correct-password");
    vi.mocked(usersService.getUserByEmail).mockResolvedValue({
      id: "user-1",
      email: "admin@insbaixcamp.cat",
      firstName: "Admin",
      lastName: "Administrador",
      loginMethod: "local",
      passwordHash,
      isAdmin: true,
      codiDocent: null,
    });

    const result = await verifyLocalCredentials("admin@insbaixcamp.cat", "correct-password");

    expect(result?.id).toBe("user-1");
  });

  it("returns the user for a non-admin local user too", async () => {
    const passwordHash = await argon2.hash("correct-password");
    vi.mocked(usersService.getUserByEmail).mockResolvedValue({
      id: "user-2",
      email: "someone@insbaixcamp.cat",
      firstName: "Someone",
      lastName: "Else",
      loginMethod: "local",
      passwordHash,
      isAdmin: false,
      codiDocent: null,
    });

    const result = await verifyLocalCredentials("someone@insbaixcamp.cat", "correct-password");

    expect(result?.id).toBe("user-2");
  });

  it("returns null when the password does not match", async () => {
    const passwordHash = await argon2.hash("correct-password");
    vi.mocked(usersService.getUserByEmail).mockResolvedValue({
      id: "user-1",
      email: "admin@insbaixcamp.cat",
      firstName: "Admin",
      lastName: "Administrador",
      loginMethod: "local",
      passwordHash,
      isAdmin: true,
      codiDocent: null,
    });

    const result = await verifyLocalCredentials("admin@insbaixcamp.cat", "wrong-password");

    expect(result).toBeNull();
  });

  it("returns null when no user exists for the email", async () => {
    vi.mocked(usersService.getUserByEmail).mockResolvedValue(null);

    const result = await verifyLocalCredentials("nobody@insbaixcamp.cat", "anything");

    expect(result).toBeNull();
  });

  it("returns null when the matched user's login method is google", async () => {
    vi.mocked(usersService.getUserByEmail).mockResolvedValue({
      id: "user-3",
      email: "anna@insbaixcamp.cat",
      firstName: "Anna",
      lastName: "Puig",
      loginMethod: "google",
      passwordHash: null,
      isAdmin: false,
      codiDocent: null,
    });

    const result = await verifyLocalCredentials("anna@insbaixcamp.cat", "anything");

    expect(result).toBeNull();
  });
});

describe("authorizeGoogleSignIn", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns the user when a matching google-login row exists, regardless of email domain", async () => {
    vi.mocked(usersService.getUserByEmail).mockResolvedValue({
      id: "user-1",
      email: "anna@insbaixcamp.cat",
      firstName: "Anna",
      lastName: "Puig",
      loginMethod: "google",
      passwordHash: null,
      isAdmin: false,
      codiDocent: null,
    });

    const result = await authorizeGoogleSignIn("anna@insbaixcamp.cat");

    expect(result?.id).toBe("user-1");
  });

  it("returns the user for a non-organizational email with a matching row", async () => {
    vi.mocked(usersService.getUserByEmail).mockResolvedValue({
      id: "user-2",
      email: "fborrell@gmail.com",
      firstName: "Ferran",
      lastName: "Borrell",
      loginMethod: "google",
      passwordHash: null,
      isAdmin: false,
      codiDocent: null,
    });

    const result = await authorizeGoogleSignIn("fborrell@gmail.com");

    expect(result?.id).toBe("user-2");
  });

  it("denies when no user row exists for the email", async () => {
    vi.mocked(usersService.getUserByEmail).mockResolvedValue(null);

    const result = await authorizeGoogleSignIn("ghost@insbaixcamp.cat");

    expect(result).toBeNull();
  });

  it("denies when the matching row's login method is local", async () => {
    vi.mocked(usersService.getUserByEmail).mockResolvedValue({
      id: "user-3",
      email: "admin@insbaixcamp.cat",
      firstName: "Admin",
      lastName: "Administrador",
      loginMethod: "local",
      passwordHash: "hash",
      isAdmin: true,
      codiDocent: null,
    });

    const result = await authorizeGoogleSignIn("admin@insbaixcamp.cat");

    expect(result).toBeNull();
  });
});
