## Why

`CLAUDE.md` now mandates a form convention we don't yet follow: required fields
must be marked with a red asterisk (`*`) next to the label — never the bare word
"obligatori" — with optional fields left unmarked. Our existing forms (users,
groups, students) give no visual required/optional cue at all. Separately, when
the sidebar is collapsed the user avatar's circle overflows the collapsed width
and spills across the divider — a visible layout glitch. Both are
presentation-only polish that bring the UI in line with the design system.

## What Changes

- **Required-field marker**: introduce a single shared way to mark a required
  form field — a red asterisk (`*`) next to the label, driven by a shared
  token/colour for the marker — and apply it uniformly to the existing forms
  (users, groups, students). Optional fields carry no marker. Build it into the
  shared form primitive (a small `FieldLabel`/field wrapper used by
  `EditDialog` forms) so future forms inherit the convention for free. Inline
  validation errors already exist and are kept.
- **Collapsed-sidebar avatar fix**: constrain the account avatar's size/container
  so it stays within the collapsed sidebar width (and above the divider) instead
  of overflowing, in both the collapsed and expanded states.

**Out of scope**: any domain logic, validation rules, data model, or migration
change. This is presentation only — no field becomes newly required; we only
surface which fields already are.

## Capabilities

### New Capabilities
- `forms`: shared form-presentation conventions used across every management
  form. This change introduces it with the required-field-marker requirement
  (red asterisk next to the label, shared marker token, optional fields
  unmarked, inline errors retained), stated once so users/groups/students and
  all future forms comply through the shared primitive rather than each spec
  restating it.

### Modified Capabilities
- `app-shell`: the account/identity section requirement gains a constraint that
  the avatar stays within the collapsed sidebar width (no overflow across the
  divider) in both collapsed and expanded states.

## Impact

- **New**: a small tokenized form-field primitive (e.g. `components/field.tsx`
  or a `FieldLabel` with a required marker) and a `--required-marker` (or
  reused danger) token; used by the create/edit forms.
- **Modified**: `app/(app)/admin/users/users-admin.tsx`,
  `app/(app)/admin/groups/groups-admin.tsx`, and
  `app/(app)/groups/[id]/students-manager.tsx` — labels adopt the required
  marker via the shared primitive.
- **Modified**: `components/shell/sidebar-content.tsx` (and/or the avatar
  container) — avatar sizing/containment when collapsed.
- **No impact** on server modules, auth, data model, or migrations.
