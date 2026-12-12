# Lena Wu — Portfolio with Database-Backed Networking CRM

A personal portfolio website with a relational database backend, built for the
ISBA 2438 course project. The original portfolio (Next.js) is upgraded with
**PostgreSQL + Prisma** running in **Docker Compose**: the Networking Tracker
is now a personal CRM built on three related models.

Repository: <https://github.com/LenaWuBA/portfolio-website>

## 1. Project Overview and Business Purpose

The CRM answers the practical questions of job hunting and professional
networking: *Who have I met? Where do they work? What did we discuss? When did
I last follow up?* It provides:

- **Organizations** — companies, universities, or associations, entered once
  and shared by any number of contacts.
- **Contacts** — people, each with a networking status, a manually entered
  contact date, and one primary organization.
- **Interactions** — logged touchpoints (call, email, meeting, event, other)
  forming a per-contact history.

Every record is stored in PostgreSQL, validated server-side, and exposed
through a typed REST API.

## 2. Architecture and Technology Stack

| Layer | Technology |
| --- | --- |
| UI | React 19 client components, Next.js 16 App Router, Tailwind CSS 4 |
| API | Next.js Route Handlers (REST, JSON envelope) |
| ORM | Prisma 6 (Client + migrations) |
| Database | PostgreSQL 17 (`postgres:17-alpine`) |
| Runtime | Docker Compose (two services, health-checked) |
| Host tooling | Node.js v20.12+ (tested on v26.13.0), npm |

### Data flow (UI → API → Prisma → PostgreSQL → API → UI)

```mermaid
flowchart TD
    A["User Interface<br/>React client components<br/>(/networking)"] -- "fetch() JSON" --> B["REST API<br/>Next.js Route Handlers<br/>/api/organizations, /api/networking, /api/interactions"]
    B -- "validated values" --> C["Data layer<br/>Prisma Client (src/lib/prisma.js)<br/>+ query functions (src/lib/networking.js)"]
    C -- "parameterized SQL" --> D[("PostgreSQL 17<br/>db container<br/>named volume")]
    D -- "rows + relations" --> C
    C -- "mapped API objects" --> B
    B -- "JSON envelope" --> A
```

- Client components never touch the database; every read/write is a `fetch`
  to the REST API.
- Route handlers parse the body (malformed JSON → `400`), normalize values,
  and validate everything **before any database write is attempted**. Failed
  validation returns `400` with a per-field `errors` map and the database is
  left untouched; relationship checks are read-only queries, not writes.
- The data layer maps rows back to a stable JSON shape, including related
  data (organization embedded on each contact, interaction history on each
  contact, `contactName` on each interaction).

### Storage split by feature

| Storage | Features |
| --- | --- |
| **PostgreSQL (Prisma)** | Networking CRM: organizations, contacts, interactions |
| **JSON files** (named volume mounted at `/app/data`) | Blogs, projects, contact-form submissions |
| **Browser localStorage** | Learning Goals tracker (no server storage) |

## 3. Database Models and Relationships

Defined in `prisma/schema.prisma`; models map to tables via `@@map`
(**Organization → `organizations`**, **Contact → `contacts`**,
**Interaction → `interactions`**). All ids are UUID strings.

```mermaid
erDiagram
    ORGANIZATION o|--o{ CONTACT : "has"
    CONTACT ||--o{ INTERACTION : "has"

    ORGANIZATION {
        string id PK "uuid"
        string name "required, UNIQUE"
        string industry "optional"
        datetime createdAt
        datetime updatedAt
    }
    CONTACT {
        string id PK "uuid"
        string name "required"
        string jobTitle "optional"
        string email "optional, validated format"
        text notes "optional"
        enum status "new | follow-up | connected | archived, default new"
        date contactDate "optional, manual, not in the future"
        string organizationId FK "optional -> Organization.id"
        datetime createdAt
        datetime updatedAt
    }
    INTERACTION {
        string id PK "uuid"
        enum type "call | email | meeting | event | other"
        date date "required, not in the future"
        text notes "optional"
        string contactId FK "required -> Contact.id"
        datetime createdAt
        datetime updatedAt
    }
```

