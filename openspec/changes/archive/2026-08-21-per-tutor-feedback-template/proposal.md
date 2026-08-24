## Why

La plantilla de feedback és avui un text fix per a tota l'aplicació. Cada
tutor té un to propi i sovint vol dir les coses amb les seves paraules —
sense poder tocar el que ha de romandre intacte per garantia de contingut
(les puntuacions, la nota final, l'avís legal automàtic). Aquest change deixa
personalitzar la prosa del voltant (salutació, introducció, tancament) des
dels ajustos de l'usuari, mantenint els blocs crítics fixos i renderitzats
pel codi.

## What Changes

- **BREAKING** (spec-level, no dada): el requirement "The feedback email body
  is a deterministic template" canvia — la prosa del voltant deixa de ser un
  literal fix a `feedback.template.ts` i passa a sortir de la plantilla del
  tutor del grup (amb fallback al text per defecte), tot mantenint els blocs
  fixos intactes i no personalitzables.
- Tres camps nous per usuari: `feedback_salutation`, `feedback_intro`,
  `feedback_closing` (opcional), text pla amb els únics placeholders permesos
  `{nom}` (nom de l'alumne) i `{grup}`. Es desen com a preferència d'usuari,
  al costat d'accent i densitat (mateix endpoint, mateixa taula
  `user_preferences`).
- Migració nova: columnes `feedback_salutation`, `feedback_intro`,
  `feedback_closing` (TEXT, nullable) a `user_preferences`. `NULL`/buit ⇒
  s'usa el valor per defecte del sistema (els strings actuals de
  `feedback.template.ts`), de manera que un tutor que no configura res no
  nota cap canvi.
- `buildFeedbackEmail` (pura, DB-free) passa a rebre la plantilla del tutor i
  hi substitueix `{nom}`/`{grup}`; els blocs fixos (puntuacions per
  capacitat, línia de nota final, peu d'avís automàtic) els segueix
  renderitzant el codi, sense cap manera d'alterar-los ni ometre'ls des de la
  plantilla.
- `feedback.service.ts` carrega les preferències del **tutor del grup** (no
  de qui prem "Enviar", que pot ser un admin) i les passa a la composició.
  La resta del flux (elegibilitat, rate-limit, overrides efímers per alumne
  del change anterior, registre) no canvia — l'edició in situ per alumne
  continua superposant-se per sobre del que sigui que hagi generat la
  composició (plantilla del tutor + substitucions).
- Validació: límit de longitud per camp; només `{nom}`/`{grup}` són
  placeholders vàlids (es rebutgen o s'avisa d'altres); un camp buit fa
  fallback al valor per defecte perquè el correu mai surti sense salutació.
- UI: nova secció "Plantilla de feedback" a la pantalla d'ajustos de l'usuari
  (on ja viuen accent i densitat), amb els tres camps, la llista de
  placeholders disponibles, una previsualització amb dades d'exemple, i
  "Restaura per defecte" per camp. Es desa amb l'endpoint de preferències
  existent, ampliat.

Fora d'abast: editar els blocs fixos (notes/nota final/peu), plantilles per
grup (és per tutor, no per grup), i qualsevol placeholder més enllà de
`{nom}`/`{grup}`.

## Capabilities

### New Capabilities
- `user-preferences`: no existeix encara cap spec per a aquesta capacitat tot
  i que el codi ja hi és (accent, densitat, sidebar col·lapsat); aquest
  change l'introdueix formalment a l'spec-driven workflow, documentant el
  comportament ja existent i afegint-hi els tres camps nous de plantilla de
  feedback.

### Modified Capabilities
- `feedback`: el requirement "The feedback email body is a deterministic
  template" canvia — la prosa del voltant (salutació/intro/tancament) surt
  de la plantilla del tutor del grup en lloc d'un literal fix, amb fallback
  al text per defecte; els blocs fixos (puntuacions, nota final, peu) es
  mantenen exactament com són avui, renderitzats pel codi i no
  personalitzables.

## Impact

- `server/db/migrations/00XX_add_feedback_template_to_user_preferences.sql`:
  tres columnes TEXT nullable a `user_preferences`.
- `server/modules/user-preferences/`: nous camps al schema, tipus i
  repository/service.
- `server/modules/feedback/feedback.template.ts`: `buildFeedbackEmail` rep
  la plantilla del tutor (amb fallback intern als defaults) i substitueix
  placeholders; segueix pur.
- `server/modules/feedback/feedback.service.ts`: carrega les preferències
  del tutor del grup abans de compondre.
- UI d'ajustos d'usuari (on visquin accent/densitat avui): nova secció
  "Plantilla de feedback".
- `POST /api/user-preferences` (o l'endpoint existent que sigui): amplia el
  body acceptat amb els tres camps nous.
