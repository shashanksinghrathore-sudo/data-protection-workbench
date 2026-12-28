// Approvals of the obligations library, and law changes across the assessments a user can see.
import { Router } from "express";
import { z } from "zod";
import { tx } from "../db.js";
import { atlas, entries, lawChangesFor, wording } from "../library.js";
import { STAFF, audit, canAccessOrg, visibleOrgIds } from "../security.js";

export function libraryRoutes(pool) {
  const r = Router();

  r.get("/library/approvals", async (_req, res) => {
    const { rows } = await pool.query("SELECT entry_key, text_hash, approver_name, qualification, note, approved_at FROM library_approvals WHERE withdrawn_at IS NULL");
    res.json({ total: entries.size, approvals: rows.map((a) => ({ key: a.entry_key, name: a.approver_name, qualification: a.qualification, note: a.note,
      at: a.approved_at, current: entries.get(a.entry_key) === a.text_hash })) });
  });

  // Only intellect& reviewers whom a platform admin has named can approve or withdraw.
  const reviewer = (req, res, next) => req.user.can_approve && STAFF.includes(req.user.role) ? next()
    : res.status(403).json({ error: "forbidden", message: "Only a reviewer named by a platform administrator can approve library entries." });

  r.post("/library/approvals", reviewer, async (req, res) => {
    const body = z.object({ key: z.string().max(200), action: z.enum(["approve", "revoke"]), qualification: z.string().trim().max(200).default(""), note: z.string().trim().max(1000).default(""),
      ref: z.string().max(2000).default(""), text: z.string().max(10000).default("") }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Invalid request." });
    const b = body.data;
    if (!entries.has(b.key)) return res.status(404).json({ error: "not_found", message: "No such library entry." });
    // The reviewer approves what was on their screen, which an update may have replaced since.
    if (b.action === "approve" && wording(b.ref, b.text) !== entries.get(b.key))
      return res.status(409).json({ error: "wording_changed", message: "The wording has changed since you opened this page. Reload and read it again before approving." });
    if (b.action === "approve" && b.qualification.length < 2) return res.status(400).json({ error: "invalid", message: "Enter your qualification first." });
    if (b.action === "approve" && !req.user.name) return res.status(400).json({ error: "invalid", message: "Your account needs a name before you can approve entries." });
    await tx(pool, async (c) => {
      await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["approval:" + b.key]);
      await c.query("UPDATE library_approvals SET withdrawn_at = now(), withdrawn_by = $2 WHERE entry_key = $1 AND withdrawn_at IS NULL", [b.key, req.user.id]);
      if (b.action === "approve")
        await c.query("INSERT INTO library_approvals (entry_key, text_hash, approver_id, approver_name, qualification, note) VALUES ($1,$2,$3,$4,$5,$6)",
          [b.key, entries.get(b.key), req.user.id, req.user.name, b.qualification, b.note]);
    });
    await audit(pool, req, b.action === "approve" ? "library_approved" : "library_approval_withdrawn", { target: b.key.slice(0, 200) });
    res.json({ ok: true });
  });

  // Each organisation's most recent assessment, with the Atlas changes nobody has reviewed yet.
  r.get("/law-changes", async (req, res) => {
    const ids = await visibleOrgIds(pool, req.user);
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (a.org_id) a.id, a.org_id, a.name, a.state, o.name AS org_name FROM assessments a JOIN organisations o ON o.id = a.org_id
        WHERE NOT a.archived AND ($1::uuid[] IS NULL OR a.org_id = ANY($1)) ORDER BY a.org_id, a.updated_at DESC`, [ids]);
    res.json({ asOf: atlas.asOf, assessments: rows.map((a) => {
      const ch = lawChangesFor(a.state);
      return { id: a.id, orgId: a.org_id, orgName: a.org_name, name: a.name, changes: ch.length, items: ch.slice(0, 50).map((x) => ({ j: x.j, type: x.type, name: x.name })) };
    }) });
  });

  // Flags the remediation actions a law change touches, when a reviewer works through the changes.
  r.post("/actions/law-flags", async (req, res) => {
    const body = z.object({ orgId: z.string().uuid(), items: z.array(z.object({ ref: z.string().max(40), note: z.string().trim().min(1).max(1000) })).max(200) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Invalid request." });
    if (!(await canAccessOrg(pool, req.user, body.data.orgId))) return res.status(403).json({ error: "forbidden", message: "You do not have access to this organisation." });
    let flagged = 0;
    await tx(pool, async (c) => {
      for (const it of body.data.items) {
        const { rows } = await c.query(// Added to a flag nobody has checked yet, so an earlier change is not lost.
          `UPDATE remediation_actions SET law_flag = CASE WHEN law_flag = '' THEN $3 WHEN position($3 in law_flag) > 0 THEN law_flag ELSE left(law_flag || '; ' || $3, 4000) END, updated_at = now() WHERE org_id = $1 AND source_ref = $2 RETURNING id`, [body.data.orgId, it.ref, it.note]);
        for (const a of rows) { flagged++; await c.query("INSERT INTO remediation_updates (action_id, user_id, note) VALUES ($1,$2,$3)", [a.id, req.user.id, "Law change to check: " + it.note]); }
      }
    });
    await audit(pool, req, "law_changes_reviewed", { orgId: body.data.orgId, detail: { flagged } });
    res.json({ flagged });
  });

  return r;
}
