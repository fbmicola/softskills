## Why

Dades d'alumnes (menors) queden accessibles en una sessió oberta i sense
vigilància en una pantalla desatesa. Tancar la sessió automàticament per
inactivitat redueix aquest risc, amb un temps que l'admin pot ajustar segons
el context del centre.

## What Changes

- **BREAKING** (spec-level, no dada): la sessió deixa de dependre només del
  sostre de 8 hores (`maxAge`) — s'hi afegeix una finestra d'inactivitat
  lliscant configurable que la pot invalidar abans.
- Nova taula `app_settings` (fila única/singleton) amb
  `idle_timeout_minutes INT NOT NULL DEFAULT 5` i un `CHECK` de rang
  (1–120). Preparada per a futures opcions globals, però aquest change
  només n'hi afegeix una.
- Nou mòdul `server/modules/settings/` (repository/service/schema/types +
  tests). Endpoints: `GET` del valor (qualsevol sessió autenticada) i
  `PATCH` admin-only per editar-lo (`requireAdmin`).
- Client: un component de vigilància d'inactivitat al shell autenticat que
  obté el timeout, escolta events reals d'usuari (throttled), reinicia el
  comptador, mostra un avís ~1 minut abans d'expirar, i en expirar fa
  `signOut()` amb redirecció a `/login` i un missatge "sessió tancada per
  inactivitat". Sincronitzat entre pestanyes via `BroadcastChannel`
  (activitat o logout en una pestanya afecta totes).
- Servidor (xarxa de seguretat, no només UX): `lastActivityAt` dins el JWT;
  al callback `jwt`, si `now − lastActivityAt` supera el timeout (llegit
  d'`app_settings`, cachejat breument en memòria), la sessió s'invalida — el
  callback `session` no retorna `user`, de manera que els guards existents
  (`requireAdmin`, `requireGroupWrite`, `requireGroupRead`) fallen tancats
  igual que avui amb qualsevol sessió absent. El sostre `maxAge` de 8 hores
  es manté. Un ping d'activitat del client (throttled a 1 cop/60s), lligat a
  interacció real (mai a peticions de fons), actualitza `lastActivityAt`.
- Nova secció "Seguretat" (o similar) al panell d'admin per editar els
  minuts d'inactivitat, amb validació de rang i errors en català.

Fora d'abast: altres configuracions globals més enllà del timeout (la taula
queda preparada, no s'omple més); polítiques de sessió diferents per rol (el
timeout és global, no per usuari ni per grup).

## Capabilities

### New Capabilities
- `settings`: taula singleton `app_settings` per a configuració global de
  l'aplicació; aquest change hi afegeix `idle_timeout_minutes`, llegible per
  qualsevol sessió autenticada i editable només per l'admin.

### Modified Capabilities
- `auth`: la sessió incorpora una finestra d'inactivitat lliscant amb
  invalidació server-side (JWT callback) i tancament de sessió al client;
  el sostre `maxAge` de 8 hores es manté sense canvis.

## Impact

- `server/db/migrations/0016_create_app_settings.sql`.
- Nou mòdul `server/modules/settings/`.
- `server/modules/auth/next-auth.config.ts`: `jwt`/`session` callbacks
  amplien la lògica d'invalidació per inactivitat; `types/next-auth.d.ts`
  afegeix `lastActivityAt` al JWT.
- Nou endpoint `POST /api/auth/activity` (o equivalent) per al ping
  d'activitat del client, i `GET`/`PATCH` per a `app_settings`.
- Nou component client (p.ex. `components/idle-logout-watcher.tsx`) muntat
  al shell autenticat (`app/(app)/layout.tsx` o `AppShell`).
- Nova secció a l'admin per editar el timeout.
- Sense canvis a l'esquema `users`/`groups`.
