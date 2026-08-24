## Context

The group dashboard already computes everything a feedback email needs:
`grades.service.getMatrix(groupId)` returns each student's per-competency
grades and derived `final` (`{ raw, rounded }` via `finalScore`, half-up
rounding — the same source of truth used everywhere else, never
recomputed). `students` already has `email` (optional) and `promotes`; groups
have a `tutorId` resolvable to a `User` (with `email`) via
`users.service.getUserById`. `.env.example` already documents
`POSTMARK_SERVER_TOKEN`, `POSTMARK_MESSAGE_STREAM`, `POSTMARK_FROM_EMAIL`,
`POSTMARK_FROM_NAME`. No HTTP client library is used anywhere in this codebase
yet (`pg` for the DB, nothing else) — this is the first outbound network call
the server makes.

## Goals / Non-Goals

**Goals:**
- A deterministic, template-based email body per student (no AI, no free
  text), built entirely from DB data, with every user-facing string
  centralized (never inline in the sending logic), in Catalan.
- Clear per-student eligibility (complete final score + email present) shown
  in the UI before sending, with omitted students listed alongside a reason.
- Sending via Postmark's batch endpoint, `From`/`Reply-To` fixed to
  `info@insbaixcamp.org`, BCC to the group's tutor, on a dedicated message
  stream, reporting per-message success/failure back to the UI.
- A group-scoped rate limit (1 bulk send per group per hour) derived from a
  durable audit log, not in-memory state (survives a server restart).
- An audit trail (`feedback_sends`) of every attempted send: student, group,
  sender, recipient email, timestamp, Postmark status/id.

**Non-Goals:**
- No manual per-student text editing — the template is fully deterministic.
- No AI-generated content of any kind.
- No sending to families/guardians (handled elsewhere, via iEduca/butlletins).
- No new DB tables beyond `feedback_sends`; no changes to existing tables.
- No retry/backoff queue for failed sends in this iteration — a failure is
  reported to the UI; retrying is simply sending again (subject to the same
  rate limit).

## Decisions

- **New module `server/modules/feedback/`** following the existing
  service/repository/schema/types split:
  - `feedback.template.ts` — pure, DB-free: given a student's name, their
    graded competencies (name + score), and their rounded final score,
    returns the email subject + plain-text body. Centralizes every
    user-facing string (salutation, competency list formatting, footer
    disclaimer) as named constants/functions here — mirrors how
    `evaluation-export.builder.ts` keeps xlsx formatting DB-free and
    `students.schema.ts` centralizes validation messages.
  - `feedback.eligibility.ts` — pure: given a `MatrixRow` (from
    `grades.service.getMatrix`) and the student's `email`, returns
    `{ eligible: true }` or `{ eligible: false; reason: "missing-grades" |
    "missing-email" }`. A student can fail both checks; `missing-grades` is
    reported first (matches the proposal's order: notes, then email) since an
    ungraded student's email address is moot until they're graded.
  - `feedback.repository.ts` — SQL for `feedback_sends`: `insertSend`,
    `latestSendAt(groupId)` (for the rate limit), all through the shared
    `pool`.
  - `feedback.service.ts` — orchestrates: builds the eligible/omitted list
    for a group (`previewFeedback(groupId)`, used by both the UI preview and
    as the first step of sending), enforces the rate limit before sending,
    calls the Postmark gateway, records one `feedback_sends` row per attempted
    student (success or failure), returns a per-student result summary.
  - `feedback.schema.ts` — zod schema for the send endpoint's body (kept
    minimal: sending only needs the group id from the route, no body fields
    are required from the client since eligibility is recomputed
    server-side — see below).
- **The send endpoint recomputes eligibility server-side and ignores any
  student list from the client.** The UI's preview is exactly
  `previewFeedback(groupId)`; "Enviar feedback" POSTs with an empty/no body,
  and the service re-derives the same eligible set at send time. This closes
  the gap between "what the tutor saw in the preview" and "what actually gets
  emailed" if grades changed between opening the tab and clicking send, and
  it means the endpoint doesn't have to validate a client-supplied
  `studentIds` array against eligibility — there's nothing for a compromised
  or stale client to smuggle in.
