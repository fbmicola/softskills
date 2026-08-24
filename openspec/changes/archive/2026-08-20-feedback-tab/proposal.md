## Why

La pestanya **Feedback** del grup és avui un placeholder "aviat". Els tutors ja
tenen tota la informació d'avaluació d'un grup a l'app; els falta una manera
d'enviar-la a cada alumne sense haver-ho de compondre manualment un per un.
Aquest change activa la pestanya: genera i envia per correu (Postmark) un
resum determinista de capacitats clau i nota final a cada alumne elegible
del grup.

## What Changes

- **BREAKING** (spec-level, no dada): el requirement actual "Feedback tab is a
  reserved placeholder" deixa de ser cert — la pestanya passa a tenir
  funcionalitat real.
- Nova capacitat `feedback`: composició determinista (sense IA) del cos del
  correu a partir de les dades de BD (capacitats + puntuacions + nota final
  arrodonida igual que la resta de l'app), amb plantilla i textos
  centralitzats (mai hardcodejats a la lògica de negoci) i en català.
- **Elegibilitat** per alumne: només s'envia si (a) té la nota final completa
  (totes les capacitats avaluades) i (b) té correu informat. La resta
  s'omet i es llista amb el motiu ("falten notes" / "falta correu"), a l'estil
  de l'import d'alumnes.
- **Enviament via Postmark**: `From = info@insbaixcamp.org` (domini verificat,
  DKIM + Return-Path), BCC al tutor del grup, `Reply-To = info@insbaixcamp.org`,
  sobre un message stream dedicat, via l'endpoint batch de Postmark (estat per
  missatge). El token es llegeix de `POSTMARK_SERVER_TOKEN` (env, mai al
  repo).
- **Rate-limit**: un group-writer només pot fer 1 enviament massiu per grup i
  hora; el servidor el rebutja si l'últim enviament d'aquest grup és de fa
  menys de 60 minuts, indicant l'hora en què tornarà a estar disponible.
  Calculat des del registre, no d'un estat en memòria.
- **Registre nou** (migració): taula `feedback_sends` amb, per enviament,
  alumne, grup, usuari remitent, correu destí, timestamp i estat/ID de
  Postmark — auditoria i base del rate-limit. Cap taula existent es toca.
- **UI**: la pestanya Feedback llista els alumnes del grup amb la seva
  elegibilitat, una previsualització del correu, i l'acció "Enviar feedback"
  amb confirmació in-app (mai `confirm()` del navegador) que resumeix a
  quants s'enviarà i quants s'ometen (i per què). Reutilitza el shell, els
  tokens i els diàlegs existents.
- **Autorització**: només `requireGroupWrite` (admin o tutor del grup) pot
  enviar; els observadors no veuen l'acció d'enviament.

Fora d'abast: edició manual del text per alumne (la plantilla és
determinista), qualsevol ús d'IA, i l'enviament a famílies (es fa avui per
ieduca/butlletins, fora d'aquest change).

## Capabilities

### New Capabilities
- `feedback`: composició determinista del correu de capacitats clau,
  elegibilitat per alumne, enviament via Postmark (BCC tutor, message stream
  dedicat), rate-limit d'1 enviament/grup/hora, i registre d'auditoria
  (`feedback_sends`).

### Modified Capabilities
- `group-dashboard`: el requirement "Feedback tab is a reserved placeholder"
  canvia — la pestanya deixa de ser un "aviat" i passa a llistar l'alumnat amb
  elegibilitat, previsualització i l'acció d'enviament (reutilitzant shell,
  tokens i diàlegs existents, com ja fa la resta de pestanyes).

## Impact

- Nova migració `server/db/migrations/00XX_create_feedback_sends.sql`
  (taula `feedback_sends`; sense tocar taules existents).
- Nou mòdul `server/modules/feedback/` (service, repository del registre,
  schema) i un gateway d'email aïllat que encapsula la crida a l'API batch de
  Postmark (mockejable als tests).
- Nou endpoint `POST /api/groups/[id]/feedback/send`, `requireGroupWrite`.
- Nova UI a `app/(app)/groups/[id]` (substitueix el placeholder "aviat" de la
  pestanya Feedback per una llista d'elegibilitat + previsualització + acció
  d'enviament amb `ConfirmDialog`).
- Noves variables d'entorn: `POSTMARK_SERVER_TOKEN`,
  `POSTMARK_MESSAGE_STREAM`, `POSTMARK_FROM_EMAIL`, `POSTMARK_FROM_NAME` (ja
  documentades a `.env.example`).
- Protecció de dades: el correu conté notes d'un menor; el registre
  `feedback_sends` en guarda traça (auditoria). El consentiment familiar es
  gestiona offline (ja acordat, fora d'abast d'aquest change).
