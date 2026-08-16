## 1. Shared form primitive

- [x] 1.1 Add `components/field-label.tsx`: a `FieldLabel` component that renders
      the label text and, when `required`, a trailing `*` marker coloured with
      the shared danger token (`text-destructive`); the `*` glyph is
      `aria-hidden` and paired with a visually-hidden "obligatori" so the marker
      is not colour-only

## 2. Adopt the marker in existing forms

- [x] 2.1 `users-admin.tsx`: replace plain label text with `FieldLabel`; mark the
      required fields (nom, cognoms, email, contrasenya inicial when creating a
      local user) and leave optional ones (codi docent) unmarked
- [x] 2.2 `groups-admin.tsx`: same — mark required (nom, codi, tutor) and leave
      optional (aula) unmarked
- [x] 2.3 `students-manager.tsx`: same — mark required (nom, cognoms) and leave
      optional (email, data de naixement, localitat, adreça postal, foto)
      unmarked

## 3. Collapsed-sidebar avatar containment

- [x] 3.1 In `sidebar-content.tsx`, when `collapsed`, center all account-section
      rows (avatar, settings, log out) and drop their horizontal padding so the
      avatar stays within the collapsed width and never overflows the divider;
      keep the expanded layout unchanged

## 4. Verification

- [x] 4.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`; confirm all
      pass
- [x] 4.2 Manually verify: required fields show the marker and optional fields do
      not across the three forms; the sidebar avatar stays inside the collapsed
      width (and looks correct expanded) at phone and desktop widths
