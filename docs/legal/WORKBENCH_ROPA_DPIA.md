# The Workbench's own record of processing and impact assessment

> Draft for intellect&'s privacy lead. intellect& should hold this for its own processing before launch, and update it when features change.

## Record of processing

| Activity | Role | Purpose | Data subjects | Data | Legal basis | Recipients | Location | Retention | Security |
|---|---|---|---|---|---|---|---|---|---|
| Platform user accounts and audit trail | Controller | Run a secure, accountable service | Client staff; intellect& staff | Name, email, role, organisation, password hash, sign-in times, IP, user agent, actions taken | Contract with the client; legitimate interest; security obligations | Hosting provider; client admins and assigned consultants | Deployment country | Account: the contract; audit: 24 months | Annex 1 of the DPA |
| Hosting clients' assessments and evidence | Processor | The client's compliance assessment | Client's customers, staff, suppliers and others, as described in its records and files | Mainly categories of data; evidence may contain personal data | The client's instructions (DPA) | Hosting provider | Deployment country | The contract | Encrypted evidence (AES-256-GCM), tenant isolation, audit trail |
| AI document reading | Processor | Suggest answers from client documents | As in the documents | Document text | The client's written authorisation and transfer tool | AI provider | [Provider location] | Not stored by the Workbench | Off by default; per-client switch; not logged |

## Impact assessment (summary)

**Is a full DPIA needed?** Likely yes for the evidence store and AI reading. Clients' files can hold personal data, and some may be sensitive. AI reading is a cross-border transfer using new technology.

| Risk to individuals | Likelihood | Severity | Measures | Residual |
|---|---|---|---|---|
| One client sees another's data | Low | High | Organisation isolation enforced on the server; tested (UAT F1; server tests) | Low |
| Account takeover exposes a client's files | Medium | High | Strong passwords, lockout, session limits, two-step sign-in (required for staff by default), optional single sign-on | Low to medium |
| Malicious upload harms users | Medium | Medium | Type and size checks, files never run, current file-reading libraries, malware scanning when `CLAMD_HOST` is set (uploads are refused if the scanner is down) | Low with scanning on |
| Data kept after the contract | Medium | Medium | Export and verified deletion, retention schedule | Low |
| AI provider transfer without a lawful basis | Medium | High | Off by default, written authorisation recorded, transfer assessment, off in Oman | Low to medium |
| Clients rely on wrong legal content and mishandle individuals' data | Medium | Medium | Not-legal-advice statements, reviewer line on exports, library legal sign-off | Medium until sign-off |
| Staff identities kept in the audit trail longer than needed | Medium | Low | Retention period of 24 months; erasure clears names, emails and IPs | Low |

**Sign-off:** [privacy lead, date] · **Review:** [annually or on major change]
