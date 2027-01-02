# Data Protection Workbench: legal review and user acceptance test

Review date: 27 December 2026, updated the same day after the legal gaps were closed. Build tested: branch `claude/generic-breach-legal-uat`, which builds on `claude/vendor-libraries` (bundled libraries) and `main` (evidence and remediation).

> This review supports intellect&'s legal and compliance work. It is not legal advice. Qualified counsel in each deployment country should review it, and regulatory requirements change often: check each point against the official text before relying on it.

## 1. Summary

**Verdict: proceed with conditions.** The Workbench is fit for internal use, demonstrations and a pilot using fictional or client-approved sample data. Before live client personal data, four groups of work remain (section 10): legal sign-off, the signed documents, security hardening and hosting.

- **Fixed in the product (section 4):**
  - the breach pack now works for any jurisdiction;
  - terms of use and a privacy notice, accepted with their version before first use;
  - export, and deletion with a certificate, when a client leaves;
  - user erasure and an own-data download;
  - a recorded client authorisation before AI reading can be switched on;
  - audit retention;
  - a stronger "not legal advice" statement, with a reviewer line on every export.
- **Drafted for legal review (`docs/legal/`):**
  - the data processing agreement and sub-processor list;
  - the retention schedule and incident runbook (client notice within 24 hours);
  - the AI authorisation letter and transfer assessment;
  - the Workbench's own record of processing and DPIA.
- **Acceptance test:** 48 of 48 scenarios passed, one with an observation. Server tests: 43 of 43.
- **Still open, needing people rather than code:**
  - legal sign-off of the obligations library and the drafts;
  - the bracketed details in the drafts (entity, hosting provider, contacts);
  - local counsel on hosting, transfers and legal-practice rules;
  - MFA or SSO, malware scanning and a penetration test (the two library upgrades are now done).

## 2. What the Workbench processes, and intellect&'s role

| Data | Whose | intellect&'s role | Where it is kept |
|---|---|---|---|
| Assessment content: entity profile, RoPA, ratings, gaps, DPIA, breach and transfer records | The client's (a RoPA describes data subjects; breach records may describe incidents) | **Processor** for the client | PostgreSQL in the deployment's country |
| Evidence files (policies, contracts, registers) | The client's; may contain personal data | **Processor** | Encrypted files (AES-256-GCM) in the deployment's country |
| Platform user accounts: names, work emails, sign-in times, IP addresses in the audit trail | Client staff and intellect& staff | **Controller** (intellect& runs the service and decides the account data) | PostgreSQL in the deployment's country |
| Document text sent for AI reading (only when switched on) | The client's | **Processor**, with Anthropic as a sub-processor | Sent to the Claude API; not stored by the Workbench |
| Obligations library and regulation register | Public law and intellect& content | Publisher | Shipped with the app |

## 3. Applicable regulations and policies

