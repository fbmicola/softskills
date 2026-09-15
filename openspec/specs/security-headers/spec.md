# security-headers Specification

## Purpose

Applies a fixed set of baseline HTTP hardening headers to every response the
app sends, independent of any single feature module, reducing exposure to
clickjacking, MIME-sniffing and referrer/permission leakage.

## Requirements

### Requirement: Baseline security headers on every response
The system SHALL send the following headers on every HTTP response it
serves: `X-Frame-Options: SAMEORIGIN`; `X-Content-Type-Options: nosniff`;
`Referrer-Policy: strict-origin-when-cross-origin`;
`Permissions-Policy: camera=(), microphone=(), geolocation=()`; and
`Strict-Transport-Security: max-age=63072000; includeSubDomains`. These
headers SHALL be applied globally (not opted into per route) and SHALL NOT
depend on runtime configuration. Content-Security-Policy is explicitly out
of scope for this requirement.

#### Scenario: Any page response carries the hardening headers
- **WHEN** a client requests any page or API route of the app
- **THEN** the response includes `X-Frame-Options: SAMEORIGIN`,
  `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and
  `Strict-Transport-Security: max-age=63072000; includeSubDomains`

#### Scenario: Headers present regardless of route type
- **WHEN** the requested route is a static page, a server-rendered page, or
  an `app/api` route handler
- **THEN** the same fixed header set is present on the response in all three
  cases
