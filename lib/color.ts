interface HSL {
  h: number;
  s: number;
  l: number;
}

function hexToHsl(hex: string): HSL {
  const normalized = hex.replace("#", "");
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: l * 100 };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h: number;
  switch (max) {
    case r:
      h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      break;
    case g:
      h = ((b - r) / d + 2) * 60;
      break;
    default:
      h = ((r - g) / d + 4) * 60;
  }

  return { h, s: s * 100, l: l * 100 };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Derives a lighter or darker tint of a base hex colour by shifting HSL
 * lightness, keeping hue/saturation constant. Positive steps lighten,
 * negative steps darken.
 */
export function deriveAccentTint(hex: string, lightnessStep: number): string {
  const { h, s, l } = hexToHsl(hex);
  const newL = clamp(l + lightnessStep, 0, 100);
  return `hsl(${h.toFixed(1)} ${s.toFixed(1)}% ${newL.toFixed(1)}%)`;
}

/** Fixed lightness steps used to build the accent tint scale from one value. */
export const ACCENT_TINT_STEPS = {
  subtle: 40,
  muted: 20,
  strong: -10,
} as const;
