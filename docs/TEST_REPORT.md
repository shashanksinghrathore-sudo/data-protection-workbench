# Test report

## Release 0.7, 2 January 2027: a second hundred profiles, assessments in step 2.1, automatic website test

Profiles of well-known kinds of business in eight sectors, about half of them in the UAE. Names and results per company are not kept here.

| Check, final code | Result |
|---|---|
| Laws, questions and transfers on 100 profiles | 100 of 100 (65 in round 1) |
| Steps 1.2 to 3.3 on 100 profiles | 86 of 100. The other 14 include a country without an article list or without a law, and the tool says so |
| Assessments, documents, Excel files, damaged files, half-way changes, every screen | 100 of 100 each |
| `qa/flow`, `quest`, `project`, `toolkit`, `sources`, `journey`, `world` | 24, 11, 9, 11, 26, 36 and 19, all passed |
| Sample-firm scenarios; server tests; acceptance suites | 100 of 100; 95 of 95; 48 and 23, all passed |

Main faults found and fixed: legitimate interest offered under laws that do not have it (UAE federal law, India, China); DIFC and ADGM law
shown to onshore companies; US transfers failed for lack of a mechanism; PCI DSS offered only with the international benchmarks; GDPR
Arts. 29 and 31 missing; the website test never started by itself. Two code reviews found 12 and 2 problems; all are fixed.

Limits: the expected results were written by the same author as the tool. The automatic website test ran on simulated answers only.
UAE telecom, telemarketing and child safety rules and all Russian rules come from commentary. No lawyer has reviewed the content.

## Release 0.3

## Release 0.5.7, 1 January 2027: a hundred business profiles in ten rounds

Profiles were built from public facts about well-known kinds of business in six regions. Names and results per company are not kept here:
the test is of the tool, not of any company.

| Round | Looked at | Result |
|---|---|---|
| 1 | Baseline on ten points | 0 of 100 clean |
| 2 | Sectors, who a law binds, questions, transfers | 69 of 100 |
| 3 | Repeated questions, children's rules, communications laws | 97 of 100 |
| 4 | Saved pages: languages, script-built pages, US opt-out links | 97 of 100 |
| 5 | Transfer grounds for more countries | 99 of 100 |
| 6 | Rules selected by default, save and load, every screen | 99 of 100 |
| 7 | Repeated national questions, file types | 99 of 100 |
| 8 | Another country's law in reports; transfer results | 99 of 100 |
| 9 | Permanent tests, Excel round trip, phone | 13 of 13 (19 of 19 after round 10) |
| 10 | Code review (10 problems, all fixed) and every suite | 99 of 100 |

The remaining profile has an entity in Lebanon, whose law has no special transfer grounds, so the general list is right.
Limits: the expected results were written by the same author as the tool, and sites that refuse automated visits were not read.

## Release 0.5, 1 January 2027

Fictional organisations only ("Dune Clinic (UAT)", "Dune Pay (UAT)", "Meridian Fintech (UAT)").

| Suite | Result |
|---|---|
| Journey through all four phases, both versions, file exchange, exports, phone width (`node qa/journey/run.mjs`) | 36 of 36 |
| Country content: articles, transfer routes, flows, wording check (`node qa/project/run.mjs`) | 9 of 9 |
| Toolkit (`node qa/toolkit/run.mjs`) | 11 of 11 |
| Sample-firm scenarios | 100 of 100 |
| Server tests, including what each version may see, change, approve and release | 89 of 89 |
| Acceptance suites, signed in as each role | 48 and 23, all passed |

Found and fixed: the client's questionnaire file carried internal ratings; several of our own policy drafts failed our own clause check;
clipped buttons in steps 1.3 and 1.4; and an older fault where permanently deleting a client could fail, depending on the order in which
the database clears linked records.

Not tested: AI review and redrafting with a live key.

## Release 0.4, 1 January 2027

Run on a fictional fitness app, "Dune Fit (UAT)".

| Suite | Result |
|---|---|
| Project delivery: plan dates, article review, transfer routes, flows, change list, launch check, wording check, exports, project file, phone and Arabic (`node qa/project/run.mjs`) | 11 of 11 |
| Toolkit (`node qa/toolkit/run.mjs`) | 11 of 11 |
| Sample-firm scenarios | 100 of 100 |
| Server tests | 82 of 82 |
| Acceptance suites | 48 and 21, all passed |

Found and fixed: assessments saved by older versions stopped on the new pages; the under-18s area had no Saudi article reference.


28 December 2026. Fictional firms only. Rerun commands are at the end.

## Results

| Suite | Result |
|---|---|
| 100 tests: five sample firms (fintech, edtech, healthtech, finance, insurance) across jurisdictions | 100 passed |
| Regulator questions, English and Arabic, matched to the right area | 39 of 39 |
| Server tests on PostgreSQL 16 | 66 passed |
| Acceptance suite, existing features | 48 passed |
| Acceptance suite, new features | 15 passed |
| All 101 jurisdictions opened one at a time | No errors |
| Every export file type opened in independent readers | 30 of 30, over two runs |

The 100 tests check the tool against an oracle written for this work. They show it behaves as designed. They do not show that the legal content is right: that needs a lawyer.

## The review loops

