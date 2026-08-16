## Context

CLAUDE.md requires one `--accent` token to re-theme the whole app. Today,
switching the accent in Settings only re-tints avatar, some buttons, and the
switch. Direct code inspection (no hardcoded hex/`green-*` classes exist)
narrowed the cause to the token wiring itself.

**How the accent is applied today:**
- `:root` in `app/globals.css` declares the semantic tokens (`--accent`,
  `--accent-subtle/-muted/-strong`) *and* the shadcn compatibility chain in
  the same block: `--primary: var(--accent)`, `--ring: var(--accent)`,
  `--sidebar-primary: var(--accent)`, `--sidebar-ring: var(--accent)`, etc.
- The per-user accent is applied by overriding `--accent` (and its three
  tints) as an **inline style on `#app-shell-root`**, a descendant of
  `:root` — both server-side in `app/(app)/layout.tsx` and client-side in
  `applyAccentColor()` (`app/(app)/settings/settings-form.tsx`), which
  already updates the DOM directly with no reload.

**Root cause (confirmed):** CSS custom properties inherit their *computed*
value, not their declaration. `--primary`'s computed value is resolved once
at `:root` using `:root`'s own `--accent` (the hardcoded default
`#1d9e75`), because `var()` resolution looks at custom properties visible on
the *same* element where the property is declared — not on whatever
descendant later overrides `--accent`. That resolved value (`#1d9e75`) is
what inherits down. So overriding `--accent` on `#app-shell-root` changes
`--accent` itself everywhere below it, but does nothing to `--primary`,
`--ring`, `--sidebar-primary`, `--sidebar-ring`, `--primary-foreground`, or
`--sidebar-primary-foreground`, because those were never re-declared below
`:root`.

**What this explains, confirmed per element:**
- **Follows the accent correctly today** (uses `--accent`/`--color-accent`
  directly, not the compat chain): avatar, switch, the group-dashboard tab
  underline (`border-accent` in `components/ui/tabs.tsx`), data-table zebra
  striping (`--row-alt`, itself derived from `--accent`).
- **Stuck on the default green** (uses the broken `--primary`/`--ring`/
  `--sidebar-*` chain): primary buttons (`bg-primary` in
  `components/ui/button.tsx`), the `link` button variant (`text-primary`),
  every focus ring (`focus-visible:ring-ring`), and would affect the sidebar
  active item and `--sidebar-primary`-based accents if they existed.
- **Sidebar active item doesn't exist as a concept yet**: `SidebarContent`
  (`components/shell/sidebar-content.tsx`) has no `usePathname`/`isActive`/
  `aria-current` logic at all — every nav `Link` only has a neutral
  `hover:bg-sidebar-accent` state (note: `--sidebar-accent` is shadcn's
  *neutral* hover-background token, unrelated to our `--accent` identity
  token, despite the name collision). This isn't a wiring bug to fix; it's a
  missing highlight to add, then wire to the accent chain.
- **Correctly out of scope, confirmed clean**: `--destructive` and
  `--success` are independent tokens, never derived from `--accent`, and no
  component currently reads them for identity purposes. The grade
  traffic-light scale and semantic states are safe as-is.

## Goals / Non-Goals

**Goals:**
- Make the shadcn compatibility chain (`--primary`, `--ring`,
  `--sidebar-primary`, `--sidebar-ring`, and their `-foreground` pairs)
  actually re-resolve against the live per-user `--accent`, both on first
  server render and on instant client-side change.
- Add a real active-state highlight to sidebar nav items, driven by the
  accent chain, distinguishable from the existing neutral hover state.
- Leave `--destructive`/`--success` and every semantic colour untouched.
- Keep the "single value re-themes everything" property CLAUDE.md requires.

**Non-Goals:**
- Density theming (separate, tracked in `NOTES-roadmap.md`).
- Any new user preference, API, or data model change — this is CSS/markup
  only.
- Dark mode (tokens already support it structurally; not adding it now).
- Redesigning components that already follow `--accent` correctly (avatar,
  switch, tabs, row striping) — audit confirms no change needed there.

## Decisions

**1. Fix the chain by re-declaring it on the same element that overrides
`--accent`, using `var(--accent)` as the literal value — not by moving the
override to `:root`.**
Both `app/(app)/layout.tsx` (SSR) and `applyAccentColor()` in
`settings-form.tsx` (client) set inline custom properties on
`#app-shell-root`. Extend that same list to also set:
`--primary: var(--accent)`, `--primary-foreground: var(--accent-foreground)`,
`--ring: var(--accent)`, `--sidebar-primary: var(--accent)`,
`--sidebar-primary-foreground: var(--accent-foreground)`,
`--sidebar-ring: var(--accent)`.
Because these are declared on the *same* element as the overridden
`--accent`, `var()` resolution picks up the new value immediately — no
`:root` changes, no extra JS to recompute colours, and it keeps working with
the existing `applyAccentColor()` call site that already re-paints on save
with no reload.

