# Deployment and data residency

## One deployment per country

Client data stays in the client's country by running a separate deployment in each country you
serve, each with its own database. Set `DATA_REGION` to that country's two-letter code. The server
then refuses to create organisations for any other region, and `/healthz` reports the region so
monitoring can confirm which deployment it is talking to.

A deployment consists of:

| Part | Must be in-country | Notes |
|---|---|---|
| App containers (this image) | Yes | Stateless; run two or more behind a load balancer |
| PostgreSQL 16 | Yes | Managed service preferred; encryption at rest; automated backups |
| Evidence volume (`EVIDENCE_DIR`) | Yes | Persistent, shared by all instances, encrypted by the app and ideally also by the provider; include in backups |
| Backups and snapshots | Yes | Check the provider keeps backup copies in the same country |
| Logs | Yes | The app logs errors only, never assessment content |
| TLS termination / load balancer | Yes | Forward to port 8080; set `TRUST_PROXY` accordingly |
| AI inference | Depends | See below |

The browser needs nothing outside the deployment: libraries and fonts are served by the app itself
(`web/vendor/`). Outbound traffic from the app is only needed for the Claude API, and only when AI
reading is switched on.

## Choosing hosting (to confirm with legal)

Before choosing a provider for a country, confirm with intellect&'s legal team, against the current
rules:

- **Saudi Arabia.** The PDPL and its transfer regulation govern personal data leaving the Kingdom.
  Government entities and many regulated sectors also have to follow NCA cybersecurity controls,
  including the cloud controls, and use cloud providers registered with the CST. SDAIA's draft PDPL
  amendments (consultation closed November 2026) would add a local storage requirement, so plan
  for in-Kingdom hosting either way.
- **UAE.** Check the federal PDPL, plus DIFC or ADGM rules for free-zone clients, and any sector
  regulator's rules (for example the central bank, or health authorities).
- **Qatar, Bahrain, Oman, Kuwait.** Each has transfer rules in its data protection law. Kuwait's
  CITRA also has cloud and data classification rules.

The workbench's own transfer checklist and the regulations register give the starting points.

## AI document reading

AI reading sends the text of client documents to the Claude API. It is off by default and needs
two switches:

1. `AI_ENABLED=true` and `ANTHROPIC_API_KEY` on the deployment (from your secret manager);
2. **Allowed** for the organisation in Admin. The admin page asks for the reference of the client's
   written authorisation (template in [legal/AI_AUTHORISATION.md](legal/AI_AUTHORISATION.md)); the
   server refuses to switch AI on without it, and stores the reference, date and approver.

Where inference runs is a transfer question. Only enable it on a deployment where sending the
document text to the inference location is lawful for that client. Options to discuss with legal and
with Anthropic: an in-region endpoint, if one is available for that country through a cloud
provider; client consent with a transfer assessment; or leave it off and use the structured
templates, which are read without AI. `ANTHROPIC_BASE_URL` lets you point at a different endpoint.

The server never stores or logs document text or prompts. The audit trail records only who used
AI reading, for which organisation, the document size and token counts.

## Evidence storage

Set `EVIDENCE_DIR` to a persistent volume in the same country (for example a managed network file
system), mounted on every instance, and `EVIDENCE_KEY` to 32 random bytes from your secret
manager (`openssl rand -base64 32`). The app encrypts each file before writing it.

- **Back up the key separately from the files.** Without it, the files cannot be read; with only the
  files, nobody can read them.
- **Back up the volume and the database together**, so file rows and files match after a restore.
- Leave both variables unset to run without evidence storage: the upload buttons are then hidden.

## Sign-in security and scanning

- `SECRET_KEY` (32 random bytes, base64) encrypts two-step sign-in keys. `EVIDENCE_KEY` is used if it is unset.
- `MFA_REQUIRED`: `staff` (default), `all` or `off`.
- `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` and `PUBLIC_URL` switch on single sign-on.
- `CLAMD_HOST` switches on malware scanning; run ClamAV in the same country.
- To rotate the evidence key: move the old key to `EVIDENCE_KEYS_PREVIOUS`, set the new `EVIDENCE_KEY`, run `node scripts/rotate-evidence-key.js`, then remove the old one.

See `.env.example` for every setting.

## Going live checklist

- [ ] Single sign-on tried with the real identity provider, and a test virus file (EICAR) refused by the real scanner

- [ ] Hosting confirmed by legal for the country; data processing agreement with the provider
- [ ] HTTPS only; `COOKIE_SECURE=true` (the default)
- [ ] Database: private network, encryption at rest, backups tested by restoring
- [ ] Secrets in a secret manager (database URL, evidence key, API key), not in files or images
- [ ] Evidence volume in-country, persistent, backed up; evidence key backed up separately
- [ ] First platform admin created with `create-admin`, temporary password changed
- [ ] Monitoring on `/healthz`; alert on errors and on 5xx rate
- [ ] Rate limits behind the load balancer checked (`TRUST_PROXY` set so client IPs are seen)
- [ ] Security review and penetration test completed (see [SECURITY.md](SECURITY.md))
- [ ] Obligations library signed off by intellect& legal for the jurisdictions offered
- [ ] Customer terms and DPA signed with each client ([legal/DPA_TEMPLATE.md](legal/DPA_TEMPLATE.md)); sub-processor list filled in ([legal/SUBPROCESSORS.md](legal/SUBPROCESSORS.md))
- [ ] Bracketed details in `web/privacy.html` and `web/terms.html` replaced and approved; `TERMS_VERSION` set to the approved version
- [ ] Retention periods approved ([legal/RETENTION_SCHEDULE.md](legal/RETENTION_SCHEDULE.md)); `AUDIT_RETENTION_DAYS` and backup expiry set to match
- [ ] Incident runbook names and contacts filled in ([legal/INCIDENT_RESPONSE.md](legal/INCIDENT_RESPONSE.md))
- [ ] intellect&'s own record of processing and DPIA for the Workbench signed off ([legal/WORKBENCH_ROPA_DPIA.md](legal/WORKBENCH_ROPA_DPIA.md))