| # | Loop | Type | Found and fixed |
|---|---|---|---|
| 1-5 | Five rounds of the 100 tests | Bug, legal | Passes went 0, 67, 75, 93, 100. Early failures included faults in the tests as well as the tool |
| 6 | Single sign-on review | Technical | Rate limit on the sign-in callback |
| 7-8 | Code review, two passes | Bug, technical | 11 findings, all fixed |
| 9 | Regression after those fixes | Technical | None |
| 10 | Existing acceptance suite | UAT | One outdated test step |
| 11 | New-feature acceptance suite | UAT | Test steps corrected |
| 12 | Regulator question mapping | Legal | Legal-basis questions went to the records area |
| 13 | All 101 jurisdictions | Bug | None |
| 14 | Script injection through every text field | Technical | None |
| 15 | 1,000-activity record | Technical | None; slowest page 385 ms |
| 16 | API permissions: 49 routes, 240 calls | Integration | None; no cross-client access |
| 17 | Accessibility, light and dark | UAT | Weak contrast, missing page language, a scroll area keyboards could not reach |
| 18 | Contents of every export | Integration | None |
| 19 | Upgrade from the previous release's database | Integration | None; now a permanent test |
| 20 | Breach and response deadlines | Legal | Kenya's access deadline was wrong (7 days); nine countries said "confirm the period" |
| 21 | Arabic text | UAT | Shortened sentences stayed in English; "AI" and "SIEM" lost their capitals in recommendations |
| 22 | Legal pass on the new features | Legal | Privacy notice, records and retention schedule did not cover two-step keys, single sign-on or reviewer names |
| 23 | Review of the final changes and full rerun | Technical | None |

## Not tested

- Real identity provider, real ClamAV server, live AI reading, Docker image, real hosting.
- Browsers other than Chromium.
- Review by a second AI vendor's model: it would send the code outside, which has not been approved.

## Known limits

- SDAIA's self-assessment questions are not public. The mapping is ours until the real questions are pasted in.
- No library entry has a lawyer's approval yet.
- Oman's Royal Decree 68/2026 replaced several articles, so Oman's citations need review.
- The Arabic is machine-drafted. Some requirement text, citations and breach form fields are still in English, as are PDFs.
- Working-day deadlines skip Saturday and Sunday only, not the Friday and Saturday weekend or public holidays.
- The law-change check runs when someone runs the sync. It is not a live feed.

## Rerun

```bash
node tools/build-prototype.mjs && node qa/scenarios/run.mjs results.json
cd server && TEST_DATABASE_URL=postgres://localhost/dpw_test npm test
```

The acceptance suites are `qa/uat/uat.js` and `qa/uat/uat-new.js`; each needs a running server with a fresh database.

## 0.3.1: the evidence rule (28 December 2026)
| Check | Result |
|---|---|
| Server tests | 72 of 72 (6 new: who may accept a rating, server-set name and date, audit entry, file links for each kind of rating) |
| Sample-firm scenarios | 100 of 100 (each now also checks claimed, linked and accepted ratings) |
| Acceptance tests | 48 of 48, and 18 of 18 in the 0.3 suite (N16 to N18 are new) |

Test fix: N12 called an address that does not exist when assigning its consultant and ignored the error. It now uses
the right one and stops if the assignment fails.

Known limits: the rule checks that evidence exists, not that it proves the point. Files belong to the client, not to one
assessment, so a file attached to an area also supports that area in a reassessment. Files kept from the bulk upload do
not count until they are attached to a requirement.

## 0.3.2: evidence requests (28 December 2026)
| Check | Result |
|---|---|
| Server tests | 82 of 82 (10 new: roles, tenant separation, review steps, expiry, reminders, erasure) |
| Sample-firm scenarios | 100 of 100 |
| Acceptance tests | 48 of 48, and 21 of 21 in the 0.3 suite (N19 to N21 are new) |

Found and fixed while testing: the requests page was wider than a phone screen.

## 0.3.3: RoPA builder, document library, registrations and compliance map (30 December 2026)

`node qa/toolkit/run.mjs` runs 11 browser checks: the template's sheets, definitions and round trip; awkward and repeated
product names; information requests by scope; every template in six scopes and every file it exports; registrations for
private, government and overseas entities; the map's status; older saved assessments; phone width and Arabic.
It found one bug, now fixed: two templates had uneven blank tables when the RoPA was empty.

Not tested: signing in to any regulator's portal. The registration steps come from official pages, law texts and
commentary, and some official sites could not be opened from the test environment. Each entry says which.

## 0.6: steps reordered, file check, Phase 4 by type of work (1 January 2027)

| Check | Result |
|---|---|
| New steps (`qa/flow/run.mjs`) | 17 of 17 |
| Other browser suites (questionnaire, journey, project, toolkit, sources, world) | 11, 36, 9, 11, 26 and 19, all passed |
| Sample-firm scenarios | 100 of 100 |
| Server tests | 95 of 95 |
| Acceptance tests | 48 of 48, and 23 of 23 in the 0.3 suite |

Ten rounds over a hundred business profiles, and five rounds with one real client's material, found these faults, all fixed:
regulator observations did not reach articles or key areas; 14 countries had no article references; 15 kinds of DPIA stopped
with an error; a record id in a saved file could carry markup; the tool's own drafts failed its own check; implementation
plans did not list their findings; an old scoping answer kept an article out after the facts changed; a second slot emptied
the first; finished initiatives disappeared with their proof.

Not tested: AI reading with a live model, the website test on real sites from a server, single sign-on, Docker and real hosting.
No lawyer has reviewed the content.
