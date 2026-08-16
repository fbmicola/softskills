## ADDED Requirements

### Requirement: Semantic design tokens as the single source of styling truth
The system SHALL define semantic design tokens (`--accent`, `--surface`,
`--text`, `--border`, `--radius`, control heights, and a spacing scale) as
CSS custom properties on a root element, mapped into Tailwind CSS v4 via its
`@theme` mechanism. Components SHALL read these tokens (directly or via
Tailwind utilities backed by them) and SHALL NOT hardcode raw colour hex
values, pixel spacing, or pixel radii.

#### Scenario: A component uses a token-backed utility instead of a raw value
- **WHEN** a component needs a border colour, corner radius, or spacing value
- **THEN** it uses a Tailwind utility class backed by a design token (e.g. a
  border/radius/spacing utility resolving to `--border`/`--radius`/the
  spacing scale) rather than an inline hex value or arbitrary pixel value

#### Scenario: Changing a token value re-themes every consumer
- **WHEN** a token's CSS variable value changes (e.g. `--accent`)
- **THEN** every component referencing that token (directly or through a
  Tailwind utility) reflects the new value without any component-level code
  change

### Requirement: shadcn/ui primitives are the token-consuming component layer
The system SHALL adopt shadcn/ui as its base component layer, with primitives
added as editable source files (not an opaque installed package) so they can
be styled exclusively through the token layer and Tailwind utilities.

#### Scenario: A new shadcn/ui primitive is added
- **WHEN** a new shadcn/ui component is added to the project
- **THEN** it is added as an editable source file under the project's UI
  components location and styled only via token-backed Tailwind utilities,
  with no component-local hardcoded colour/spacing/radius values

### Requirement: Colour is used for meaning, not decoration
The system SHALL reserve the accent colour for identity/primary actions, and
SHALL reserve green/amber/red tokens for genuine success/warning/danger
states. A single view SHALL use at most one accent colour at a time. Text
rendered on a tinted background SHALL use a dark shade of that same hue,
never plain black.

#### Scenario: A primary action uses the accent token
- **WHEN** a screen renders its primary call-to-action
- **THEN** it is styled with the accent token, and no other unrelated
  semantic colour (e.g. a status colour) is used for that same action

#### Scenario: Text on a tinted background avoids plain black
- **WHEN** a component renders text on a background tinted with a semantic
  colour (accent or status)
- **THEN** the text colour is a dark shade derived from that same hue, not a
  literal black value

### Requirement: Typography, shape, and motion follow fixed system rules
The system SHALL use exactly two font weights (400 regular, 500 medium),
sentence case for all UI text (never Title Case or ALL CAPS), hairline
borders (~0.5px) via the border token, the `--radius` token for controls and
a larger radius (~12px) for cards, and SHALL respect the user's
`prefers-reduced-motion` setting for any animation.

#### Scenario: Emphasis is expressed through size, not extra weights
- **WHEN** a component needs to express hierarchy or emphasis
- **THEN** it varies size and/or the 400/500 weight tokens, and does not
  introduce a third font weight

#### Scenario: An animated transition respects reduced motion
- **WHEN** a user has `prefers-reduced-motion` enabled at the OS/browser
  level
- **THEN** the system disables or substantially reduces non-essential
  animated transitions for that user
