# Architecture

## Overview

```
Browser (web/)                        Server (server/)                      PostgreSQL
─────────────────                     ─────────────────                     ──────────
index.html + app.js   ──fetch──►      /api/auth        sessions, passwords  users, sessions
  (workbench logic)                   /api/orgs, users roles, tenancy       organisations, consultant_access
hosted.js (bridge)    ──JSON──►       /api/assessments autosave, versions   assessments, assessment_checkpoints
login, admin pages                    /api/ai/json     AI reading           audit_log
                                      static files     CSP, no-store HTML
                                                │
                                                └──► Claude API (only if AI is on for the deployment and the organisation)
```

## The workbench and the server

The workbench logic is the same code as the published prototype: `web/app.js` is the prototype's
script, unchanged except for two hooks (it waits for `window.DPW_READY` before starting, and the
footer names the server). Everything specific to hosting is in `web/hosted.js`, which:

- signs the user in (redirects to `/login.html` on 401) and loads their latest assessment;
- replaces the prototype's browser storage (`lsGet`, `lsSet`, `persist`) with autosave to
  `PUT /api/assessments/:id`, sending the version it loaded so concurrent edits are detected (409);
- turns the **Save** button into a saved version (`POST /api/assessments/:id/checkpoints`);
- replaces the **Saved** panel with the organisation's assessments on the server;
- downloads exports as normal browser downloads;
- sends AI document reading to `POST /api/ai/json`, so the API key stays on the server.

Keeping the logic shared means improvements to the methodology, regulations and templates are
made once and work in both the prototype and the hosted app.

## Data model

- **organisations**: client tenants, each pinned to a `data_region`.
- **users**: `platform_admin` and `consultant` are intellect& staff (no organisation);
  `client_admin` and `client_user` belong to one organisation. Enforced by a check constraint.
- **consultant_access**: which clients each consultant may work on.
- **assessments**: the assessment document as `jsonb` (`state`), with `version` for optimistic
  concurrency and `gaps` for lists. Archived, never hard-deleted, from the API.
- **assessment_checkpoints**: saved versions, for history and reassessment comparisons.
- **evidence_files**: client documents kept as evidence (name, type, size, SHA-256, who and when).
  The file itself is in `EVIDENCE_DIR`, encrypted (see below). Deleting removes the file at once;
  the row stays, marked deleted, so the audit trail still makes sense.
- **evidence_links**: what each file is evidence for: a law area (`area`), an information request
  (`rfi`), a remediation action (`action`), and room for checks, RoPA activities and gaps.
- **remediation_actions**: one per initiative (or added by hand) per organisation, not per
  assessment, so owners, due dates and progress carry over to reassessments. `in_latest` and
  `reopened` record what the most recent sync found.
- **remediation_updates**: the progress log for each action (status changes and notes).
- **library_approvals**: who approved each library entry, when, their qualification and a hash of the wording.
- **login_tickets**, **sso_states**, **rate_limits**: short-lived sign-in state, shared by all instances.
- **audit_log**: append-only record of sign-ins, account and organisation changes, assessment
  creation, saved versions, archiving and AI use. It never holds assessment content or prompts.

Migrations are plain SQL in `server/migrations`, applied in order at start-up and by `npm run migrate`.

## Evidence storage

Each file is encrypted with its own random AES-256-GCM key; that key is wrapped with the deployment's
master key (`EVIDENCE_KEY`) and stored with the file. The server checks the extension against an
allow-list and the first bytes against the type, serves downloads as attachments with a sandboxing
CSP, and records uploads, downloads and deletions in the audit log (without file names).

## Remediation sync

Step 3.2 sends the assessment's initiatives to `POST /api/actions/sync`. For each initiative the
server creates an action, or refreshes the title, description, priority and gap references of the
existing one, never touching owner, due date, status or progress. A finished action whose
initiative still has gaps is flagged `reopened`; actions no longer listed are marked
`in_latest = false` with a note asking the owner to confirm completion.

## Client and intellect& versions

`web/access.js` is shared by the browser and the server. For a client account the server sends only `clientView` of the state: the client's
own answers, files and RoPA, questions sent to it, and released documents. What a client saves passes through `mergeClient`, which
keeps everything that belongs to intellect&. `sealWork` lets only a library reviewer record a legal approval, stamps the name, date and
SHA-256 of the text, and drops approval and release when the text changes.

## Access control

Every assessment request loads the row and checks `canAccessOrg` (platform admin: all;
consultant: assigned organisations; client roles: own organisation). Missing and forbidden
assessments both return 404 so that IDs cannot be probed. Account management follows a fixed
table of which roles each role may create or change (`server/src/routes/admin.js`).

## Regulations content

`web/alignment.json` holds sector requirement sets, regulator self-assessments, AI requirements and headline
rules by jurisdiction; `web/changes.json` is the law-change log. `node tools/sync-atlas.mjs` refreshes them from
the Atlas. It is run by hand, not a live feed. `node tools/build-prototype.mjs` builds `prototype/`, and
`node tools/build-i18n.mjs` builds the Arabic.

`web/regs.json` (extract of the Digital Regulation Atlas), `web/obligations.json` (the obligations
library) and `web/methodology.json` (areas, checks, citations, initiatives) are static files served
with the app, as in the prototype. Moving them into the database with an editorial workflow is on
the [roadmap](ROADMAP.md).
