"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { deriveAccentTint } from "@/lib/color";
import { ACCENT_CHAIN_TOKENS } from "@/lib/theme/accent-tokens";
import type { Density } from "@/server/modules/user-preferences/user-preferences.types";

interface SettingsFormProps {
  initialAccentColor: string;
  initialDensity: Density;
}

function applyAccentColor(accentColor: string) {
  const root = document.getElementById("app-shell-root");
  if (!root) return;

  root.style.setProperty("--accent", accentColor);
  root.style.setProperty("--accent-subtle", deriveAccentTint(accentColor, 40));
  root.style.setProperty("--accent-muted", deriveAccentTint(accentColor, 20));
  root.style.setProperty("--accent-strong", deriveAccentTint(accentColor, -10));

  for (const [property, value] of Object.entries(ACCENT_CHAIN_TOKENS)) {
    root.style.setProperty(property, value);
  }
}

function applyDensity(density: Density) {
  const root = document.getElementById("app-shell-root");
  root?.setAttribute("data-density", density);
}

async function savePreferences(update: Record<string, unknown>) {
  await fetch("/api/user-preferences", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(update),
  });
}

export function SettingsForm({ initialAccentColor, initialDensity }: SettingsFormProps) {
  const [accentColor, setAccentColor] = useState(initialAccentColor);
  const [density, setDensity] = useState<Density>(initialDensity);

  function handleAccentChange(value: string) {
    setAccentColor(value);
    applyAccentColor(value);
    void savePreferences({ accentColor: value });
  }

  function handleDensityChange(checked: boolean) {
    const next: Density = checked ? "compact" : "comfortable";
    setDensity(next);
    applyDensity(next);
    void savePreferences({ density: next });
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <label className="flex flex-col gap-2 text-sm">
        Color d&apos;accent
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={accentColor}
            onChange={(event) => handleAccentChange(event.target.value)}
            className="h-control-md w-12 cursor-pointer rounded-radius border border-border"
          />
          <Input
            value={accentColor}
            onChange={(event) => handleAccentChange(event.target.value)}
            className="max-w-32"
          />
        </div>
      </label>

      <label className="flex items-center justify-between gap-3 text-sm">
        Densitat compacta
        <Switch checked={density === "compact"} onCheckedChange={handleDensityChange} />
      </label>
    </div>
  );
}
