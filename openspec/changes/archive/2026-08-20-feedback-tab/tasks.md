## 1. Migration

- [x] 1.1 Create `server/db/migrations/0013_create_feedback_sends.sql` with
      the `feedback_sends` table (`id`, `group_id` → `groups` cascade,
      `student_id` → `students` cascade, `sent_by_user_id` → `users`
      restrict, `recipient_email`, `status` (`'sent' | 'failed'`),
      `postmark_message_id`, `error_message`, `created_at`) and an index on
      `(group_id, created_at DESC)`. Run the migration locally.

## 2. Feedback module: pure logic

- [x] 2.1 Create `server/modules/feedback/feedback.template.ts`: centralized
      Catalan strings (salutation, competency-list formatting, footer
      disclaimer) and a pure `buildFeedbackEmail(student, matrixRow, group):
      { subject: string; body: string }` function, DB-free.
- [x] 2.2 Create `server/modules/feedback/feedback.eligibility.ts`: pure
      `checkEligibility(row: MatrixRow, email: string | null): { eligible:
      true } | { eligible: false; reason: "missing-grades" | "missing-email"
      }`, missing-grades takes precedence when both are missing.
- [x] 2.3 Unit-test `feedback.template.ts`: body includes every competency +
      score, the rounded final score, the fixed footer; strings come only
      from the centralized template (no ad-hoc concatenation elsewhere).
- [x] 2.4 Unit-test `feedback.eligibility.ts`: all four combinations of
      grades-complete × email-present, missing-grades precedence when both
      are missing.

## 3. Feedback module: repository and Postmark gateway

- [x] 3.1 Create `server/modules/feedback/feedback.repository.ts`:
      `insertSend(entry)` (one row per student per attempt) and
      `latestSendAt(groupId): Promise<Date | null>` (`MAX(created_at)` for
      the group), both through the shared `pool`.
- [x] 3.2 Create `server/modules/feedback/postmark.gateway.ts`: isolates the
      Postmark batch call — `sendBatch(messages): Promise<{ studentId: string;
      ok: boolean; postmarkId?: string; error?: string }[]>` — a single
      `fetch` `POST https://api.postmarkapp.com/email/batch` with
      `X-Postmark-Server-Token` from `process.env.POSTMARK_SERVER_TOKEN`,
      `From`/`ReplyTo` from `POSTMARK_FROM_EMAIL` (+ `POSTMARK_FROM_NAME`),
      `MessageStream` from `POSTMARK_MESSAGE_STREAM`. No new npm dependency.
- [x] 3.3 Unit-test `feedback.repository.ts` against the test DB:
      `insertSend` persists all fields correctly for both `sent` and
      `failed`; `latestSendAt` returns `null` for a group with no sends and
      the newest `created_at` otherwise.
- [x] 3.4 Unit-test `postmark.gateway.ts` by mocking `fetch`: request shape
      (From/ReplyTo/Bcc/MessageStream/token header) is correct; a per-message
      error in Postmark's response maps to `{ ok: false, error }` for that
      student without failing the others.

## 4. Feedback module: service and schema

- [x] 4.1 Create `server/modules/feedback/feedback.schema.ts` (minimal —
      the send endpoint takes no client-supplied student list; keep for
      symmetry with other modules and any future fields).
- [x] 4.2 Create `server/modules/feedback/feedback.service.ts`:
      `previewFeedback(groupId): Promise<{ eligible: PreviewEntry[]; omitted:
      { studentId, name, reason }[] }>` (calls `grades.service.getMatrix`,
      `feedback.eligibility`, `feedback.template` for the preview body) and
      `sendFeedback(groupId, sentByUserId): Promise<SendResult>`: checks
      `latestSendAt` against the 60-minute window (throws `ConflictError`
      with the next-available time if too soon), recomputes eligibility
      server-side, resolves the tutor's email via `users.service.getUserById`
      for BCC, builds each eligible student's message, calls
      `postmark.gateway.sendBatch`, records one `feedback_sends` row per
      attempted student via the repository, and returns a summary (sent
      count, failed list, omitted list).
- [x] 4.3 Unit-test `feedback.service.ts` (mocking `grades.service`,
      `students`/`groups`/`users` lookups, the repository, and the gateway):
      rate-limit rejection with the correct next-available time; eligible
      students are sent and recorded as `sent`; a gateway-reported failure is
      recorded as `failed` and surfaced in the result; omitted students never
      reach the gateway.

## 5. API route

- [x] 5.1 Create `app/api/groups/[id]/feedback/preview/route.ts` (`GET`):
      `requireGroupRead`, calls `previewFeedback(id)`, returns the
      eligible/omitted lists (used by the tab's list + preview UI).
- [x] 5.2 Create `app/api/groups/[id]/feedback/send/route.ts` (`POST`):
      `requireGroupWrite`, calls `sendFeedback(id, session.user.userId)`,
      returns the send summary; `errorToResponse` maps the rate-limit
      `ConflictError` to `409`.

## 6. UI: Feedback tab

- [x] 6.1 Create `app/(app)/groups/[id]/feedback-panel.tsx`: fetches/receives
      the preview (eligible + omitted students), renders a read-only
      `DataTable` listing every student with eligibility status (and reason
      when omitted) and an expandable/inline preview of the composed email
      for eligible students.
- [x] 6.2 Add the "Enviar feedback" action (visible only when `canWrite`)
      wired to the existing `ConfirmDialog` primitive, whose description
      states how many students will receive the email and how many are
      omitted (with reasons); on confirm, POST to
      `/api/groups/[id]/feedback/send`, show the rate-limit or per-student
      failure messages in plain Catalan on error, and refresh the preview on
      success.
- [x] 6.3 Send feedback (progress + success states): while the POST is in
      flight, disable the confirm/send button and show an "Enviant…" label
      (and/or spinner) so a second click cannot start another send; keep the
      dialog non-dismissable during the request. On success, close the dialog
      and show a plain-Catalan success confirmation in the panel ("S'ha enviat
      el feedback correctament") with the sent count and any omitted/failed
      students; on error, re-enable the button and show the error message.
- [x] 6.4 Wire `feedback-panel.tsx` into `group-dashboard.tsx`'s Feedback tab,
      replacing the `ComingSoon` placeholder; pass `canWrite` (already
      threaded) through.

## 7. Verification

- [x] 7.1 Run `npm run test` and confirm all new and existing tests pass.
      (276 tests, all green.)
- [x] 7.2 Run `tsc --noEmit` and `npm run lint`, confirm both are clean.
      (Both clean.)
- [x] 7.3 Manually run the app with a real `POSTMARK_SERVER_TOKEN` (or a
      Postmark sandbox/test token): open the Feedback tab as a tutor, confirm
      eligible/omitted students and the email preview look correct, send
      feedback, confirm the BCC lands with the tutor, confirm a second send
      within the hour is rejected with the correct next-available time, and
      confirm an observer sees the list without the send action.
