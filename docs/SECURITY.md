# Security

## What is in place

**Accounts and sessions**
- Passwords hashed with scrypt (N=32768, r=8, p=1, 16-byte salt). At least 12 characters, with letters and a number.
- New and reset accounts get a temporary password shown once; it must be changed before anything else.
- Five failed sign-ins lock the account for 15 minutes. Sign-in is rate limited per IP.
- Unknown emails get the same answer as wrong passwords, and take the same time.
- Sessions are random 256-bit tokens. Only their SHA-256 is stored. Cookies are `HttpOnly`, `Secure` and `SameSite=Strict`, and expire after `SESSION_HOURS` (12 by default).
- Changing a password signs out the user's other sessions; disabling an account or resetting its password signs out all of them.

**Requests**
- State-changing API calls need an `X-DPW: 1` header (blocks cross-site request forgery along with SameSite cookies; no CORS is enabled).
- Input validated with zod on every route; JSON bodies limited to 12 MB, assessment state to 8 MB.
- Content Security Policy: scripts, workers, styles and fonts only from the app itself (no third-party origins), no inline scripts, no framing (`frame-ancestors 'none'`), plus Helmet's other headers.
- Third-party libraries and fonts are bundled in `web/vendor/`, each script loaded with a subresource integrity hash. `npm run verify-vendor` (also part of the tests) checks every file against `web/vendor/manifest.json` and fails if any page loads from another origin.
- Client spreadsheets are read with SheetJS 0.20.3 and PDFs with pdf.js 6.5.438. Both are past the published advisories (SheetJS CVE-2023-30533 and CVE-2024-22363; pdf.js CVE-2024-4367), and `npm audit` reports none for this pdf.js version.
- PDFs are read with pdf.js's font evaluation turned off (`isEvalSupported: false`), and the CSP blocks `eval` in any case. pdf.js's worker module is loaded on the page as an integrity-checked script, so no unchecked worker script runs.
- HTML pages are served `no-store`.

**Tenancy**
- Every assessment access checks the user's organisation or consultant assignment.
- Missing and forbidden records both return 404.
- Integration tests cover cross-organisation reads, writes and creation, consultant assignment, and role escalation attempts.

**Evidence files**
- Encrypted with AES-256-GCM before writing; a random key per file, wrapped with the deployment's master key.
- Allowed types only (PDF, Office, CSV, text, PNG, JPEG), checked by extension and by content; 25 MB limit.
- Downloads are attachments with `nosniff` and a sandboxing CSP, so a file cannot run in the app's origin.
- Only the uploader, a client admin or intellect& can delete a file; deletion removes it from storage at once.
- Uploads, downloads and deletions are audited without file names.

**Remediation**
- Only client admins and intellect& can mark an action verified, and only once it is done.
- Owners must be people who can work on that organisation. Tracker CSV exports neutralise spreadsheet formulas.

**Audit**
- Sign-ins (including failures), account and organisation changes, consultant assignments, assessment creation, saved versions, archiving and AI use are logged with user, organisation, time and IP.
- Assessment content and AI prompts are never logged.
- Entries older than `AUDIT_RETENTION_DAYS` (default 730) are deleted daily, with expired sessions.

**Data rights and the end of a contract**
- Every user must accept the current terms of use and privacy notice (`TERMS_VERSION`) before using the API; the version and time are recorded.
- A user can download their own account data (`/api/me/data`).
- Admins can erase a user: name, email and IP addresses are removed, sign-in is disabled and sessions end; the anonymised activity record stays.
- A platform admin or the client admin can export everything an organisation holds as a ZIP, evidence decrypted (`/api/orgs/:id/export`).
- A platform admin can delete an organisation after typing its name: all its records and evidence files are removed, its audit entries keep only the action and time, and a deletion certificate is returned.
- AI reading cannot be switched on without a recorded reference to the client's written authorisation.

**Added in 0.3.2**

