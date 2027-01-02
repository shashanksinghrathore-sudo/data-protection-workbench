# Roadmap

## 0.7: assessments in step 2.1, automatic website test

- **Assessments before the gaps.** DPIA, transfer, legitimate interest, vendor and AI assessments run in step 2.1, on the facts as they are today. Their results suggest ratings in step 2.2. Step 4.2 keeps what can only be finished after the fixes: measures, remaining risk, opinions and sign-off (GDPR Art. 35(7)(d), 35(11) and 36).
- **Automatic website test.** On claude.ai, ticking the agreement starts a web search for each link. In the hosted app, the server opens the pages when `SITE_CHECK=true`. Neither sees apps or pages behind a sign-in. `tools/site-visit.mjs` records a real visit with cookies and trackers, for upload in step 2.1.
- **Laws.** Article references for Türkiye, Morocco, Lebanon, Israel and ADGM (see the notes in the tool: some need checking). UAE Central Bank consumer protection, telemarketing and child safety rules. National transfer options for nine more countries. Countries without a data protection law say so instead of showing empty topics.
- **Vendors.** Courts, police and regulators are no longer listed as vendors.
- Open: no article references for Jordan, Ukraine, Chile, Vietnam, Ghana, Kazakhstan, Panama and Costa Rica. Russia is not in the Atlas.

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

## 0.5 (this release): assessment in four phases, two versions

- **Steps** follow the assessment, not a project plan. The plan, calendar, sessions and launch check from 0.4 are removed.
- **Organisation (1.1)** uses drop-downs for type, sector, countries, activities, data, systems and vendors, and lists the Atlas regulations
  that result, each with a reason and a decision. A person confirms the list.
- **Data location and transfers (tab in 1.1)**: countries where data is hosted, backed up, seen from and sent to. Each country abroad becomes
  a flow with a cross-border result. Flows feed the open items, the Excel questionnaire, the D1 report and the transfer assessment in step 4.2.
  Adequacy is checked against the European Commission and gov.uk lists only (read 1 January 2027, `web/location.js`); other lists are not held.
- **Questionnaire (1.2)** is answered in the tool or in Excel, with files. Files are matched to articles in step 1.3.
- **Sample RoPA (1.4)** is suggested from sector, departments and activities. Each suggested row must be confirmed.
- **Phase 4 documents**: check an existing policy clause by clause, add what the law requires, or write a new draft. Then self-review,
  legal expert's decision, release. Editing an approved document withdraws the approval and the release.
- **Client and intellect& versions**, enforced by the server (`web/access.js`, `server/src/routes/assessments.js`).

Open points: article lists exist for Saudi Arabia and the GDPR only; other countries are reviewed by area. The clause check looks for wording and
does not judge legal quality. Phase 4 drafts are English only. No lawyer has approved the content.

## 0.4: project delivery (plan pages removed in 0.5)

- **Project plan**: eight weeks, four phases, due dates from the start date, sub-deliverables with review rounds, sessions
  and calendar notes. Working days follow the country's weekend and the days marked as off.
- **Phase 4, Implementation support**: documents, partner data terms, registration file, officer test, training, and a launch
  check read from the project's records. New report D4. Step 3.4 adds the app change list.
- **Article review** for Saudi Arabia: 25 PDPL, 24 Implementing Regulation and 6 Transfer Regulation entries. Article gaps attach
  to the matching law area, so nothing is counted twice.
- **Data flows and roles**: one record per recipient and place, a test against the Transfer Regulation, and a risk assessment
  with the six elements of Art. 7(2). Roles and open points per RoPA activity.
- **Digital health and online sales (Saudi Arabia)**: SFDA MDS-G027, telehealth, practitioner registration, E-Commerce Law, and a
  wording check in English and Arabic.
- **Templates**: member and guardian consent, marketing opt-in, wellness statement, partner terms, training, letter to an
  authority. Consent forms, opt-in, statement and privacy policy also have Arabic drafts (Word).
- **Project file**: download and open a whole assessment. Files are cleaned on opening, and consultant approvals are dropped.

Open points: the Implementing Regulation list was written from article summaries, no official SCFHS text was read, the published
telehealth document has expired, article lists exist for Saudi Arabia only, and no lawyer has approved the new entries.

## 0.3.3: RoPA builder, document library, registrations and compliance map

- **RoPA template builder** (step 1.3): asks for the person completing it, functions and products, then builds a workbook
  with a definitions sheet, an input sheet, and one sheet for each function and product.
- **Information requests by category** (step 1.4): 50 requests in nine categories. Requests and questions for a module
  or activity that is out of scope are left out. Requests 1-18 keep their numbers, so older workbooks still import.
- **Document library**: 24 templates filled from the scope and the RoPA. Official standard clauses are linked, not copied.
- **Registrations and filings**: 46 entries for 24 regimes in `web/registrations.js`, each with its source and how the
  link was checked. Recheck the links and rules at least every quarter.
- **Compliance map**: eight stages that adapt to the entity and take their status from the assessment.
- Not done: the templates and registration steps are in English only, and no lawyer has reviewed them.

## 0.5.4: tested with a real client's material

