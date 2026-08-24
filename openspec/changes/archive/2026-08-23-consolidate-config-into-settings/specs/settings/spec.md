## ADDED Requirements

### Requirement: Global admin config lives in the shared preferences screen
Admin-only global settings (the idle timeout, the institute logo) SHALL be
administered from the same "Configuració" screen every user reaches from
the sidebar, as admin-only sections visible only to admin sessions. The
system SHALL NOT provide a separate, standalone admin screen for these
settings. Non-admin sessions SHALL see the same screen with only the
personal-preference sections (accent colour, density, feedback template),
receiving no admin-only data.

#### Scenario: An admin opens the settings screen
- **WHEN** an admin session opens the "Configuració" screen
- **THEN** it shows both the personal-preference sections and the admin-only
  sections (idle timeout, institute logo)

#### Scenario: A non-admin opens the settings screen
- **WHEN** a non-admin session opens the "Configuració" screen
- **THEN** it shows only the personal-preference sections, and the server
  sends no idle-timeout or logo data to that session

#### Scenario: No standalone admin settings screen exists
- **WHEN** any request is made for a dedicated admin-only settings screen
  separate from "Configuració"
- **THEN** the system provides no such screen or navigation entry

### Requirement: The institute logo displays at its real size
Wherever the institute logo is rendered — the login screen and the admin
settings preview — it SHALL display at its intrinsic size, constrained only
by a maximum width equal to its container's width (with height scaling
proportionally). It SHALL never be enlarged beyond its intrinsic size, and
SHALL never be cropped; it SHALL only ever shrink, and only when its
intrinsic width would otherwise exceed the container's width. The displayed
size is determined solely by the dimensions of the file the admin uploaded.

#### Scenario: A small logo displays at its natural size
- **WHEN** the configured logo's intrinsic width is smaller than its
  container
- **THEN** it renders at its full intrinsic size, neither enlarged nor
  shrunk

#### Scenario: A wide logo shrinks to fit its container
- **WHEN** the configured logo's intrinsic width exceeds its container's
  width
- **THEN** it is scaled down proportionally (width and height together)
  until it fits the container's width, and is never cropped
