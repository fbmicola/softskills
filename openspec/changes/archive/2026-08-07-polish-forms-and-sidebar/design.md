## Context

Two presentation-only issues, no domain logic. See `proposal.md` for the why.

**Forms.** Every create/edit form (users, groups, students) currently renders
labels as plain text inside a `<label class="flex flex-col gap-1 text-sm">`
wrapper, with the native `required` attribute on some inputs but **no visual
required/optional cue**. `CLAUDE.md` now requires a red asterisk (`*`) next to
the label of required fields, from a shared marker token, applied uniformly, and
best baked into a shared primitive so future forms inherit it. Inline validation
errors already exist and stay.

**Sidebar avatar.** The account section is
`<div class="… border-t p-2"><div class="flex items-center gap-2 px-2 py-2">
<Avatar class="size-8">…`. Collapsed sidebar width is `--sidebar-width-collapsed`
= `3.5rem` (56px). The outer `p-2` (8px) plus the row's `px-2` (8px) leave only
56 − 32 = 24px of inner width, but the avatar is `size-8` (32px), so it overflows
by ~8px across the divider. Expanded (16rem) has ample room and looks fine.

## Goals / Non-Goals

**Goals:**
- A shared, tokenized way to mark a required field (red asterisk from a shared
  colour token), used by users/groups/students forms and inherited by future
  forms via a shared primitive.
- Optional fields carry no marker; inline errors unchanged.
- The account avatar stays within the collapsed sidebar width (and above the
  divider) in both collapsed and expanded states.

**Non-Goals:**
- Changing which fields are required, any validation rule, or error copy.
- Any server, data model, or migration change.
- A broader form-layout redesign or a new dark-mode token audit.

## Decisions

### 1. A shared `FieldLabel` primitive carries the required marker
Add a small presentational component `components/field-label.tsx`:
`<FieldLabel required>Nom</FieldLabel>` renders the label text and, when
`required`, a trailing `*` marker with an accessible hint. Forms use it inside
their existing `<label>` wrapper:
```
<label className="flex flex-col gap-1 text-sm">
  <FieldLabel required>Nom</FieldLabel>
  <Input required … />
</label>
```
Centralizing the marker in one component is what makes the convention uniform
and free for future forms — the requirement `CLAUDE.md` states. Alternative
considered: a full `Field` wrapper that also renders the input and error —
rejected as a larger refactor than this polish warrants; `FieldLabel` is the
minimal shared unit and can grow into a `Field` later.

### 2. The marker uses the shared danger colour token
The asterisk is coloured with the existing danger token (`text-destructive` /
`--destructive`) — the same "genuine danger" hue the design system already
reserves — referenced only inside `FieldLabel`, so there is a single source of
truth for the marker colour (no per-form hex). This satisfies the "shared
token/colour for the required marker" rule without inventing a parallel token.
The marker also gets `aria-hidden` on the glyph plus a visually-hidden
"(obligatori)" for assistive tech, so it is not colour-only.
Alternative considered: a dedicated `--required-marker` variable — rejected as
redundant with `--destructive`; can be split out later if the hue must diverge.

### 3. Collapsed avatar: center and drop the row's horizontal padding when collapsed
In `sidebar-content.tsx` the `collapsed` prop is already available. When
collapsed, the account avatar row uses `justify-center` and no horizontal
padding, so the 32px avatar sits inside the 40px inner width (56px − outer
`p-2`) with margin to spare and never crosses the divider; expanded keeps the
current left-aligned `px-2` layout. Same treatment for the settings/log-out rows
is unnecessary (their icons are 16px and already fit), but centering them when
collapsed is a tidy consistency win. Alternative considered: shrink the avatar to
`size-6` when collapsed — rejected, it makes the avatar smaller than needed and
still requires padding tweaks; centering fixes the root cause (padding math).

## Risks / Trade-offs

- **[Risk] Touching every form could regress layout** → Mitigation: only the
  label element changes (plain text → `FieldLabel`); the `<label>`/`Input`
  structure and spacing stay identical.
- **[Risk] Colour-only marker fails accessibility** → Mitigation: the marker
  pairs the glyph with visually-hidden "(obligatori)" text and `aria-hidden` on
  the `*`, so it is not conveyed by colour alone.
- **[Trade-off] `FieldLabel` vs full `Field`** → smaller now, but leaves the
  input/error wiring per-form; acceptable for a polish change and forward
  compatible.

## Migration Plan

1. Add `components/field-label.tsx` (label text + optional required marker).
2. Adopt it in `users-admin.tsx`, `groups-admin.tsx`, and `students-manager.tsx`
   labels; mark required fields (name/last name/email where required, code, etc.)
   and leave optional ones unmarked.
3. Fix the collapsed avatar containment in `sidebar-content.tsx`.
4. Verify `npm run lint`, `npx tsc --noEmit`, `npm run test`; eyeball forms
   (marker on required only) and the sidebar avatar collapsed + expanded.

Rollback: revert the component and the label edits; purely additive/presentational.

## Open Questions

- ~~Collapsed centering: avatar row only or all account rows?~~ **Resolved**:
  apply the collapsed centering to **all** account-section rows (avatar,
  settings, log out) for consistency; the avatar row is the functional fix, the
  others align with it.
