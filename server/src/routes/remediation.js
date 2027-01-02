// Remediation tracking: actions created from the assessment's initiatives (or added by hand),
// with owner, due date, status, progress, a log of updates and linked evidence.
import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { tx } from "../db.js";
import { toDate } from "../dates.js";
import { audit, canAccessOrg, requireRole } from "../security.js";

const uuid = z.string().uuid();
const STATUSES = ["not_started", "in_progress", "blocked", "done", "verified", "cancelled"];
const CLOSED = ["done", "verified", "cancelled"];
const VERIFIERS = ["platform_admin", "consultant", "client_admin"];
const priority = z.enum(["High", "Medium", "Low"]);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();

const ACTION_SELECT = `
  SELECT a.*, ou.email AS owner_email, ou.name AS owner_user_name, vu.email AS verified_by_email,
         (SELECT count(*) FROM evidence_links l JOIN evidence_files e ON e.id = l.evidence_id
           WHERE l.kind = 'action' AND l.ref = a.id::text AND e.deleted_at IS NULL)::int AS evidence_count,
         (SELECT max(at) FROM remediation_updates ru WHERE ru.action_id = a.id) AS last_update_at
    FROM remediation_actions a
    LEFT JOIN users ou ON ou.id = a.owner_user_id
    LEFT JOIN users vu ON vu.id = a.verified_by`;

const out = (a) => ({
  id: a.id, orgId: a.org_id, source: a.source, ref: a.source_ref, title: a.title, description: a.description, priority: a.priority,
  gapRefs: a.gap_refs, ownerUserId: a.owner_user_id, ownerName: a.owner_user_id ? (a.owner_user_name || a.owner_email) : a.owner_name,
  ownerEmail: a.owner_email || null, dueDate: a.due_date ? toDate(a.due_date) : null, status: a.status, progress: a.progress,
  inLatest: a.in_latest, reopened: a.reopened, lawFlag: a.law_flag, lastAssessmentId: a.last_assessment_id, completedAt: a.completed_at,
  verifiedAt: a.verified_at, verifiedBy: a.verified_by_email || null, evidenceCount: a.evidence_count ?? 0,
  lastUpdateAt: a.last_update_at || a.updated_at, createdAt: a.created_at,
  overdue: !!(a.due_date && !CLOSED.includes(a.status) && toDate(a.due_date) < new Date().toISOString().slice(0, 10)),
});

