import { beforeEach, describe, expect, it, vi } from "vitest";
import * as repository from "./user-preferences.repository";
import { getOrCreatePreferences, updateOwnPreferences } from "./user-preferences.service";

vi.mock("./user-preferences.repository");

const PREFS = {
  userId: "user-1",
  accentColor: "#1D9E75",
  density: "comfortable" as const,
  sidebarCollapsed: false,
};

describe("getOrCreatePreferences", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns existing preferences without creating defaults", async () => {
    vi.mocked(repository.findPreferencesByUserId).mockResolvedValue(PREFS);

    const result = await getOrCreatePreferences("user-1");

    expect(result).toEqual(PREFS);
    expect(repository.createDefaultPreferences).not.toHaveBeenCalled();
  });

  it("creates default preferences when none exist", async () => {
    vi.mocked(repository.findPreferencesByUserId).mockResolvedValue(null);
    vi.mocked(repository.createDefaultPreferences).mockResolvedValue(PREFS);

    const result = await getOrCreatePreferences("user-1");

    expect(result).toEqual(PREFS);
    expect(repository.createDefaultPreferences).toHaveBeenCalledWith("user-1");
  });
});

describe("updateOwnPreferences", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("ensures a preferences row exists before updating", async () => {
    vi.mocked(repository.findPreferencesByUserId).mockResolvedValue(PREFS);
    vi.mocked(repository.updatePreferences).mockResolvedValue({
      ...PREFS,
      density: "compact",
    });

    const result = await updateOwnPreferences("user-1", { density: "compact" });

    expect(result.density).toBe("compact");
    expect(repository.updatePreferences).toHaveBeenCalledWith("user-1", { density: "compact" });
  });
});
