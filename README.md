# Gestor de Capacitats Clau

Aplicació web per a la gestió i avaluació de les **capacitats clau** (competències
transversals) de l'alumnat d'un centre de secundària. Cada tutor gestiona els
grups que té assignats, puntua cada alumne en les capacitats configurades del
grup i n'obté una **nota final** mitjançant una **mitjana ponderada configurable
per grup**.

> Interfície i terminologia en català; codi, specs i identificadors en anglès.

---

## Funcionalitats

- **Usuaris i rols**: un únic registre d'usuaris amb accés **local** (correu +
  contrasenya) o **Google** (restringit per una *allow-list* a la base de dades,
  sense forçar domini). Rols per grup: **tutor** (escriptura) i **observador**
  (només lectura); **admin** amb accés a tot.
- **Grups i estudis**: grups amb tutor, aula, codi únic i classificació per
  **estudi + nivell**. Observadors M:N.
- **Alumnat**: dades personals (nom, correu, data de naixement, foto —desada a la
  BD—, localitat, adreça), indicador de **promoció**, i **moviment manual entre
  grups** (admin) amb selecció múltiple.
- **Capacitats i pesos**: catàleg de capacitats reutilitzable; per grup s'hi
  assignen amb un **pes** que ha de sumar **100%**.
- **Avaluació**: matriu alumnes × capacitats, nota final (mitjana ponderada,
  arrodonida a l'enter), **snapshots** (fotos de l'estat per data,
  restaurables), i **exportació a xlsx**.
- **Feedback per correu**: correu per alumne amb el resum de puntuacions i nota
  final (plantilla determinista, editable pel tutor i in situ), enviat via
  **Postmark**, amb límit d'1 enviament per grup i hora i registre d'auditoria.
- **Importacions**: alumnat des de l'exportació d'ieduca, i usuaris des del CSV
  de G Suite d'ieduca (mode local/Google).
- **Dashboards**: tauler d'inici visual — vista de centre per a l'admin, vista
  dels propis grups per al professorat.
- **Configuració global** (admin): logo de l'institut (mostrat al login) i
  **tancament de sessió per inactivitat** configurable.
- **Còpia de seguretat**: descàrrega d'un ZIP amb un xlsx per grup.

---

## Stack tecnològic

- **Frontend**: Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui +
  TanStack Query.
- **Backend**: rutes API de Next.js que deleguen a `server/` (arquitectura
  modular: `repository` → `service` → `route`).
- **Base de dades**: PostgreSQL amb **node-postgres (`pg`)** i **SQL cru
  parametritzat** — sense ORM. Migracions SQL ordenades.
- **Autenticació**: Auth.js (NextAuth) — proveïdor de credencials + Google.
  Contrasenyes amb **argon2**.
- **Validació**: zod a cada frontera de confiança.
- **Correu**: Postmark.
- **Tests**: Vitest.

---

## Requisits