### Organization — a contact's primary organization

A company, university, or association associated with a contact. Each contact
belongs to **at most one organization** — treated as the contact's primary
organization — while an organization can hold any number of contacts. Entering
an organization once lets many contacts share it (unique name prevents
duplicates).

| Field | Type | Constraints |
| --- | --- | --- |
| `id` | `String` uuid | **Primary key** |
| `name` | `String` | **Required, unique** (409 on duplicate) |
| `industry` | `String?` | Optional |
| `createdAt` / `updatedAt` | `DateTime` | auto |

### Contact

| Field | Type | Constraints |
| --- | --- | --- |
| `id` | `String` uuid | **Primary key** |
| `name` | `String` | **Required** |
| `jobTitle` | `String?` | Optional |
| `email` | `String?` | Optional, format-validated |
| `notes` | `String?` (`@db.Text`) | Optional, max 1000 chars |
| `status` | `ContactStatus` enum | Default `new` — `new`, `follow-up`, `connected`, `archived` (Prisma value `follow_up` maps to DB label `follow-up` via `@map`) |
| `contactDate` | `DateTime?` (`@db.Date`) | Optional, **manually entered**, must not be in the future |
| `organizationId` | `String?` | **FK → Organization.id**, optional, indexed |
| `createdAt` / `updatedAt` | `DateTime` | auto |

### Interaction

One logged touchpoint with a contact — the history that makes this a CRM
rather than an address book.

| Field | Type | Constraints |
| --- | --- | --- |
| `id` | `String` uuid | **Primary key** |
| `type` | `InteractionType` enum | **Required** — `call`, `email`, `meeting`, `event`, `other` |
| `date` | `DateTime` (`@db.Date`) | **Required**, must not be in the future |
| `notes` | `String?` (`@db.Text`) | Optional, max 1000 chars |
| `contactId` | `String` | **FK → Contact.id, required**, indexed |
| `createdAt` / `updatedAt` | `DateTime` | auto |

### Relationships and deletion behavior

- **Organization ↔ Contact** — optional one-to-many. FK
  `contacts.organizationId` with `ON DELETE SET NULL`: deleting an
  organization keeps every contact and only clears the link (verified against
  `pg_constraint`: `confdeltype = n`).
- **Contact ↔ Interaction** — required one-to-many. FK
  `interactions.contactId` with `ON DELETE CASCADE`: deleting a contact
  removes its interaction history (verified: `confdeltype = c`). The UI shows
  a confirmation naming the interaction count first.

Rationale: people outlive companies (org deletion is cleanup, not data loss),
while interaction history is meaningless without its contact.

## 4. CRM Workflows (UI at `/networking`)

The page has three tabs: **Contacts**, **Organizations**, **Interactions**.

| Workflow | Steps |
| --- | --- |
| Create an organization | Organizations tab → "Add organization" form → `POST /api/organizations`. Duplicate names are rejected with `409`. |
| Create a contact | Contacts tab → form (name, job title, email, organization select or legacy `company` text, manual contact date, status, notes) → `POST /api/networking`. |
| Log an interaction | Contacts tab → "Log Interaction" on a card (preselects the contact and switches tabs), or the Interactions tab form with a contact selector → `POST /api/interactions`. Requires an existing contact (`contactId`). |
| Browse/filter interactions | Interactions tab lists every interaction (most recent first) with a **filter by contact** dropdown. |
| Edit / delete interactions | Interactions tab: inline edit (including reassigning to a different contact via the selector) and two-step delete confirm. |
| Edit / delete contacts | Contacts tab: edit form (`PUT`) or two-step delete confirm showing the cascade count (`DELETE` — its interactions are removed). |
| Delete an organization | Organizations tab: confirmation states contacts are preserved; deleting only unlinks them. |

## 5. Server-Side Validation

Every write route (POST/PUT/PATCH) runs the same pipeline: JSON body check →
normalize (trim/stringify) → field validation → FK existence checks → Prisma
write. Failures return `400` with `{"status": "error", "message": "…",
"errors": {field: message}}` and **no database write is attempted**.

