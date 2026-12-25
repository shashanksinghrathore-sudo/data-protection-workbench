# Data Protection Workbench

intellect&'s data compliance assessment tool, as a hosted application. It takes an entity through
nine steps: scope and applicable regulations, current-state collection, RoPA, compliance rating,
data management, gap report, recommendations, initiatives and roadmap. It also includes DPIA,
breach-notification and transfer templates, with article-level coverage for Saudi Arabia, the UAE
(including DIFC and ADGM), Qatar, Bahrain, Oman, Kuwait, the EU and the UK.

This repository holds:

| Folder | What it is |
|---|---|
| `web/` | The workbench pages served by the hosted app: the workbench itself (`index.html`, `app.js`), sign-in, administration, and `hosted.js`, which connects the workbench to the server |
| `server/` | Node.js API: sign-in, client organisations, users and roles, assessment storage with version history, audit trail, and AI document reading on the server |
| `prototype/` | The browser-only version published as a claude.ai artifact (version 10), kept unchanged as the reference and demo copy |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [deployment and data residency](docs/DEPLOYMENT.md), [security](docs/SECURITY.md), [roadmap](docs/ROADMAP.md) |

## Run it locally

With Docker:

```bash
docker compose up --build
```

```bash
docker compose exec app node server/scripts/create-admin.js admin@example.com "Your Name"
```

Open http://localhost:8080 and sign in with the printed temporary password. You'll be asked to
choose your own.

Without Docker (Node.js 22 and PostgreSQL 16):

```bash
cd server && npm ci
```

```bash
export DATABASE_URL=postgres://localhost/dpw DATA_REGION=SA COOKIE_SECURE=false
```

```bash
npm run create-admin -- admin@example.com "Your Name"
```

```bash
npm start
```

## First steps after signing in

1. **Admin → Client organisations:** add the client. Each deployment holds one country's data (see below).
2. **Admin → Users:** create accounts for consultants (intellect& staff) and for client staff.
   Client admins can then add their own colleagues. Assign consultants to the clients they work on.
3. **Workbench:** client staff and consultants work on the same assessment. Changes save
   automatically. **Save** keeps a named version for history and reassessment.

## Roles

| Role | Who | Can |
|---|---|---|
| Platform admin | intellect& | Everything: organisations, all users, AI switch per client, full audit trail |
| Consultant | intellect& | Work on assigned clients' assessments; add client users there |
| Client admin | Client staff | Work on their organisation's assessments; manage its users; read its audit trail |
| Client user | Client staff | Work on their organisation's assessments |

## Data residency

Each deployment serves one country (`DATA_REGION`). The server refuses to create an organisation
for any other country, so a Saudi client's records can only be created on the Saudi deployment.
Host the deployment, its database and backups in that country. AI document reading is off unless it
is switched on for the deployment and then allowed for each organisation. See
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) before going live.

## Tests

```bash
cd server && TEST_DATABASE_URL=postgres://localhost/dpw_test npm test
```

The test database is wiped on each run. CI runs the same tests against PostgreSQL 16 on every push.

## Status

This is the first hosted release (0.1). It is not yet ready for client production use. Read
[docs/ROADMAP.md](docs/ROADMAP.md) for what's still needed: legal sign-off of the obligations
library, single sign-on, file evidence storage, and an external security review.
