import { beforeEach, describe, expect, it, vi } from "vitest";
import * as usersService from "@/server/modules/users/users.service";
import type { User } from "@/server/modules/users/users.types";
import { ConflictError } from "@/server/shared/errors";
import { importUsers } from "./user-import.service";

vi.mock("@/server/modules/users/users.service");

function user(overrides: Partial<User> = {}): User {
  return {
    id: "u1",
    email: "existing@example.com",
    firstName: "Existing",
    lastName: "User",
    loginMethod: "local",
    passwordHash: "hash",
    isAdmin: false,
    codiDocent: null,
    ...overrides,
  };
}

const CSV_HEADER = "First Name,Last Name,Email Address,Password\n";

describe("importUsers", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(usersService.listUsers).mockResolvedValue([]);
    vi.mocked(usersService.createUser).mockImplementation(async (input) =>
      user({
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        loginMethod: input.loginMethod,
        isAdmin: input.isAdmin,
      }),
    );
  });

  it("creates a user per valid local row with a hashed password passed through", async () => {
    const csv = CSV_HEADER + "Aina,Roca,aina@example.com,secret123\n";
    const summary = await importUsers(csv, "local");

    expect(summary.created).toBe(1);
    expect(usersService.createUser).toHaveBeenCalledWith({
      email: "aina@example.com",
      firstName: "Aina",
      lastName: "Roca",
      loginMethod: "local",
      isAdmin: false,
      password: "secret123",
    });
  });

  it("creates a user per valid Google row without ever passing a password", async () => {
    const csv = CSV_HEADER + "Aina,Roca,aina@example.com,ignored-password\n";
    const summary = await importUsers(csv, "google");

    expect(summary.created).toBe(1);
    expect(usersService.createUser).toHaveBeenCalledWith({
      email: "aina@example.com",
      firstName: "Aina",
      lastName: "Roca",
      loginMethod: "google",
      isAdmin: false,
      password: undefined,
    });
  });

  it("dedupes two rows in the same file sharing a new email", async () => {
    const csv =
      CSV_HEADER +
      "Aina,Roca,aina@example.com,secret123\nAltra,Persona,aina@example.com,secret456\n";
    const summary = await importUsers(csv, "local");

    expect(summary.created).toBe(1);
    expect(usersService.createUser).toHaveBeenCalledTimes(1);
    expect(summary.skipped).toContainEqual({ reason: "duplicate-in-file", count: 1 });
  });

  it("skips a row whose email already exists in the database", async () => {
    vi.mocked(usersService.listUsers).mockResolvedValue([
      user({ email: "aina@example.com" }),
    ]);
    const csv = CSV_HEADER + "Aina,Roca,aina@example.com,secret123\n";
    const summary = await importUsers(csv, "local");

    expect(summary.created).toBe(0);
    expect(usersService.createUser).not.toHaveBeenCalled();
    expect(summary.skipped).toContainEqual({ reason: "duplicate-in-db", count: 1 });
  });

  it("skips a local-mode row with an empty password without calling createUser", async () => {
    const csv = CSV_HEADER + "Aina,Roca,aina@example.com,\n";
    const summary = await importUsers(csv, "local");

    expect(summary.created).toBe(0);
    expect(usersService.createUser).not.toHaveBeenCalled();
    expect(summary.skipped).toContainEqual({ reason: "missing-password", count: 1 });
  });

  it("catches a ConflictError from createUser as a duplicate-in-db safety net", async () => {
    vi.mocked(usersService.createUser).mockRejectedValue(
      new ConflictError("Ja existeix un usuari amb aquest email."),
    );
    const csv = CSV_HEADER + "Aina,Roca,aina@example.com,secret123\n";
    const summary = await importUsers(csv, "local");

    expect(summary.created).toBe(0);
    expect(summary.skipped).toContainEqual({ reason: "duplicate-in-db", count: 1 });
  });

  it("aggregates counts and the encoding warning across mixed rows", async () => {
    const csv =
      CSV_HEADER +
      "Aina,Roca,aina@example.com,secret123\n" + // created
      ",Sala,bru@example.com,secret456\n" + // missing-name
      "Carla,Puig,not-an-email,secret789\n"; // invalid-email
    const summary = await importUsers(csv, "local");

    expect(summary.created).toBe(1);
    expect(summary.skipped).toEqual(
      expect.arrayContaining([
        { reason: "missing-name", count: 1 },
        { reason: "invalid-email", count: 1 },
      ]),
    );
    expect(summary.encodingWarning).toBe(false);
  });
});
