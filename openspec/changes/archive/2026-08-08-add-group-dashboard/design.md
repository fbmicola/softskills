## Context

`app/(app)/groups/[id]/page.tsx` today is a server component that loads the
group, its students, its competency set, the catalog, and `canWrite`, then
stacks a "Capacitats" section and an "Alumnes" section. `CLAUDE.md` (Group
dashboard) wants this reorganized into a header + always-visible summary metrics
strip + full-width tabs (Alumnes, Capacitats, Avaluació default, Feedback
reserved), with reserved header/toolbar actions placed but inert. This is a
composition of existing pieces — no new domain logic, no migration. There is no
`Tabs` primitive yet (`components/ui/` has avatar/button/collapsible/dialog/
input/sheet/switch/table). See `proposal.md` for scope.

## Goals / Non-Goals

**Goals:**
- Reorganize the group page into header + metrics strip + full-width tabs.
- Reuse `StudentsManager` and `CompetenciesSection` unchanged inside their tabs.
- Compute the summary metrics from existing data; render "—" for metrics with no
  data yet (the average).
- Place the reserved actions ("Guardar avaluació actual", "Exportar xlsx") and
  the Avaluació/Feedback tabs as inert, clearly-"aviat" placeholders.
- Keep `requireGroupRead` on the page and `requireGroupWrite`-gated write
  affordances (observers read-only); no guard change.

**Non-Goals:**
- The grade matrix, final score, `promotes`, real xlsx export, Feedback
  functionality (later changes).
- Any data/model/migration/server change.

## Decisions

### 1. Server page computes metrics; a client `GroupDashboard` composes the UI
The page (server) keeps loading what it already loads and additionally derives a
plain `metrics` object, then passes data + `canWrite` into a new client
`GroupDashboard` component that renders the header, the metrics strip, and the
tabs (tab state is client-side). Students/competencies sections are already
client components, so the tab shell must be a client component; the page stays
the data/authonly boundary.

### 2. Metrics are derived from existing data only; missing data shows "—"
- **Alumnes**: `students.length`.
- **Capacitats**: `assigned.length` (assigned competencies).
- **Estat dels pesos**: from the assigned set — `sense capacitats` when empty
  (neutral), `100%` (success/green) when the weights sum to 100, otherwise the
  not-balanced warning showing the current sum (danger/amber). Reuses the same
  rule the competencies section already enforces.
- **Mitjana del grup**: no grades exist yet, so this is `null` and renders "—".
  The metric tile is present (so the dashboard is complete) but shows no invented
  value.
Metrics are computed server-side and passed down as primitives; the strip is
always visible above the tabs, for every reader.

### 3. Tabs: a small tokenized, accessible tab component (no new dependency)
Add a minimal client tab component (a tablist of `role="tab"` buttons with
`aria-selected` + `aria-controls`, and `role="tabpanel"` panels), full-width,
tokenized (accent underline/hairline for the active tab, no hardcoded colours),
mobile-friendly. Default active tab is **Avaluació**. Alternative considered:
add a shadcn/base-ui `Tabs` primitive under `components/ui/` — reasonable, but
these four tabs (two reserved states, one default) are simple enough that a
small in-change component avoids introducing and styling a new dependency; it
can be promoted to `components/ui/tabs.tsx` later if reused. The tab set is not
persisted (ephemeral UI state); it always opens on Avaluació per `CLAUDE.md`.

### 4. Tab contents
- **Alumnes**: `<StudentsManager>` moved in unchanged.
- **Capacitats**: `<CompetenciesSection>` moved in unchanged.
- **Avaluació** (default): an empty-state placeholder ("La matriu d'avaluació
  arribarà aviat.") ready to host the future grade matrix, with a reserved
  **"Exportar xlsx"** button in its toolbar rendered disabled with an "aviat"
  hint.
- **Feedback**: a reserved tab whose panel shows an "aviat" empty state; the tab
  is selectable (so users can see it is coming) but has no functionality.

### 5. Reserved actions are visibly-inert placeholders, gated to writers
"Guardar avaluació actual" (header) and "Exportar xlsx" (Avaluació toolbar) are
rendered as **disabled** buttons with a native `title`/hint of "aviat" and
`aria-disabled`, never as active-looking buttons. They are shown only when
`canWrite` (admin/tutor); observers, who are read-only, do not see them. The
header label is exactly "Guardar avaluació actual" — never "foto" — since a
teacher reads it literally.

## Risks / Trade-offs

- **[Risk] Moving the sections into tabs regresses their behavior** →
  Mitigation: `StudentsManager` and `CompetenciesSection` are used as-is with the
  same props; only their container changes.
- **[Risk] A hand-rolled tab component misses accessibility** → Mitigation:
  proper `role="tab"`/`tabpanel`, `aria-selected`, `aria-controls`, and
  keyboard focusability; kept minimal and tokenized.
- **[Risk] Reserved buttons look clickable** → Mitigation: they are truly
  disabled with an "aviat" hint, not dead active-looking buttons.
- **[Trade-off] Custom tabs vs a shared primitive** → smaller now; promotable to
  `components/ui/tabs.tsx` if another screen needs tabs.

## Migration Plan

1. Add the small tokenized tab component (or `components/ui/tabs.tsx`).
2. Add `GroupDashboard` (header + metrics strip + tabs) plus the Avaluació and
   Feedback placeholder panels and the reserved disabled actions.
3. Update `page.tsx` to compute `metrics` and render `GroupDashboard`, passing
   the existing students/competencies/catalog data and `canWrite`; move the two
   sections into their tabs.
4. Verify `npm run lint`, `npx tsc --noEmit`, `npm run test`; eyeball the
   dashboard at phone/tablet/desktop: header, metrics, default Avaluació tab,
   reserved placeholders disabled, observer sees no write actions.

Rollback: revert `page.tsx` and remove the new components; presentation-only.

## Open Questions

- None outstanding — the reserved actions are confirmed as disabled "aviat"
  placeholders, and the metrics with no data (average) render "—".