- **Node.js 20+**
- **PostgreSQL 14+**
- Un compte de **Postmark** (per a l'enviament de feedback) amb el domini
  d'enviament verificat (DKIM + Return-Path).
- Credencials **OAuth de Google** (per a l'accés amb compte corporatiu).

---

## Posada en marxa (desenvolupament)

```bash
# 1. Clonar i instal·lar dependències
git clone <URL-del-repositori>
cd <carpeta-del-projecte>
npm install

# 2. Crear la base de dades PostgreSQL
createdb key_skills

# 3. Configurar l'entorn
cp .env.example .env
#    edita .env amb els teus valors (vegeu la taula de sota)

# 4. Aplicar les migracions
npm run db:migrate

# 5. Arrencar en mode desenvolupament
npm run dev
```

L'aplicació quedarà disponible a `http://localhost:3000`.

### Contrasenya de l'admin de bootstrap

L'usuari admin inicial es crea a partir de les variables `ADMIN_*`. La
contrasenya es guarda com a **hash argon2**; genera'l a partir de la contrasenya
en clar, per exemple:

```bash
node -e "import('argon2').then(a => a.hash(process.argv[1]).then(h => console.log(h)))" 'LaTevaContrasenya'
```

Copia el resultat a `ADMIN_PASSWORD_HASH`.

---

## Variables d'entorn

| Variable | Descripció |
| --- | --- |
| `DATABASE_URL` | Cadena de connexió a PostgreSQL (`postgres://usuari:contrasenya@host:port/basededades`) |
| `NEXTAUTH_URL` | URL base de l'app (p. ex. `http://localhost:3000` en dev, el domini en producció) |
| `NEXTAUTH_SECRET` | Secret per signar les sessions (genera'n un aleatori) |
| `GOOGLE_CLIENT_ID` | Client ID d'OAuth de Google |
| `GOOGLE_CLIENT_SECRET` | Client secret d'OAuth de Google |
| `ADMIN_EMAIL` | Correu de l'admin de bootstrap |
| `ADMIN_PASSWORD_HASH` | Hash argon2 de la contrasenya de l'admin |
| `ADMIN_FIRST_NAME` | Nom de l'admin (opcional) |
| `ADMIN_LAST_NAME` | Cognoms de l'admin (opcional) |
| `POSTMARK_SERVER_TOKEN` | Token de servidor de Postmark (enviament de feedback) |
| `POSTMARK_MESSAGE_STREAM` | Stream de missatges de Postmark (p. ex. `outbound`) |
| `POSTMARK_FROM_EMAIL` | Adreça remitent verificada a Postmark |
| `POSTMARK_FROM_NAME` | Nom mostrat del remitent |

> Els secrets **mai** es pugen al repositori. `.env` està a `.gitignore`;
> `.env.example` documenta les claus necessàries.

---

## Scripts

| Script | Acció |
| --- | --- |
| `npm run dev` | Servidor de desenvolupament |
| `npm run build` | Compilació de producció |
| `npm run start` | Servir la compilació de producció |
| `npm run db:migrate` | Aplicar les migracions pendents |
| `npm run test` | Executar els tests (Vitest) |
| `npm run lint` | Linting |

> Consulta el `package.json` per als noms exactes dels scripts.

---

## Estructura del projecte

```
app/                 # Rutes, UI i handlers d'API (Next.js App Router)
  (app)/             # Pantalles autenticades (tauler, grups, admin, configuració)
  (auth)/            # Login
  api/               # Capa HTTP fina -> delega a server/
server/
  modules/           # Un mòdul per domini (auth, users, groups, students,
                     #   competencies, grades, snapshots, feedback, dashboard,
                     #   settings, ...): repository / service / schema / types
  db/
    client.ts        # Pool únic de connexió (pg)
    migrations/      # Migracions SQL ordenades
components/          # UI reutilitzable (en català)
lib/                 # Utilitats de frontend
openspec/            # Documentació spec-driven (project.md + specs + canvis)
CLAUDE.md            # Convencions i regles de treball del projecte
```

---

## Autenticació i accés

- **Accés Google**: només funciona si el correu ja existeix com a usuari a la BD
  (*allow-list*); el domini **no** es força. L'admin manté la llista d'usuaris.
- **Accés local**: qualsevol usuari amb `login_method = 'local'` i una
  contrasenya (hash argon2).
- L'**autorització** es deriva al servidor a partir del rol d'admin i dels rols
  per grup; sempre *fail closed* i mai confiant en el client.
- A **Google Cloud Console** cal registrar la *redirect URI*
  (`<NEXTAUTH_URL>/api/auth/callback/google`), tant en dev com en producció.

---

## Correu (Postmark)

L'enviament de feedback surt des de l'adreça de `POSTMARK_FROM_EMAIL`. Perquè
arribi correctament, el **domini d'enviament** ha d'estar verificat a Postmark
(registres **DKIM** i **Return-Path** al DNS). El cos del correu **no es desa
mai**; només se'n registra el destinatari, l'estat i l'identificador de Postmark.

---

## Desplegament (producció)

L'aplicació necessita un **entorn Node** (SSR + rutes API; no és un web estàtic) i
una **base de dades PostgreSQL**. Passos essencials:

1. Definir totes les variables d'entorn a la configuració del host
   (`DATABASE_URL`, `NEXTAUTH_URL` amb el domini real, `NEXTAUTH_SECRET`, OAuth de
   Google, `POSTMARK_*`, `ADMIN_*`).
2. `npm run build` i servir amb `npm run start`.
3. Executar `npm run db:migrate` **contra la BD de producció** a cada
   desplegament que porti migracions noves.
4. Afegir la *redirect URI* de producció a Google Cloud.
5. **HTTPS obligatori**; base de dades a la **UE** i amb còpies de seguretat.

> Es tracten dades personals de **menors**: aplica el mínim privilegi, xifrat en
> trànsit, emmagatzematge segur i una base legal documentada (RGPD/LOPD). Vegeu
> `openspec/project.md`.

---

## Desenvolupament dirigit per especificació

El projecte es construeix amb **OpenSpec**: cada funcionalitat és una proposta de
canvi (`proposal` → `design` → `specs` → `tasks`) que, un cop aplicada, es plega a
les especificacions vives de `openspec/specs/`. Les convencions de treball són a
`CLAUDE.md` i el domini a `openspec/project.md`.

---

## Llicència

Llicència **MIT** — lliure per fer-ne ús, modificar i redistribuir. Vegeu el
fitxer `LICENSE`.
