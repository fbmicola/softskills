# Roadmap — pending / future OpenSpec changes

Living list of things decided but not yet built. Turn each into an OpenSpec
change (`/opsx:new`) when its turn comes.

## Small / medium changes (pending)

- **Update-on-reimport for student import** (optional — decide if wanted): the
  student import is add-only and deduplicates by email, so re-importing an
  ieduca export whose emails changed (e.g. personal → institutional) creates
  duplicates instead of updating. If useful, add an "update existing students"
  mode that matches on name (not only email) and refreshes the email/fields of
  a student already in the group, rather than inserting a duplicate. Needs a
  clear match key and a confirmation step. (Prompted by the two-file email
  mismatch; left as its own future change.)

## Larger future features (pending)

- **End-of-year student migration (admin)**: admin dashboard actions, **per
  group**, to **migrate the promoted students** to another group (1r → 2n, or
  group A → group B): move every student whose `promotes` is set from the source
  group to the chosen target. Tutor only marks promotion; the admin performs the
  migration. Needs: source→target selection, moving `students.group_id`, and
  deciding what happens to the moved students' grades/competency assignments
  (likely reset in the new group). Sizeable; own change. (User will detail later.)

- **Import users via spreadsheet** (future, separate from the student import
  which is already shipped): bulk-import *users* (tutors/observers) from a
  spreadsheet with a **downloadable template**.


- **Feedback tab (per group)**: a new tab on the group page — for each student a
  text field holds a comment **generated from that student's competency grades**
  via a general "generar" action; plus a general **"Enviar feedback"** action
  that emails each student's generated feedback from the tutor's email. Needs:
  comment generation (template or AI — decide), email-sending infrastructure
  (provider — decide), per-group-write authorization. Tab is reserved in the
  dashboard ("Feedback — aviat"). Sizeable; own change.

## Done (shipped)

Auth (local + Google allow-list, roles), UI foundation + tokens, app shell,
users/groups management, responsive + icon actions, forms + sidebar polish,
students (+ photo, + `promotes` flag, + admin entry point), competencies +
weights, grades + final score, group dashboard, snapshots (save/restore/history
+ delete), grade-preservation fix on weight edits, xlsx export, sortable +
paginated lists, the evaluation matrix mobile card layout, tutor-managed group
observers (compact observer UI + candidates endpoint), the accent theming
audit (accent chain wired end-to-end + sidebar active-item state), unique group
names, and the ieduca student spreadsheet import (add-only, per group).

## Environment note (not a change)

- Dev-mode "compiling" slowness is Next.js dev behaviour; use
  `npm run dev -- --turbopack`, and production (`next build && next start`) has
  no per-request compile.
