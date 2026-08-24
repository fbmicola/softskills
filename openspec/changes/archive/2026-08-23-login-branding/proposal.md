## Why

Two visual gaps on the login screen block production readiness: the Google
sign-in button carries no Google branding (just plain text), and the app has
no way to show the institute's own identity — there is no logo anywhere in
the product yet.

## What Changes

- Add the official 4-colour Google "G" mark (inline SVG, unmodified colours)
  to the "Iniciar sessió amb Google" button in
  `app/(auth)/login/login-form.tsx`. Purely visual, no config, no new
  dependency.
- Add an admin-configurable institute logo:
  - **Storage**: migration adding `logo BYTEA` (nullable) and
    `logo_mime_type TEXT` (nullable) to `app_settings`. `NULL` = no logo
    configured — consistent with how student photos are stored in the DB.
  - **Admin config**: a new section on the existing admin settings screen
    (`/admin/security`, where the idle timeout already lives) to upload a
    logo and to remove it. Validation: PNG or JPEG only, 500 KB maximum;
    any other format or an oversized file is rejected with a plain-Catalan
    message.
  - **Endpoints**: `POST /api/settings/logo` (multipart, `requireAdmin`,
    validated) and `DELETE /api/settings/logo` (`requireAdmin`).
  - **Public read**: `GET /api/settings/logo` returns the bytes with the
    stored `Content-Type`, unauthenticated (the login screen needs it
    before any session exists). Sends `X-Content-Type-Options: nosniff` and
    a short/versioned cache so a change by the admin shows up promptly.
    Returns 404 when no logo is configured. This is the **only**
    unauthenticated read in the `settings` capability — every other field
    keeps its existing access.
  - **Login rendering**: the login screen renders the logo (`<img
    src="/api/settings/logo">`) above the email/password form. When the GET
    returns 404 (no logo configured), the screen falls back to showing the
    app name as text instead.

## Capabilities

### New Capabilities
_(none)_

### Modified Capabilities
- `settings`: the `app_settings` singleton gains the logo columns, the
  upload/remove endpoints (admin-only), the public read endpoint (the one
  and only unauthenticated access point in this capability), and the login
  screen's presentation requirements — the Google button's official mark
  and rendering the configured logo (or the app-name text fallback) above
  the credentials form.

## Impact

- **New migration**: adds `logo` (bytea, nullable) and `logo_mime_type`
  (text, nullable) to `app_settings`.
- **Changed**: `server/modules/settings/` — repository (logo read/write/
  clear), service (PNG/JPEG-only, 500 KB max validation, distinct from the
  student-photo 2 MB limit), types.
- **New routes**: `app/api/settings/logo/route.ts` (`GET` public, `POST`/
  `DELETE` admin-only).
- **Changed**: `app/(app)/admin/security/security-form.tsx` (or a sibling
  component on that screen) gains the logo upload/remove UI.
- **Changed**: `app/(auth)/login/login-form.tsx` gets the Google mark;
  `app/(auth)/login/page.tsx` (or the form) renders the logo `<img>` above
  the form, falling back to the app name as text on a 404.
- **Authorization**: uploading/removing the logo is `requireAdmin`-only,
  matching every other settings write. Reading the logo (`GET`) is
  intentionally public — it is the institute's public branding, not
  sensitive data, and the login screen has no session to authenticate with.
  The rest of `app_settings`' access (idle timeout read/write) is unchanged.
- **Out of scope**: showing the logo anywhere other than the login screen
  (e.g. the app shell sidebar) — a future change if wanted; a dedicated
  favicon or broader branding system; SVG or other image formats beyond
  PNG/JPEG.
