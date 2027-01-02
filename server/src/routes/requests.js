// Evidence requests: intellect& or a client admin asks for a document, the client sends it, and intellect& accepts it
// or sends it back. A file sent for a request supports the requirement only once it is accepted.
import { Router } from "express";
import { z } from "zod";
import { tx } from "../db.js";
import { STAFF, audit, canAccessOrg } from "../security.js";
import { toDate, today } from "../dates.js";

const uuid = z.string().uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => { const d = new Date(s + "T00:00:00Z"); return !isNaN(d) && d.toISOString().startsWith(s); });
const note = z.string().trim().max(2000).default("");
const isStaff = (u) => STAFF.includes(u.role);
const isManager = (u) => isStaff(u) || u.role === "client_admin";
const OPEN = ["requested", "submitted"];

const SELECT = `
  SELECT q.*, a.name AS assignee_name, a.email AS assignee_email, c.email AS created_by_email,
         COALESCE((SELECT json_agg(json_build_object('id', e.id, 'filename', e.filename, 'size', e.size_bytes, 'uploadedAt', e.uploaded_at,
                     'uploadedBy', u.email, 'expiresOn', e.expires_on, 'isNew', q.returned_at IS NULL OR e.uploaded_at > q.returned_at) ORDER BY e.uploaded_at DESC)
            FROM evidence_links l JOIN evidence_files e ON e.id = l.evidence_id LEFT JOIN users u ON u.id = e.uploaded_by
           WHERE l.kind = 'request' AND l.ref = q.id::text AND e.org_id = q.org_id AND e.deleted_at IS NULL), '[]') AS files
    FROM evidence_requests q
    LEFT JOIN users a ON a.id = q.assignee_user_id
    LEFT JOIN users c ON c.id = q.created_by`;
const out = (q) => ({
  id: q.id, orgId: q.org_id, assessmentId: q.assessment_id, title: q.title, details: q.details, kind: q.kind, ref: q.ref,
  assigneeUserId: q.assignee_user_id, assignee: q.assignee_name || q.assignee_email || null, dueDate: toDate(q.due_date), status: q.status,
  returned: q.status === "requested" && !!q.returned_at, remindedAt: q.reminded_at, createdBy: q.created_by_email, createdAt: q.created_at, files: q.files,
  overdue: q.status === "requested" && !!q.due_date && toDate(q.due_date) < today(),
});

