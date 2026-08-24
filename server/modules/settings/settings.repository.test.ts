import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import { clearLogo, getLogo, getSettings, setLogo, updateSettings } from "./settings.repository";

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x11, 0x22]);

let originalValue: number;

beforeAll(async () => {
  originalValue = (await getSettings()).idleTimeoutMinutes;
});

afterAll(async () => {
  // Restore the singleton row to its pre-test value so other suites (and
  // manual runs) aren't left with a value this test happened to set.
  await updateSettings(originalValue);
  await clearLogo();
  await pool.end();
});

describe("settings.repository", () => {
  it("getSettings returns the singleton row's value", async () => {
    const settings = await getSettings();
    expect(typeof settings.idleTimeoutMinutes).toBe("number");
  });

  it("updateSettings changes the value and getSettings reflects it", async () => {
    const updated = await updateSettings(42);
    expect(updated.idleTimeoutMinutes).toBe(42);

    const fetched = await getSettings();
    expect(fetched.idleTimeoutMinutes).toBe(42);
  });

  it("getLogo returns null when no logo is configured", async () => {
    await clearLogo();
    expect(await getLogo()).toBeNull();
  });

  it("setLogo stores the bytes and mime, getLogo reflects it", async () => {
    await setLogo({ bytes: JPEG, mime: "image/jpeg" });

    const logo = await getLogo();
    expect(logo).toEqual({ bytes: JPEG, mime: "image/jpeg" });
  });

  it("clearLogo resets both columns to null", async () => {
    await setLogo({ bytes: JPEG, mime: "image/jpeg" });
    await clearLogo();

    expect(await getLogo()).toBeNull();
  });
});
