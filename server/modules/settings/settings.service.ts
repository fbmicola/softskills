import { ValidationError } from "@/server/shared/errors";
import { clearLogo, getLogo, getSettings, setLogo, updateSettings } from "./settings.repository";
import { updateSettingsSchema, type UpdateSettingsInput } from "./settings.schema";
import type { AppSettings, Logo } from "./settings.types";

// The login screen loads this on every unauthenticated page view, so the
// limit is deliberately tighter than the 2 MB allowed for student photos.
const MAX_LOGO_BYTES = 500 * 1024; // 500 KB

// The jwt callback (next-auth.config.ts) calls getIdleTimeoutMinutes on
// essentially every request that touches the session, so an unconditional
// DB query per call would add a round-trip to every page load. A short,
// module-level cache trades a few seconds of staleness (acceptable for a
// rarely-changed admin setting; the 8h session ceiling is unaffected either
// way) for avoiding that.
const CACHE_TTL_MS = 30_000;
let cache: { value: number; expiresAt: number } | null = null;

export async function getIdleTimeoutMinutes(): Promise<number> {
  const now = Date.now();
  if (cache && cache.expiresAt > now) return cache.value;

  const settings = await getSettings();
  cache = { value: settings.idleTimeoutMinutes, expiresAt: now + CACHE_TTL_MS };
  return settings.idleTimeoutMinutes;
}

export async function updateIdleTimeoutMinutes(input: UpdateSettingsInput): Promise<AppSettings> {
  const parsed = updateSettingsSchema.parse(input);
  const updated = await updateSettings(parsed.idleTimeoutMinutes);
  cache = null; // invalidate so the next read doesn't serve a stale value
  return updated;
}

/**
 * Validates an uploaded logo by its real content (magic bytes) and size,
 * returning the sniffed mime to store. Throws a ValidationError with a plain
 * Catalan message when the file is not a JPEG/PNG or exceeds 500 KB. Mirrors
 * `students.service.ts`'s `validatePhoto`, with a tighter size limit.
 */
export function validateLogo(bytes: Buffer): Logo {
  if (bytes.length > MAX_LOGO_BYTES) {
    throw new ValidationError("El logo supera el límit de mida (500 KB).");
  }

  const mime = sniffImageMime(bytes);
  if (!mime) {
    throw new ValidationError("El logo ha de ser JPG o PNG.");
  }

  return { bytes, mime };
}

function sniffImageMime(bytes: Buffer): "image/jpeg" | "image/png" | null {
  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && PNG_SIGNATURE.every((b, i) => bytes[i] === b)) {
    return "image/png";
  }
  return null;
}

export async function getInstituteLogo(): Promise<Logo | null> {
  return getLogo();
}

export async function setInstituteLogo(bytes: Buffer): Promise<void> {
  const logo = validateLogo(bytes);
  await setLogo(logo);
}

export async function clearInstituteLogo(): Promise<void> {
  await clearLogo();
}
