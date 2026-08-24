"use client";

import { useRef, useState } from "react";
import { RotateCcw, Trash2, Upload } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FieldLabel } from "@/components/field-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { deriveAccentTint } from "@/lib/color";
import { extractApiErrorMessage } from "@/lib/api-error";
import { applyPlaceholders } from "@/lib/feedback-template";
import { ACCENT_CHAIN_TOKENS } from "@/lib/theme/accent-tokens";
import type { Density } from "@/server/modules/user-preferences/user-preferences.types";

interface SettingsFormProps {
  initialAccentColor: string;
  initialDensity: Density;
  initialFeedbackSalutation: string | null;
  initialFeedbackIntro: string | null;
  initialFeedbackClosing: string | null;
  isAdmin: boolean;
  /** Present only when `isAdmin` — the page skips these fetches otherwise. */
  initialIdleTimeoutMinutes?: number;
  initialHasLogo?: boolean;
}

const PREVIEW_VALUES = { nom: "Aina", grup: "2n A" };
const DEFAULT_SALUTATION_PREVIEW = "Hola Aina,";
const DEFAULT_INTRO_PREVIEW = "Aquest és el resum de les teves capacitats clau al grup 2n A:";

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

export function SettingsForm({
  initialAccentColor,
  initialDensity,
  initialFeedbackSalutation,
  initialFeedbackIntro,
  initialFeedbackClosing,
  isAdmin,
  initialIdleTimeoutMinutes,
  initialHasLogo,
}: SettingsFormProps) {
  const [accentColor, setAccentColor] = useState(initialAccentColor);
  const [density, setDensity] = useState<Density>(initialDensity);

  const [salutation, setSalutation] = useState(initialFeedbackSalutation ?? "");
  const [intro, setIntro] = useState(initialFeedbackIntro ?? "");
  const [closing, setClosing] = useState(initialFeedbackClosing ?? "");

  // Admin-only: idle timeout.
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState(
    String(initialIdleTimeoutMinutes ?? ""),
  );
  const [idleTimeoutError, setIdleTimeoutError] = useState<string | null>(null);
  const [idleTimeoutSaved, setIdleTimeoutSaved] = useState(false);
  const [idleTimeoutSaving, setIdleTimeoutSaving] = useState(false);

  // Admin-only: institute logo.
  const [hasLogo, setHasLogo] = useState(initialHasLogo ?? false);
  const [logoVersion, setLogoVersion] = useState(0);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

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

  function handleTemplateFieldChange(
    field: "feedbackSalutation" | "feedbackIntro" | "feedbackClosing",
    value: string,
    setter: (value: string) => void,
  ) {
    setter(value);
    void savePreferences({ [field]: value });
  }

  function handleRestoreDefault(
    field: "feedbackSalutation" | "feedbackIntro" | "feedbackClosing",
    setter: (value: string) => void,
  ) {
    setter("");
    void savePreferences({ [field]: null });
  }

  async function handleIdleTimeoutSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIdleTimeoutSaving(true);
    setIdleTimeoutError(null);
    setIdleTimeoutSaved(false);

    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idleTimeoutMinutes: Number(idleTimeoutMinutes) }),
    });

    setIdleTimeoutSaving(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setIdleTimeoutError(extractApiErrorMessage(data, "No s'ha pogut desar la configuració."));
      return;
    }

    setIdleTimeoutSaved(true);
  }

  async function handleLogoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setLogoUploading(true);
    setLogoError(null);

    const formData = new FormData();
    formData.append("logo", file);

    const response = await fetch("/api/settings/logo", { method: "POST", body: formData });

    setLogoUploading(false);
    if (logoFileInputRef.current) logoFileInputRef.current.value = "";

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setLogoError(extractApiErrorMessage(data, "No s'ha pogut pujar el logo."));
      return;
    }

    setHasLogo(true);
    setLogoVersion((v) => v + 1);
  }

  async function confirmRemoveLogo() {
    setRemovingLogo(true);
    setLogoError(null);

    const response = await fetch("/api/settings/logo", { method: "DELETE" });

    setRemovingLogo(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setLogoError(extractApiErrorMessage(data, "No s'ha pogut treure el logo."));
      return;
    }

    setHasLogo(false);
    setRemoveConfirmOpen(false);
  }

  const previewSalutation = salutation.trim()
    ? applyPlaceholders(salutation, PREVIEW_VALUES)
    : DEFAULT_SALUTATION_PREVIEW;
  const previewIntro = intro.trim()
    ? applyPlaceholders(intro, PREVIEW_VALUES)
    : DEFAULT_INTRO_PREVIEW;
  const previewClosing = closing.trim() ? applyPlaceholders(closing, PREVIEW_VALUES) : null;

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

      <section className="flex flex-col gap-4 border-t border-border pt-6">
        <div>
          <h2 className="text-sm font-medium">Plantilla de feedback</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Personalitza el text del correu de feedback que envies als teus alumnes. Els blocs de
            puntuacions, nota final i l&apos;avís final es mantenen sempre igual. Marcadors
            disponibles: <code>{"{nom}"}</code> (nom de l&apos;alumne) i <code>{"{grup}"}</code>{" "}
            (nom del grup).
          </p>
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <div className="flex items-center justify-between">
            <label htmlFor="feedback-salutation">Salutació</label>
            {salutation && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRestoreDefault("feedbackSalutation", setSalutation)}
              >
                <RotateCcw className="size-4" />
                Restaura per defecte
              </Button>
            )}
          </div>
          <Input
            id="feedback-salutation"
            value={salutation}
            onChange={(event) =>
              handleTemplateFieldChange("feedbackSalutation", event.target.value, setSalutation)
            }
            placeholder="Hola {nom},"
          />
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <div className="flex items-center justify-between">
            <label htmlFor="feedback-intro">Introducció</label>
            {intro && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRestoreDefault("feedbackIntro", setIntro)}
              >
                <RotateCcw className="size-4" />
                Restaura per defecte
              </Button>
            )}
          </div>
          <textarea
            id="feedback-intro"
            value={intro}
            onChange={(event) =>
              handleTemplateFieldChange("feedbackIntro", event.target.value, setIntro)
            }
            placeholder="Aquest és el resum de les teves capacitats clau al grup {grup}:"
            rows={3}
            className="w-full rounded-radius border border-border bg-surface p-2 text-sm text-foreground"
          />
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <div className="flex items-center justify-between">
            <label htmlFor="feedback-closing">Tancament (opcional)</label>
            {closing && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRestoreDefault("feedbackClosing", setClosing)}
              >
                <RotateCcw className="size-4" />
                Restaura per defecte
              </Button>
            )}
          </div>
          <textarea
            id="feedback-closing"
            value={closing}
            onChange={(event) =>
              handleTemplateFieldChange("feedbackClosing", event.target.value, setClosing)
            }
            placeholder="Fins aviat, {nom}!"
            rows={2}
            className="w-full rounded-radius border border-border bg-surface p-2 text-sm text-foreground"
          />
        </div>

        <div className="rounded-radius-lg border border-border bg-surface p-3 text-sm">
          <p className="text-xs text-muted-foreground">Previsualització</p>
          <p className="mt-1 font-medium">{previewSalutation}</p>
          <p className="mt-1 text-muted-foreground">{previewIntro}</p>
          <p className="mt-2 text-muted-foreground">
            (aquí es mostren les capacitats i la nota final)
          </p>
          {previewClosing && <p className="mt-2 text-muted-foreground">{previewClosing}</p>}
        </div>
      </section>

      {isAdmin && (
        <section className="flex flex-col gap-4 border-t border-border pt-6">
          <div>
            <h2 className="text-sm font-medium">Seguretat</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Configura el tancament automàtic de sessió per inactivitat.
            </p>
          </div>

          <form
            onSubmit={handleIdleTimeoutSubmit}
            className="flex max-w-sm flex-col gap-4"
          >
            <label className="flex flex-col gap-1 text-sm">
              <FieldLabel required>Minuts d&apos;inactivitat abans de tancar la sessió</FieldLabel>
              <Input
                type="number"
                min={1}
                max={120}
                value={idleTimeoutMinutes}
                onChange={(e) => {
                  setIdleTimeoutMinutes(e.target.value);
                  setIdleTimeoutSaved(false);
                }}
                required
              />
            </label>

            {idleTimeoutError && <p className="text-sm text-destructive">{idleTimeoutError}</p>}
            {idleTimeoutSaved && (
              <p className="text-sm text-success">S&apos;ha desat la configuració.</p>
            )}

            <Button type="submit" disabled={idleTimeoutSaving} className="self-start">
              Desar
            </Button>
          </form>
        </section>
      )}

      {isAdmin && (
        <section className="flex flex-col gap-3 border-t border-border pt-6">
          <div>
            <h2 className="text-sm font-medium">Logo de l&apos;institut</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Es mostra a la pantalla d&apos;inici de sessió. Format PNG o JPG, màxim 500 KB.
            </p>
          </div>

          {hasLogo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={logoVersion}
              src={`/api/settings/logo?v=${logoVersion}`}
              alt="Logo actual de l'institut"
              className="max-w-full h-auto rounded-radius border border-border bg-surface p-2"
            />
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={logoUploading}
              onClick={() => logoFileInputRef.current?.click()}
            >
              <Upload className="size-4" />
              {logoUploading ? "Pujant…" : hasLogo ? "Canvia el logo" : "Puja un logo"}
            </Button>
            {hasLogo && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => setRemoveConfirmOpen(true)}
              >
                <Trash2 className="size-4" />
                Treu el logo
              </Button>
            )}
          </div>

          <input
            ref={logoFileInputRef}
            type="file"
            accept="image/jpeg,image/png"
            className="hidden"
            onChange={handleLogoUpload}
          />

          {logoError && <p className="text-sm text-destructive">{logoError}</p>}

          <ConfirmDialog
            open={removeConfirmOpen}
            onOpenChange={setRemoveConfirmOpen}
            title="Treure el logo de l'institut"
            description="La pantalla d'inici de sessió deixarà de mostrar-lo."
            confirmLabel={removingLogo ? "Traient…" : "Treu-lo"}
            pending={removingLogo}
            onConfirm={confirmRemoveLogo}
          />
        </section>
      )}
    </div>
  );
}
