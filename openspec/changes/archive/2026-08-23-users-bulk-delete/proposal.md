## Why

Esborrar usuaris un per un a la gestió d'usuaris és lent quan cal donar de
baixa diversos usuaris alhora (p.ex. a final de curs). Abans de poder-ho fer
cal corregir una restricció que ho impediria en molts casos: avui
`feedback_sends.sent_by_user_id` és `NOT NULL` amb `ON DELETE RESTRICT`, de
manera que esborrar qualsevol usuari que hagi enviat feedback alguna vegada
falla amb un error de BD poc clar.

## What Changes

- **BREAKING** (spec-level, no dada): el requirement d'auditoria de feedback
  canvia — `sent_by_user_id` passa a ser nullable amb `ON DELETE SET NULL`
  en lloc de `NOT NULL`/`RESTRICT`.
- Migració: `ALTER TABLE feedback_sends ALTER COLUMN sent_by_user_id DROP
  NOT NULL`, i substitueix la FK per una amb `ON DELETE SET NULL`. En
  esborrar un usuari, les seves files d'enviament es conserven (grup,
  alumne, data, estat, correu) i només el remitent queda a `NULL` (=
  "usuari esborrat"). No es perd historial ni s'afecta el rate-limit
  (`MAX(created_at)`, que no depèn del remitent).
- UI (`users-admin.tsx`): adopta la selecció de `DataTable` ja especejada
  (checkboxes, capçalera "selecciona tot" sobre l'àmbit filtrat, estat
  indeterminat, "esborra selecció", persistent per `rowKey` entre
  cerca/ordre/pàgina). Amb ≥1 seleccionat, barra "Amb els usuaris
  seleccionats…" amb l'acció "Esborrar" i el recompte.
- Backend: nou endpoint `POST /api/admin/users/bulk-delete` amb
  `{ userIds: string[] }`, `requireAdmin`, transaccional, *best-effort amb
  report*: omet (sense esborrar) i reporta dos casos — usuaris que són
  tutor d'algun grup (mateix criteri i missatge que l'esborrat individual) i
  l'admin que fa l'acció si s'ha inclòs a si mateix. La resta s'esborren.
  Retorna un resum (esborrats N; omesos M amb el motiu de cadascun).
- Confirmació: `ConfirmDialog` in-app (mai popup del navegador) que indica
  quants usuaris s'esborraran i que els tutors i el propi compte en queden
  exclosos. En èxit, neteja la selecció i refresca la llista.

Fora d'abast: moure/editar usuaris en bloc; cap altre canvi de relacions
(`group_observers` i `user_preferences` ja fan `CASCADE` correctament, com
ja especifica el requirement d'esborrat individual).

## Capabilities

### New Capabilities
(cap)

### Modified Capabilities
- `feedback`: el requirement "Every feedback send attempt is recorded for
  audit and rate-limiting" canvia — `sent_by_user_id` és ara nullable
  (`NULL` quan el remitent s'ha esborrat després d'enviar), sense afectar
  la resta de camps registrats ni el càlcul del rate-limit.
- `users`: nou requirement d'esborrat en bloc admin-only, amb el mateix
  criteri d'exclusió de tutors que l'esborrat individual, exclusió de
  l'usuari que executa l'acció, i la pantalla de gestió d'usuaris amb
  selecció múltiple (reutilitzant la capacitat `data-table` ja especejada).

## Impact

- `server/db/migrations/00XX_feedback_sends_sender_nullable.sql`.
- `server/modules/users/`: nova operació de servei/repositori per a
  l'esborrat en bloc (transaccional), mirall de `moveStudents`/`bulkRemove`
  de `students`.
- Nou endpoint `app/api/admin/users/bulk-delete/route.ts`, `requireAdmin`.
- `app/(app)/admin/users/users-admin.tsx`: selecció, barra d'accions,
  `ConfirmDialog`.
- Sense canvis a `evaluation-backup`, `evaluation-export` ni cap altra
  capacitat que llegeixi `feedback_sends`.
