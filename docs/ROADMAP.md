# Roadmap

## 0.1: hosted foundation
- Sign-in, roles (platform admin, consultant, client admin, client user), client organisations
- Assessments stored on the server, with autosave, conflict detection and saved versions
- One deployment per country, with organisations pinned to the deployment's region
- AI document reading moved to the server, switched on per organisation
- Audit trail, administration page, Docker image, CI with integration tests

## 0.2: evidence and remediation
- Evidence files: encrypted at rest, linked to information requests, law areas and actions; evidence library
- Remediation tracker: actions from the assessment's initiatives, owners, due dates, status,
  progress log, evidence, verification by a client admin or intellect&, CSV export
- Reassessment: copy an assessment, re-send initiatives; progress is kept, gaps that remain reopen actions

## 0.2.1: bundled libraries
- Export and file-reading libraries and the font served from the app (`web/vendor/`), with
  subresource integrity, a manifest, licences and a verification check; CSP limited to the app's own origin

## 0.2.2: legal controls
- Breach notification pack for any jurisdiction: a deadline and a form for each regulator in scope
- Terms of use and privacy notice pages, accepted (with version) before first use
- Organisation export and deletion with certificate; user erasure; own-data download
- AI reading needs the client's recorded written authorisation
- Audit trail retention; stronger not-legal-advice statement and reviewer line on every export
- Draft DPA, sub-processor list, retention schedule, incident runbook, AI authorisation and the Workbench's own RoPA and DPIA (`docs/legal/`)

## 0.2.3: file-reading libraries
- SheetJS 0.20.3 and pdf.js 6.5.438 (legacy build), past their published advisories

## 0.3: regulator alignment, security, Arabic and AI
- Answer pack for regulator self-assessments (SDAIA first, plus ICO, DPC, Singapore, OAIC and others)
- Library approvals: who approved each entry, their qualification and when
- Law changes: Atlas syncs are logged and flag affected assessments and actions
- SAMA, NCA and NDMO requirements in the same chain as privacy: rating, gap, recommendation, roadmap
- Two-step sign-in, single sign-on, malware scanning, key rotation, shared rate limits
- Arabic interface and Word and Excel exports (machine-drafted); AI assessment module
- 101 jurisdictions ([COVERAGE.md](COVERAGE.md)); 100 cross-jurisdiction tests ([TEST_REPORT.md](TEST_REPORT.md))

## 0.3.1: the evidence rule
- "Compliant" counts only with evidence: an attached file, a link in the evidence field, or a consultant's recorded
  reason. Without one it shows as "Claimed, no evidence" in every status, count, report and self-assessment pack
- Files attach to law areas, sector requirements, whole instruments, data management domains and AI requirements
- Only intellect& staff can accept a rating without a file. The server sets the name and date, and D2 lists each one

## 0.3.2: evidence requests
- Ask the client for a document from steps 1.2, 2.1, 2.2, 2.3 and the AI assessment, one at a time or all at once,
  with a due date and a named person
- The client sends files or a note; an intellect& consultant accepts them or sends them back with a reason
- A file sent for a request supports the rating only once it is accepted
- Files have a "valid until" date. An expired file is kept but stops counting, and a new version can be requested
- Reminders show in the app, with a text to paste into an email
- Next: send reminders by email (needs a mail service in each country), Arabic for this page and the tracker

## 0.3.3 (this release): RoPA builder, document library, registrations and compliance map

- **RoPA template builder** (step 1.3): asks for the person completing it, functions and products, then builds a workbook
  with a definitions sheet, an input sheet, and one sheet for each function and product.
- **Information requests by category** (step 1.2): 50 requests in nine categories. Requests and questions for a module
  or activity that is out of scope are left out. Requests 1-18 keep their numbers, so older workbooks still import.
- **Document library**: 24 templates filled from the scope and the RoPA. Official standard clauses are linked, not copied.
- **Registrations and filings**: 46 entries for 24 regimes in `web/registrations.js`, each with its source and how the
  link was checked. Recheck the links and rules at least every quarter.
- **Compliance map**: eight stages that adapt to the entity and take their status from the assessment.
- Not done: the templates and registration steps are in English only, and no lawyer has reviewed them.

## 0.4: ready for a pilot client
- Invitation emails with one-time links; password reset by email; due-date reminders by email
- Object-storage driver for evidence
- Evidence on RoPA activities and individual checks; retention periods for evidence
- Compare saved versions (baseline against reassessment) in a report

## 0.5: content and scale
- **Obligations library in the database**, with an editorial workflow: draft, legal review,
  publish, version. Each article-level obligation is signed off by intellect& legal before clients see it.
- Branded Word, PDF and Excel exports generated on the server for consistency
- Questionnaire links for client staff to answer without full accounts

## Later
- Connectors into client systems (Microsoft 365 first, then a cloud account) to pull system and data inventories
- Arabic reviewed by a legal translator; Arabic PDFs
- Partner (white-label) tenants for other consultancies
- ISO 27001 certification of the hosted service
