## Context

`user_preferences` (migration `0003_create_tutor_preferences.sql`) already
holds `accent_color`, `density`, `sidebar_collapsed`, all `NOT NULL` with
defaults, updated via a single generic `PATCH /api/user-preferences` →
`updateOwnPreferences` → `updatePreferences`, which builds a fixed
`UPDATE ... SET col = COALESCE($n, col)` — every call touches all three
columns, relying on the client always sending a concrete value for whichever
field it changed. `feedback.template.ts`'s `buildFeedbackEmail` is pure and
DB-free, composing salutation/intro/competency-lines/final-line/footer from
literals. `feedback.service.ts` already resolves the group's tutor via
`getUserById(group.tutorId)` (for BCC) inside `buildPreview`, which both
`previewFeedback` and `sendFeedback` funnel through. There is no
`openspec/specs/user-preferences/` yet, even though the capability is
implemented — this change is the first to touch it under the spec-driven
workflow, so its spec is created fresh (documenting today's behavior) rather
than diffed.

## Goals / Non-Goals

**Goals:**
- Three new nullable per-user template fields (`feedback_salutation`,
  `feedback_intro`, `feedback_closing`) that seed the previously-hardcoded
  prose, with `NULL`/empty falling back to today's exact default strings.
- A field can be explicitly reset to "use the default" (`NULL`), distinct
  from "not touched by this request" — the existing COALESCE-based update
  can't express that distinction and isn't reused for these fields.
- `buildFeedbackEmail` stays pure: it receives already-resolved template
  strings (or `null`) as plain arguments and does substitution/fallback
  internally — no DB access, no knowledge of `user_preferences`.
- `feedback.service` resolves the template from the **group's tutor**
  (`group.tutorId`), not the session user who clicked send (which may be an
  admin sending on the tutor's behalf).
- Validation rejects any placeholder other than `{nom}`/`{grup}` and caps
  field length, so a malformed template can never reach composition.
- Fixed blocks (competency lines, final line, footer) remain entirely
  code-rendered, with no template hook to alter or omit them.

**Non-Goals:**
- No per-group templates — one template per tutor, used across every group
  they tutor.
- No new placeholders beyond `{nom}`/`{grup}`.
- No change to eligibility, rate-limit, the per-student ephemeral override
  from the previous change (which still layers on top, unchanged), BCC, or
  the audit log.

## Decisions

- **New migration `0014_add_feedback_template_to_user_preferences.sql`**
  adds `feedback_salutation TEXT`, `feedback_intro TEXT`, `feedback_closing
  TEXT` — all nullable, no default (so existing rows get `NULL` = "use
  system default" for free, no backfill needed).
- **A dedicated repository function for these three fields, not a reuse of
  `updatePreferences`'s COALESCE pattern.** `updatePreferences` can't express
  "explicitly clear to NULL" vs "field not present in this request" — both
  collapse to the same bound parameter once serialized. Introduce
  `updateFeedbackTemplate(userId, patch)` where `patch`'s three fields are
  each `string | null | undefined` (`undefined` = omit from the SQL
  entirely/leave unchanged, `null` = "Restaura per defecte" → set the column
  to `NULL`, `string` = set that value) and the query is built with only the
  keys actually present in `patch` (a small, fixed switch over the three
  known column names — never a dynamic/user-supplied identifier, so no SQL
  injection surface). `userPreferencesUpdateSchema`'s three new fields are
  `z.string().max(500).nullable().optional()` to carry that same
  three-state shape end to end from the API body.
- **Placeholder validation lives in the zod schema**, not deferred to
  render time: a `.refine()` scans each field's text for `{...}` tokens and
  rejects the save if any token isn't exactly `{nom}` or `{grup}` — a typo
  like `{nombre}` is caught when the tutor saves their settings, with a
  plain-Catalan message, not silently left un-substituted in a live email.
  Length is capped at 500 characters per field (a salutation/intro/closing
  line, not a full email body — matches the previous change's philosophy of
  a generous-but-bounded ceiling, scaled down since these are short prose
  fragments, not the whole message).
- **`buildFeedbackEmail` signature grows one parameter**: an optional
  `template?: { salutation: string | null; intro: string | null; closing:
  string | null }`. Internally, for each of the three slots: if the
  resolved value is `null`/empty-after-trim, fall back to the existing
  default string (the current `salutation()`/`intro()` functions become the
  fallback path, called when no override — or an empty override — is
  given); otherwise substitute `{nom}` → student first name and `{grup}` →
  group name via a single small `applyPlaceholders(text, { nom, grup })`
  helper, reused for all three fields. `closing` is optional and, unlike
  the other two, has no forced default line — omitting it (default or
  explicit) simply adds nothing extra to the body; the footer disclaimer is
  unconditional regardless. This keeps the function pure — it never fetches
  preferences itself, the caller (service) does.
- **`feedback.service.ts`'s `buildPreview` resolves the tutor's template**
  via `user-preferences.service.getOrCreatePreferences(group.tutorId)`
  (reusing the existing get-or-create so a tutor who has never saved
  anything still gets a valid all-`NULL`-equivalent preferences object,
  consistent with how accent/density already work) once per `buildPreview`
  call, then passes the three fields into every `buildFeedbackEmail` call
  for that group's students — one lookup per send/preview, not per student.
- **UI**: a new "Plantilla de feedback" section on the existing settings
  screen (`app/(app)/settings/settings-form.tsx` or a sibling component
  following the same pattern as the accent/density controls — fetch-on-load,
  save-on-change via the existing generic `PATCH /api/user-preferences`).
  Three text inputs/textareas (salutation, intro, closing — closing marked
  optional), a static list of the two available placeholders, a live preview
  panel substituting `{nom}`→"Aina", `{grup}`→"2n A" using the *client-side*
  mirror of `applyPlaceholders` (or, simpler and single-source-of-truth: a
  tiny preview-only reimplementation is avoided by exposing
  `applyPlaceholders` as an importable pure function client components can
  also use, since it has zero DB/Node-only dependencies), and a "Restaura
  per defecte" button per field that PATCHes that field to `null`.

## Risks / Trade-offs

- **[Risk]** A tutor's saved template could (accidentally or not) contain
  placeholder-like text that isn't `{nom}`/`{grup}`, confusing a recipient
  if it silently passed through unsubstituted. → **Mitigation**: the schema
  `.refine()` rejects the save entirely rather than allowing it through with
  a dangling `{...}` in production emails — validation happens once, at
  settings-save time, not per email.
- **[Risk]** Introducing a second update path (`updateFeedbackTemplate`)
  alongside the existing `updatePreferences` could drift or duplicate query
  logic over time. → **Mitigation**: scoped tightly to the three new
  columns only; accent/density/sidebarCollapsed keep using the existing
  function unchanged — no behavior change to today's settings flow.
- **[Trade-off]** Resolving the template from `group.tutorId` (not the
  sender) means an admin sending on a tutor's behalf sees a preview/result
  using that tutor's prose, not their own. → **Mitigation**: intentional —
  the proposal explicitly says "carrega les preferències del tutor del grup
  (no de qui envia)"; the recipient should get "their" tutor's voice
  regardless of who happened to press send.

## Migration Plan

Additive only: one new migration (three nullable columns, no default, no
backfill needed), a new repository function, a grown pure function
signature, one new resolve-and-pass step in the service, and a new settings
UI section. No changes to existing rows' behavior — every existing user
reads as `NULL` for the three new columns, which is exactly "use system
default," so this ships with zero visible change until a tutor opts in.

## Open Questions

None outstanding — the three-state update semantics, placeholder validation
location, and tutor-vs-sender resolution are settled above.