The relationship checks are **database reads, not writes**: before creating or
updating a contact or interaction, the route runs a read-only lookup
(`findUnique`) to confirm the referenced organization/contact exists. Only if
every check passes does the route perform a single-row write
(`create`/`update`); rejected requests leave the database untouched.

| Rule | Rejection |
| --- | --- |
| Required fields (contact name, dates, org name, enums) | `400`, field-level message |
| Length caps — name/jobTitle/company 100, email 254, notes 1000 (contact & interaction), org name/industry 100 | `400`, e.g. `"Notes must be 1000 characters or fewer."` |
| Date format + calendar validity (`YYYY-MM-DD`, e.g. `2026-02-30` rejected) | `400` |
| **Future dates rejected** — dates must be ≤ the current UTC day | `400`, `"Please enter a date that is not in the future."` |
| Enum membership (`status`, interaction `type`) | `400` |
| Email format | `400` |
| Nonexistent `organizationId` / `contactId` | `400` — caught by a read-only existence check before the write; DB FK constraints remain as a backstop |
| Duplicate organization name | `409` |
| Missing record | `404` |

Client-side consistency: every bounded input in the three forms carries a
`maxLength` attribute, and both date inputs use `max` set to the current UTC
day — matching the server rules exactly.

## 6. Derived Last Contact Date (`lastContactDate`)

The contact API returns **two distinct date fields**:

| Field | Meaning | Source |
| --- | --- | --- |
| `contactDate` | The **manually entered** "date of contact" from the form | Stored column |
| `lastContactDate` | **Calculated**: the latest of `contactDate` and all logged interaction dates; `null` if neither exists | Computed in the API read model (`toApiContact`) — not a database column |

- Storing a newer interaction, editing one to a newer date, or deleting the
  latest one updates `lastContactDate` accordingly; `contactDate` never
  changes unless you edit it.
- Contact cards display both, clearly labeled: **"Last contact
  (calculated)"** and **"Manual contact date"**. The card derives the value
  from live state, so it refreshes immediately after any interaction create,
  edit, or delete.

## 7. Installation and Startup

### Prerequisites

- Docker Desktop (running)
- Node.js v20.12+ and npm — for host-run scripts (tested on Node v26.13.0)

### Steps (Windows PowerShell; macOS/Linux: `cp` instead of `copy`)

```powershell
# 1. Clone
git clone https://github.com/LenaWuBA/portfolio-website.git
cd portfolio-website

# 2. Install dependencies (needed for host-run seed scripts and lint/build)
npm install

# 3. Create the environment file, then edit it:
copy .env.example .env
#   - set POSTGRES_PASSWORD to a long random value (avoid the $ character)
#   - put the same value in DATABASE_URL
```

Safe example `.env` (fictional values — generate your own password):

```ini
POSTGRES_USER=portfolio_user
POSTGRES_PASSWORD=xK9mP2vQ7tR4wY8z
POSTGRES_DB=portfolio
DATABASE_URL=postgresql://portfolio_user:xK9mP2vQ7tR4wY8z@localhost:5432/portfolio?schema=public
```

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `POSTGRES_USER` | — (required) | Database user created by the db container |
| `POSTGRES_PASSWORD` | — (required) | Database password; **avoid `$`** (Compose interpolation) |
| `POSTGRES_DB` | — (required) | Database name |
| `DATABASE_URL` | — (required for host scripts) | Connection string for `npm run` scripts on the host; the container builds its own URL from the three `POSTGRES_*` values |
| `APP_PORT` | `3000` | Host port for the app container |
| `DB_PORT` | `5432` | Host port for PostgreSQL (localhost only) |
| `APP_IMAGE_NAME` | `portfolio-website-app` | App image tag — set a unique value per parallel environment |
| `PGDATA_VOLUME_NAME` | `portfolio_pgdata` | PostgreSQL data volume name |
| `APPDATA_VOLUME_NAME` | `portfolio_appdata` | JSON-feature data volume name |

### Start, verify, seed

