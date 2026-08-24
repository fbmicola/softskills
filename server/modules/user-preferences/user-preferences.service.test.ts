import { beforeEach, describe, expect, it, vi } from "vitest";
import * as repository from "./user-preferences.repository";
import { getOrCreatePreferences, updateOwnPreferences } from "./user-preferences.service";

vi.mock("./user-preferences.repository");

const PREFS = {
  userId: "user-1",
  accentColor: "#1D9E75",
  density: "comfortable" as const,
  sidebarCollapsed: false,
  feedbackSalutation: null,
  feedbackIntro: null,
  feedbackClosing: null,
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

  it("ensures a preferences row exists, updates, and returns the final state", async () => {
    vi.mocked(repository.findPreferencesByUserId)
      .mockResolvedValueOnce(PREFS) // getOrCreatePreferences
      .mockResolvedValueOnce({ ...PREFS, density: "compact" }); // final read
    vi.mocked(repository.updatePreferences).mockResolvedValue({ ...PREFS, density: "compact" });

    const result = await updateOwnPreferences("user-1", { density: "compact" });

    expect(result.density).toBe("compact");
    expect(repository.updatePreferences).toHaveBeenCalledWith("user-1", { density: "compact" });
    expect(repository.updateFeedbackTemplate).not.toHaveBeenCalled();
  });

  it("routes feedback template fields to updateFeedbackTemplate, not updatePreferences", async () => {
    vi.mocked(repository.findPreferencesByUserId)
      .mockResolvedValueOnce(PREFS)
      .mockResolvedValueOnce({ ...PREFS, feedbackSalutation: "Hola {nom}!" });
    vi.mocked(repository.updateFeedbackTemplate).mockResolvedValue({
      ...PREFS,
      feedbackSalutation: "Hola {nom}!",
    });

    const result = await updateOwnPreferences("user-1", { feedbackSalutation: "Hola {nom}!" });

    expect(result.feedbackSalutation).toBe("Hola {nom}!");
    expect(repository.updateFeedbackTemplate).toHaveBeenCalledWith("user-1", {
      feedbackSalutation: "Hola {nom}!",
    });
    expect(repository.updatePreferences).not.toHaveBeenCalled();
  });

  it("calls both update paths when a request touches fields from each group", async () => {
    vi.mocked(repository.findPreferencesByUserId)
      .mockResolvedValueOnce(PREFS)
      .mockResolvedValueOnce({ ...PREFS, density: "compact", feedbackIntro: "Nova intro." });
    vi.mocked(repository.updatePreferences).mockResolvedValue({ ...PREFS, density: "compact" });
    vi.mocked(repository.updateFeedbackTemplate).mockResolvedValue({
      ...PREFS,
      feedbackIntro: "Nova intro.",
    });

    await updateOwnPreferences("user-1", { density: "compact", feedbackIntro: "Nova intro." });

    expect(repository.updatePreferences).toHaveBeenCalledWith("user-1", { density: "compact" });
    expect(repository.updateFeedbackTemplate).toHaveBeenCalledWith("user-1", {
      feedbackIntro: "Nova intro.",
    });
  });

  it("passes an explicit null through to updateFeedbackTemplate (reset to default)", async () => {
    vi.mocked(repository.findPreferencesByUserId)
      .mockResolvedValueOnce(PREFS)
      .mockResolvedValueOnce(PREFS);
    vi.mocked(repository.updateFeedbackTemplate).mockResolvedValue(PREFS);

    await updateOwnPreferences("user-1", { feedbackClosing: null });

    expect(repository.updateFeedbackTemplate).toHaveBeenCalledWith("user-1", {
      feedbackClosing: null,
    });
  });
});
