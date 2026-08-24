## Context

The Feedback tab (`feedback-panel.tsx`) already fetches a preview
(`GET /api/groups/[id]/feedback/preview` → `previewFeedback`) split into
`eligible`/`omitted` students, and sends via
`POST /api/groups/[id]/feedback/send` (`sendFeedback`), which takes no body
today (`sendFeedbackSchema = z.object({})`). `sendFeedback` always
recomputes eligibility and the group's tutor/messages from current DB state
via the internal `buildPreview` helper, then calls Postmark and records one
`feedback_sends` row per attempted student — the body itself is never
persisted. This change adds an optional, ephemeral per-student body override
on top of that flow, without touching eligibility, the rate limit,
authorization, the Postmark gateway, or the audit log's shape.

## Goals / Non-Goals

**Goals:**
- Make each eligible student's previewed body an editable field, seeded from
  the deterministic template, with a per-student "Restaura plantilla" action.
- Edits live only in the tab's React state — no new table/column, no
  `localStorage`, nothing that survives a reload or navigating away.
- `sendFeedback` uses a validated per-student override when supplied, falling
  back to the freshly-composed template body otherwise — and an override for
  a student who isn't (or is no longer) eligible is silently ignored, never
  treated as an error and never able to introduce a new recipient.
- Keep the subject template-only (not part of this change).

**Non-Goals:**
- No persistence of edits (no migration, no new column on `feedback_sends`).
- No editable base/shared template (a future change).
- No subject editing.
- No change to eligibility, rate-limit, authorization, BCC, or the Postmark
  gateway.

## Decisions

- **Overrides are validated and applied by student id, not by array
  position.** `feedback.schema.ts` gains
  `sendFeedbackSchema = z.object({ overrides: z.array(z.object({ studentId:
  z.string().uuid(), body: z.string().min(1).max(10000) })).optional() })`.
  10,000 characters is a generous ceiling for a short feedback email (the
  deterministic template itself is a few hundred characters even for a
  group with many competencies) — it exists only to cap payload size, not to
  constrain realistic editing. The route's existing `safeParse` convention
  applies: a malformed `overrides` entry (bad uuid, empty/over-long body)
  rejects the whole request with `400`, consistent with every other write
  endpoint in this codebase — there's no partial-apply ambiguity to resolve
  since the UI always sends a body that already passed its own textarea
  constraints.
- **`sendFeedback` builds an override lookup (`Map<studentId, body>`) from
  the validated array once, then consults it per eligible student** while
  building the `FeedbackMessage[]` list — `overrides.get(student.studentId)
  ?? student.body` (the freshly-recomposed template body from
  `buildPreview`, unchanged). Because the lookup is only consulted while
  iterating the *already-recomputed eligible list*, an override entry for a
  student who fell out of eligibility (or never was eligible, or doesn't
  belong to the group) is simply never read — no explicit "ignore" branch
  needed, the existing eligible-only iteration already guarantees it. This
  keeps the recompute-on-send guarantee from the original design intact:
  what changes is *which body text* is used per eligible student, never
  *who* receives one.
- **The template body stays the seed, not a required minimum.** An override
  entirely replaces the sent body for that student (no merge/diff against
  the template) — matches "the edited body is what goes out" from the
  proposal. `feedback_sends.error_message`/`recipient_email` etc. are
  unaffected; the row still never stores body text, edited or not.
- **UI**: `feedback-panel.tsx`'s per-row preview (`renderRowExtra`, currently
  a read-only `<p>`) becomes a `<textarea>` for eligible rows, value =
  `edits.get(studentId) ?? entry.body` (a `Map<string, string>` of
  student-id → edited body, `useState`). Editing calls `onChange` to set the
  map entry; "Restaura plantilla" *removes* the entry (not sets it back to
  the template string) so the field reflects whatever `previewFeedback`
  returns on the next load/refresh, rather than freezing a stale copy.
  Omitted rows are never expandable/editable — the existing
  `r.kind === "eligible"` gate on the preview toggle already ensures this,
  unchanged.
- **On confirm, the client builds `overrides` from the edits map, filtered to
  eligible student ids currently in `preview.eligible`** (defense in depth —
  the server already only reads entries for eligible ids, but there's no
  reason to send stale overrides for a student who scrolled out of
  eligibility since the last preview refresh) and POSTs
  `{ overrides }` — omitting the key entirely when the map is empty, so the
  request body for an all-template send is unchanged from today's `{}`.
  **Edits are cleared from state after a successful send** (`setEdits(new
  Map())`) alongside the existing `refresh()` call, consistent with "no
  persistence" — a fresh preview means fresh seeds next time.

## Risks / Trade-offs

- **[Risk]** A tutor could paste something inappropriate or personally
  identifying into the free-text override with no server-side content
  review. → **Mitigation**: this is an explicit, accepted trade-off of
  giving a group-writer edit control (same trust level as any other
  `requireGroupWrite` action in this app, e.g. editing a student record
  directly) — out of scope to add content moderation here.
- **[Risk]** Losing an in-progress edit on accidental navigation/reload, with
  no draft recovery. → **Mitigation**: this is the explicitly requested
  behavior ("efímera... no s'ha de persistir"), not a bug; the confirmation
  dialog's copy could later mention unsent edits if this becomes a reported
  pain point, but that's not required by this change.
- **[Trade-off]** Overrides are matched by `studentId`, not validated against
  a hash/version of the template, so an edit based on stale data (e.g. a
  grade changed after the tutor started editing but before they hit send)
  is sent as-is rather than re-validated against the new template. →
  **Mitigation**: acceptable — the tutor explicitly chose to override the
  text; forcing a diff/re-confirmation flow is unnecessary complexity for a
  same-session, single-user editing action.

## Migration Plan

Additive only: a new optional request field, a new schema field, service
logic, and UI editing state. No DB migration — `feedback_sends` is untouched
(it never stored the body, and still doesn't). Nothing to roll back beyond
reverting the change.

## Open Questions

None outstanding — the override length cap, ignore-by-omission mechanism for
non-eligible ids, and the "restore removes rather than resets" UI behavior
are settled above.