- Evidence requests follow the same tenant checks as other records. Client admins and intellect& can ask; only intellect& can accept, send back or change an expiry date. Each step locks the request, so two people cannot act on the same state.
- The audit trail records each step without titles or notes. Requests are part of the client export and are deleted with the client. Erasing a user frees the requests assigned to them.
- A client can still attach a file directly to a requirement. It counts at once, without review.

**Added in 0.3.1**

- Accepting a "compliant" rating without a file or link is limited to platform admins and consultants. The server ignores such entries from client accounts, sets the name and date itself, and records the requirement references (not the reason) in the audit trail.
- What the rule does not do: it checks that evidence exists, not that it proves the point. A consultant still has to read it.

**Added in 0.3**
- Two-step sign-in with an authenticator app and recovery codes. Required for intellect& staff by default (`MFA_REQUIRED=staff`); `all` covers client users too. Keys are encrypted with `SECRET_KEY`.
- Single sign-on with OpenID Connect (for example Microsoft Entra ID), with PKCE, state and nonce.
- Rate limits are kept in the database, so they hold across several instances.
- Uploads are scanned by a ClamAV daemon when `CLAMD_HOST` is set. If the scanner cannot answer, the upload is refused.
- The evidence key can be rotated with `node scripts/rotate-evidence-key.js`, without re-encrypting files.
- AI prompts are built on the server; the browser sends only the document text.
- Library approvals are tied to a hash of the wording. If the wording changes, the approval no longer counts.
- PDF exports use jsPDF 4.2.1 and AutoTable 5.0.9; `npm audit` reported no known advisories for either.

## Known gaps, in priority order

1. **External review.** Commission a penetration test and threat model before the first client goes live.
2. **Not exercised against live services.** Single sign-on and malware scanning are tested against stand-ins, not a real Entra ID tenant or ClamAV server. AI reading is not tested with a live key, and the Docker image has not been built.
3. **No email.** Temporary passwords are shown to the admin. Add invitation emails with one-time links.
4. **Field-level encryption.** The database should be encrypted at rest by the provider; consider
   encrypting `assessments.state` with a per-organisation key for defence in depth.

## Reporting a problem

Report suspected vulnerabilities privately to the repository owner. Do not open a public issue.

## Record ids in saved data

Record ids and country codes are written into the page. When an assessment is opened, characters that could carry markup are
removed from ids, and country codes of another shape are dropped (`safeIds` in `web/modules.js`). `qa/flow/run.mjs` tests it.

## Website and app test (steps 1.1, 2.1 and 4.4)

- Uploaded pages, HAR recordings and logs are read in the browser. Page scripts never run, and only the findings are kept (counts and host names, not the content).
- The website test button in step 2.1 is off unless `SITE_CHECK=true`. Only intellect& staff with access to the client can use it, after the client's agreement is recorded. It is limited to 60 pages an hour for each user, and each use is audited with the host name only.
- The claude.ai page cannot open other websites. When the agreement is ticked, it asks the viewer's own Claude to search the web for the public pages behind each link. Only the link (without its query text) and the list of checks are sent. No name, answer or file of the organisation is sent. Its answers count as a problem only with a quote from a page of the organisation or its store listing; everything else is a note, and a person confirms each rating.
- `tools/site-visit.mjs` records a visit in a real browser on your own computer. It follows robots.txt, sends no forms and keeps certificate checks on. The recording can hold cookie values, so delete it after the upload.
- The server opens public addresses only, on ports 80 and 443. It checks every DNS answer and every redirect, connects to the address it checked, and limits size (2 MB), time (20 s) and redirects (5). Cookie names are returned, never values.
- It needs a direct outgoing connection. Block the app's access to internal networks at the firewall as well.
- Screenshots are made small in the browser and saved inside the assessment, not in the encrypted evidence store. Use test accounts, so that they show no real person's data.
- Client accounts can change only the links, the agreement, the logs they upload and their answers to updates that were sent to them. Test results, findings and decisions never reach them, except the decision and its note.
