# Data Protection Workbench

intellect&'s data compliance assessment tool, as a hosted application. It works in four phases:

1. **Understand the organisation:** details and applicable regulations (from the Digital Regulation Atlas), questionnaire and files, the articles that apply, RoPA.
2. **Find the gaps:** open questions and files, gaps for each regulation, gap report.
3. **Plan the fix:** recommendations, and initiatives grouped as policies, systems and technology, processes, and learning.
4. **Put it right:** policies, DPIAs, risk assessments and other work. Each document gets a self-review, then a legal expert's decision, then release to the client.

There are two versions. **Client accounts** describe the organisation, answer, upload files, complete the RoPA and add details to
released documents. **intellect& accounts** do the analysis. The server decides what each one receives and may change.

This repository holds:

| Folder | What it is |
|---|---|
| `web/` | The workbench pages served by the hosted app: the workbench itself (`index.html`, `app.js`), sign-in, administration, the remediation tracker, `hosted.js`, which connects the workbench to the server, and `vendor/`, the bundled third-party libraries and font |
| `server/` | Node.js API: sign-in, client organisations, users and roles, assessment storage with version history, evidence files, remediation tracking, audit trail, and AI document reading on the server |
| `prototype/` | The browser-only version published on claude.ai, built from `web/` with `node tools/build-prototype.mjs`. |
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
3. **Workbench:** client staff and consultants work on the same assessment, each in their own version. Changes save
   automatically. **Save** keeps a named version for history and reassessment.
4. **Evidence:** in step 1.4 the client answers a short list of questions and adds a file to each topic. The original of each
   file added to a topic is kept as encrypted evidence. For the upload of everything at once, tick "Also keep the uploaded
   files as evidence". Consultants can attach files to a key area in step 2.2.
5. **Remediation:** in step 3.2, a consultant chooses **Send to the remediation tracker**. Each initiative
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
| Client admin | Client staff | See and complete the client's own steps; manage its users; read its audit trail |
| Client user | Client staff | See and complete the client's own steps; upload evidence; update actions (but not verify them) |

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

Release 0.5 rebuilds the workbench around the four phases above, in one version: client accounts see only their own steps. It is not yet ready for client production
use. Read [docs/ROADMAP.md](docs/ROADMAP.md) for what's still needed: legal sign-off of the
obligations library, live tests of single sign-on, scanning and AI reading, and an external security review.