```powershell
# 4. Build and start both containers.
#    The db starts first (health-checked); the app container applies checked-in
#    migrations automatically, then starts Next.js.
docker compose up -d --wait

# 5. Verify health — both services should report "healthy"
docker compose ps

# 6. Verify the API (use your APP_PORT if you changed it)
curl.exe http://localhost:3000/api/networking

# 7. Seed — choose ONE path (all seeds idempotent; re-runs add nothing):

#    (a) Inside Docker — seeds the storage the RUNNING app uses
#        (CRM rows go to the db container; JSON seeds to /app/data on the
#        portfolio_appdata volume):
docker compose exec app node scripts/seed-networking.mjs
docker compose exec app node scripts/seed-blog-posts.mjs
docker compose exec app node scripts/seed-projects.mjs

#    (b) On the host (development) — seeds the host database (via DATABASE_URL)
#        and the host-side data/ directory, which the container does NOT read:
npm run seed:networking
npm run seed
npm run seed:projects
```

> **Host vs Docker seeding:** the JSON seeds write `data/` **relative to
> where they run**. Run on the host, they populate `./data/` — visible only to
> a host-run dev server, not to the containerized app (which reads its
> `/app/data` volume). Use path (a) to seed the Dockerized app.
>
> **Custom `DB_PORT` requires a matching `DATABASE_URL`:** the db container
> publishes `${DB_PORT:-5432}` on the host, but `DATABASE_URL` in `.env`
> hardcodes `localhost:5432`. If you set `DB_PORT=55432`, update
> `DATABASE_URL` to `...@localhost:55432/portfolio...` as well — otherwise
> host-run scripts (`npm run seed:networking`, `npx prisma migrate deploy`)
> fail to connect. Inside Compose nothing changes: the app reaches the db at
> `db:5432` regardless of `DB_PORT`.

Application URLs: portfolio at `http://localhost:3000`, CRM at
`http://localhost:3000/networking`, blogs at `/blogs`, projects at
`/projects`. If you set `APP_PORT`, substitute that port in every URL above.

### Custom ports

Set `APP_PORT` / `DB_PORT` in `.env` before `docker compose up -d --wait`
(e.g. `APP_PORT=3500`, `DB_PORT=55432`). For a fully isolated parallel
environment, also set `APP_IMAGE_NAME`, `PGDATA_VOLUME_NAME`, and
`APPDATA_VOLUME_NAME`, and run with a distinct project name:

```powershell
docker compose -p myenv --project-directory . up -d --wait
```

### Hot-reload development on the host (alternative)

```powershell
docker compose up -d --wait db     # database container only
npm run dev                        # Next.js dev server; uses DATABASE_URL
```

Note: `npm run dev` binds host port 3000; stop any container publishing
`APP_PORT=3000` first, or use a custom dev port.

## 8. Migrations and Seed Data

- **Migration:** `prisma/migrations/20261211073153_init/migration.sql`
  (checked in) creates both enums, the three tables, the unique index, FK
  indexes, and both foreign keys. The app container runs
  `npx prisma migrate deploy` on every startup, so a fresh database is
  initialized automatically; re-runs are no-ops (`No pending migrations to
  apply.` — verified).
- **Seeded CRM data** (`npm run seed:networking`, host script reading
  `DATABASE_URL` from `.env`): organizations Meridian Analytics (Financial
  Services), Cascade Robotics (Manufacturing), Bluewood Health (Healthcare);
  contacts Dana Whitfield (Meridian, `connected`), Marcus Lee (Cascade,
  `follow-up`), Priya Raman (no organization, `new`); interactions email
  (2026-12-01) and email (2026-12-09) to Dana, call (2026-12-05) with Marcus,
  meeting (2026-12-08) with Priya.
- **Idempotency:** seeded rows use fixed deterministic UUIDs; the script
  checks existence by id first and skips. Second run reports
  `Created: 0/0/0 · Already present: 3/3/4` (verified).
- **JSON seeds** (`npm run seed`, `npm run seed:projects`) write
  `data/blog-posts.json` / `data/projects.json` (on the host) or
  `/app/data/...` inside the container (the mounted volume). They skip when
  the file already contains records — existing data is never overwritten.
