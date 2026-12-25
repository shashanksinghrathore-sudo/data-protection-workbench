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
- Content Security Policy: scripts only from the app and two CDNs, no inline scripts, no framing (`frame-ancestors 'none'`), plus Helmet's other headers.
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

## Known gaps, in priority order

1. **Third-party scripts.** The export and file-reading libraries (docx, SheetJS, jsPDF, JSZip,
   pdf.js) load from cdnjs and jsDelivr at exact versions. Vendor them into `web/vendor/` with
   subresource integrity before production. That also removes an external dependency for
   in-country deployments.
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
