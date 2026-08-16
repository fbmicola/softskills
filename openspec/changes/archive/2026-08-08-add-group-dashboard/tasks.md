## 1. Tabs primitive

- [x] 1.1 Add a small tokenized, accessible tab component (tablist of
      `role="tab"` buttons with `aria-selected` + `aria-controls`, and
      `role="tabpanel"` panels; full-width; accent underline for the active tab;
      keyboard-focusable) — as a group-page component or `components/ui/tabs.tsx`

## 2. Dashboard composition

- [x] 2.1 Add a `GroupDashboard` client component: group header (name, code,
      classroom, tutor) + the reserved "Guardar avaluació actual" placeholder
      action; the summary metrics strip; and the full-width tabs defaulting to
      Avaluació
- [x] 2.2 Metrics strip: render students count, competencies count, weight
      status (neutral "sense capacitats" / success 100% / warning with the sum),
      and the group average as "—" (no grades yet); values passed in from the
      page
- [x] 2.3 Avaluació tab: empty placeholder for the future grade matrix, with a
      reserved "Exportar xlsx" disabled placeholder in its toolbar
- [x] 2.4 Feedback tab: selectable, rendering an "aviat" empty state with no
      functionality
- [x] 2.5 Reserved actions ("Guardar avaluació actual", "Exportar xlsx") rendered
      disabled with an "aviat" hint (`aria-disabled` + `title`), shown only when
      `canWrite`; observers do not see them

## 3. Wire up the page

- [x] 3.1 Update `app/(app)/groups/[id]/page.tsx` to compute the metrics from the
      already-loaded data (students length, assigned competencies length, weight
      sum/status; average null) and render `GroupDashboard`, passing students,
      competencies, catalog, and `canWrite`
- [x] 3.2 Move the existing students section into the Alumnes tab
      (`StudentsManager`, unchanged) and the competencies section into the
      Capacitats tab (`CompetenciesSection`, unchanged)

## 4. Verification

- [x] 4.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`; confirm all
      pass
- [x] 4.2 Manually verify at phone/tablet/desktop widths: header + metrics strip;
      Avaluació is the default tab; Alumnes/Capacitats behave as before; Avaluació
      and Feedback show their placeholders; reserved actions are disabled with an
      "aviat" hint and hidden for observers
