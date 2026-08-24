## Why

The app now has two separate admin-only config screens (`/admin/security` for
the idle timeout + logo, and `/settings` for personal preferences) even
though both are reached from the same sidebar area and neither has enough
content to justify a standalone page. Consolidating them into one screen
reduces navigation for the admin and matches how `/settings` already mixes
sections. Separately, the institute logo (shipped in `login-branding`) is
currently displayed with a fixed height everywhere it appears, which can
distort or crop a logo that isn't shaped like the ones used during
development — it should render at its real size, only ever shrunk to avoid
overflowing its container.

## What Changes

- Delete the standalone admin screen `app/(app)/admin/security/` (`page.tsx`
  + `security-form.tsx`) and its sidebar entry
  (`{ href: "/admin/security", label: "Seguretat" }`) from `ADMIN_NAV_ITEMS`
  in `components/shell/nav-items.ts`.
- Move its content into the existing `/settings` screen
  (`app/(app)/settings/`, already showing accent colour, density, and the
  feedback template) as two new **admin-only** sections, visible only when
  `isAdmin`, following the screen's existing `<section>`/`<h2>` pattern:
  - **"Seguretat"**: the idle-timeout field (1–120 minutes), saved via the
    existing `PATCH /api/settings`.
  - **"Logo de l'institut"**: upload/preview/remove (PNG/JPEG ≤500 KB), via
    the existing `POST`/`DELETE /api/settings/logo`.
- `SettingsPage` gains `isAdmin` plus the initial values
  (`initialIdleTimeoutMinutes`, `initialHasLogo`) and renders the two new
  sections only for admins; personal preferences (accent, density, feedback
  template) remain visible to everyone, unchanged.
- **Logo at real size, capped against overflow** (new): everywhere the logo
  renders — the settings preview and the login `<img>` — it SHALL render at
  its intrinsic size, constrained only by `max-width: 100%` +
  `height: auto`. Every other `width`/`height`/`max-height`/`object-fit`
  constraint is removed. It shrinks proportionally only if it would exceed
  its container's width; it is never enlarged or cropped. The uploaded
  file's own dimensions determine the displayed size.

## Capabilities

### New Capabilities
_(none)_

### Modified Capabilities
- `settings`: two new requirements — (a) global admin config (idle timeout,
  logo) is administered from the shared "Configuració" screen in admin-only
  sections, not a separate admin screen; (b) the logo renders at its real
  size, bounded only by `max-width: 100%` so it never overflows its
  container, wherever it is displayed (login, settings preview).

## Impact

- **Deleted**: `app/(app)/admin/security/page.tsx`,
  `app/(app)/admin/security/security-form.tsx`.
- **Changed**: `components/shell/nav-items.ts` (remove the "Seguretat" nav
  entry), `app/(app)/settings/page.tsx` (fetch `isAdmin` + idle timeout +
  logo presence, pass to the form), `app/(app)/settings/settings-form.tsx`
  (add the two admin-only sections, reusing the upload/remove logic
  currently in `security-form.tsx`).
- **Changed**: `app/(auth)/login/login-form.tsx`'s logo `<img>` styling
  (size constraint only — no behavior change).
- **No change** to any endpoint (`GET`/`PATCH /api/settings`,
  `GET`/`POST`/`DELETE /api/settings/logo`), validation, storage, or login
  behavior beyond the logo's display size. No migration, no new dependency.
- **Tests**: relocate/update anything that referenced the deleted
  `/admin/security` screen (none currently exist as dedicated test files —
  only the API route tests from `login-branding`, which are unaffected and
  stay as-is since the endpoints don't change).
- **Out of scope**: any behavior change to the idle timeout or the logo
  beyond its display size.
