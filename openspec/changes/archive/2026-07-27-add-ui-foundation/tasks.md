## 1. Design token layer

- [x] 1.1 Define semantic CSS variables on `:root` in `app/globals.css`
      (`--accent`, `--accent-foreground`, `--surface`, `--text`, `--border`,
      `--radius`, `--radius-lg`, control heights, spacing scale)
- [x] 1.2 Map the tokens into Tailwind CSS v4's `@theme` block so utilities
      (colour/border/radius/spacing) resolve to them
- [x] 1.3 Add `data-density` attribute selectors remapping
      spacing/control-height tokens for `comfortable` (default) vs `compact`
- [x] 1.4 Add a small pure utility to derive accent tints (HSL lighten/
      darken) from a single accent value

## 2. shadcn/ui setup

- [x] 2.1 Configure shadcn/ui (`components.json`) to use the token-backed
      Tailwind setup
- [x] 2.2 Add the shadcn/ui primitives needed for the shell and settings
      form (button, collapsible/sheet, avatar, switch or select, input)
      under `components/ui/`
- [x] 2.3 Verify no generated primitive hardcodes a raw colour/spacing/radius
      value outside the token layer

## 3. `tutor_preferences` data layer

- [x] 3.1 Add migration creating `tutor_preferences` (`tutor_id` PK/FK
      unique referencing `tutor`, `accent_color`, `density`,
      `sidebar_collapsed`, timestamps)
- [x] 3.2 Create `server/modules/tutor-preferences/tutor-preferences.types.ts`
- [x] 3.3 Create `server/modules/tutor-preferences/tutor-preferences.schema.ts`
      (zod: accent colour format, density enum, sidebar_collapsed boolean)
- [x] 3.4 Create `server/modules/tutor-preferences/tutor-preferences.repository.ts`:
      find-by-tutor-id and upsert, raw parameterized SQL
- [x] 3.5 Write repository tests against a test database

## 4. `tutor_preferences` service and self-only guard

- [x] 4.1 Create `server/modules/tutor-preferences/tutor-preferences.service.ts`:
      read-or-default-and-create, update
- [x] 4.2 Implement a self-only authorization check (session role `tutor`,
      acting only on that tutor's own row) distinct from the auth module's
      `requireTutorOwning(groupId)`
- [x] 4.3 Unit-test the service (default creation on first read, update,
      self-only enforcement)

## 5. Preferences API

- [x] 5.1 Add `app/api/tutor-preferences/route.ts` with GET (read own,
      creating defaults if missing) and PATCH (update own)
- [x] 5.2 Ensure both handlers authenticate, apply the self-only guard, and
      validate input with the zod schema before calling the service

## 6. App shell

- [x] 6.1 Build tokenized `AppShell`, `Sidebar`, `ContentPanel` primitives
      under `components/`
- [x] 6.2 Implement sidebar collapse/expand toggle (icon-only collapsed,
      icon+label expanded) as a client component, persisting state via the
      preferences PATCH endpoint
- [x] 6.3 Implement the sidebar bottom-left section: profile photo + name,
      settings entry, log-out action
- [x] 6.4 Define role-aware sidebar navigation item sets (admin vs tutor) in
      one shared place
- [x] 6.5 Add `app/(app)/layout.tsx` route group rendering `AppShell` around
      all authenticated routes, reading session role and tutor preferences
      server-side

## 7. Runtime theming wiring

- [x] 7.1 In the `(app)` layout, load the signed-in tutor's preferences and
      render the accent override and `data-density` attribute on the shell
      root
- [x] 7.2 Verify admin sessions render the shell with default tokens (no
      theming lookup required for admin)

## 8. Settings screen

- [x] 8.1 Add a settings screen/panel with an accent colour picker and a
      density toggle, wired to the preferences GET/PATCH endpoints
- [x] 8.2 Confirm changes apply immediately across the shell without a full
      page reload

## 9. Verification

- [x] 9.1 Add minimal placeholder content panels (per role) to demonstrate
      the shell end-to-end
- [x] 9.2 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`;
      confirm all pass (repository tests require a live `DATABASE_URL`) —
      all 31 tests pass against the live dev database
