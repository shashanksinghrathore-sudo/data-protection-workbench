# Incident response: personal data breaches affecting Workbench data

> Draft for intellect& legal and information security review. Name the people and put their contact details in [brackets] before go-live.

**Goal.** Tell each affected client **within 24 hours** of intellect& becoming aware of a breach, so the client can meet its own regulator deadlines. Kuwait's CITRA needs notice within 24 hours; SDAIA, the ICO, the EU authorities, Oman, Qatar and Bahrain within 72 hours. The Workbench's own breach pack shows each deadline.

## Roles
- **Incident lead:** [name, phone]. Runs the response and decides when a client must be told.
- **Privacy lead or DPO:** [name, email]. Assesses the risk to individuals, drafts the notices to clients, and handles intellect&'s own regulator notices for platform-user data.
- **Engineering on call:** [name, phone]. Contains the incident and preserves evidence.
- **Client contact:** each client's named DPO or security contact, recorded in the customer agreement.

## Steps
1. **Detect and log (hour 0).**
   - Record the time intellect& became aware: this starts every clock.
   - Open an incident record: what was seen, by whom, and which deployment.
2. **Contain (hours 0-4).**
   - Disable affected accounts (Admin → Disable), end sessions, and rotate credentials.
   - Block the attack path.
   - If the evidence key (`EVIDENCE_KEY`) may be exposed, treat every evidence file on that deployment as affected. Changing the key is not yet supported; it is a known gap in `docs/SECURITY.md`.
   - Preserve the logs and the audit trail.
3. **Assess (hours 2-12).**
   - Which organisations are affected? The audit trail and the database show this.
   - What data is affected: assessment content, evidence files, user accounts?
   - Was it encrypted?
   - What is the likely harm?
4. **Tell clients (by hour 24).** Send each affected client's contact:
   - the nature of the breach;
   - the organisations, records and files affected;
   - the likely consequences;
   - the measures taken and proposed;
   - a contact point.

   Send what is known, update as it develops, and log each notice.
5. **intellect&'s own notices.**
   - **Platform-user account data:** intellect& is the controller. The privacy lead decides whether the deployment country's regulator must be told, and when, and whether users must be told.
   - **Deadline:** usually 72 hours; Kuwait 24 hours.
6. **Recover and review (within 30 days).**
   - Fix the cause and confirm the fix.
   - Write a short post-incident report for affected clients.
   - Update `docs/SECURITY.md` and this runbook.

## Records
Keep each incident record, notice and decision for [5 years]. This includes incidents that were not notifiable, with the reasons.
