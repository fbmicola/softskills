## Why

Movent alumnes o donant-ne de baixa un per un és lent quan cal fer-ho per a
diversos alumnes alhora (p.ex. un subgrup que no promociona, o una selecció
lliure d'alumnes a repartir entre grups). El change anterior ja va afegir el
backend de moviment (`POST /api/groups/[id]/students/move`) i un botó que mou
tots els alumnes marcats `promotes`; aquest change hi afegeix selecció múltiple
lliure a la llista i accions en bloc (moure, esborrar) sobre la selecció.

## What Changes

- La primitiva `DataTable` (`components/data-table.tsx`) guanya suport
  **opcional** de selecció per fila: columna de checkboxes (amb checkbox de
  capçalera "seleccionar tot"/"cap" en estat indeterminat quan la selecció és
  parcial), estat de selecció controlat pel consumidor (rowKey-based), i
  conviu amb cerca/ordre/paginació i amb la vista de targetes mòbil (checkbox
  per targeta). És opt-in: cap consumidor existent de `DataTable` canvia de
  comportament si no en passa les noves props.
- La pestanya Alumnes (`students-manager.tsx`) activa aquesta selecció i
  mostra una barra "Amb l'alumnat seleccionat…" quan hi ha ≥1 fila
  seleccionada, amb:
  - **Moure a un altre grup** (només admin): desplegable de grups destí +
    `ConfirmDialog` in-app amb les mateixes conseqüències que el moviment de
    promocionats; reutilitza l'endpoint existent
    `POST /api/groups/[id]/students/move` sense cap canvi al backend.
  - **Esborrar** (group-writer): `ConfirmDialog` in-app (hard delete). Nou
    endpoint `POST /api/groups/[id]/students/bulk-delete` amb
    `{ studentIds: string[] }`, `requireGroupWrite`, transaccional, validant
    que tots els `studentIds` pertanyen al grup `[id]` abans d'esborrar res.
- En canviar cerca, ordre o pàgina, la selecció es manté per `rowKey` (no es
  neteja); s'ofereix un control "esborra selecció" explícit. La selecció es
  neteja després d'una acció en bloc completada amb èxit.

Fora d'abast: cap canvi al backend de moviment ja existent, ni nous permisos
o rols.

## Capabilities

### New Capabilities
(cap)

### Modified Capabilities
- `data-table`: la primitiva guanya selecció de files opcional (checkboxes,
  capçalera "seleccionar tot", persistència per `rowKey` entre cerca/ordre/
  pàgina) sense afectar els consumidors que no l'activen.
- `students`: la llista d'alumnes guanya accions en bloc sobre una selecció
  lliure (moure a un altre grup, esborrar), amb la mateixa autorització que
  les seves versions per fila (`requireAdmin` per moure, `requireGroupWrite`
  per esborrar).

## Impact

- `components/data-table.tsx` (+ possiblement `data-table.utils.ts` si cal
  lògica de selecció addicional): noves props opcionals de selecció.
- `app/(app)/groups/[id]/students-manager.tsx`: activa la selecció, afegeix la
  barra d'accions en bloc i els dos `ConfirmDialog`.
- `server/modules/students/`: nova operació de servei/repositori per a baixa
  en bloc (transaccional), reutilitzant el patró ja establert a
  `moveStudents`.
- Nou endpoint `app/api/groups/[id]/students/bulk-delete/route.ts`.
- Sense migració de BD.
