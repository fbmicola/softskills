## Context

`app/(app)/settings/` already mixes independent concerns in one screen
(accent colour, density, per-tutor feedback template) using a plain
`<section>`/`<h2>` convention with a border-top divider between blocks (see
`settings-form.tsx`'s feedback-template section). `app/(app)/admin/security/`
duplicates that pattern one level up in the nav for exactly two fields
(idle timeout, logo) that are both already served by the `settings` module.
This is a pure UI consolidation — every endpoint, validation rule, and
storage shape from `login-branding` stays untouched.

## Goals / Non-Goals

**Goals:**
- One config screen, one nav entry, admin-only sections gated by a boolean
  the page already has available (`session.user.isAdmin`).
- Reuse the exact upload/remove/save logic that already exists in
  `security-form.tsx`, moved wholesale into `settings-form.tsx` rather than
  rewritten.
- Fix the logo's display sizing everywhere it's rendered in one pass (login
  + settings preview), using the same minimal CSS rule in both places.

**Non-Goals:**
- Any change to `/api/settings` or `/api/settings/logo` — request/response
  shapes, validation, or authorization are untouched.
- Any redesign of the settings screen's overall layout beyond adding two
  sections in the established pattern.
- Showing the logo anywhere new (still login + the settings preview, same
  two places as before).

## Decisions

- **Merge, don't rewrite `security-form.tsx`'s logic into
  `settings-form.tsx`.** `SettingsForm` becomes a client component that
  accepts the admin-only initial values as optional/present-when-admin
  props and renders the timeout + logo sections after the existing
  personal-preference sections, using the same `<section className="...
  border-t border-border pt-6">` divider style already used for the
  feedback-template block. The component functions (`handleLogoUpload`,
  `confirmRemoveLogo`, the idle-timeout submit handler) move over largely
  unchanged — this is a relocation, not a rewrite, to minimize risk of
  behavior drift.
- **`SettingsPage` (server component) decides admin-only data fetching.**
  It already reads the session for `userId`; it now also reads
  `session.user.isAdmin` and, only when true, fans out
  `getIdleTimeoutMinutes()` + `getInstituteLogo()` (both already used by the
  now-deleted `/admin/security/page.tsx`) alongside the existing preferences
  fetch. When not admin, those two calls are skipped entirely — no new
  admin-only data reaches a non-admin session, matching every other
  admin-gated screen in the app.
- **Sections are conditionally rendered inside `SettingsForm`, not hidden
  via CSS** — `isAdmin` is a boolean prop; when false, the two sections
  simply aren't in the render tree. Matches the "server never sends
  admin-only markup to a non-admin" posture already used elsewhere (e.g. the
  sidebar nav itself).
- **Logo sizing**: replace every existing sizing utility class on the two
  `<img>` elements (settings preview's `h-16 w-auto ... object-contain`,
  and any equivalent constraint on the login `<img>`) with just
  `max-w-full h-auto` (Tailwind for `max-width: 100%; height: auto`) and
  nothing else — no fixed height, no `object-fit`, no `max-height`. The
  browser's native image sizing at `max-w-full h-auto` already satisfies
  "shrink to fit, never enlarge, never crop": an `<img>` without an explicit
  `width`/`height` renders at its intrinsic size by default, and
  `max-width: 100%` only ever caps it downward when the container is
  narrower. The settings preview keeps its `rounded-radius border
  border-border bg-surface p-2` framing (unrelated to sizing) but drops the
  fixed-height/object-fit classes.
- **Nav removal is a one-line deletion** from `ADMIN_NAV_ITEMS` in
  `nav-items.ts` — no new tests needed there beyond confirming the array no
  longer contains a "Seguretat"/`/admin/security` entry, if such a test
  existed (it doesn't currently).

## Risks / Trade-offs

- [Risk] Moving the logo/timeout logic into `settings-form.tsx` could subtly
  change behavior if state names collide with the existing preferences state
  → Mitigation: the moved state (`idleTimeoutMinutes`, `hasLogo`,
  `logoVersion`, etc.) uses names scoped to their own concern and doesn't
  overlap with the existing `accentColor`/`density`/template state; keep
  each section's handlers self-contained, as they already are in
  `security-form.tsx`.
- [Risk] An unusually large or oddly-shaped uploaded logo could still
  dominate the settings/login layout now that height is unconstrained →
  Mitigation: accepted per the proposal's explicit instruction ("the size is
  determined by the file the admin uploads") — the existing 500 KB/PNG/JPEG
  upload validation is the only guardrail, unchanged by this design.
- [Trade-off] Deleting `/admin/security` outright (rather than redirecting
  it) means a bookmarked URL 404s → acceptable per the proposal; it's an
  internal admin screen with a sidebar entry, not a public or documented
  URL.

## Migration Plan

No schema migration, no dependency change, no endpoint change. Deploy steps:
1. Add the two admin-only sections to `settings-form.tsx` and thread
   `isAdmin`/initial values through `settings/page.tsx`.
2. Fix logo sizing in both render sites (settings preview, login `<img>`).
3. Delete `app/(app)/admin/security/` and its nav entry.
4. No rollback complexity — purely additive/relocating UI, no data written
   or migrated.

## Open Questions

None outstanding — this is a UI consolidation with no behavioral ambiguity.
