## Why

A final de curs, els alumnes que promocionen han de passar al grup del curs
següent. Avui un alumne pertany a un únic grup fixat en crear-se i no hi ha cap
manera de canviar-lo: cal esborrar-lo i tornar-lo a crear al grup destí, perdent
tot el rastre i obligant a introduir-lo dues vegades. Aquest change afegeix
l'operació de moure alumnes entre grups, començant pel cas d'ús principal:
moure d'un sol clic tots els alumnes marcats com a `promotes` d'un grup al grup
del curs següent.

## What Changes

- **BREAKING** (spec-level, no dada): el requirement actual "students belong to
  exactly one group... group_id is set at creation and is not changed by this
  capability" deixa de ser cert — ara `group_id` es pot canviar mitjançant
  aquesta nova operació de moviment.
- Nou endpoint genèric i reutilitzable
  `POST /api/groups/[id]/students/move` amb cos
  `{ studentIds: string[], destinationGroupId: string }`, restringit a admin
  (`requireAdmin`). Valida que tots els `studentIds` pertanyen al grup origen
  `[id]`, que el grup destí existeix, i que destí ≠ origen.
- Moure un alumne és una operació transaccional (tot o res) que, per cada
  alumne mogut: canvia el seu `group_id` al destí, esborra les seves notes
  (lligades a capacitats del grup origen), esborra les seves files de
  `snapshot_grades` dins els snapshots del grup origen, i posa `promotes` a
  `false`.
- UI a la pestanya Alumnes (`app/(app)/groups/[id]`): control només-admin
  "Moure l'alumnat que promociona a…" amb desplegable de grups destí. Es
  desactiva (o avisa "cap alumne marcat") si el grup no té cap alumne amb
  `promotes = true`. La confirmació és un diàleg in-app (no `confirm()` del
  navegador) que avisa que: (1) les notes es reinicien, (2) es perden els
  snapshots d'aquests alumnes en aquest grup, (3) es barregen amb els alumnes
  existents del grup destí.

Fora d'abast (change següent): multi-selecció lliure d'alumnes i moure/esborrar
per selecció arbitrària; qualsevol canvi de permisos (l'operació és admin-only
de moment, encara que en el futur podria obrir-se a tutors).

## Capabilities

### New Capabilities
(cap — l'endpoint de moviment és nou però viu dins la capacitat `students`
existent, ja que modifica directament el seu requirement de pertinença a un
grup)

### Modified Capabilities
- `students`: el requirement "A student belongs to exactly one group" canvia —
  `group_id` ja no és immutable després de la creació; s'afegeix l'operació de
  moviment d'un grup a un altre amb les seves regles de neteja de dades
  (notes, snapshots, `promotes`).

## Impact

- `server/modules/students/`: nova operació de servei/repositori per moure
  alumnes (transaccional), reutilitzant el patró `BEGIN`/`COMMIT`/`ROLLBACK` ja
  usat a `snapshots.repository.ts`.
- Nou endpoint `app/api/groups/[id]/students/move/route.ts`, `requireAdmin`.
- UI: `app/(app)/groups/[id]/students-manager.tsx` (nou control + diàleg de
  confirmació in-app) i el seu contenidor (`group-dashboard.tsx` /
  `page.tsx`) per passar-hi la llista de grups destí i si l'usuari és admin.
- Sense migració de BD (les taules `students`, `grades`, `snapshot_grades` ja
  admeten aquestes operacions amb SQL existent).
