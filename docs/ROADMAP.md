# Roadmap

## 0.1 (this release): hosted foundation
- Sign-in, roles (platform admin, consultant, client admin, client user), client organisations
- Assessments stored on the server, with autosave, conflict detection and saved versions
- One deployment per country, with organisations pinned to the deployment's region
- AI document reading moved to the server, switched on per organisation
- Audit trail, administration page, Docker image, CI with integration tests

## 0.2: ready for a pilot client
- Vendor the browser libraries with subresource integrity (SECURITY.md, gap 1)
- Invitation emails with one-time links; password reset by email
- Single sign-on (Microsoft Entra ID) and MFA
- **Evidence storage:** keep uploaded client documents in in-country object storage, linked to
  RoPA rows and compliance ratings, with retention and deletion controls
- **Remediation tracking:** initiative owners, due dates, evidence and status, with reminders
- Compare saved versions (baseline against reassessment)

## 0.3: content and scale
- **Obligations library in the database**, with an editorial workflow: draft, legal review,
  publish, version. Each article-level obligation is signed off by intellect& legal before clients see it.
- Sync with the Digital Regulation Atlas, flagging changed instruments for review
- Branded Word, PDF and Excel exports generated on the server for consistency
- Questionnaire links for client staff to answer without full accounts

## Later
- Connectors into client systems (Microsoft 365 first, then a cloud account) to pull system and data inventories
- Arabic interface and templates
- Partner (white-label) tenants for other consultancies
- ISO 27001 certification of the hosted service
