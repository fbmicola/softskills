## 1. Schema

- [x] 1.1 Add `overrides` to `server/modules/feedback/feedback.schema.ts`:
      `sendFeedbackSchema = z.object({ overrides: z.array(z.object({
      studentId: z.string().uuid(), body: z.string().min(1).max(10000)
      })).optional() })`, with plain-Catalan messages consistent with the
      rest of the schema.
- [x] 1.2 Unit-test the updated schema: accepts a payload with and without
      `overrides`; rejects a non-uuid `studentId`, an empty `body`, and a
      `body` over the length limit.

## 2. Service

- [x] 2.1 Update `server/modules/feedback/feedback.service.ts`'s
      `sendFeedback` to accept the parsed `overrides` (via its
      `SendFeedbackInput`), build a `Map<studentId, body>` from them, and use
      `overrides.get(student.studentId) ?? student.body` when constructing
      each eligible student's `FeedbackMessage`. No change to eligibility,
      the rate-limit check, or `insertSend` calls.
- [x] 2.2 Unit-test the override behavior in `feedback.service.test.ts`: an
      eligible student with a valid override is sent with the override body
      (not the template body); an eligible student with no override still
      gets the template body; an override for a `studentId` that is not in
      the recomputed eligible list (omitted or unknown) is ignored — no
      message is sent for it and no `feedback_sends` row is written for it
      beyond what eligibility already determines.

## 3. API route

- [x] 3.1 Update `app/api/groups/[id]/feedback/send/route.ts` to parse the
      request body with the updated `sendFeedbackSchema` (`safeParse`,
      matching the existing route convention; a malformed `overrides` entry
      rejects the whole request with `400`) and pass the parsed input
      (including `overrides`) to `sendFeedback`.

## 4. UI: editable preview

- [x] 4.1 In `app/(app)/groups/[id]/feedback-panel.tsx`, add an `edits:
      Map<string, string>` state (student id → edited body). Change the
      eligible-row preview in `renderRowExtra` from a static `<p>` to a
      `<textarea>` whose value is `edits.get(studentId) ?? entry.body`,
      updating the map on change. Omitted rows remain non-editable
      (unchanged).
- [x] 4.2 Add a "Restaura plantilla" action next to each eligible student's
      editable field (visible only once that student has an entry in
      `edits`) that removes the student's entry from the map, reverting the
      field to `entry.body`.
- [x] 4.3 On "Enviar feedback" confirm, build `overrides` from `edits`
      filtered to student ids currently present in `preview.eligible`, POST
      `{ overrides }` (omit the key when `edits` is empty) to
      `/api/groups/[id]/feedback/send`, and clear `edits` (`new Map()`)
      alongside the existing `refresh()` call on success.

## 5. Verification

- [x] 5.1 Run `npm run test` and confirm all new and existing tests pass.
      (285 tests, all green.)
- [x] 5.2 Run `tsc --noEmit` and `npm run lint`, confirm both are clean.
      (Both clean.)
- [x] 5.3 Manually run the app as a group-writer: edit one eligible
      student's body, leave another untouched, confirm "Restaura plantilla"
      reverts the edited one, send feedback and confirm (via Postmark
      activity or logs) the edited student received the edited text while
      the other received the template text, confirm reloading the tab before
      sending discards any edit, and confirm omitted students show no
      editing affordance.
