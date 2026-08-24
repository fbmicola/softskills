## Why

La plantilla determinista del feedback (ja entregada) cobreix el cas comú,
però un tutor sovint vol matisar el text d'un alumne concret abans d'enviar
(afegir un comentari, suavitzar una frase) sense haver de mantenir una
plantilla pròpia ni tocar cap dada persistida. Aquest change permet editar el
cos previsualitzat per alumne, de manera efímera, just abans d'enviar.

## What Changes

- **BREAKING** (spec-level, no dada): els requirements "The feedback email
  body is a deterministic template" i el d'enviament (`feedback`) canvien —
  el cos compost per la plantilla passa a ser el valor per defecte/seed
  d'un camp editable, no el valor final obligatori.
- UI (pestanya Feedback): la previsualització de cada alumne **elegible**
  passa a ser editable, amb seed = cos compost per la plantilla. Acció
  "Restaura plantilla" per alumne que torna el text al compost original. Els
  alumnes **omesos** (falten notes / falta correu) no s'editen. L'edició és
  **efímera**: només estat de React; sortir de la pestanya o recarregar la
  perd — no es persisteix enlloc.
- Contracte d'enviament: `POST /api/groups/[id]/feedback/send` accepta un cos
  opcional `{ overrides?: { studentId: string; body: string }[] }`, validat
  amb zod (`studentId` uuid, `body` string amb límit de longitud raonable).
  El servidor **segueix recomputant elegibilitat i rate-limit** igual que
  avui; per cada alumne elegible fa servir el cos sobreescrit si n'hi ha
  (i és vàlid), si no el compost per plantilla. Una sobreescriptura per a un
  `studentId` no elegible (o inexistent al grup) **s'ignora** — mai obre la
  porta a un destinatari nou. L'assumpte es manté sempre de plantilla (no
  editable en aquest change).
- Sense canvis a: autorització (`requireGroupWrite`), BCC al tutor, gateway
  de Postmark, ni a `feedback_sends` (segueix sense guardar el cos, editat o
  no).

Fora d'abast: persistir les edicions, una plantilla base editable pel tutor
(change següent), edició de l'assumpte.

## Capabilities

### New Capabilities
(cap)

### Modified Capabilities
- `feedback`: el requirement "The feedback email body is a deterministic
  template" canvia — el text compost és ara el seed per defecte d'un camp
  editable, no el cos final obligatori. El requirement "Feedback is sent via
  Postmark's batch API" (o el seu comportament d'enviament) canvia per
  reflectir que accepta cossos sobreescrits per alumne, validats, i que les
  sobreescriptures d'alumnes no elegibles s'ignoren.
- `group-dashboard`: el requirement "Feedback tab is functional" canvia —
  la previsualització és editable amb "Restaura plantilla" per alumne, i
  l'edició no es desa (es perd en sortir/recarregar).

## Impact

- `server/modules/feedback/feedback.schema.ts`: nou camp `overrides` opcional
  al schema d'enviament.
- `server/modules/feedback/feedback.service.ts`: `sendFeedback` accepta els
  overrides, els aplica només als alumnes elegibles (ignora la resta), sense
  tocar la lògica d'elegibilitat/rate-limit/registre.
- `app/api/groups/[id]/feedback/send/route.ts`: passa el body parsejat
  (`overrides`) al servei.
- `app/(app)/groups/[id]/feedback-panel.tsx`: previsualització editable per
  alumne elegible, acció "Restaura plantilla", estat d'edició en memòria
  (React), sense cap crida de desat.
- Sense migració de BD (cap taula ni columna nova; `feedback_sends` no canvia).
