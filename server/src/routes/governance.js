// Data rights and the end of a client contract:
// - GET    /api/orgs/:id/export   every record and evidence file of one organisation, as a ZIP
// - DELETE /api/orgs/:id          purge an organisation: database records and evidence files
// - DELETE /api/users/:id         erase a user account (anonymised, so the audit trail stays intact)
// - GET    /api/me/data           a signed-in user's own account data (access request)
import "../../../web/access.js";
import { Router } from "express";
import { z } from "zod";
import { tx } from "../db.js";
import { STAFF, audit, canAccessOrg, hashPassword, requireRole, tempPassword } from "../security.js";
import { zip } from "../zip.js";

const uuid = z.string().uuid();
const MANAGES = { platform_admin: ["platform_admin", "consultant", "client_admin", "client_user"], consultant: ["client_admin", "client_user"], client_admin: ["client_admin", "client_user"] };
const safeName = (s) => String(s).replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "file";

export function governanceRoutes(pool, cfg, storage) {
  const r = Router();

  /* ---------- Organisation export (return of data) ---------- */
  r.get("/orgs/:id/export", requireRole("platform_admin", "client_admin"), async (req, res) => {
    const id = uuid.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({ error: "invalid", message: "Invalid organisation." });
    if (!(await canAccessOrg(pool, req.user, id.data))) return res.status(404).json({ error: "not_found", message: "No such organisation." });
    const q = async (sql) => (await pool.query(sql, [id.data])).rows;
    const [org] = await q("SELECT id, name, data_region, ai_enabled, ai_authorisation, ai_authorised_at, created_at FROM organisations WHERE id = $1");
    if (!org) return res.status(404).json({ error: "not_found", message: "No such organisation." });
    const data = {
      organisation: org,
      users: await q("SELECT id, email, name, role, disabled, last_login_at, terms_version, terms_accepted_at, created_at FROM users WHERE org_id = $1 ORDER BY email"),
      assessments: await q("SELECT id, name, state, version, gaps, archived, created_at, updated_at FROM assessments WHERE org_id = $1 ORDER BY created_at"),
      checkpoints: await q("SELECT c.id, c.assessment_id, c.version, c.label, c.state, c.gaps, c.saved_at FROM assessment_checkpoints c JOIN assessments a ON a.id = c.assessment_id WHERE a.org_id = $1 ORDER BY c.saved_at"),
      remediationActions: await q("SELECT * FROM remediation_actions WHERE org_id = $1 ORDER BY source_ref"),
      remediationUpdates: await q("SELECT u.* FROM remediation_updates u JOIN remediation_actions a ON a.id = u.action_id WHERE a.org_id = $1 ORDER BY u.at"),
      evidence: await q(`SELECT f.id, f.assessment_id, f.filename, f.content_type, f.size_bytes, f.sha256, f.note, f.uploaded_at, f.expires_on,
                                COALESCE(json_agg(json_build_object('kind', l.kind, 'ref', l.ref)) FILTER (WHERE l.kind IS NOT NULL), '[]') AS links
                           FROM evidence_files f LEFT JOIN evidence_links l ON l.evidence_id = f.id
                          WHERE f.org_id = $1 AND f.deleted_at IS NULL GROUP BY f.id ORDER BY f.uploaded_at`),
      evidenceRequests: await q("SELECT * FROM evidence_requests WHERE org_id = $1 ORDER BY created_at"),
      evidenceRequestUpdates: await q("SELECT u.* FROM evidence_request_updates u JOIN evidence_requests r ON r.id = u.request_id WHERE r.org_id = $1 ORDER BY u.at"),
      auditTrail: await q("SELECT at, action, target, detail, user_id FROM audit_log WHERE org_id = $1 ORDER BY at"),
    };
    // A client admin gets what the client version shows. intellect&'s working analysis and drafts are left out, and the README says so.
    const own = req.user.role !== "platform_admin";
    if (own) for (const a of [...data.assessments, ...data.checkpoints]) { a.state = globalThis.DPW_ACCESS.clientView(a.state); delete a.gaps; }
    const entries = Object.entries(data).map(([k, v]) => ({ name: `${k}.json`, data: JSON.stringify(v, null, 1) }));
    const missing = [];
    if (storage) {
      const keys = (await q("SELECT id, filename, storage_key FROM evidence_files WHERE org_id = $1 AND deleted_at IS NULL"));
      for (const f of keys) {
        try { entries.push({ name: `evidence/${f.id}-${safeName(f.filename)}`, data: await storage.get(f.storage_key) }); }
        catch { missing.push(f.id); }
      }
    }
    entries.unshift({ name: "README.txt", data: [
      `Data export for ${org.name}`, `Exported ${new Date().toISOString()} from the ${cfg.dataRegion} deployment of the intellect& Data Protection Workbench.`,
      "Each .json file holds one kind of record. Evidence files are in evidence/, decrypted, named <file id>-<original name>.",
      ...(own ? ["Assessments hold your answers and the documents released to you. Ask intellect& for its working analysis."] : []),
      missing.length ? `Evidence files that could not be read: ${missing.join(", ")}` : "All evidence files are included.",
    ].join("\n") });
    await audit(pool, req, "org_exported", { orgId: id.data, target: id.data, detail: { files: entries.length } });
    res.set("Content-Type", "application/zip");
    res.set("Content-Disposition", `attachment; filename="${safeName(org.name).replace(/ /g, "_")}_data_export.zip"`);
    res.set("Cache-Control", "no-store");
    res.send(zip(entries));
  });

  /* ---------- Organisation purge (deletion at the end of the contract) ---------- */
  r.delete("/orgs/:id", requireRole("platform_admin"), async (req, res) => {
    const id = uuid.safeParse(req.params.id);
    const body = z.object({ confirm: z.string().max(200) }).safeParse(req.body || {});
    if (!id.success || !body.success) return res.status(400).json({ error: "invalid", message: "Type the organisation's name to confirm." });
    const { rows } = await pool.query("SELECT id, name FROM organisations WHERE id = $1", [id.data]);
    if (!rows[0]) return res.status(404).json({ error: "not_found", message: "No such organisation." });
    if (body.data.confirm !== rows[0].name) return res.status(400).json({ error: "confirm", message: "The name typed does not match the organisation." });
    const result = await tx(pool, async (c) => {
      const keys = (await c.query("SELECT storage_key FROM evidence_files WHERE org_id = $1", [id.data])).rows.map((x) => x.storage_key);
      const count = async (sql) => Number((await c.query(sql, [id.data])).rows[0].n);
      const counts = {
        users: await count("SELECT count(*) AS n FROM users WHERE org_id = $1"),
        assessments: await count("SELECT count(*) AS n FROM assessments WHERE org_id = $1"),
        evidenceFiles: keys.length,
        evidenceRequests: await count("SELECT count(*) AS n FROM evidence_requests WHERE org_id = $1"),
        remediationActions: await count("SELECT count(*) AS n FROM remediation_actions WHERE org_id = $1"),
      };
      // The audit trail outlives the organisation (it records the deletion), stripped of names and addresses.
      // The links are cleared here too: a row changed in this transaction is checked again when the cascade reaches it,
      // and that check fails if PostgreSQL then deletes the user. The order depends on object numbers, so it differs by database.
      await c.query(`UPDATE audit_log SET detail = '{}'::jsonb, ip = NULL, org_id = NULL,
          user_id = CASE WHEN user_id IN (SELECT id FROM users WHERE org_id = $1) THEN NULL ELSE user_id END WHERE org_id = $1`, [id.data]);
      await c.query("DELETE FROM organisations WHERE id = $1", [id.data]); // cascades to users, assessments, evidence rows, actions
      return { keys, counts };
    });
    let filesRemoved = 0;
    if (storage) for (const k of result.keys) { await storage.remove(k); filesRemoved++; }
    const certificate = { organisationId: id.data, deletedAt: new Date().toISOString(), dataRegion: cfg.dataRegion, ...result.counts, evidenceFilesRemovedFromStorage: filesRemoved,
      note: "Database records and evidence files are deleted. Backups expire under the backup retention period (docs/legal/RETENTION_SCHEDULE.md)." };
    await audit(pool, req, "org_deleted", { orgId: null, target: id.data, detail: result.counts });
    res.json({ certificate });
  });

  /* ---------- User erasure ---------- */
  r.delete("/users/:id", requireRole("platform_admin", "consultant", "client_admin"), async (req, res) => {
    const id = uuid.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({ error: "invalid", message: "Invalid user." });
    const { rows } = await pool.query("SELECT id, org_id, role FROM users WHERE id = $1", [id.data]);
    const t = rows[0];
    const may = t && MANAGES[req.user.role].includes(t.role) && (STAFF.includes(t.role) || (await canAccessOrg(pool, req.user, t.org_id)));
    if (!may) return res.status(404).json({ error: "not_found", message: "No such user." });
    if (t.id === req.user.id) return res.status(400).json({ error: "invalid", message: "You cannot erase your own account." });
    const hash = await hashPassword(tempPassword() + tempPassword());
    await tx(pool, async (c) => {
      // Keep the row so the audit trail and remediation history still hold together, but remove who it was.
      await c.query(`UPDATE users SET email = $2, name = '', password_hash = $3, disabled = true, must_change_password = true,
                       failed_logins = 0, locked_until = NULL, last_login_at = NULL, mfa_secret = NULL, mfa_enabled_at = NULL, mfa_recovery = '{}', sso_subject = NULL, can_approve = false WHERE id = $1`, [t.id, `erased-${t.id}@erased.invalid`, hash]);
      // An approval needs a named reviewer: remove the name and let their approvals lapse, to be given again.
      await c.query("UPDATE library_approvals SET approver_name = 'Erased user', qualification = '', note = '', withdrawn_at = COALESCE(withdrawn_at, now()) WHERE approver_id = $1", [t.id]);
      await c.query("DELETE FROM sessions WHERE user_id = $1", [t.id]);
      await c.query("DELETE FROM consultant_access WHERE user_id = $1", [t.id]);
      await c.query("UPDATE remediation_actions SET owner_name = '' WHERE owner_user_id = $1", [t.id]);
      await c.query("UPDATE evidence_requests SET assignee_user_id = NULL WHERE assignee_user_id = $1", [t.id]);
      await c.query("UPDATE audit_log SET ip = NULL WHERE user_id = $1", [t.id]);
    });
    await audit(pool, req, "user_erased", { orgId: t.org_id, target: t.id });
    res.json({ ok: true });
  });

  /* ---------- A user's own account data ---------- */
  r.get("/me/data", async (req, res) => {
    const u = (await pool.query("SELECT id, email, name, role, org_id, disabled, last_login_at, terms_version, terms_accepted_at, created_at, mfa_enabled_at, sso_subject, can_approve FROM users WHERE id = $1", [req.user.id])).rows[0];
    const sessions = (await pool.query("SELECT created_at, expires_at, last_seen_at, ip, user_agent FROM sessions WHERE user_id = $1 ORDER BY created_at", [req.user.id])).rows;
    const activity = (await pool.query("SELECT at, action, target, ip FROM audit_log WHERE user_id = $1 ORDER BY at", [req.user.id])).rows;
    await audit(pool, req, "own_data_exported", { orgId: req.user.org_id, target: req.user.id });
    res.set("Content-Disposition", 'attachment; filename="my_account_data.json"');
    res.json({ exportedAt: new Date().toISOString(), account: u, sessions, activity,
      note: "Assessment content you entered belongs to your organisation; ask your organisation's administrator for it." });
  });

  return r;
}
