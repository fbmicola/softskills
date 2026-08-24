## 1. Settings page (server component)

- [x] 1.1 In `app/(app)/settings/page.tsx`, read `session.user.isAdmin` and,
      only when `true`, fetch `getIdleTimeoutMinutes()` and
      `getInstituteLogo()` in parallel alongside the existing preferences
      fetch; pass `isAdmin`, `initialIdleTimeoutMinutes`, and
      `initialHasLogo` (derived from the logo presence, not the bytes) to
      `SettingsForm`. When not admin, skip both calls entirely.

## 2. Settings form (admin-only sections)

- [x] 2.1 Extend `SettingsFormProps` with `isAdmin: boolean`,
      `initialIdleTimeoutMinutes?: number`, `initialHasLogo?: boolean`.
- [x] 2.2 Move the idle-timeout field + submit handler from
      `security-form.tsx` into a new `<section>` in `settings-form.tsx`
      (same `border-t border-border pt-6` divider style as the feedback-
      template section), rendered only when `isAdmin`.
- [x] 2.3 Move the logo upload/preview/remove UI + handlers
      (`handleLogoUpload`, `confirmRemoveLogo`, the `hasLogo`/`logoVersion`/
      `logoError`/`logoUploading`/`removeConfirmOpen`/`removing` state, the
      hidden file input, the `ConfirmDialog`) from `security-form.tsx` into
      its own `<section>` in `settings-form.tsx`, rendered only when
      `isAdmin`.
- [x] 2.4 Fix the logo preview `<img>`'s classes: replace `h-16 w-auto ...
      object-contain` with `max-w-full h-auto` (keep the
      `rounded-radius border border-border bg-surface p-2` framing).

## 3. Delete the standalone admin screen

- [x] 3.1 Delete `app/(app)/admin/security/page.tsx` and
      `app/(app)/admin/security/security-form.tsx`.
- [x] 3.2 Remove the `{ href: "/admin/security", label: "Seguretat" }` entry
      from `ADMIN_NAV_ITEMS` in `components/shell/nav-items.ts` (and its
      now-unused `ShieldCheck` import).

## 4. Login logo sizing

- [x] 4.1 In `app/(auth)/login/login-form.tsx`'s `InstituteBranding`, update
      the logo `<img>`'s className to `max-w-full h-auto` only, removing any
      other width/height/object-fit constraint.

## 5. Tests

- [x] 5.1 Search the test suite for anything referencing
      `/admin/security`, `SecurityForm`, or `security-form` and
      relocate/update it to match the new location.
      Confirmed: no matches anywhere in `*.test.ts*` — nothing to relocate.
- [x] 5.2 Confirm the existing `app/api/settings/route.test.ts` and
      `app/api/settings/logo/route.test.ts` still pass unmodified (the
      endpoints themselves don't change).
      Both pass unmodified (9/9 tests).

## 6. Verification

- [x] 6.1 Run `npm run test` — all tests pass.
      416/416 tests pass.
- [x] 6.2 Run `npm run lint` and `npx tsc --noEmit` — both clean.
      Both clean (had to clear a stale `.next` types cache referencing the
      deleted `/admin/security` route — expected, not a code issue).
- [x] 6.3 Manually verify: `/admin/security` no longer exists and no longer
      appears in the sidebar; an admin sees both admin-only sections on
      `/settings` and can save the timeout / upload / remove the logo from
      there; a non-admin's `/settings` shows no admin-only section; the
      logo (login + settings preview) renders at its real size, only
      shrinking to fit a narrow container, for both a small and a wide test
      image.