export function requestRoutes(pool) {
  const r = Router();
  const bad = (res, message) => res.status(400).json({ error: "invalid", message });
  const denied = (res, message) => res.status(403).json({ error: "forbidden", message });

  async function load(req, res) {
    const id = uuid.safeParse(req.params.id);
    const q = id.success ? (await pool.query(SELECT + " WHERE q.id = $1", [id.data])).rows[0] : null;
    if (!q || !(await canAccessOrg(pool, req.user, q.org_id))) { res.status(404).json({ error: "not_found", message: "No such request." }); return null; }
    return q;
  }
  const people = async (orgId) => (await pool.query("SELECT id, name, email FROM users WHERE NOT disabled AND org_id = $1 ORDER BY name, email", [orgId])).rows;
  const assigneeOk = async (orgId, id) => !id || (await people(orgId)).some((u) => u.id === id);
  const log = (c, id, req, action, text = "") => c.query("INSERT INTO evidence_request_updates (request_id, user_id, action, note) VALUES ($1,$2,$3,$4)", [id, req.user.id, action, text]);

  r.get("/evidence-requests", async (req, res) => {
    const q = z.object({ org: uuid }).safeParse(req.query);
    if (!q.success) return bad(res, "Choose an organisation.");
    if (!(await canAccessOrg(pool, req.user, q.data.org))) return denied(res, "You do not have access to this organisation.");
    const { rows } = await pool.query(SELECT + " WHERE q.org_id = $1 ORDER BY (q.status IN ('accepted','cancelled')), q.due_date NULLS LAST, q.created_at LIMIT 5000", [q.data.org]);
    res.json({ requests: rows.map(out), people: await people(q.data.org) });
  });

  r.get("/evidence-requests/:id", async (req, res) => {
    const q = await load(req, res);
    if (!q) return;
    const updates = (await pool.query("SELECT p.at, p.action, p.note, u.email FROM evidence_request_updates p LEFT JOIN users u ON u.id = p.user_id WHERE p.request_id = $1 ORDER BY p.at DESC, p.id DESC LIMIT 200", [q.id])).rows;
    res.json({ request: out(q), updates });
  });

  // One or many at once. A requirement that already has an open request is skipped, not asked for twice.
  r.post("/evidence-requests", async (req, res) => {
    const body = z.object({
      orgId: uuid, assessmentId: uuid.nullish(), assigneeUserId: uuid.nullish(), dueDate: date.nullish(),
      items: z.array(z.object({
        title: z.string().trim().min(1).max(300), details: note,
        kind: z.enum(["area", "req", "inst", "dm", "ai", "rfi"]).nullish(), ref: z.string().trim().min(1).max(200).nullish(),
      }).refine((i) => !i.kind === !i.ref)).min(1).max(300),
    }).safeParse(req.body);
    if (!body.success) return bad(res, "Say what you need, and check the due date.");
    const b = body.data;
    if (!isManager(req.user)) return denied(res, "Only an administrator or an intellect& consultant can request evidence.");
    if (!(await canAccessOrg(pool, req.user, b.orgId))) return denied(res, "You do not have access to this organisation.");
    if (!(await assigneeOk(b.orgId, b.assigneeUserId))) return bad(res, "Choose someone from this organisation.");
    if (b.assessmentId && (await pool.query("SELECT 1 FROM assessments WHERE id = $1 AND org_id = $2", [b.assessmentId, b.orgId])).rowCount === 0) return bad(res, "The assessment belongs to another organisation.");
    const ids = await tx(pool, async (c) => {
      const ids = [];
      for (const i of b.items) {
        const { rows } = await c.query(
          `INSERT INTO evidence_requests (org_id, assessment_id, title, details, kind, ref, assignee_user_id, due_date, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING RETURNING id`,
          [b.orgId, b.assessmentId || null, i.title, i.details, i.kind || null, i.ref || null, b.assigneeUserId || null, b.dueDate || null, req.user.id]);
        if (rows[0]) { ids.push(rows[0].id); await log(c, rows[0].id, req, "requested"); }
      }
      return ids;
    });
    if (ids.length) await audit(pool, req, "evidence_requested", { orgId: b.orgId, detail: { count: ids.length } });
    res.status(201).json({ created: ids.length, skipped: b.items.length - ids.length, ids });
  });

  r.patch("/evidence-requests/:id", async (req, res) => {
    const body = z.object({ dueDate: date.nullable().optional(), assigneeUserId: uuid.nullable().optional() }).safeParse(req.body);
    if (!body.success) return bad(res, "Invalid request.");
    const q = await load(req, res);
    if (!q) return;
    if (!isManager(req.user)) return denied(res, "Only an administrator or an intellect& consultant can change a request.");
    if (!OPEN.includes(q.status)) return bad(res, "This request is closed.");
    const b = body.data;
    if (!(await assigneeOk(q.org_id, b.assigneeUserId))) return bad(res, "Choose someone from this organisation.");
    await pool.query(
      `UPDATE evidence_requests SET due_date = CASE WHEN $2 THEN $3::date ELSE due_date END,
              assignee_user_id = CASE WHEN $4 THEN $5::uuid ELSE assignee_user_id END, updated_at = now() WHERE id = $1`,
      [q.id, b.dueDate !== undefined, b.dueDate ?? null, b.assigneeUserId !== undefined, b.assigneeUserId ?? null]);
    await audit(pool, req, "evidence_request_updated", { orgId: q.org_id, target: q.id });
    res.json({ request: out((await pool.query(SELECT + " WHERE q.id = $1", [q.id])).rows[0]) });
  });

  // Reminders show in the app; the request page also gives a text to paste into an email.
  r.post("/evidence-requests/remind", async (req, res) => {
    const body = z.object({ orgId: uuid, ids: z.array(uuid).min(1).max(500) }).safeParse(req.body);
    if (!body.success) return bad(res, "Choose the requests to remind about.");
    if (!isManager(req.user)) return denied(res, "Only an administrator or an intellect& consultant can send reminders.");
    if (!(await canAccessOrg(pool, req.user, body.data.orgId))) return denied(res, "You do not have access to this organisation.");
    const n = await tx(pool, async (c) => {
      const { rows } = await c.query("UPDATE evidence_requests SET reminded_at = now() WHERE id = ANY($1) AND org_id = $2 AND status = 'requested' RETURNING id", [body.data.ids, body.data.orgId]);
      for (const x of rows) await log(c, x.id, req, "reminded");
      return rows.length;
    });
    if (n) await audit(pool, req, "evidence_reminder", { orgId: body.data.orgId, detail: { count: n } });
    res.json({ reminded: n });
  });

  /* One step in a request's life. The row is locked, so two people cannot act on the same state. */
  function step(name, { from, staff, manager, schema, run }) {
    r.post(`/evidence-requests/:id/${name}`, async (req, res) => {
      const body = (schema || z.object({ note })).safeParse(req.body || {});
      if (!body.success) return bad(res, "Check what you entered.");
      const q = await load(req, res);
      if (!q) return;
      if (staff && !isStaff(req.user)) return denied(res, "Only an intellect& consultant can review evidence.");
      if (manager && !isManager(req.user)) return denied(res, "Only an administrator or an intellect& consultant can do this.");
      const problem = await tx(pool, async (c) => {
        await c.query("SELECT 1 FROM evidence_requests WHERE id = $1 FOR UPDATE", [q.id]);
        const now = (await c.query(SELECT + " WHERE q.id = $1", [q.id])).rows[0];
        if (!now || !from.includes(now.status)) return "This request has moved on. Reload the page.";
        const p = await run(c, now, body.data, req);
        if (!p) await log(c, q.id, req, name, body.data.note);
        return p;
      });
      if (problem) return res.status(409).json({ error: "conflict", message: problem });
      await audit(pool, req, "evidence_request_" + name, { orgId: q.org_id, target: q.id });
      res.json({ request: out((await pool.query(SELECT + " WHERE q.id = $1", [q.id])).rows[0]) });
    });
  }
  const set = (c, q, status, extra = "") => c.query(`UPDATE evidence_requests SET status = $2, updated_at = now()${extra} WHERE id = $1`, [q.id, status]).then(() => null);

  step("submit", { from: OPEN, run: (c, q, b) => (q.files.some((f) => f.isNew) || b.note ? set(c, q, "submitted") : "Attach a file, or write a note saying why there is none.") });
  step("return", { from: ["submitted"], staff: true, schema: z.object({ note: z.string().trim().min(3).max(2000) }), run: (c, q) => set(c, q, "requested", ", returned_at = now()") });
  step("cancel", { from: OPEN, manager: true, run: (c, q) => set(c, q, "cancelled") });
  step("accept", {
    from: ["submitted"], staff: true,
    schema: z.object({ note, fileIds: z.array(uuid).min(1).max(50), expiresOn: date.nullable() }),
    run: async (c, q, b) => {
      if (!b.fileIds.every((id) => q.files.some((f) => f.id === id))) return "Choose from the files sent for this request.";
      if (b.expiresOn && b.expiresOn < today()) return "The expiry date has already passed.";
      await c.query("UPDATE evidence_files SET expires_on = $2 WHERE id = ANY($1)", [b.fileIds, b.expiresOn]);
      if (q.kind) for (const id of b.fileIds) await c.query("INSERT INTO evidence_links (evidence_id, kind, ref) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [id, q.kind, q.ref]);
      return set(c, q, "accepted");
    },
  });
  return r;
}
