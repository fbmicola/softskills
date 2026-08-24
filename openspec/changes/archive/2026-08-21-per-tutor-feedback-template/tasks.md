## 1. Migration

- [x] 1.1 Create `server/db/migrations/0014_add_feedback_template_to_user_preferences.sql`
      adding nullable `feedback_salutation TEXT`, `feedback_intro TEXT`,
      `feedback_closing TEXT` to `user_preferences` (no default — existing
      rows get `NULL`, meaning "use system default"). Run the migration
      locally.

## 2. user-preferences: types, schema, repository

- [x] 2.1 Add `feedbackSalutation`, `feedbackIntro`, `feedbackClosing`
      (`string | null`) to `UserPreferences` in
      `server/modules/user-preferences/user-preferences.types.ts`, and to
      `DEFAULT_USER_PREFERENCES` (all `null`).
- [x] 2.2 Add a shared `applyPlaceholders(text, { nom, grup }): string` pure
      helper (framework-free, importable by both server and client code) and
      an `ALLOWED_PLACEHOLDERS` list, in a location with no Node-only
      dependencies (e.g. `server/modules/feedback/feedback.template.ts` or a
      small shared module) — used both by composition and by schema
      validation/the settings preview.
      (Placed in `lib/feedback-template.ts`, alongside `lib/color.ts`'s
      cross-cutting pure utilities.)
- [x] 2.3 Add the three fields to `userPreferencesUpdateSchema`
      (`server/modules/user-preferences/user-preferences.schema.ts`):
      `z.string().max(500, "...").nullable().optional()` each, plus a
      `.refine()` rejecting any `{...}` token in any of the three fields that
      isn't `{nom}` or `{grup}`, with a plain-Catalan message.
- [x] 2.4 Add `updateFeedbackTemplate(userId, patch)` to
      `user-preferences.repository.ts`: `patch`'s three fields are each
      `string | null | undefined`; build the `UPDATE` query including only
      the keys actually present in `patch` (a fixed switch over the three
      known column names), so an explicit `null` sets the column to `NULL`
      while an absent key leaves it untouched. Update `findPreferencesByUserId`
      / `createDefaultPreferences` / `updatePreferences`'s row mapping to
      include the three new columns (read-through, unaffected by the
      COALESCE path used for the existing three fields).
- [x] 2.5 Unit-test the schema: accepts valid `{nom}`/`{grup}` templates and
      `null` (reset); rejects an unknown placeholder, an over-length field,
      and confirms omitted vs `null` fields both parse but carry different
      downstream meaning (see 2.6).
- [x] 2.6 Unit-test `updateFeedbackTemplate` against the test DB: setting a
      field to a string persists it; setting a field to `null` clears it to
      `NULL`; omitting a field from `patch` leaves its previously stored
      value untouched.

## 3. user-preferences: service and route

- [x] 3.1 Update `updateOwnPreferences` in `user-preferences.service.ts` to
      route the three template fields to `updateFeedbackTemplate` and the
      existing three fields to `updatePreferences` (both operating on the
      same row; call both when a request touches fields from each group,
      skip whichever isn't touched).
- [x] 3.2 Confirm `PATCH /api/user-preferences` (already generic) requires no
      route changes beyond the schema already covering the new fields;
      verify manually or via a route-level check that a request with only
      template fields succeeds.
      (Confirmed: the route already forwards `parsed.data` unchanged to
      `updateOwnPreferences`, no route code needed updating.)

## 4. feedback.template.ts: template-aware composition

- [x] 4.1 Add an optional `template?: { salutation: string | null; intro:
      string | null; closing: string | null }` parameter to
      `buildFeedbackEmail`. For each of the three slots, use the resolved
      value (trimmed) if non-empty, applying `{nom}`/`{grup}` substitution;
      otherwise fall back to the existing default string/behavior. `closing`
      has no forced default — an unset/empty closing simply adds nothing;
      the footer stays unconditional and unchanged.
- [x] 4.2 Unit-test the template-aware composition in
      `feedback.template.test.ts`: no `template` argument (or all-null)
      produces today's exact default body; a custom salutation/intro/closing
      is substituted and appears in the body; `{nom}`/`{grup}` are replaced
      correctly; fixed blocks (competency lines, final line, footer) are
      always present and unaffected by any template content.

## 5. feedback.service.ts: resolve the tutor's template

- [x] 5.1 Update `buildPreview` in `feedback.service.ts` to fetch the
      group's tutor's preferences via
      `userPreferences.getOrCreatePreferences(group.tutorId)` alongside the
      existing tutor lookup, and pass
      `{ salutation: prefs.feedbackSalutation, intro: prefs.feedbackIntro,
      closing: prefs.feedbackClosing }` into every `buildFeedbackEmail` call
      for that group.
- [x] 5.2 Unit-test in `feedback.service.test.ts`: the composed body for a
      group reflects the group's tutor's saved template (mock
      `getOrCreatePreferences` to return a custom template and assert it
      appears in `previewFeedback`'s eligible entries); an admin sending
      (not the tutor) still uses the group's tutor's template, not any
      preferences of the sending admin.

## 6. UI: settings screen

- [x] 6.1 Add a "Plantilla de feedback" section to
      `app/(app)/settings/settings-form.tsx` (or a sibling component
      following its fetch-on-load/save-on-change pattern): three fields
      (salutation, intro, closing — closing marked optional), a static list
      of the two available placeholders, and a live preview panel using the
      shared `applyPlaceholders` helper with example data (`{nom}` →
      "Aina", `{grup}` → "2n A").
- [x] 6.2 Add a "Restaura per defecte" action per field that PATCHes that
      field to `null` and clears the field's local state back to empty
      (showing the default text in the preview).
- [x] 6.3 Thread the three fields' initial values from the settings page's
      server component into `SettingsForm`'s props, matching how
      `initialAccentColor`/`initialDensity` are already threaded.

## 7. Verification

- [x] 7.1 Run `npm run test` and confirm all new and existing tests pass.
      (315 tests, all green.)
- [x] 7.2 Run `tsc --noEmit` and `npm run lint`, confirm both are clean.
      (Both clean.)
- [x] 7.3 Manually run the app: as a tutor, set a custom salutation/intro
      with `{nom}`/`{grup}`, save, open a group's Feedback tab and confirm
      the preview reflects the custom prose with placeholders substituted
      and the fixed blocks unchanged; reset a field to default and confirm
      it reverts; confirm an admin sending feedback for that tutor's group
      still sees the tutor's template, not their own; confirm saving an
      invalid placeholder is rejected with a clear message.