- Saudi payment licensees now get SAMA's 2023 Implementing Regulations of the Law of Payments and Payment Services (Arts. 27, 37, 38, 121). Article 131 replaced the 2020 regulations the library cited. Also new: SAMA's two PDPL circulars, with the half-yearly status report, and the Financial Consumer Protection Principles and Rules. The Atlas entry for the 2020 regulations still says "in force" and needs correcting at source.
- Optional rules (accreditation certificates, legal opinions, secondary use) are listed for reference, not as applying.
- Transfers stay in scope while the answer is "not sure", or when a recording points to a provider abroad.
- RoPA import: example text left in a template counts as blank. New ratings for missing impact assessments, balancing assessments and blank fields.
- Questionnaire: "yes" with work still to come is partial; questions passed to another team stay open.
- **Current state** (`web/results.js`): step 1.4 collects open questions, documents, files and logs. Step 2.1 lists what passes, partly
  passes or fails across the website and app test, the questionnaire, the files and the RoPA. Problems suggest ratings in step 2.2 with their
  reason. Nothing is suggested as compliant because of a clean file or RoPA, and a "yes" without evidence is shown as such.
  A client's own logs are kept in `logs`, which its account may write; staff findings stay in `utAuto`. A changed link cancels the agreement.
- `web/crosscheck.js` lists answers that do not agree (step 1.4). It never picks a side.
- Website recordings: proxied analytics, cookies and their life, fingerprinting, monitoring tools, regions in host names, missing https header. Store privacy pages are read too.
- Privacy notices must name the authority of the country, say how to withdraw consent and, in Saudi Arabia, how data is collected, stored and destroyed. Arabic notices are checked; other Arabic documents are left to a person.
- Tests: `qa/sources/run.mjs`, with invented data only.

## 0.5.3: questionnaire built from step 1.1

- `web/quest.js` builds the questionnaire from the organisation, countries, sector, activities, data, systems and vendors. Each question shows its law and article, why it is asked, its priority and what to send.
- Decision questions switch rules on or off. Answers stay stored when a question no longer applies.
- intellect& can reword, leave out, re-prioritise and add questions. The client sees the result.
- The workbook adds the laws and articles, the regulations and the data types behind the questions.
- Answers suggest ratings for law areas, single articles and sector requirements.
- Open: a lawyer must confirm the questions and the article links; article lists exist for Saudi Arabia, the EU and the UK only.

## 0.5.2: website and app test, system updates

- **Website and app test** (links and agreement in step 1.1, test in step 2.1): links and agreement from the client, 32 checks in ten topics that follow the product and the scope,
  file checks for saved pages, recordings and logs, and an optional page check from the server. Problems become gaps in step 2.3.
- **System and app updates** (step 4.5): each change with its rule, the request to the client, the client's proof, a new test and a
  decision. A test gap closes only after the new test passes. Review and release is now step 4.7, and system updates are in step 4.4.
- Not done: automatic testing of installed apps or of pages behind a sign-in, and a browser on the server that runs page scripts.

## 0.5.7: tested on a hundred business profiles
- **Several sectors:** an organisation can work in more than one sector, and each adds its rules. Activities suggest a missing sector.
- **Who a law binds:** laws for brokers, device makers, health bodies or telecoms are kept for reference with the reason when they do not fit.
  Laws adopted but not yet in force are shown as coming, not as applying.
- **National content:** article citations for Switzerland, Brazil, Singapore, Australia, New Zealand, South Africa, South Korea, Japan, the
  United States, Nigeria and Colombia; questions for 12 countries and the Gulf; transfer grounds for 16 countries (`web/countries.js`).
- **Website check:** US opt-out links and browser signals, policies in languages the tool cannot read, and pages built by scripts.
- **Corrected:** Chile's new law starts on 15 October 2027, not in December 2026. Consent is no longer treated as an exception in countries
  where it is an ordinary ground for transfers.
- Regression tests: `qa/world/run.mjs` (19). All names in them are invented.
- To confirm: section numbers for Singapore come from the regulator's guides, not the Act. No lawyer has reviewed this content.

## 0.5.6: one version
- The separate client page on claude.ai is archived and no longer built. The client's answers, document details and proof are recorded in the
  workbench itself. Client accounts in the hosted app keep their limited view, enforced by the server.

## 0.5.5: second test with real input

- **Uploads:** PowerPoint files, RoPAs laid out in columns, and blank forms are recognised. Several RoPA files for one organisation fill each
  other in; where they differ, a person decides. Findings in a regulator's letter or audit deck are matched with the common list to confirm.
- **Contradictions:** intellect& can settle one with a written reason. It reopens when the facts change.
- **Fixed:** 15 review findings. They cover dropped answers, false trackers and regions, lost ratings of the old SAMA payment rules,
  regulators not recognised in six jurisdictions, Arabic PDFs, and insurers told that SAMA rules apply without a note on the Insurance Authority.
- Regression tests: `qa/sources/run.mjs` (18). All data in them is invented.
- Not done: AI reading of unusual layouts was not tried live, and no lawyer has reviewed the changed wording.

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
- Documents no longer print RoPA template examples, or "No" where an answer is missing. A DPIA gives no all-clear until every remaining risk is rated.
- The public notice leaves out activities about staff or suppliers only, and shows fraud, sanctions, audit and investigation work as general lines.
- Drafts name only the laws of the countries in scope. Notices for DIFC and ADGM entities are checked against their own regulator.
