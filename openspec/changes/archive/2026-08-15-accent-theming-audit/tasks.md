## 1. Shared accent-token-chain helper

- [x] 1.1 Create `lib/theme/accent-tokens.ts` exporting the list/record of
      shadcn-compatibility CSS custom properties that must follow `--accent`
      (`--primary`, `--primary-foreground`, `--ring`, `--sidebar-primary`,
      `--sidebar-primary-foreground`, `--sidebar-ring`), each mapped to the
      literal value it should be set to (`var(--accent)` or
      `var(--accent-foreground)`).
- [x] 1.2 Add a small unit test for the helper (e.g. it returns the expected
      keys/values, so a future edit can't silently drop a token).

## 2. Wire the chain into the accent override

- [x] 2.1 Update `app/(app)/layout.tsx` to spread the helper's tokens into
      the inline `style` object on `#app-shell-root`, alongside the existing
      `--accent`/`--accent-subtle`/`--accent-muted`/`--accent-strong`
      overrides, so first server render already resolves the chain
      correctly.
- [x] 2.2 Update `applyAccentColor()` in
      `app/(app)/settings/settings-form.tsx` to also `setProperty()` each
      helper token on `#app-shell-root`, so the client-side instant re-theme
      updates the chain too.
- [x] 2.3 (Found during manual QA) Extend `ACCENT_CHAIN_TOKENS` to also
      cover `--row-alt` (data-table zebra striping) and
      `--sidebar-active-wash` — both are `:root`-declared `color-mix(...)`
      expressions over `--accent`/`--accent-subtle` and suffered the exact
      same fixed-at-`:root` bug as the shadcn chain. Confirmed with the user:
      switching the accent to red left row striping and the sidebar active
      wash green.

## 3. Sidebar active-item state

- [x] 3.1 Add `usePathname()` to `components/shell/sidebar-content.tsx` and
      compute active state per nav item (exact match for `/`, prefix match
      for group/detail routes).
- [x] 3.2 Add `aria-current="page"` to the active item's `Link`.
- [x] 3.3 Add the active-item style: left accent-coloured indicator bar
      (`border-accent`, mirroring the tabs pattern) plus a subtle
      accent-tinted background wash (`--accent-subtle` at low alpha,
      mirroring the `--row-alt` pattern); keep `text-sidebar-foreground` for
      contrast; keep the existing neutral `hover:bg-sidebar-accent` for
      non-active items so hover and active stay visually distinct.
- [x] 3.4 Apply the same active-state logic/styling to both the desktop
      `<aside>` and the mobile drawer, since both render `SidebarContent`.
      (Satisfied by construction: `sidebar.tsx` and `mobile-nav.tsx` both
      render the single shared `SidebarContent`, so no separate edit was
      needed.)

## 4. Verification pass

- [x] 4.1 Manually verify: change accent in Settings to several test
      colours; confirm primary buttons, `link`-variant buttons, focus-visible
      rings, and the sidebar active-item indicator update instantly, with no
      reload. (Confirmed by user, including the red follow-up check that
      caught 2.3.)
- [x] 4.2 Manually verify server-first-paint: reload the app with a
      previously-saved custom accent; confirm no flash of the default green
      on primary buttons, focus rings, links, or the sidebar active item.
      (Confirmed by user.)
- [x] 4.3 Manually verify semantic colours are unaffected: grade badges and
      any success/warning/danger indicators keep their fixed colours across
      accent changes. (Confirmed by user.)
- [x] 4.4 Re-confirm components that already worked pre-change still work:
      avatar, switch, group-dashboard tab underline, data-table zebra
      striping. (Confirmed by user — zebra striping now correct after 2.3.)
- [x] 4.5 Run `npm run lint` and `npm run test`. (Also ran `tsc --noEmit`;
      lint clean, 191/191 tests pass, no type errors.)

## 5. Spec sync

- [x] 5.1 Run `openspec-verify-change` (or equivalent manual check) to
      confirm the implementation satisfies every scenario in
      `specs/accent-theming/spec.md` before archiving. (Code-level check
      done — see verification report in session; flags 4.1–4.4 as the
      remaining gap: no DB/browser session available to actually watch the
      re-theme happen.)
