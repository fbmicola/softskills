## 1. Migration

- [x] 1.1 Add `server/db/migrations/00XX_add_app_settings_logo.sql`: adds
      `logo BYTEA` (nullable) and `logo_mime_type TEXT` (nullable) to
      `app_settings`, no backfill needed (both start `NULL`).
      Added as `0017_add_app_settings_logo.sql`.
- [x] 1.2 Run the migration locally and confirm the two new columns exist
      with the expected nullability.
      Confirmed: `logo` (bytea, nullable), `logo_mime_type` (text, nullable).

## 2. Settings module (storage + validation)

- [x] 2.1 Extend `settings.types.ts`: add a `Logo` type (`{ bytes: Buffer;
      mime: string }`), matching the shape used by `StudentPhoto`.
- [x] 2.2 Extend `settings.repository.ts`: `getLogo()` (bytes + mime or
      null), `setLogo(bytes, mime)`, `clearLogo()` — same query style as
      `students.repository.ts`'s photo functions, scoped to the singleton
      row (no id parameter needed).
- [x] 2.3 Extend `settings.service.ts`: `validateLogo(bytes)` (mirrors
      `students.service.ts`'s `validatePhoto`/`sniffImageMime` — JPEG/PNG by
      magic bytes, **500 KB** cap — distinct from the student-photo 2 MB
      limit, plain-Catalan `ValidationError` messages), `getInstituteLogo()`,
      `setInstituteLogo(bytes)`, `clearInstituteLogo()`.
- [x] 2.4 Repository + service tests: valid upload round-trip, non-JPEG/PNG
      rejected, file over 500 KB rejected, clear returns to null,
      non-existent logo read returns null.
      5 new repository tests + 5 new `validateLogo` unit tests (JPEG, PNG,
      invalid format, over-limit, right-at-limit boundary).

## 3. API routes

- [x] 3.1 `app/api/settings/logo/route.ts` — `GET`: no session lookup at
      all; returns only the logo bytes with `Content-Type` from the stored
      mime type, `X-Content-Type-Options: nosniff`, and a short/versioned
      `Cache-Control`; `404` when no logo is configured. Never touches or
      exposes any other `app_settings` field.
      Also sets an `ETag` from the bytes' sha1 for cache revalidation.
- [x] 3.2 Same file — `POST`: `requireAdmin`, multipart form (`logo` field),
      validates via `setInstituteLogo`, `204` on success, mapped error
      response on validation failure.
- [x] 3.3 Same file — `DELETE`: `requireAdmin`, calls `clearInstituteLogo`,
      `204` on success.
- [x] 3.4 Route tests (or integration tests calling the handlers directly):
      public GET works with no session, POST/DELETE reject a non-admin
      session, POST rejects an invalid format and an oversized (>500 KB)
      file, GET 404s when unconfigured, existing idle-timeout `GET`/`PATCH`
      on `/api/settings` still require a session (regression check that this
      change didn't loosen anything else).
      New `app/api/settings/logo/route.test.ts` (7 tests) and
      `app/api/settings/route.test.ts` (2 regression tests) — first route-
      handler-level tests in the codebase (mocking `next-auth` + the
      service layer), since no prior precedent existed for this layer.

## 4. Admin UI

- [x] 4.1 Add a logo section to the admin security screen (new component or
      extending `security-form.tsx`): file input (accept image/jpeg,
      image/png), preview of the current logo (if any, via the public GET
      endpoint), upload button, remove button with confirmation, stating the
      500 KB / PNG-JPEG constraint near the input.
- [x] 4.2 Wire the upload/remove actions to `POST`/`DELETE
      /api/settings/logo`, surfacing plain-Catalan validation errors inline,
      matching the student-photo upload UX conventions.

## 5. Login screen

- [x] 5.1 Add the inline Google "G" mark SVG (official 4-colour glyph,
      unmodified) to the Google sign-in button in
      `app/(auth)/login/login-form.tsx`.
- [x] 5.2 Render `<img src="/api/settings/logo">` above the credentials
      form (in `login-form.tsx` or `page.tsx`, whichever keeps the form
      simplest), with an `onError` handler that swaps to the app name
      ("Gestor de Capacitats Clau", from `app/layout.tsx`'s title) as text
      when the request 404s.

## 6. Verification

- [x] 6.1 Run `npm run test` — all new and existing tests pass, including:
      format/size validation (PNG/JPEG ≤500 KB accepted, everything else
      rejected), the public GET serving without a session and 404ing when
      unconfigured, and a non-admin being denied on POST/DELETE.
      416/416 tests pass.
- [x] 6.2 Run `npm run lint` and `npx tsc --noEmit` (or the project's
      configured type-check command) — both clean.
- [x] 6.3 Manually verify: Google button shows the mark; uploading a logo
      as admin shows it on the login screen (logged out) within the cache
      window; removing it makes the login screen fall back to the app-name
      text; a non-admin cannot reach the upload/remove endpoints; an
      oversized or wrong-format file is rejected with a clear message.
