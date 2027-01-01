# Data Protection Workbench

intellect&'s data compliance assessment tool, as a hosted application. It takes an entity through
14 steps in four phases: scope and applicable regulations, current-state collection, RoPA, compliance rating,
data management, gap report, recommendations, initiatives, roadmap, app change list, documents, partner terms,
registration and launch check. A project plan runs the work over eight weeks. It also includes DPIA,
breach-notification and transfer templates, with article-level coverage for Saudi Arabia, the UAE
(including DIFC and ADGM), Qatar, Bahrain, Oman, Kuwait, the EU and the UK.

This repository holds:

| Folder | What it is |
|---|---|
| `web/` | The workbench pages served by the hosted app: the workbench itself (`index.html`, `app.js`), sign-in, administration, the remediation tracker, `hosted.js`, which connects the workbench to the server, and `vendor/`, the bundled third-party libraries and font |
| `server/` | Node.js API: sign-in, client organisations, users and roles, assessment storage with version history, evidence files, remediation tracking, audit trail, and AI document reading on the server |
| `prototype/` | The browser-only version published as a claude.ai artifact (version 13), kept as the reference and demo copy; workbench changes are made in both |
| `qa/uat/` | Scripted user acceptance tests (Playwright) behind the [legal review and UAT report](docs/LEGAL_REVIEW_AND_UAT.md) |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [deployment and data residency](docs/DEPLOYMENT.md), [security](docs/SECURITY.md), [roadmap](docs/ROADMAP.md), [legal review and user acceptance test](docs/LEGAL_REVIEW_AND_UAT.md), [legal templates](docs/legal/README.md) |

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
4. **Evidence:** attach files to each information request (step 1.2) and each law area (step 2.1),
   or tick "Also keep the uploaded files as evidence" when uploading client files for analysis.
5. **Remediation:** in step 3.2 or 3.3, choose **Send to the remediation tracker**. Each initiative
   becomes an action in the **Remediation tracker** (link in the top bar), where owners, due dates,
   status, progress notes and evidence are recorded. A client admin or intellect& verifies finished
   actions. Export the tracker as CSV for steering committees.
6. **Reassessment:** in **Assessments**, choose **Copy for reassessment**, update the ratings, and
   send the initiatives to the tracker again. Progress is kept; finished actions whose gaps remain
   are flagged as reopened, and actions whose gaps have closed are marked.

## Roles

| Role | Who | Can |
|---|---|---|
| Platform admin | intellect& | Everything: organisations, all users, AI switch per client, full audit trail |
| Consultant | intellect& | Work on assigned clients' assessments; add client users there |
| Client admin | Client staff | Work on their organisation's assessments; manage its users; read its audit trail |
| Client user | Client staff | Work on their organisation's assessments; upload evidence; update actions (but not verify them) |

## Data residency

Each deployment serves one country (`DATA_REGION`). Evidence files are encrypted and written to
`EVIDENCE_DIR`, which must be an in-country volume. The server refuses to create an organisation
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

Release 0.3 adds regulator self-assessment packs, library approvals, law-change flags, sector rules, two-step sign-in, single sign-on, Arabic and an AI assessment module. It is not yet ready for client production
use. Read [docs/ROADMAP.md](docs/ROADMAP.md) for what's still needed: legal sign-off of the
obligations library, live tests of single sign-on, scanning and AI reading, and an external security review.
