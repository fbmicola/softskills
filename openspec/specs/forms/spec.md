# forms Specification

## Purpose

Holds the shared, presentation-level conventions every form in the application
follows, so the look and behaviour stay uniform and future forms inherit them
through shared primitives rather than each screen restating them. Currently it
defines how required fields are marked.

## Requirements

### Requirement: Required fields are marked with a shared required marker
Every form in the application SHALL indicate which fields are required with a
red asterisk (`*`) shown next to the field's label, and SHALL NOT rely on the
bare word "obligatori" to convey it. Optional fields SHALL carry no marker. The
marker's colour SHALL come from a single shared token (the design system's
danger colour), defined in one place rather than hardcoded per form, so the
convention stays uniform and re-themes consistently. The marker SHALL be
provided by a shared form primitive (a `FieldLabel`) so existing forms
(users, groups, students) and all future forms inherit the convention without
restating it. The marker SHALL NOT convey requiredness by colour alone: it SHALL
be accompanied by assistive-technology text (e.g. a visually-hidden
"obligatori") while the visual `*` glyph is hidden from screen readers. Inline
validation errors next to the offending field are retained unchanged.

#### Scenario: A required field shows the marker
- **WHEN** a form renders a required field
- **THEN** its label shows a red asterisk marker sourced from the shared token,
  and the field is not indicated by the word "obligatori" alone

#### Scenario: An optional field shows no marker
- **WHEN** a form renders an optional field
- **THEN** its label shows no required marker

#### Scenario: The marker is not colour-only
- **WHEN** a required field's marker is presented
- **THEN** assistive technology can perceive that the field is required (via
  accompanying text), independent of the marker's colour

#### Scenario: Existing forms adopt the shared marker
- **WHEN** an admin views the user, group, or student create/edit form
- **THEN** the required fields there show the shared marker and the optional
  fields do not, using the same `FieldLabel` primitive
