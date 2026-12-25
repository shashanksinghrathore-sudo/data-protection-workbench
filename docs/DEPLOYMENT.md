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
| Backups and snapshots | Yes | Check the provider keeps backup copies in the same country |
| Logs | Yes | The app logs errors only, never assessment content |
| TLS termination / load balancer | Yes | Forward to port 8080; set `TRUST_PROXY` accordingly |
| AI inference | Depends | See below |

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
2. **Allowed** for the organisation in Admin, once the client has agreed in writing.

Where inference runs is a transfer question. Only enable it on a deployment where sending the
document text to the inference location is lawful for that client. Options to discuss with legal and
with Anthropic: an in-region endpoint, if one is available for that country through a cloud
provider; client consent with a transfer assessment; or leave it off and use the structured
templates, which are read without AI. `ANTHROPIC_BASE_URL` lets you point at a different endpoint.

The server never stores or logs document text or prompts. The audit trail records only who used
AI reading, for which organisation, the document size and token counts.

## Going live checklist

- [ ] Hosting confirmed by legal for the country; data processing agreement with the provider
- [ ] HTTPS only; `COOKIE_SECURE=true` (the default)
- [ ] Database: private network, encryption at rest, backups tested by restoring
- [ ] Secrets in a secret manager (database URL, API key), not in files or images
- [ ] First platform admin created with `create-admin`, temporary password changed
- [ ] Monitoring on `/healthz`; alert on errors and on 5xx rate
- [ ] Rate limits behind the load balancer checked (`TRUST_PROXY` set so client IPs are seen)
- [ ] Security review and penetration test completed (see [SECURITY.md](SECURITY.md))
- [ ] Obligations library signed off by intellect& legal for the jurisdictions offered
- [ ] Customer terms: tool supports decisions, is not legal advice; DPA with clients
