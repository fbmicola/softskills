import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ValidationError } from "@/server/shared/errors";
import type * as SettingsRepository from "./settings.repository";
import type * as SettingsService from "./settings.service";
import { validateLogo } from "./settings.service";

vi.mock("./settings.repository");

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x11, 0x22]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

describe("validateLogo", () => {
  it("accepts a JPEG by its magic bytes and returns image/jpeg", () => {
    expect(validateLogo(JPEG)).toEqual({ bytes: JPEG, mime: "image/jpeg" });
  });

  it("accepts a PNG by its magic bytes and returns image/png", () => {
    expect(validateLogo(PNG)).toEqual({ bytes: PNG, mime: "image/png" });
  });

  it("rejects a file whose content is not JPEG or PNG", () => {
    const gif = Buffer.from("GIF89a", "ascii");
    expect(() => validateLogo(gif)).toThrow(ValidationError);
  });

  it("rejects a file over 500 KB, even if it's a valid JPEG", () => {
    const tooBig = Buffer.concat([JPEG, Buffer.alloc(500 * 1024)]);
    expect(() => validateLogo(tooBig)).toThrow(ValidationError);
  });

  it("accepts a JPEG right at the 500 KB boundary", () => {
    const atLimit = Buffer.concat([JPEG, Buffer.alloc(500 * 1024 - JPEG.length)]);
    expect(() => validateLogo(atLimit)).not.toThrow();
  });
});

// The service's cache is module-level state, so each test resets modules
// and re-imports fresh — otherwise cache state would leak between tests.
async function freshModules() {
  vi.resetModules();
  const repository = await import("./settings.repository");
  const service = await import("./settings.service");
  return { repository, service };
}

describe("settings.service", () => {
  let repository: typeof SettingsRepository;
  let service: typeof SettingsService;

  beforeEach(async () => {
    vi.useFakeTimers();
    ({ repository, service } = await freshModules());
    vi.mocked(repository.getSettings).mockClear();
    vi.mocked(repository.updateSettings).mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("getIdleTimeoutMinutes queries once and serves the cached value within the TTL", async () => {
    vi.mocked(repository.getSettings).mockResolvedValue({ idleTimeoutMinutes: 5 });

    const first = await service.getIdleTimeoutMinutes();
    const second = await service.getIdleTimeoutMinutes();

    expect(first).toBe(5);
    expect(second).toBe(5);
    expect(repository.getSettings).toHaveBeenCalledTimes(1);
  });

  it("re-queries after the cache TTL expires", async () => {
    vi.mocked(repository.getSettings).mockResolvedValue({ idleTimeoutMinutes: 5 });

    await service.getIdleTimeoutMinutes();
    vi.advanceTimersByTime(30_001);
    await service.getIdleTimeoutMinutes();

    expect(repository.getSettings).toHaveBeenCalledTimes(2);
  });

  it("updateIdleTimeoutMinutes invalidates the cache so the next read re-queries", async () => {
    vi.mocked(repository.getSettings).mockResolvedValue({ idleTimeoutMinutes: 5 });
    vi.mocked(repository.updateSettings).mockResolvedValue({ idleTimeoutMinutes: 10 });

    await service.getIdleTimeoutMinutes(); // populates the cache with 5
    await service.updateIdleTimeoutMinutes({ idleTimeoutMinutes: 10 });

    vi.mocked(repository.getSettings).mockResolvedValue({ idleTimeoutMinutes: 10 });
    const value = await service.getIdleTimeoutMinutes();

    expect(value).toBe(10);
    expect(repository.getSettings).toHaveBeenCalledTimes(2);
  });
});
