## Why

A final avaluació de curs (o abans de qualsevol operació sensible), l'admin necessita
una còpia de seguretat de tot el sistema en un sol clic: un .xlsx per grup amb la
seva matriu de notes, agrupats en un únic .zip. Avui l'exportació d'avaluació
(`evaluation-export`) només es pot descarregar grup a grup des del dashboard de cada
grup; no hi ha cap manera de descarregar-ho tot d'una vegada.

## What Changes

- Nou botó **"Descarrega còpia de seguretat"** a la zona d'admin (pantalla de gestió
  de grups), visible només per a usuaris admin.
- Nou endpoint (`requireAdmin`) que recorre **tots els grups del sistema** i, per a
  cada un, reutilitza `exportEvaluationXlsx` (`evaluation-export`) per generar el seu
  .xlsx — sense reimplementar el càlcul ni el format del workbook.
- Els .xlsx es col·lapsen en un .zip amb un nom de fitxer per grup consistent amb
  l'exportació individual (mateix slug de codi de grup), i el .zip es retorna com a
  descàrrega (`Content-Type` de zip + `Content-Disposition: attachment`), amb nom
  `backup-avaluacions-[data].zip`.
- Un grup sense notes genera igualment el seu .xlsx (només capçalera), coherent amb
  el comportament actual de `evaluation-export`.
- Si no hi ha cap grup al sistema, es retorna un .zip buit (0 entrades) — sense
  error, sense cas especial al client.
- Nova dependència petita per crear el .zip (a triar al design, p.ex. `archiver`).

Fora d'abast: moviments d'alumnes (change següent) i qualsevol altre format de
backup (p.ex. JSON/SQL dump).

## Capabilities

### New Capabilities
- `evaluation-backup`: generació i descàrrega d'un .zip amb l'exportació xlsx de
  tots els grups del sistema, restringida a admin.

### Modified Capabilities
(cap — `evaluation-export` es reutilitza sense canviar el seu contracte)

## Impact

- Nou mòdul `server/modules/evaluation-backup/` (repository-free: no toca SQL
  directament, orquestra `groups.service` + `evaluation-export.service`).
- Nou endpoint `app/api/admin/evaluation-backup` (o similar, a confirmar al design),
  protegit amb `requireAdmin`.
- UI: nou botó a `app/(app)/admin/groups/groups-admin.tsx` (o pantalla equivalent).
- `package.json`: nova dependència per generar zips en memòria (streaming a Buffer).
- Sense migració de BD.