- **Email gateway: `server/modules/feedback/postmark.gateway.ts`, built on
  the platform `fetch`, not the `postmark` npm SDK.** The batch send is one
  `POST https://api.postmarkapp.com/email/batch` call with
  `X-Postmark-Server-Token` header and a JSON array of message objects
  (`From`, `To`, `Bcc`, `ReplyTo`, `Subject`, `TextBody`, `MessageStream`),
  returning one status object per message (`{ ErrorCode, Message, ... }` per
  Postmark's API). A raw `fetch` call keeps the dependency surface at zero
  (matching this project's stated preference for minimal dependencies —
  `pg`, no ORM) and is trivially mockable in tests via `vi.mock` on the
  gateway module, exactly like `evaluation-export`'s builder/service split
  isolates formatting from I/O. The gateway is the *only* file that knows
  Postmark's request/response shape; the service works with a small
  domain type (`{ studentId, ok: boolean, postmarkId?: string; error?:
  string }[]`).
- **Rate limit is derived, not stored as separate state.** `latestSendAt(groupId)`
  reads `MAX(created_at)` from `feedback_sends` for the group (any status —
  a send attempt starts the clock, not just a successful one, so a
  send-then-immediately-retry doesn't bypass the window). The service
  computes `nextAvailableAt = latestSendAt + 60min` and rejects with a
  `ConflictError` (409, matching the existing shared error convention) whose
  message states that time if `now < nextAvailableAt`. No cron/cleanup job
  needed — the table itself is the source of truth, consistent with "no
  in-memory state" surviving restarts and multiple server instances.
- **`feedback_sends` is one row per (attempted) student per bulk send**, not
  one row per bulk send — this is what makes the audit trail answer "was
  *this* student's data emailed, to what address, when, by whom, and did it
  succeed" directly, and what `latestSendAt` needs is simply the newest
  `created_at` regardless of grouping. Schema:
  ```sql
  CREATE TABLE feedback_sends (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
    student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
    sent_by_user_id uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    recipient_email TEXT NOT NULL,
    status TEXT NOT NULL, -- 'sent' | 'failed'
    postmark_message_id TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX feedback_sends_group_id_created_at_idx ON feedback_sends (group_id, created_at DESC);
  ```
  `ON DELETE RESTRICT` on `sent_by_user_id` mirrors the "audit trail must not
  silently lose who sent something" concern; deleting a user who has sent
  feedback is blocked rather than anonymizing the record (out of scope to
  design further here — no user-deletion behavior change is in this
  proposal's Impact, so this is a deliberate, narrow restriction that simply
  surfaces as a clear error if ever hit, not a new deletion workflow).
- **UI**: the Feedback tab replaces its "aviat" placeholder with a list (reusing
  `DataTable`, read-only — no selection needed since sending is always "every
  eligible student") showing each student's name, eligibility, and omission
  reason when not eligible, a preview panel/expandable row for the composed
  email, and an "Enviar feedback" button gated on `canWrite`. Confirming opens
  the existing `ConfirmDialog` primitive stating counts ("S'enviarà a N
  alumnes; se n'ometen M: ..."). The rate-limit rejection and any per-student
  Postmark failures are surfaced as plain-Catalan messages/lists in the same
  panel — no browser alerts.

## Risks / Trade-offs

- **[Risk]** Emailing a minor's grades is sensitive personal data in transit
  and at rest (subject line/body isn't stored, but `feedback_sends` records
  that it happened). → **Mitigation**: per the proposal, family consent is
  handled offline/already agreed; this design's job is just to leave a clear
  audit trail (`feedback_sends`) and never log the email body itself anywhere
  (only recipient address + status/id are persisted).
- **[Risk]** A raw `fetch` to Postmark has no built-in retry; a transient
  network failure fails that student's send. → **Mitigation**: acceptable per
  Non-Goals (no retry queue in this iteration) — the UI reports the failure
  and the tutor can send again once the rate-limit window allows, matching
  how the rest of this app favors explicit user-triggered retries over
  hidden background jobs.
- **[Risk]** Recomputing eligibility at send time (not trusting the client)
  means the set of recipients could differ from what was last previewed if a
  grade changed in between. → **Mitigation**: this is the intended,
  safer behavior (send reflects current DB state, matching "values always
  come from BD" in the proposal) rather than a risk to avoid — documented
  explicitly so it isn't mistaken for a bug.
- **[Trade-off]** Choosing `fetch` over the official `postmark` SDK means
  manually shaping the batch request/response instead of using typed SDK
  methods. → **Mitigation**: the batch payload is small and stable (documented
  Postmark API), fully isolated in one gateway file, and avoids a dependency
  for what is otherwise one HTTP call — consistent with this project's "no
  ORM/query builder, minimal dependencies" stance applied to this new
  integration too.

## Migration Plan

Additive only: one new migration (`feedback_sends`), a new module, a new
route, and a new UI list replacing a placeholder. No changes to existing
tables or endpoints. Rollback is reverting the change and the migration;
`feedback_sends` rows are pure audit data with no other table depending on
them.

## Open Questions

None outstanding — eligibility precedence, the rate-limit derivation, the
email gateway's dependency choice, and the audit table's per-student grain
are settled above.