| Regulation or policy | Why it applies | Key requirements for intellect& |
|---|---|---|
| **Saudi PDPL**, Implementing Regulation and Transfer Regulation (SDAIA) | The Saudi deployment processes Saudi clients' personal data | Processor guarantees the controller can rely on (PDPL Art. 8); security measures (Art. 19); breach notice to the client so it can meet the 72-hour SDAIA deadline (Art. 20); destroy data when the purpose ends (Art. 18); transfers abroad only under Art. 29 and the Transfer Regulation, which covers the AI reading; privacy policy and notice for platform users (Art. 12-13) |
| **SDAIA draft amendments to the Implementing Regulation** (consultation closed 5 Nov 2026) | Could add in-Kingdom storage and drop the harm threshold for breach notification | Track adoption. The Saudi deployment already keeps data in the Kingdom; AI reading would need re-assessing |
| **NCA ECC-2:2024 and CCC-2:2024; CST Cloud Computing Regulatory Framework** | Government, semi-government and critical-infrastructure clients, and cloud hosting in the Kingdom | Host with a CST-registered cloud provider in the Kingdom at the right data classification level; meet the NCA cloud controls if serving these clients |
| **NDMO Data Management and Personal Data Protection Standards** | Government clients' data, and the Workbench's own NDMO module | Classification and handling of government data; the tool's NDMO content must match the current standards |
| **SAMA rules for banks, payment providers and fintechs, including outsourcing and cyber security** | Financial clients using a hosted third-party tool | The client may have to treat the Workbench as outsourcing, assess it, and notify SAMA or get its no-objection. intellect& should provide a security pack to support this |
| **UAE federal PDPL** (Decree-Law 45/2021), **DIFC DPL** (Law 5 of 2020), **ADGM DPR 2021** | The UAE deployment | Processor terms (federal Art. 8; DIFC processor provisions); transfers (federal Art. 22-23; DIFC Art. 26-27); breach notice to the client. The federal Executive Regulations are still pending |
| **Qatar PDPPL** (Law 13 of 2016) and NCSA guidance | The Qatar deployment | Processor duties to notify the controller of breaches forthwith (Art. 13); cross-border flows (Art. 15); permits for personal data of a special nature (Art. 16) |
| **Bahrain PDPL** (Law 30 of 2018) | The Bahrain deployment | Transfers under Art. 12-13; prior notification or authorisation duties (Art. 14-15); breach rule in the 2022 resolutions (to confirm) |
| **Oman PDPL** and Executive Regulation (MD 34/2024) | The Oman deployment | Transfers need explicit consent unless an exception applies (ER Art. 37-40); this makes AI reading hard to use; a permit is needed for sensitive data |
| **Kuwait CITRA Data Privacy Protection Regulation**, data classification policy and cloud framework | The Kuwait deployment, and clients that are CITRA licensees | Tell users before data goes abroad and disclose where it is stored (Art. 4(7), 4(9)); 24-hour breach notice (Art. 6); data classification and cloud rules |
| **GDPR and UK GDPR** | EU or UK clients, or EU and UK residents' data in client files | A DPA under Art. 28; security (Art. 32); transfer tools (Art. 44-49, UK IDTA or Addendum); privacy notice (Art. 13) |
| **Anthropic commercial terms** | AI reading uses the Claude API | Confirm the current data retention and training terms, and whether a zero-data-retention or regional option is available. List Anthropic as a sub-processor |
| **Open-source licences** (MIT, Apache-2.0, SIL OFL 1.1; JSZip used under its MIT option) | Bundled in `web/vendor/` | Licence texts ship in `web/vendor/licenses/`. **Met** |
| **Legal practice rules in each country** | The tool produces compliance gap findings that clients act on | Check whether these outputs count as legal services needing a licensed lawyer (for example under Saudi Arabia's legal practice law), and keep a qualified sign-off on client deliverables |

## 4. Changes made during this review

### 4.1 Breach notification for any jurisdiction

**The problem.** The breach pack always used the Saudi SDAIA form, and its clock was always 72 hours (24 if Kuwait was in scope), whatever the entity's jurisdictions. This was found in testing and also raised by you.

**What it does now:**

- **Every regulator in scope gets its own deadline.** The deadlines come from when the entity became aware, and are listed earliest first, with a countdown and overdue flag. They can be:
  - hours, calendar days or working days;
  - in several stages where the law sets them: Japan's preliminary and final reports; Kuwait's 24 hours to CITRA and 72 hours to users and law enforcement; India's notice "without delay" plus a detailed report within 72 hours; the US state, HIPAA and SEC rules;
  - plain-language rules where the law sets no fixed period, such as "as soon as practicable" in the DIFC or "immediately" under the UAE federal PDPL.
- **Each regulator gets its own notification form, using its own law's fields:**
  - **Saudi Arabia (SDAIA):** the SDAIA fields, as before.
  - **GDPR:** Art. 33(3), with "special category data".
  - **UK (ICO):** UK GDPR, plus the ICO fee registration number.
  - **UAE federal:** Art. 9(1)(a)-(f).
  - **DIFC:** Art. 41.
  - **ADGM:** GDPR-style fields.
  - **Qatar:** "personal data of a special nature".
  - **Bahrain:** fields from the 2022 resolution, still to be confirmed.
  - **Oman:** ER Art. 31(1)-(5).
  - **Kuwait:** DPPR Art. 6(2).
  - **Every other jurisdiction in the library (32 more):** a structured form based on GDPR Art. 33(3) and ISO/IEC 27035. It is labelled as a structured equivalent, with that jurisdiction's regulator and rule.
- **One set of facts feeds every form.** The facts are entered once. The Word and PDF exports carry the chosen regulator's fields, its legal basis, the field-check note and the full deadline table.
- **Notices to individuals** state each regime's rule on when individuals must be told.

**Limits:**
- **Working days skip only Saturdays and Sundays.** Public holidays aren't counted.
- **Two clocks don't start at awareness.** Singapore's starts at the assessment and the SEC's at the materiality decision; both carry a note saying so.
- **Deadlines for jurisdictions without full coverage are summaries.** For the 32 jurisdictions without a full template, the deadlines summarise the library's one-line rule and need the same legal sign-off as the rest of the library.

### 4.2 Legal and governance controls

| Control | How it works | Evidence |
|---|---|---|
| Terms of use and privacy notice | Pages at `/terms.html` and `/privacy.html`, linked from sign-in, the Workbench bar, Admin and the tracker. Every user must tick acceptance of the current version (`TERMS_VERSION`) before the API will do anything else; the version and time are stored and audited. Raising the version asks everyone again | UAT A3, F7; server tests |
| Not legal advice | Full statement in the app footer, in every Word and PDF footer and in an "About this file" sheet in every Excel export, with a "Reviewed by: [name, qualification, date]" line on every document | UAT F9 (9 Word and Excel, 2 PDF exports checked) |
| Return of data | Admin → Export data: a ZIP with every record (organisation, users without password hashes, assessments and versions, evidence register, remediation, audit trail) and the decrypted evidence files. Platform admin or the client's own admin only | UAT F8; server tests |
| Deletion at contract end | Admin → Delete…: the platform admin types the organisation's name. All its records and evidence files are removed, its audit entries keep only action and time, and a deletion certificate is returned | UAT F8; server tests check rows, files on disk, audit scrubbing and that other clients are untouched |
| User erasure | Admin → Erase (two clicks): name, email and IP addresses removed, sign-in disabled, sessions ended; anonymised history kept | UAT F8; server tests |
| Own-data access | "My account data" link: a JSON file of the user's account, sessions and activity | UAT F8; server tests |
| AI authorisation | Switching AI on asks for the reference of the client's written authorisation; the server refuses without it and stores reference, date and approver, shown on the Admin page; switching off clears them | UAT F8; server tests |
| Retention | Audit entries older than `AUDIT_RETENTION_DAYS` (default 730) and expired sessions are deleted at start-up and daily | Server tests |

## 5. Requirements check

| # | Requirement | Status | Evidence or action needed |
|---|---|---|---|
| 1 | Each client sees only its own data; consultants only assigned clients | **Met** | UAT A7, A8, F1; server tests |
| 2 | Data kept in the deployment's country; organisations for other countries refused | **Met in software** | UAT A5. The choice of hosting provider is still open (CST registration in Saudi Arabia) |
| 3 | Evidence encrypted at rest; type and size checks | **Met** | Server tests; encryption key must be backed up separately |
| 4 | Database encryption at rest and backups | **Unknown** | Depends on hosting; set in `docs/DEPLOYMENT.md` |
| 5 | Audit trail of who did what, without assessment content | **Met** | UAT F5. Organisation names are recorded (acceptable) and scrubbed when the organisation is deleted; retention of 730 days applied daily |
| 6 | Strong passwords, lockout, sessions that end at sign-out | **Met** | UAT A3, A9, F4 |
| 7 | No silent loss when two people edit | **Met** | UAT F2 |
| 8 | No third-party requests from the browser | **Met** | UAT F3 (all non-local requests blocked; none attempted) |
| 9 | Multi-factor sign-in or single sign-on | **Not met** | Roadmap item; expected by financial and government clients |
| 10 | Malware scanning of uploads | **Not met** | Listed in `docs/SECURITY.md` |
| 11 | Library security advisories (SheetJS 0.18.5, pdf.js 3.11.174) | **Met** | Upgraded to SheetJS 0.20.3 and pdf.js 6.5.438 after this review; acceptance test re-run, 48 of 48 |
| 12 | Privacy notice and terms of use for platform users | **Met in the product; text needs approval** | Pages live and accepted with their version (UAT A3, F7). Replace the bracketed details and approve the wording |
| 13 | "Not legal advice" statement in the app and on every export | **Met; wording needs approval** | Correction to the first version of this review: a short statement already existed in the app footer and in Word and PDF footers, but not in Excel. It is now the full statement everywhere, with a reviewer line (UAT F9) |
| 14 | Customer terms and a DPA, with a sub-processor list (hosting provider; Anthropic when AI is on) | **Drafted** | `docs/legal/DPA_TEMPLATE.md` and `SUBPROCESSORS.md`; need legal approval, the hosting provider's name and signature with each client |
| 15 | Retention, return and deletion of a client's data at the end of the contract | **Met in the product; periods need approval** | Export and deletion with certificate (UAT F8); `docs/legal/RETENTION_SCHEDULE.md`. Backup expiry is set at the hosting provider |
| 16 | Rights requests from platform users (access, correction, erasure) | **Met** | Own-data download, erasure that keeps an anonymised audit trail (UAT F8); correction through the admin |
| 17 | Breach procedure: intellect& tells the client fast enough for the 24 to 72-hour regulator deadlines | **Drafted** | `docs/legal/INCIDENT_RESPONSE.md` (client notice within 24 hours) and DPA clause 9; name the people and contacts |
| 18 | AI reading: lawful transfer abroad | **Partly met** | The product now requires a recorded written authorisation. Letter and transfer assessment templates are in `docs/legal/AI_AUTHORISATION.md`; each country's assessment still has to be done, and AI stays off in Oman |
| 19 | Accuracy of the obligations library | **Not met** | Marked "Draft"; unconfirmed items in section 7. Needs legal sign-off and a review cycle against the Atlas |
| 20 | Open-source licences | **Met** | Licence texts shipped in `web/vendor/licenses/` |
| 21 | A DPIA and RoPA entry for the Workbench itself | **Drafted** | `docs/legal/WORKBENCH_ROPA_DPIA.md`; privacy lead to complete and sign off |

## 6. Risk areas

| Risk | Severity | Mitigation |
|---|---|---|
| Clients treat gap reports and breach deadlines as legal conclusions while the library is a draft, and act on a wrong rule | **High** | Legal sign-off of the library; "not legal advice" text on screens and exports; a qualified reviewer named on each D2/D3 deliverable; a liability cap and professional indemnity cover |
| AI reading sends client documents (which may hold personal data) to a provider outside the deployment's country, against transfer rules or client contracts | **High** | Keep it off by default (as now); switch on only with written client authorisation; do a transfer assessment for each country; remove personal data from documents first; get zero data retention or an in-region endpoint; keep it off in Oman until a consent route exists |
| No customer terms or DPA, so processor duties are not set out (instructions, confidentiality, sub-processors, deletion, audit, breach notice) | **High** | Sign a DPA and terms before any live client data (section 9) |
| Client data kept after the contract ends, with no proven deletion | **Medium** | Organisation export and purge; retention schedule; deletion certificate |
| Hosting does not meet NCA or CST rules, or SAMA outsourcing requirements, for regulated clients | **Medium** | CST-registered provider in the Kingdom; a security pack for clients' outsourcing assessments |
| Account takeover (no second sign-in factor) or a harmful upload (no malware scan; known library advisories) | **Medium** | MFA or SSO, malware scanning, library upgrades, then an external penetration test |
| Platform users not told how their data is used | **Medium** | Privacy notice for platform users; RoPA entry for the Workbench |
| Unconfirmed rules shown to clients (section 7) | **Medium** | Keep the "confirm" labels visible; close each item through legal review |
| Reuse of wording from an earlier client engagement, and law-firm commentary used as sources | **Low** | Check that client's contract allows reuse of the method and templates; keep law-firm material as references only, citing official texts |
| Audit trail kept forever | **Low** | Set a retention period (for example 2 years), then remove or anonymise old entries |
| Marketing claims such as "ensures compliance" | **Low** | Say the tool "supports" compliance assessment |

## 7. Legal content still to confirm

| Item | Jurisdiction | What to confirm |
|---|---|---|
| Breach rule (72 hours) | Bahrain | The PDPL has no breach article; sources disagree on which 2022 resolution sets it |
| Transfer consent rule | Oman | The 2026 amendments add legal grounds other than consent to the law, but the 2024 Executive Regulation still requires explicit consent for transfers |
| Breach deadline and transfer controls | UAE federal | Executive Regulations not yet issued |
| Section references | ADGM | Only s. 28 (records) and s. 34 (DPIA) are cited; breach section to confirm |
| Records, DPIA and 72-hour items | Qatar | Come from NCSA guidance, not the PDPPL |
| Article text | Kuwait | Translated from the Arabic DPPR v2.5; the English v1.8 uses different numbering |
| Draft amendments | Saudi Arabia | SDAIA's proposed changes (in-Kingdom storage, breach threshold, DPIA triggers) |
| SDAIA and ICO form fields | Saudi Arabia, UK | Check against the live portals before filing |
| Breach deadlines for 32 other jurisdictions | Various | Summaries of the library's one-line rules; no article-level review yet |

## 8. Disclaimer wording (now in the product; for legal approval)

> On screens: "The Workbench supports a data protection assessment. Its findings, deadlines and templates are not legal advice and must be reviewed by a qualified professional before anyone relies on them. Laws change: check each requirement against the official text."
>
> On D1, D2 and D3 exports, the DPIA, breach and transfer documents: "Prepared with the intellect& Data Protection Workbench. Not legal advice. Reviewed by: [name, qualification, date]."

## 9. DPA and customer terms checklist (drafted in `docs/legal/DPA_TEMPLATE.md`)

Base the processor terms on GDPR Art. 28 and the Saudi, UAE, DIFC, Qatar, Bahrain, Oman and Kuwait equivalents. They must cover:
- the subject, purpose and duration of processing;
- the data types and data subjects (section 2);
- processing only on the client's instructions;
- staff confidentiality;
- security measures (an annex based on `docs/SECURITY.md`);
- sub-processors: the hosting provider, and Anthropic only if AI reading is on, with notice of changes and a right to object;
- help with data subject requests, DPIAs and regulator questions;
- breach notice to the client within 24 hours, so the 24-hour Kuwait and 72-hour regulator deadlines can be met;
- return and deletion at the end, with a certificate;
- audit rights, or third-party reports such as ISO 27001;
- processing locations, fixed to the deployment's country;
- transfer terms for AI reading, if used.

The customer terms add:
- the "not legal advice" position;
- a limitation of liability;
- acceptable use, for example no special category data in evidence unless needed;
- ownership of the methodology and templates.

## 10. Approvals needed

| Approver | Why | Status |
|---|---|---|
| intellect& legal counsel | Sign off the obligations library, disclaimer wording, customer terms and DPA | Pending |
| intellect& privacy lead or DPO | DPIA and RoPA entry for the Workbench; privacy notice for platform users; retention schedule | Pending |
| Information security lead | MFA or SSO, malware scanning, library upgrades, penetration test, incident runbook | Pending |
| Local counsel in each deployment country | Hosting rules, transfers for AI reading, legal-practice rules | Pending |
| Each client's DPO (and SAMA, where the client is a financial institution) | Written authorisation before AI reading is switched on; outsourcing assessment | Per client |
| Professional indemnity insurer | Cover for advice-like deliverables | Pending |

## 11. Further review recommended

- **Outside counsel:** liability and legal-practice rules for automated compliance findings, in each deployment country.
- **Vendor review of the Claude API terms:** retention, training, sub-processors and regional options, before any client switches AI reading on.
- **Article-level review:** of the 32 jurisdictions that so far have one-line summaries only, starting with those the pipeline needs.

## 12. User acceptance test

### How it was run

- **Deployment:** the hosted Workbench, run locally with `DATA_REGION=SA`, evidence storage on and AI reading off. It used a fresh PostgreSQL 16 database, and every request that left the machine was blocked.
- **Test approach:** scripted browser tests in Chromium (Playwright), acting as:
  - a platform admin;
  - a consultant;
  - a client admin and a client user of "Meridian Fintech (UAT)", a fictional client;
  - a user of a second, unrelated client.
- **Scripts:** in `qa/uat/`; see its README to run them again. Run again after the legal controls were added; results below are from that run.
- **Not tested:**
  - AI document reading (no API key in the test);
  - the Docker image;
  - hosting in each country;
  - real client data;
  - email (the app sends none).

### Results: 48 of 48 passed

| ID | Area | Scenario | Result | Evidence |
|---|---|---|---|---|
| A1 | Access | Signed-out visitor is sent to sign-in | Pass |  |
| A2 | Access | Wrong password is refused with a neutral message | Pass | Message: That email and password do not match. |
| A3 | Access | First sign-in forces a password change (weak password refused), then acceptance of the terms and privacy notice | Pass | Server, letters-only 12 chars: HTTP 400 Use letters and at least one number.; Terms step shown after the password change; API before accepting: HTTP 403 |
| A4 | Admin | Platform admin adds two client organisations (region locked to SA) | Pass |  |
| A5 | Admin | Organisation for another country is refused by the server | Pass | HTTP 400: This deployment holds data for SA only. Create the organisation on the AE deployment. |
| A6 | Admin | Admin creates consultant, client admin and other-client user; temporary password shown once | Pass |  |
| A7 | Admin | Client admin can only create client roles in their own organisation | Pass | Roles offered: client_user, client_admin |
| A8 | Access | Consultant sees no client until assigned, then sees only that client | Pass | Before assignment: 0 organisations; After: Meridian Fintech (UAT) |
| A9 | Access | Five wrong passwords lock the account | Pass | 6th attempt: Too many failed attempts. Try again after 15 minutes. |
| B1 | 1.1 Scope | Enter the entity and jurisdictions; regulations listed in tiers | Pass | Jurisdictions: {"SA":"est","AE":"est","UK":"res"}; Tier labels on page: 8 |
| B2 | 1.1 Scope | UAE onshore/free-zone question appears when UAE is selected | Pass |  |
| B3 | 1.1 Scope | D1 regulations register exports to Word and Excel | Pass | Meridian_Fintech_Applicable_regulations.docx 16127B; Meridian_Fintech_Regulations.xlsx 38084B |
| B4 | Autosave | Changes save automatically and survive a reload | Pass | Status: Saved |
| B5 | 1.2 Current state | Request for information: mark an item and attach an evidence file | Pass | Evidence chips: policy.pdf |
| B6 | 1.2 Current state | Questionnaire workbook downloads for the client to fill in | Pass | Meridian_Fintech_Current_state_questionnaire.xlsx 57028B |
| B7 | 1.2 Current state | Guidance explains who to send the request to and how | Pass |  |
| B8 | 1.3 RoPA | Add processing activities; findings update | Pass | 2 activities across 2 departments |
| B9 | 1.3 RoPA | RoPA columns cover GDPR/UK Art. 30 fields when UK is in scope | Pass | Column check on page text |
| B10 | 1.3 RoPA | RoPA exports to Excel and re-imports | Pass | Meridian_Fintech_RoPA.xlsx 35778B |
| B11 | 2.1 Compliance | Rate requirements; status counts and evidence slot work | Pass | Evidence slots: 15; Counts: {"C":0,"P":2,"N":2} |
| B12 | 2.1 Compliance | Each area shows what each in-scope law requires, with citations | Pass |  |
| B13 | 2.2 Data management | Data management step renders (NDMO for Saudi Arabia) | Pass | NDMO shown |
| B14 | 2.3 Gap report | Gap report lists gaps with severity and exports D2 (Word, PDF, Excel) | Pass | Gaps: 4; Meridian_Fintech_D2_Gap_analysis_report.docx 10814B; Meridian_Fintech_D2_Gap_analysis_report.pdf 17043B; Meridian_Fintech_D2_Gap_register.xlsx 19123B |
| B15 | 3.1 Recommendations | Recommendations are generated from gaps and editable | Pass | Recommendations: 12 |
| B16 | 3.2 Initiatives | Initiatives prioritised; send to remediation tracker | Pass | Initiatives: 5; Remediation tracker: 5 new, 0 updated |
| B17 | 3.3 Roadmap | Roadmap renders and D3 exports | Pass | Meridian_Fintech_D3_Recommendations_and_roadmap.docx 12452B; Meridian_Fintech_D3_Recommendations_and_roadmap.pdf 55825B; Meridian_Fintech_D3_Roadmap.xlsx 28222B |
| B18 | Save | Save keeps a named version | Pass | Saved a version of Meridian Fintech |
| C1 | Toolkit: DPIA | DPIA screens the KYC activity and uses "special category data" where GDPR applies | Pass | "special category" wording shown |
| C2 | Toolkit: Breach | Breach pack lists each in-scope regulator rule and runs a deadline clock | Pass | Rules for SA, UAE and UK shown |
| C3 | Toolkit: Breach | Breach pack is generic: each jurisdiction gets its own regulator, form and deadline clock | Pass | UK only: First deadline: ICO (UK GDPR), 72 hours 29 Dec 2026, 09:00 39 hours left \| forms: Information Commissioner's Office (ICO) · UK GDPR; Kuwait+Oman: First deadline: CITRA (Kuwait DPPR), 24 hours 27 Dec 2026, 09:00 9 hours overdue; UAE onshore+DIFC+ADGM forms: UAE Data Office · UAE PDPL (federal), DIFC Commissioner of Data |
| C4 | Toolkit: Transfers | UK origin offers IDTA/Addendum and "derogation" wording | Pass | Origins/mechanisms offered: United Arab Emirates / Saudi Arabia / United Kingdom / Not assessed / Country with adequate data protection legislation, approved by the UAE Data Office (PDPL Art. 22(1)) / Bilateral or multilateral data protection agreement the UAE has joined (Art. 22(2)) / Contract binding the recipient to the PDPL' |
| C5 | Toolkit: Transfers | Transfer checklist exports | Pass | Meridian_Fintech_Transfer_checklist.docx 10147B |
| D1 | 1.2 Upload | Bulk upload reads a workbench RoPA workbook back in | Pass | 2 activit |
| D2 | 1.2 Upload | Free-text policy PDF without AI gives a clear message | Pass | policy.pdfNot a workbench template, so it needs AI reading. AI reading is off for this deployment or organisation; an administrator can allow it.Review before applying 2 of 4 selec |
| E1 | Tracker | Client user sees the actions and can update status, owner and due date | Pass | Actions: 5; Tiles: 5actions5open1overdue0done or verified0verified0%average progress |
| E2 | Tracker | Client user cannot verify; uploads evidence; marks done | Pass | File listed on the action |
| E3 | Tracker | Client admin verifies the action; log shows who did what | Pass |  |
| E4 | Tracker | Tracker exports to CSV | Pass | remediation_tracker.csv: 5 rows |
| E5 | Tracker | Reassessment: copy, re-rate, re-send; finished action with remaining gaps is reopened | Pass | Remediation tracker: 0 new, 5 updated, 1 reopened because gaps remain |
| F1 | Isolation | Another client cannot open Meridian's assessment, tracker or evidence | Pass | HTTP statuses: 404, 403, 403; Workbench opened with: nothing (own blank assessment or error) |
| F2 | Concurrency | Two people editing at once: the later save is stopped with a warning, not lost silently | Pass | Second editor status: Not saved: changed elsewhere |
| F3 | Security | No request leaves the deployment; strict content security policy | Pass |  |
| F4 | Security | Signing out ends the session | Pass |  |
| F5 | Audit | Audit trail records actions without assessment content | Pass, with observation | Audit entries: 44; Organisation names appear in the audit detail (org_created); no assessment content, file names or data-subject data |
| F6 | Mobile | Workbench and tracker fit a 400px phone screen | Pass | / width 400; /tracker.html width 400 |
| F7 | Transparency | Privacy notice and terms are linked from sign-in and every page; acceptance is recorded with its version | Pass | Sign-in links: /privacy.html, /terms.html; Workbench bar: Remediation tracker, Admin, Privacy, Terms, My account data; Acceptances in the audit trail: 5 |
| F8 | Data rights | Own-data download, user erasure, AI authorisation, organisation export and deletion with certificate | Pass | My account data: HTTP 200 for user@other.test; Account erased: the name and email of lockme@other.test are removed and the account can no; AI authorisation recorded and shown; Export: Other_Client__UAT__data_export.zip 2159B; Deleted Other Client (UAT) on 27/12/2026, 18:01:29: 2 users, 0 assessments, 0 evidence files, 0 remediat |
| F9 | Disclaimer | Every export carries the not-legal-advice statement and a reviewer line | Pass | 9 of 9 Word and Excel exports carry both; 2 PDFs carry both |

### Defects and observations

| Ref | Finding | Severity | Status |
|---|---|---|---|
| UAT-1 | Breach pack used the SDAIA form and a 72-hour clock for every jurisdiction | High | **Fixed** in this branch (section 4); UAT C3 and the breach run below |
| UAT-2 | No privacy notice or terms for platform users (F7) | Medium | **Fixed**: pages, links and recorded acceptance (A3, F7) |
| UAT-3 | No organisation export or deletion at the end of a contract; users can be disabled but not erased (F8) | Medium | **Fixed**: export, deletion with certificate, erasure, own-data download (F8) |
| UAT-4 | The "not legal advice" statement was short and missing from Excel exports, and no document had a reviewer line (the first version of this review wrongly said it was missing everywhere) | Medium | **Fixed** (F9) |
| UAT-5 | Audit trail stores organisation names in its details (F5) | Low | Accepted; retention of 730 days now applied, and details are scrubbed when an organisation is deleted |
| UAT-6 | A deliberate "unauthenticated" script error is logged when a signed-out visitor is redirected to sign-in | Cosmetic | Not seen in the final run; no effect on users |
| UAT-7 | The awareness time printed in raw machine format in breach exports | Cosmetic | **Fixed** in this branch |

### Breach pack run: four entities

| Entity | First deadline shown | Regulator forms offered | SDAIA shown |
|---|---|---|---|
| UK only | ICO, 72 hours | ICO (UK GDPR, 18 fields) | No |
| Germany, serving US residents | Lead supervisory authority, 72 hours; then SEC 4 working days, HIPAA 60 days, state laws 30 to 60 days | GDPR (17 fields); United States | No |
| Kuwait and Oman | CITRA, 24 hours (flagged overdue), then MTCIT and data subjects at 72 hours, and Kuwait's 72-hour users and law enforcement notice | Oman MTCIT (ER Art. 31); Kuwait CITRA (DPPR Art. 6(2)) | No |
| UAE onshore, DIFC and ADGM | ADGM Office of Data Protection, 72 hours; DIFC "as soon as practicable"; UAE federal "immediately" | UAE Data Office, DIFC Commissioner, ADGM Office of Data Protection | No |
| Saudi Arabia and UAE, serving Japanese residents | SDAIA, 72 hours; PPC preliminary 5 days and final 30 days; UAE "immediately" | SDAIA, UAE Data Office, Japan PPC | Yes (Saudi Arabia in scope) |
| Brazil, serving Japanese residents | ANPD, 3 working days | ANPD, Japan PPC | No |

Every form exported to Word and PDF without errors.

### Regression checks

- **Server tests:** 43 of 43 passed. That covers the 31 earlier tests, the vendored-library check, and 12 new tests for terms, AI authorisation, export, erasure, deletion and retention.
- **Browser errors:** none in the final run.
