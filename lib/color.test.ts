import { describe, expect, it } from "vitest";
import { deriveAccentTint } from "./color";

describe("deriveAccentTint", () => {
  it("lightens the base colour for a positive step", () => {
    const base = deriveAccentTint("#1d9e75", 0);
    const lighter = deriveAccentTint("#1d9e75", 40);

    const baseLightness = Number(base.match(/(\d+\.\d)%\)/)?.[1]);
    const lighterLightness = Number(lighter.match(/(\d+\.\d)%\)/)?.[1]);

    expect(lighterLightness).toBeGreaterThan(baseLightness);
  });

  it("darkens the base colour for a negative step", () => {
    const base = deriveAccentTint("#1d9e75", 0);
    const darker = deriveAccentTint("#1d9e75", -10);

    const baseLightness = Number(base.match(/(\d+\.\d)%\)/)?.[1]);
    const darkerLightness = Number(darker.match(/(\d+\.\d)%\)/)?.[1]);

    expect(darkerLightness).toBeLessThan(baseLightness);
  });

  it("clamps lightness to the 0-100 range", () => {
    const result = deriveAccentTint("#1d9e75", 1000);
    const lightness = Number(result.match(/(\d+\.\d)%\)/)?.[1]);

    expect(lightness).toBeLessThanOrEqual(100);
  });
});