- **Optional legacy import:** `npm run import:networking` imports
  `data/networking.json` (the original pre-database JSON format) preserving
  original ids and timestamps; it is create-only and exits cleanly when the
  file is absent.

## 9. Docker, Volumes, Image-Tag Isolation, and Persistence

- **Services:** `db` (`postgres:17-alpine`, `pg_isready` health check) and
  `app` (multi-stage `node:22-alpine` build; runs as the non-root `node`
  user; applies migrations at startup with the Prisma CLI
  (`npx prisma migrate deploy`) — the CLI is a devDependency, which is why it
  must remain in the runtime image; health check probes `/api/networking`, so
  "healthy" proves the database is reachable).
  `depends_on: service_healthy` sequences startup.
- **Published ports** are bound to `127.0.0.1` only: `${APP_PORT:-3000}` and
  `${DB_PORT:-5432}`.
- **Named volumes** (survive restart, recreation, and `docker compose down`):
  `portfolio_pgdata` → `/var/lib/postgresql/data` (all CRM data) and
  `portfolio_appdata` → `/app/data` (JSON features).
- **Image-tag isolation:** `image: ${APP_IMAGE_NAME:-portfolio-website-app}`.
  Parallel environments that override `APP_IMAGE_NAME` build and run their own
  tag — verified: building an isolated environment left the default tag's
  image ID byte-identical. Environments that omit it intentionally share the
  default tag (fine while sources match).

Verify persistence:

```powershell
curl.exe http://localhost:3000/api/networking   # note the records
docker compose down                         # keeps both named volumes
docker compose up -d --wait
curl.exe http://localhost:3000/api/networking   # same records return
```

> **Warning:** `docker compose down -v` deletes both named volumes — the
> entire database and all JSON feature data. It is a reset, not a routine
> command.

## 10. Testing and Verification

Scripted HTTP suites (against production builds and containerized stacks),
direct `psql` verification, and lint/build were run during development. All
suites clean up their own fictional records.

| Area | Result |
| --- | --- |
| E2E relational CRUD workflow (create/read/update/delete across all 3 models, FK verification in SQL, reassignment, cascade/SetNull, DB restoration) | **PASS** — 50/50 checks (plus 1 informational note on duplicate org names) |
| API regression suite (all three endpoints, error envelopes, 404/409 handling) | **PASS** — 39/39 |
| Date validation (past/today/future/invalid calendar dates; rejected requests write nothing; host + container) | **PASS** — 19/19 |
| Derived `lastContactDate` (older/newer interactions, edits, deletion of latest, null case) | **PASS** — 20/20 |
| Length boundaries (all fields at exact max stored in full; max+1 rejected `400` with field errors on POST/PUT/PATCH; DB unchanged) | **PASS** — 23/23 |
| Seeds in the Docker environment (all three run via `docker compose exec`; CRM rows in the db container, blog/project JSON on the `/app/data` volume; the running app serves the seeded data through its API) | **PASS** — verified in an isolated Compose environment |
| Seed idempotency (`seed:networking` twice: `Created: 0/0/0 · Already present: 3/3/4`; blog seed re-run: "already contains 2 post(s); seed skipped"; project seed re-run: "already exists with 2 record(s)"; fixed UUIDs stable) | **PASS** |
| Fresh-environment migrations (fresh volumes: migration applied at boot, schema/FK actions/enums verified in `psql`, re-run no-op) | **PASS** |
| Docker image hygiene (no `.env`, `.git`, or private `data/` in image) | **PASS** |
| Persistence (data survives `down`/`up` and container restart; `down -v` resets) | **PASS** |
| `npm run lint` / `npm run build` | **PASS** — exit 0 |
| Manual browser interaction testing | **NOT VERIFIED** — no browser automation available; UI verified via builds, server-render checks, and API tests using the same payloads the forms submit |
| Real clone on a second machine | **NOT VERIFIED** — fresh environments simulated locally |

## 11. Project Structure

