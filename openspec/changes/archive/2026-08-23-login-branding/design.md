## Context

The login screen (`app/(auth)/login/`) is unauthenticated by nature — no
session exists yet to gate anything it needs. The app already has one
proven pattern for storing/serving a binary image from the DB with
validation: student photos (`students.repository.ts`'s `photo`/`photo_mime`
columns, `students.service.ts`'s `validatePhoto`, and the
`/api/groups/[id]/students/[studentId]/photo` route). The institute logo
follows the same shape, but scoped to the `app_settings` singleton instead
of a per-student row, and — unlike student photos — must be readable without
authentication.

## Goals / Non-Goals

**Goals:**
- Reuse the student-photo validation approach (magic-byte format sniffing,
  size cap) for the logo, so the two upload paths behave identically from a
  user's perspective.
- Keep the public logo endpoint genuinely safe to expose: no session data,
  no other `app_settings` fields, correct content-type, `nosniff`, and a
  cache policy that still picks up admin changes reasonably fast.
- Zero new dependencies for the Google mark — an inline SVG matching
  Google's official multi-colour "G", not an icon-font or external asset.
- Keep the admin config UI consistent with the existing admin settings
  screen (`/admin/security`) rather than inventing a new settings page.

**Non-Goals:**
- Showing the logo anywhere besides the login screen.
- A favicon or any other branding surface.
- Any change to the idle-timeout requirement or its existing endpoint
  behavior beyond adding sibling logo endpoints.

## Decisions

- **Reuse the student-photo validation *shape*, not its limits, and don't
  abstract it into a shared helper yet.** The codebase doesn't currently
  have a shared image-validation utility — `students.service.ts` inlines its
  own `sniffImageMime`/size-check. Mirroring that same small function
  locally in `settings.service.ts` matches the existing convention (each
  module owns its validation) rather than a speculative extraction for two
  call sites. The logo's own limit is **500 KB** (not the student photo's
  2 MB) — a login-screen asset should stay small since it loads on every
  unauthenticated page view; PNG/JPEG only, same magic-byte sniffing
  (never trusting the client-declared content type).
- **`GET /api/settings/logo` is a separate route from the rest of
  `/api/settings`**, not folded into the existing `GET /api/settings` JSON
  endpoint, because: (a) it returns raw image bytes, not JSON, (b) it must
  be reachable with **no session** at all (the existing `GET /api/settings`
  requires `session?.user`), and (c) it needs its own cache headers. Keeping
  it a dedicated route avoids adding an authenticated/unauthenticated branch
  inside the existing settings route.
- **Cache policy**: `Cache-Control: public, max-age=300` (5 minutes) plus an
  `ETag` derived from the logo bytes (or absence) so a repeat request after
  an admin change gets a fresh body once the client re-validates, while
  still avoiding a DB hit on every login-page paint within the window. Also
  sets `X-Content-Type-Options: nosniff` since the response's `Content-Type`
  is admin-supplied (sniffed at upload, not from the request) and this is a
  publicly reachable endpoint.
- **This GET is the only unauthenticated read anywhere in the `settings`
  capability** — worth stating explicitly since every other `app_settings`
  field (the idle timeout) still requires a session to read or write. The
  route handler for `GET /api/settings/logo` performs no session lookup at
  all and returns *only* the logo bytes/mime — never any other
  `app_settings` column — so there is no path from this endpoint to any
  other setting.
- **404 (not empty 200) when no logo is configured** — lets the login page's
  `<img>` fail predictably (`onError` triggers the text fallback) rather
  than rendering a zero-byte image, and keeps the endpoint's contract
  simple: it either is the logo or it says there isn't one.
- **Admin UI placement**: a new section added to the existing
  `/admin/security` screen (`security-form.tsx` or a sibling component
  rendered by the same page), not a new admin route — it's the one existing
  place for "global settings only an admin touches," matching the proposal's
  instruction and avoiding a new nav entry for a single upload control.
- **Google "G" mark**: a static inline SVG (the standard 4-path Google "G"
  glyph, official colours `#4285F4`/`#34A853`/`#FBBC05`/`#EA4335`) placed
  directly in `login-form.tsx`. No icon library dependency — it's a single,
  never-changing asset, so an inline `<svg>` is simpler than adding a
  brand-icon package for one glyph, and keeps the button's existing
  tokenized `Button` styling untouched (the mark sits inside as a fixed-size
  icon, not restyled).
- **Login logo rendering**: a plain `<img src="/api/settings/logo" />` with
  an `onError` handler that swaps to the app name as text (state-driven,
  e.g. `hasLogo` starting `true`, flipped to `false` on error) — so "no logo
  configured" renders the app's identity as text rather than a broken-image
  icon, matching the proposal's explicit fallback choice.

## Risks / Trade-offs

- [Risk] The public logo endpoint is a new unauthenticated attack surface
  (however small) → Mitigation: it only ever returns admin-uploaded,
  format-validated, size-capped bytes already stored in `app_settings`;
  `nosniff` prevents content-type confusion; no other data is reachable
  through this route.
- [Risk] A short cache (5 min) means an admin who just changed the logo
  might see the old one briefly on other devices → Mitigation: acceptable
  for a rarely-changed branding asset; the admin's own upload flow can
  optimistically show the new logo immediately in the admin UI without
  waiting on the cached public endpoint.
- [Trade-off] Duplicating the image-validation logic (student photos vs.
  logo) instead of extracting a shared helper → accepted per the existing
  per-module convention; revisit only if a third image-upload use case
  appears and the duplication becomes a real maintenance cost.

## Migration Plan

1. Add the migration for `app_settings.logo` / `logo_mime_type`.
2. Extend `settings.repository.ts`/`settings.service.ts`/`settings.types.ts`
   with logo read/write/clear + validation.
3. Add `app/api/settings/logo/route.ts` (`GET`/`POST`/`DELETE`).
4. Add the logo upload/remove section to the admin security screen.
5. Add the Google mark to `login-form.tsx` and the logo `<img>` to the login
   screen.
6. No rollback complexity — new nullable columns, no backfill, no data loss
   on revert (a rolled-back app simply stops reading/writing the new
   columns).

## Open Questions

None outstanding — behavior is fully determined by the existing student-
photo validation pattern and the settings singleton's existing conventions.
