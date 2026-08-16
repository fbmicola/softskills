import { describe, expect, it } from "vitest";
import { ACCENT_CHAIN_TOKENS } from "./accent-tokens";

describe("ACCENT_CHAIN_TOKENS", () => {
  it("maps every shadcn-compatibility token to var(--accent)", () => {
    expect(ACCENT_CHAIN_TOKENS["--primary"]).toBe("var(--accent)");
    expect(ACCENT_CHAIN_TOKENS["--ring"]).toBe("var(--accent)");
    expect(ACCENT_CHAIN_TOKENS["--sidebar-primary"]).toBe("var(--accent)");
    expect(ACCENT_CHAIN_TOKENS["--sidebar-ring"]).toBe("var(--accent)");
  });

  it("maps every foreground pair to var(--accent-foreground)", () => {
    expect(ACCENT_CHAIN_TOKENS["--primary-foreground"]).toBe("var(--accent-foreground)");
    expect(ACCENT_CHAIN_TOKENS["--sidebar-primary-foreground"]).toBe(
      "var(--accent-foreground)"
    );
  });

  it("re-derives the accent-tinted washes using color-mix against --accent", () => {
    expect(ACCENT_CHAIN_TOKENS["--row-alt"]).toBe(
      "color-mix(in oklch, var(--accent) 6%, transparent)"
    );
    expect(ACCENT_CHAIN_TOKENS["--sidebar-active-wash"]).toBe(
      "color-mix(in oklch, var(--accent-subtle) 30%, transparent)"
    );
  });

  it("exposes exactly the expected set of keys, so a dropped token fails loudly", () => {
    expect(Object.keys(ACCENT_CHAIN_TOKENS).sort()).toEqual(
      [
        "--primary",
        "--primary-foreground",
        "--ring",
        "--sidebar-primary",
        "--sidebar-primary-foreground",
        "--sidebar-ring",
        "--row-alt",
        "--sidebar-active-wash",
      ].sort()
    );
  });
});