export function remediationRoutes(pool) {
  const r = Router();

  async function loadAction(req, res) {
    const id = uuid.safeParse(req.params.id);
    if (!id.success) { res.status(404).json({ error: "not_found", message: "No such action." }); return null; }
    const { rows } = await pool.query(ACTION_SELECT + " WHERE a.id = $1", [id.data]);
    const a = rows[0];
    if (!a || !(await canAccessOrg(pool, req.user, a.org_id))) { res.status(404).json({ error: "not_found", message: "No such action." }); return null; }
    return a;
  }

  // An owner must be someone who can work on this organisation.
  async function ownerOk(orgId, userId) {
    if (!userId) return true;
    const { rows } = await pool.query("SELECT id, org_id, role FROM users WHERE id = $1 AND NOT disabled", [userId]);
    const u = rows[0];
    if (!u) return false;
    return u.org_id === orgId || u.role === "platform_admin" || (u.role === "consultant" && (await pool.query("SELECT 1 FROM consultant_access WHERE user_id = $1 AND org_id = $2", [u.id, orgId])).rowCount > 0);
  }

  r.get("/actions", async (req, res) => {
    const q = z.object({ org: uuid }).safeParse(req.query);
    if (!q.success) return res.status(400).json({ error: "invalid", message: "Choose an organisation." });
    if (!(await canAccessOrg(pool, req.user, q.data.org))) return res.status(403).json({ error: "forbidden", message: "You do not have access to this organisation." });
    const { rows } = await pool.query(ACTION_SELECT + ` WHERE a.org_id = $1
      ORDER BY (a.status IN ('done','verified','cancelled')), a.due_date NULLS LAST, CASE a.priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END, a.source_ref`, [q.data.org]);
    const owners = (await pool.query(
      `SELECT id, name, email FROM users WHERE NOT disabled AND (org_id = $1 OR role = 'platform_admin'
         OR (role = 'consultant' AND id IN (SELECT user_id FROM consultant_access WHERE org_id = $1))) ORDER BY name, email`, [q.data.org])).rows;
    res.json({ actions: rows.map(out), owners });
  });

  r.get("/actions/:id", async (req, res) => {
    const a = await loadAction(req, res);
    if (!a) return;
    const updates = (await pool.query(
      `SELECT ru.at, ru.status_from, ru.status_to, ru.note, u.email FROM remediation_updates ru LEFT JOIN users u ON u.id = ru.user_id
        WHERE ru.action_id = $1 ORDER BY ru.at DESC, ru.id DESC LIMIT 200`, [a.id])).rows;
    const evidence = (await pool.query(
      `SELECT e.id, e.filename, e.size_bytes, e.uploaded_at, u.email AS uploaded_by FROM evidence_links l JOIN evidence_files e ON e.id = l.evidence_id
         LEFT JOIN users u ON u.id = e.uploaded_by WHERE l.kind = 'action' AND l.ref = $1 AND e.deleted_at IS NULL ORDER BY e.uploaded_at DESC`, [a.id])).rows;
    res.json({ action: out(a), updates, evidence: evidence.map((e) => ({ id: e.id, filename: e.filename, size: Number(e.size_bytes), uploadedAt: e.uploaded_at, uploadedBy: e.uploaded_by })) });
  });

  // Called from the workbench (step 3.2): creates or refreshes one action per initiative.
  // Owner, due date, status and progress set in the tracker are never overwritten.
  // Initiatives come from the analysis, so only intellect& sends them to the tracker.
  r.post("/actions/sync", requireRole("platform_admin", "consultant"), async (req, res) => {
    const body = z.object({
      assessmentId: uuid,
      items: z.array(z.object({
        ref: z.string().trim().min(1).max(40), title: z.string().trim().min(1).max(300), description: z.string().max(5000).default(""),
        priority: priority.default("Medium"), gapRefs: z.array(z.string().max(60)).max(500).default([]),
        ownerName: z.string().max(200).default(""), dueDate: date.optional(),
      })).max(200),
    }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Invalid initiatives." });
    const { rows: arows } = await pool.query("SELECT id, org_id FROM assessments WHERE id = $1 AND NOT archived", [body.data.assessmentId]);
    const asmt = arows[0];
    if (!asmt || !(await canAccessOrg(pool, req.user, asmt.org_id))) return res.status(404).json({ error: "not_found", message: "No such assessment." });
    const result = await tx(pool, async (c) => {
      const n = { created: 0, updated: 0, reopened: 0, noLongerListed: 0 };
      const refs = body.data.items.map((i) => i.ref);
      for (const it of body.data.items) {
        const ex = (await c.query("SELECT id, status, in_latest FROM remediation_actions WHERE org_id = $1 AND source = 'initiative' AND source_ref = $2 FOR UPDATE", [asmt.org_id, it.ref])).rows[0];
        if (!ex) {
          const id = (await c.query(
            `INSERT INTO remediation_actions (org_id, source, source_ref, title, description, priority, gap_refs, owner_name, due_date, last_assessment_id, created_by)
             VALUES ($1,'initiative',$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
            [asmt.org_id, it.ref, it.title, it.description, it.priority, it.gapRefs, it.ownerName, it.dueDate || null, asmt.id, req.user.id])).rows[0].id;
          await c.query("INSERT INTO remediation_updates (action_id, user_id, status_to, note) VALUES ($1,$2,'not_started',$3)", [id, req.user.id, "Created from the assessment's initiatives."]);
          n.created++;
          continue;
        }
        // Closed earlier, but the latest assessment still finds gaps: flag it as reopened.
        const reopen = CLOSED.includes(ex.status) && ex.status !== "cancelled" && it.gapRefs.length > 0;
        await c.query(
          `UPDATE remediation_actions SET title = $2, description = $3, priority = $4, gap_refs = $5, last_assessment_id = $6, in_latest = true,
                  reopened = reopened OR $7, updated_at = now() WHERE id = $1`,
          [ex.id, it.title, it.description, it.priority, it.gapRefs, asmt.id, reopen]);
        if (reopen) {
          await c.query("INSERT INTO remediation_updates (action_id, user_id, note) VALUES ($1,$2,$3)", [ex.id, req.user.id, `The latest assessment still finds gaps for this initiative (${it.gapRefs.slice(0, 8).join(", ")}). Review whether it is really complete.`]);
          n.reopened++;
        }
        if (!ex.in_latest) await c.query("INSERT INTO remediation_updates (action_id, user_id, note) VALUES ($1,$2,'Listed again by the latest assessment.')", [ex.id, req.user.id]);
        n.updated++;
      }
      // Initiatives the latest assessment no longer needs: their gaps have closed.
      const gone = (await c.query(
        `UPDATE remediation_actions SET in_latest = false, updated_at = now()
          WHERE org_id = $1 AND source = 'initiative' AND in_latest AND NOT (source_ref = ANY($2)) RETURNING id, status`, [asmt.org_id, refs])).rows;
      for (const g of gone) {
        await c.query("INSERT INTO remediation_updates (action_id, user_id, note) VALUES ($1,$2,$3)", [g.id, req.user.id,
          CLOSED.includes(g.status) ? "The latest assessment no longer finds gaps for this initiative." : "The latest assessment no longer finds gaps for this initiative. Confirm the work is complete, then mark it done."]);
      }
      n.noLongerListed = gone.length;
      return n;
    });
    await audit(pool, req, "actions_synced", { orgId: asmt.org_id, target: asmt.id, detail: result });
    res.json(result);
  });

  r.post("/actions", async (req, res) => {
    const body = z.object({
      orgId: uuid, title: z.string().trim().min(1).max(300), description: z.string().max(5000).default(""), priority: priority.default("Medium"),
      ownerUserId: uuid.nullable().optional(), ownerName: z.string().max(200).default(""), dueDate: date.optional(),
    }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Give the action a title." });
    const b = body.data;
    if (!(await canAccessOrg(pool, req.user, b.orgId))) return res.status(403).json({ error: "forbidden", message: "You do not have access to this organisation." });
    if (!(await ownerOk(b.orgId, b.ownerUserId))) return res.status(400).json({ error: "invalid", message: "The owner must be someone who works on this organisation." });
    const id = await tx(pool, async (c) => {
      const id = (await c.query(
        `INSERT INTO remediation_actions (org_id, source, source_ref, title, description, priority, owner_user_id, owner_name, due_date, created_by)
         VALUES ($1,'custom',$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [b.orgId, "X-" + crypto.randomBytes(4).toString("hex"), b.title, b.description, b.priority, b.ownerUserId || null, b.ownerName, b.dueDate || null, req.user.id])).rows[0].id;
      await c.query("INSERT INTO remediation_updates (action_id, user_id, status_to, note) VALUES ($1,$2,'not_started','Added by hand.')", [id, req.user.id]);
      return id;
    });
    await audit(pool, req, "action_created", { orgId: b.orgId, target: id });
    const { rows } = await pool.query(ACTION_SELECT + " WHERE a.id = $1", [id]);
    res.status(201).json({ action: out(rows[0]) });
  });

  r.patch("/actions/:id", async (req, res) => {
    const body = z.object({
      ownerUserId: uuid.nullable().optional(), ownerName: z.string().max(200).optional(), dueDate: date.optional(),
      status: z.enum(STATUSES).optional(), progress: z.number().int().min(0).max(100).optional(), priority: priority.optional(),
      note: z.string().trim().max(5000).optional(), clearReopened: z.boolean().optional(), clearLawFlag: z.boolean().optional(),
    }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Invalid update." });
    const a = await loadAction(req, res);
    if (!a) return;
    const b = body.data;
    if (b.status === "verified" && !VERIFIERS.includes(req.user.role))
      return res.status(403).json({ error: "forbidden", message: "Only a client admin or intellect& can verify an action." });
    if (b.status === "verified" && !["done", "verified"].includes(a.status))
      return res.status(400).json({ error: "invalid", message: "Mark the action done before verifying it." });
    if (b.ownerUserId !== undefined && !(await ownerOk(a.org_id, b.ownerUserId)))
      return res.status(400).json({ error: "invalid", message: "The owner must be someone who works on this organisation." });
    const statusChanged = b.status && b.status !== a.status;
    const progress = b.status === "done" || b.status === "verified" ? 100 : b.progress;
    await tx(pool, async (c) => {
      await c.query(
        `UPDATE remediation_actions SET
            owner_user_id = CASE WHEN $2 THEN $3::uuid ELSE owner_user_id END,
            owner_name    = CASE WHEN $2 AND $3::uuid IS NOT NULL THEN '' ELSE COALESCE($4, owner_name) END,
            due_date      = CASE WHEN $5 THEN $6::date ELSE due_date END,
            status        = COALESCE($7, status),
            progress      = COALESCE($8, progress),
            priority      = COALESCE($9, priority),
            completed_at  = CASE WHEN $7 IN ('done','verified') THEN COALESCE(completed_at, now()) WHEN $7 IS NOT NULL THEN NULL ELSE completed_at END,
            verified_at   = CASE WHEN $7 = 'verified' THEN now() WHEN $7 IS NOT NULL THEN NULL ELSE verified_at END,
            verified_by   = CASE WHEN $7 = 'verified' THEN $10::uuid WHEN $7 IS NOT NULL THEN NULL ELSE verified_by END,
            reopened      = CASE WHEN $11 OR $7 IN ('in_progress','not_started','blocked') THEN false ELSE reopened END,
            law_flag      = CASE WHEN $12 THEN '' ELSE law_flag END,
            updated_at    = now()
          WHERE id = $1`,
        [a.id, b.ownerUserId !== undefined, b.ownerUserId ?? null, b.ownerName ?? null, b.dueDate !== undefined, b.dueDate ?? null,
          statusChanged ? b.status : null, progress ?? null, b.priority ?? null, req.user.id, !!b.clearReopened, !!b.clearLawFlag]);
      const changes = [];
      if (b.dueDate !== undefined && toDate(a.due_date || "") !== (b.dueDate || "")) changes.push(b.dueDate ? `Due date set to ${b.dueDate}.` : "Due date removed.");
      if (b.ownerUserId !== undefined || b.ownerName !== undefined) changes.push("Owner changed.");
      if (progress !== undefined && progress !== a.progress && !statusChanged) changes.push(`Progress ${progress}%.`);
      if (b.clearLawFlag && a.law_flag) changes.push("Law change checked.");
      const note = [b.note, ...changes].filter(Boolean).join(" ");
      if (statusChanged || note)
        await c.query("INSERT INTO remediation_updates (action_id, user_id, status_from, status_to, note) VALUES ($1,$2,$3,$4,$5)",
          [a.id, req.user.id, statusChanged ? a.status : null, statusChanged ? b.status : null, note]);
    });
    await audit(pool, req, "action_updated", { orgId: a.org_id, target: a.id, detail: { status: statusChanged ? b.status : undefined } });
    const { rows } = await pool.query(ACTION_SELECT + " WHERE a.id = $1", [a.id]);
    res.json({ action: out(rows[0]) });
  });

  // Spreadsheet export of the tracker.
  r.get("/actions.csv", async (req, res) => {
    const q = z.object({ org: uuid }).safeParse(req.query);
    if (!q.success || !(await canAccessOrg(pool, req.user, q.data.org))) return res.status(404).json({ error: "not_found", message: "No such organisation." });
    const { rows } = await pool.query(ACTION_SELECT + " WHERE a.org_id = $1 ORDER BY a.source_ref", [q.data.org]);
    const cell = (v) => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const head = ["Ref", "Action", "Priority", "Owner", "Due date", "Status", "Progress %", "Overdue", "Gaps", "Evidence files", "Still needed by latest assessment", "Reopened", "Law change to check", "Completed", "Verified by"];
    const lines = rows.map(out).map((a) => [a.ref, a.title, a.priority, a.ownerName, a.dueDate, a.status.replace("_", " "), a.progress, a.overdue ? "Yes" : "", a.gapRefs.join("; "), a.evidenceCount, a.inLatest ? "Yes" : "No", a.reopened ? "Yes" : "", a.lawFlag, a.completedAt ? new Date(a.completedAt).toISOString().slice(0, 10) : "", a.verifiedBy || ""].map(cell).join(","));
    await audit(pool, req, "actions_exported", { orgId: q.data.org });
    res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="remediation_tracker.csv"' });
    res.send("\ufeff" + [head.join(","), ...lines].join("\r\n"));
  });

  return r;
}