**Correction (found during manual QA after the first implementation pass):**
the same bug also applies to **any** other token `:root` declares as a
function of `--accent` — not just the shadcn compatibility chain. Two were
missed initially: `--row-alt` (pre-existing, drives data-table zebra
striping) and `--sidebar-active-wash` (added by Decision 2, below). Both are
declared in `:root` via `color-mix(in oklch, var(--accent...) N%,
transparent)`, so they suffer the identical fixed-at-`:root` inheritance
problem. Fixed by adding both to the same `ACCENT_CHAIN_TOKENS` helper, with
their value set to the matching `color-mix(...)` expression (not a plain
`var(--accent)`), so the resolution happens against the override element's
own `--accent`/`--accent-subtle`. This generalises Decision 1: **any**
future token declared in `:root` as `var(--accent...)` or a `color-mix(...)`
over it must be added to `ACCENT_CHAIN_TOKENS`, or it will silently stay
green.
*Alternative considered*: move the whole `:root` chain declaration itself
onto `#app-shell-root` (i.e., stop declaring `--primary` etc. in `:root` and
only declare them where `--accent` is set). Rejected: `:root` needs sane
defaults for anything rendered outside the app shell (e.g. the login page),
and duplicating the *default* chain there just to keep `:root` as a fallback
is more moving parts than reusing the one-time list of "chain vars that
follow the accent."
*Alternative considered*: recompute chain values in JS (e.g. read
`--accent`, write resolved hex into each chain var). Rejected: unnecessary —
`var()` already does this natively once declared on the right element, no
need to hand-roll it.

**To avoid drift between the two call sites, extract the shared list of
"accent-derived tokens to set" into one small helper** (e.g.
`lib/theme/accent-tokens.ts`) used by both `layout.tsx` and
`settings-form.tsx`, so a future token added to the chain only needs to be
added once.

**2. Add sidebar active-state, wired to the accent chain, visually distinct
from hover.**
Use `usePathname()` to mark the matching nav `Link` (exact match for `/`,
prefix match for group/detail routes) with `aria-current="page"` and a
dedicated style: a left accent-coloured indicator bar (`border-accent`,
consistent with the tabs pattern already in the codebase) plus a subtle
accent-tinted background wash using `--accent-subtle` at low alpha
(consistent with the existing `--row-alt` pattern), text stays
`text-sidebar-foreground` (not full accent) for contrast safety. Hover
(`hover:bg-sidebar-accent`, neutral) is unchanged and still distinguishable
from the active state.
*Alternative considered*: solid `bg-sidebar-primary` fill for the active
item (mirrors a primary button). Rejected: too visually heavy for a nav
item that's shown persistently, and risks contrast issues against arbitrary
user-chosen accents — a wash + indicator bar is safer and matches the
"colour meaning, not decoration" principle (identity accent used lightly,
not as a loud fill) already applied elsewhere (row striping, tab underline).

**3. No change to `--destructive`/`--success` or components that already
read `--accent` directly.** Confirmed clean by the audit above; re-auditing
them is covered by tasks as a verification step, not a code change.

## Risks / Trade-offs

- **[Risk]** A future component could reintroduce the bug by reading
  `--primary`/`--ring` on an element outside `#app-shell-root`'s subtree
  (e.g. a portal/modal rendered outside the DOM subtree, or the login page
  before a session exists). → **Mitigation**: `components/ui/dialog.tsx`
  already documents and relies on the portal being scoped so
  `--accent*` overrides apply (see its existing comment); verify this holds
  for any other portals touched. Login/unauthenticated pages have no user
  preference yet, so falling back to the `:root` default green there is
  correct, not a bug.
- **[Risk]** Two call sites (SSR `layout.tsx`, client `settings-form.tsx`)
  setting the same token list risks drift if only one is updated later. →
  **Mitigation**: shared helper (Decision 1) makes the list single-sourced.
- **[Risk, realized during QA]** Any token in `:root` derived from
  `--accent` — not just the shadcn chain — needs the same re-declaration, and
  it's easy to miss one (`--row-alt`, `--sidebar-active-wash` were both
  missed in the first pass and caught by manual testing with a non-default
  accent). → **Mitigation**: `ACCENT_CHAIN_TOKENS` is now the documented,
  single place to register *every* accent-derived token; its own doc comment
  states this explicitly. Any new `color-mix(...)`/`var(--accent...)`
  declaration added to `:root` in the future must be added there too.
- **[Risk]** The new sidebar active-state wash could be low-contrast for
  very light user-chosen accents. → **Mitigation**: pair the wash with the
  existing indicator bar (not colour alone) and keep default text colour, so
  the active state is legible even if the tint itself is subtle; covered by
  the accessibility contrast requirement already in CLAUDE.md.

## Migration Plan

Code-only change, no schema/data/API impact, no feature flag needed.
1. Add the shared accent-token-chain helper.
2. Apply it in `layout.tsx` (SSR) and `settings-form.tsx` (client).
3. Add sidebar active-state markup/logic and styling.
4. Manually verify: change accent in Settings → primary buttons, focus
   rings, links, and the sidebar active item re-tint instantly, without
   reload; grade badges and destructive/success states stay unchanged.
5. No rollback complexity beyond a normal revert — no persisted state
   changes shape.

## Open Questions

None outstanding — the two ambiguous points from the proposal (fix strategy
for the chain; visual treatment for the sidebar active state) are resolved
above as Decisions 1 and 2.