```
portfolio-website/
├── docker-compose.yml              # app + db services, volumes, health checks
├── Dockerfile                      # multi-stage build; migrations at startup
├── .dockerignore                   # excludes data/, .env*, node_modules, .next
├── .env.example                    # committed template; real .env is gitignored
├── prisma/
│   ├── schema.prisma               # Organization / Contact / Interaction
│   └── migrations/20261211073153_init/
├── scripts/
│   ├── seed-networking.mjs         # fictional CRM seed (3 models, idempotent)
│   ├── seed-blog-posts.mjs         # sample blog posts (JSON feature)
│   ├── seed-projects.mjs           # sample projects (JSON feature)
│   └── import-networking-json.mjs  # optional legacy JSON import
├── src/
│   ├── lib/                        # prisma.js, networking.js, *-constants.js,
│   │                               # blogs.js, projects.js, contact.js, goals.js
│   ├── app/
│   │   ├── api/                    # organizations/, networking/, interactions/
│   │   │                           # (+ blogs/, projects/, contact/, contacts/)
│   │   └── networking/page.js      # CRM page (also /, /blogs, /projects, …)
│   └── components/networking/      # NetworkingTracker (tabs), NetworkingForm,
│                                   # NetworkingCard, OrganizationManager,
│                                   # InteractionForm
└── data/                           # gitignored runtime JSON (never committed)
```

## 12. Existing Portfolio Features

The original portfolio functionality remains and is regression-tested
(section 10): About Me, Projects (index + detail pages), Blogs (list, posts,
admin CRUD), Contact form (API and Server Action variants, submissions stored
as JSON), the Learning Goals tracker (localStorage), custom 404, and admin
pages. See `PROMPT_LOG.md` for the development history.

## 13. Known Limitations and Troubleshooting

**Limitations (reported as found):**

- **No license file** — the repository has no LICENSE.
- **npm audit:** 12 vulnerabilities (1 critical, 4 high, 7 moderate) in the
  full tree; production-only analysis shows 4 high, all in the Prisma CLI
  toolchain (`@prisma/config` → `deepmerge-ts`, `effect`) — build-time
  tooling, not the app's query path. `npm audit fix --force` was
  intentionally not run; a reviewed dependency update is the recommended
  follow-up.
- **No automated test suite is committed** — the documented verification
  steps in section 10 were executed with local scripted suites.
- **JSON feature writes are not atomic** (coursework storage).
- **Runtime image includes devDependencies** (single-slab build; the Prisma
  CLI is needed at startup as written). A standalone-output build stage is a
  future enhancement.
- **Multiple organizational affiliations per contact** are not modeled —
  each contact has one primary organization. A join-table
  (`ContactOrganization`) would be the natural extension.
- **Host seed scripts print a harmless Node warning**
  (`MODULE_TYPELESS_PACKAGE_JSON`) because `package.json` has no
  `"type": "module"`.
- **Date validation uses the current UTC day as the cutoff.** A date is
  accepted if it is on or before today's **UTC** date. In timezones **behind**
  UTC, a date equal to the user's local **tomorrow** can be accepted during
  part of the day (up to ~24 hours minus the offset); in timezones **ahead**
  of UTC, the user's local "today" is briefly rejected until UTC catches up.
  This single reference is what keeps browser and Docker-server behavior
  identical.
- **Manual browser testing not performed** (section 10).

**Troubleshooting:**

| Symptom | Cause / fix |
| --- | --- |
| Compose fails with `POSTGRES_PASSWORD is required` | `.env` missing or incomplete — create it from `.env.example` |
| `port is already allocated` on 3000/5432 | Set `APP_PORT` / `DB_PORT` in `.env` (and update URLs), or stop the conflicting stack |
| Compose warns `The "…" variable is not set` | A value in `.env` contains `$` — pick a password without it (or escape as `$$`) |
| App container never turns healthy | `docker compose logs app` — usually a failed migration or unreachable db |
| `DATABASE_URL is not set` from a seed script | Ensure `.env` exists with `DATABASE_URL`, or export it manually |
| Editing a contact fails with a future-date error | The record's `contactDate` predates validation — correct the date first (only applies to records created before validation existed) |
| Database empty after a fresh start | Expected before seeding — run `npm run seed:networking` |
| Start over (destructive) | `docker compose down -v` wipes **both** volumes — see section 9 |
