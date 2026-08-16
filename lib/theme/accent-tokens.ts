/**
 * Every CSS custom property that must follow the per-user `--accent` token
 * but is declared in `:root` (in `app/globals.css`) as a function of
 * `--accent`/`--accent-subtle`/`--accent-foreground` — the shadcn
 * compatibility chain (`--primary`, `--ring`, `--sidebar-*`) plus our own
 * accent-derived washes (`--row-alt`, `--sidebar-active-wash`).
 *
 * A CSS custom property inherits its *computed* value, not its declaration
 * — so overriding `--accent` on a descendant element (`#app-shell-root`)
 * does not make `:root`'s already-resolved derived tokens pick up the new
 * value; they stay fixed at whatever they resolved to using `:root`'s own
 * (default) `--accent`. Re-declaring the same tokens on the element that
 * overrides `--accent`, using a `var(...)`/`color-mix(...)` expression that
 * references `--accent`, makes them resolve against the override instead —
 * every entry here MUST stay in sync with how its counterpart is declared
 * in `app/globals.css`.
 *
 * Single source of truth for both the SSR override (`app/(app)/layout.tsx`)
 * and the client-side instant re-theme (`applyAccentColor()` in
 * `app/(app)/settings/settings-form.tsx`), so the two call sites can't drift
 * — and so a future accent-derived token only needs to be added here once.
 */
export const ACCENT_CHAIN_TOKENS = {
  "--primary": "var(--accent)",
  "--primary-foreground": "var(--accent-foreground)",
  "--ring": "var(--accent)",
  "--sidebar-primary": "var(--accent)",
  "--sidebar-primary-foreground": "var(--accent-foreground)",
  "--sidebar-ring": "var(--accent)",
  "--row-alt": "color-mix(in oklch, var(--accent) 6%, transparent)",
  "--sidebar-active-wash": "color-mix(in oklch, var(--accent-subtle) 30%, transparent)",
} as const;
