# Roadmap — pending / future OpenSpec changes

Living list of things decided but not yet built. Turn each into an OpenSpec
change (`/opsx:new`) when its turn comes.

## Decided pivot — promotion is manual, not an academic-year rollover

Automatic year rollover was dropped: promotion redistributes students across
groups (a 1r A student can go to 2n B, split across groups), so the system can't
derive the destination. Groups stay **permanent containers**; students **move
between groups manually**. The **studies catalog + group level** (already
shipped) stays for classification (its `num_courses` is now just informational,
no longer used for a rollover). The full academic-year model is **shelved** —
revisit only if true multi-year history/restore is ever required. History is
served instead by the "full backup ZIP" below.

_(Nothing pending here — the manual-promotion pivot's changes are all shipped.
The only open item is the optional student-import update-on-reimport above.)_

## Pending

### Content-Security-Policy (CSP)
Explicitly deferred from the 2026-09-11 security hardening change. App Router
nonce-based CSP requires per-request nonce generation and threading it through
every `<script>` and `<style>` tag — a bigger, separate change. Should be the
next security iteration once the rest of the hardening is live and stable.

## Done (shipped)

Auth (local + Google allow-list, roles), UI foundation + tokens, app shell,
users/groups management, responsive + icon actions, forms + sidebar polish,
students (+ photo, + `promotes` flag, + admin entry point), competencies +
weights, grades + final score, group dashboard, snapshots (save/restore/history
+ delete), grade-preservation fix on weight edits, xlsx export, sortable +
paginated lists, the evaluation matrix mobile card layout, tutor-managed group
observers (compact observer UI + candidates endpoint), the accent theming
audit (accent chain wired end-to-end + sidebar active-item state), unique group
names, the ieduca student spreadsheet import (add-only, per group), the
studies catalog + group study/level classification, the **ieduca user import**
(admin-only bulk create from the G Suite CSV, global local/Google mode, robust
CSV parse with delimiter detection + mojibake repair, add-only), the **users bulk
delete** (admin multi-select on the users list, best-effort delete skipping-and-
reporting group tutors and the acting admin, plus the `feedback_sends` sender FK
relaxed to `ON DELETE SET NULL` so senders can be deleted while the audit row
survives), the **idle auto-logout** (admin-configurable inactivity timeout on a
new `app_settings` singleton + `settings` capability; client idle watcher with a
pre-logout warning and cross-tab sync, and server-side sliding invalidation via
the JWT so a stale session fails closed), the **admin landing dashboard** (new
`dashboard` capability: KPI cards, groups-by-study/level and final-score-band
charts, login/feedback donuts, a system-health panel, recent-activity feed and
quick actions — server-aggregated behind `requireAdmin`, with Recharts), the
**full backup ZIP**
(admin download, one xlsx per group reusing the evaluation export), and
**manual student moves** — phase 1 (admin-only move endpoint + "moure l'alumnat
que promociona a…" on the Alumnes tab; grades/origin-snapshots cleared and
`promotes` reset, transactional) and phase 2 (free multi-select on the students
list with a `DataTable` selection primitive + bulk move/delete bar), and the
**Feedback tab** (deterministic template email of competency scores + final
grade, per-student eligibility, Postmark batch send with BCC to the tutor,
1-send-per-group-per-hour rate limit, `feedback_sends` audit log, and
send progress/success states), and the **editable feedback preview** (group-writer
edits each eligible student's body in situ before sending — ephemeral page state,
validated per-student overrides applied server-side only to eligible students,
nothing persisted), and the **per-tutor feedback template** (each tutor edits the
salutation/intro/closing prose from settings — stored on `user_preferences`,
`{nom}`/`{grup}` placeholders, fixed scores/final/footer blocks intact, group
tutor's template applied regardless of sender; also formalized the
`user-preferences` capability spec), and the **security hardening** (per-IP
brute-force rate limit on credential login — 5 attempts / 15-min window,
in-memory Map, Catalan lockout message — plus baseline HTTP hardening headers
on every response via `next.config.mjs`; CSP explicitly deferred).

## Environment note (not a change)

- Dev-mode "compiling" slowness is Next.js dev behaviour; use
  `npm run dev -- --turbopack`, and production (`next build && next start`) has
  no per-request compile.
