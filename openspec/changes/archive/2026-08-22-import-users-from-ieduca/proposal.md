## Why

Donar d'alta desenes d'usuaris (tutors/personal) un per un és lent i propens a
errors. iEduca permet exportar el llistat com a CSV de G Suite; un admin ja el
filtra habitualment amb Google Sheets abans de fer-lo servir. Aquest change
afegeix un import massiu admin-only d'aquest CSV a la gestió d'usuaris,
mirall estructural de l'import d'alumnes ja entregat.

## What Changes

- Nou diàleg "Importa des d'ieduca" a la pantalla de gestió d'usuaris (admin):
  selector de fitxer CSV + una tria de **mode global per a tot el fitxer**
  ("Importa com a usuaris locals" / "Importa com a usuaris de Google"), i en
  acabar mostra un resum en català.
- Lectura del fitxer com a UTF-8 amb un parser CSV real (camps entre cometes,
  p.ex. `"C/ Mineta, 9"`) i **detecció automàtica del delimitador** (coma o
  punt i coma), perquè funcioni tant l'export brut d'ieduca com el CSV
  re-desat des de Google Sheets. S'aplica una reparació defensiva del
  mojibake de doble codificació habitual (`Ã©→é`, `Ã³→ó`, `Ã±→ñ`…); si en
  queda de sospitós després de reparar, s'avisa al resum.
- Es fan servir només les 4 primeres columnes (First Name, Last Name, Email
  Address, Password); la resta s'ignora. El `codi_docent` no ve d'ieduca —
  l'admin el posa a mà després si cal.
- **Mode Google**: `login_method = google`, `password_hash = NULL` (entren
  via l'allow-list existent amb el compte corporatiu); la columna Password
  s'ignora.
- **Mode Local**: `login_method = local`; la contrasenya ve de la columna
  Password en clar, es hasheja (reutilitzant el flux existent de
  `createUser`, que ja hasheja amb argon2) i es desa a `password_hash` — mai
  en clar. Una fila local amb Password buida s'omet i es reporta ("falta
  contrasenya").
- **Add-only, sense sobreescriure mai**: una fila amb email ja existent a la
  BD s'omet i es reporta; una fila amb `first_name`, `last_name` o email
  buit, o amb email mal format, s'omet i es reporta; res s'esborra ni
  s'actualitza. Duplicats dins del mateix fitxer (mateix email repetit) es
  dedupliquen — el primer es crea, la resta es reporten.
- Resum únic en català: creats N; omesos M amb el motiu; avís de codificació
  si escau.
- Autorització: `requireAdmin` a l'endpoint d'import (és un import de tot el
  sistema, no per grup).

Fora d'abast: plantilla pròpia descarregable; importar `codi_docent`;
assignar rols de tutor/observador o pertinença a grups (es fa a la gestió de
grups); forçar canvi de contrasenya al primer accés; actualitzar usuaris
existents (l'import és sempre add-only).

## Capabilities

### New Capabilities
- `user-import`: import massiu admin-only d'usuaris des del CSV de G Suite
  que exporta ieduca, amb mode global local/Google, parsing CSV robust amb
  detecció de delimitador i reparació de mojibake, i semàntica add-only amb
  resum en català — mirall estructural de `student-import`.

### Modified Capabilities
(cap — reutilitza `createUser` del mòdul `users` sense canviar-ne el
contracte)

## Impact

- Nou mòdul `server/modules/user-import/` (`user-import.parser.ts` —CSV amb
  detecció de delimitador + reparació d'encoding—, `.schema.ts`, `.service.ts`,
  `.types.ts`, i els seus `*.test.ts`), mirall de `student-import/`.
- Nou endpoint `POST /api/admin/users/import`, `requireAdmin`.
- Reutilitza `createUser` (mòdul `users`, ja hasheja amb argon2 i valida
  duplicats) sense tocar-ne el contracte.
- UI: nou botó/diàleg "Importa des d'ieduca" a
  `app/(app)/admin/users/users-admin.tsx`, reutilitzant el patró i els
  components de l'import d'alumnes (`EditDialog`, input de fitxer, resum).
- Sense migració de BD (taula `users` intacta).
- Cap dependència npm nova: el parser CSV es implementa a mà (camps entre
  cometes RFC4180-ish + detecció de delimitador), consistent amb la
  preferència del projecte de dependències mínimes.
