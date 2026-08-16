# accent-theming Specification

## Purpose

Defines the single-token accent theming contract: one `--accent` value (and
its derived tints) re-themes every identity/primary/brand-coloured surface
across the app instantly, without a page reload, while semantic colours
(grade traffic-light, success/warning/danger) stay fixed regardless of the
chosen accent. Covers the sidebar active-item indicator as one of the
surfaces the accent must reach.

## Requirements

### Requirement: Single accent token re-themes every identity surface
The system SHALL derive every identity/primary/brand-coloured surface in the
app — including primary buttons, the `link` button variant, focus-visible
rings, in-app text links, the sidebar active-item indicator, and the
group-dashboard active-tab underline — from the user's `--accent` token (or
its `--accent-subtle`/`--accent-muted`/`--accent-strong` tints, or the
shadcn-compatibility tokens `--primary`/`--ring`/`--sidebar-primary`/
`--sidebar-ring` once those resolve against the live `--accent`). No such
surface SHALL use a colour value independent of `--accent`.

#### Scenario: Changing the accent re-tints primary buttons
- **WHEN** a user's `accentColor` preference is a colour other than the
  default institute green
- **THEN** every primary-variant button in the app renders using that
  accent colour, not the default green

#### Scenario: Changing the accent re-tints focus rings and links
- **WHEN** a user's `accentColor` preference is a colour other than the
  default institute green
- **THEN** focus-visible rings and the `link` button variant render using
  that accent colour

#### Scenario: Changing the accent re-tints the sidebar active item
- **WHEN** a user's `accentColor` preference is a colour other than the
  default institute green
- **AND** a sidebar nav item matches the current route
- **THEN** that item's active indicator renders using the accent colour and
  remains visually distinct from the neutral hover state on other items

### Requirement: Accent change applies immediately, without reload
Saving a new accent colour in Settings SHALL re-paint every surface covered
by this capability immediately, in the same client session, without
requiring a full page reload.

#### Scenario: Instant re-theme after saving a new accent
- **WHEN** a user picks a new accent colour in Settings and it saves
  successfully
- **THEN** primary buttons, focus rings, links, and the sidebar active-item
  indicator already on screen update to the new colour without a page
  reload

#### Scenario: Server-rendered first paint matches the saved accent
- **WHEN** a user with a previously-saved custom accent colour loads any
  authenticated page
- **THEN** the initial server-rendered HTML already reflects that accent
  colour on primary buttons, focus rings, links, and the sidebar active-item
  indicator, with no visible flash of the default green

### Requirement: Semantic colours stay independent of the accent
The grade traffic-light scale and success/warning/danger states SHALL
render using their fixed semantic colours regardless of the user's chosen
accent. Changing the accent SHALL NOT alter these colours.

#### Scenario: Grade badges unaffected by accent change
- **WHEN** a user changes their accent colour preference
- **THEN** grade badges and any success/warning/danger indicator keep their
  original semantic colour, unchanged by the new accent

### Requirement: Sidebar active-item indicator
The sidebar SHALL visually mark the nav item matching the current route as
active, distinct from the neutral hover state applied to non-active items,
and SHALL expose that state to assistive technology.

#### Scenario: Active nav item marked for assistive technology
- **WHEN** a sidebar nav item's route matches the current page
- **THEN** that item's link element carries `aria-current="page"`

#### Scenario: Active state distinct from hover
- **WHEN** a sidebar nav item is active
- **AND** a different, non-active nav item is hovered
- **THEN** the two items render with visually distinguishable styles (the
  active item's accent-driven indicator persists regardless of hover)
