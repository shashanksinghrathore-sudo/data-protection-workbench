# Security

## What is in place (0.1)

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
- PDFs are read with pdf.js's font evaluation turned off (`isEvalSupported: false`), and the CSP blocks `eval` in any case.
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

## Known gaps, in priority order

1. **Outdated file-reading libraries.** The bundled versions match the prototype. Two have
   published advisories that matter because they read client files in the browser:
   SheetJS 0.18.5 (prototype pollution, CVE-2023-30533; regular-expression denial of service,
   CVE-2024-22363; fixed in 0.20.2, distributed from SheetJS's own site, not npm) and pdf.js
   3.11.174 (code execution through crafted fonts, CVE-2024-4367; fixed in 4.2.67, and mitigated
   here by `isEvalSupported: false` and the CSP). Upgrade both and re-test imports and exports.
2. **Single sign-on and MFA.** Add OIDC/SAML (Microsoft Entra ID first) and TOTP for password accounts.
3. **Rate limiting is per process.** Use a shared store (or the load balancer's limits) when running several instances.
4. **No email.** Temporary passwords are shown to the admin. Add invitation emails with one-time links.
5. **Field-level encryption.** The database should be encrypted at rest by the provider; consider
   encrypting `assessments.state` with a per-organisation key for defence in depth.
6. **No malware scanning of uploads.** Add a scanner (for example ClamAV, run in-country) before
   files are stored, and quarantine anything flagged.
7. **Evidence key rotation.** Files are wrapped with one master key. Add key versioning so the key
   can be rotated by re-wrapping file keys without re-encrypting files.
8. **AI prompt built in the browser.** `/api/ai/json` forwards the prompt the workbench builds, so
   any signed-in user of an AI-enabled organisation can send their own text (limited to 60 calls an
   hour). Move prompt building to the server, so the browser only sends the document text.
9. **External review.** Commission a penetration test and threat model before the first client goes live.

## Reporting a problem

Report suspected vulnerabilities privately to the repository owner. Do not open a public issue.
