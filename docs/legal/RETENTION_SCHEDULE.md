# Retention schedule

> Draft for intellect& legal review. Periods in [brackets] are proposals.

| Data | Kept for | How it is removed | Where set |
|---|---|---|---|
| Assessments, versions, RoPA, ratings, toolkit records | The client contract | Deleted with the organisation (Admin → Delete…), with a deletion certificate | Contract end; `DELETE /api/orgs/:id` |
| Evidence files (encrypted) | The client contract, or until a user deletes the file | Removed from storage at once on deletion; all removed with the organisation | As above |
| Remediation actions and their history | The client contract | Deleted with the organisation | As above |
| User accounts | While the client uses the Workbench | Erased on request (Admin → Erase): name and email removed, sign-in disabled, IP addresses cleared; deleted with the organisation | `DELETE /api/users/:id` |
| Two-step sign-in keys and recovery codes | While two-step sign-in is on | Cleared on reset or erasure | Automatic |
| Library approvals (reviewer name, qualification, note) | While the entry is in use; withdrawn approvals stay as history | Anonymised and withdrawn when the reviewer is erased | `DELETE /api/users/:id` |
| Audit trail | [24 months] | Deleted automatically each day once older than `AUDIT_RETENTION_DAYS` (default 730). On organisation deletion, its entries keep only the action and time | `AUDIT_RETENTION_DAYS` |
| Sessions | 12 hours (`SESSION_HOURS`) | Expired sessions deleted daily; all of a user's sessions end on sign-out, password change, disabling or erasure | Automatic |
| Database and evidence backups | [35 days] | Expire on the hosting provider's backup schedule; deleted data leaves backups by then | Hosting configuration |
| AI document text | Not kept by the Workbench | Sent for one request and discarded; the provider's retention is set by its terms ([confirm; seek zero data retention]) | `docs/DEPLOYMENT.md` |
| Data exports given to the client | Client's responsibility once downloaded | Not stored by the Workbench | |
