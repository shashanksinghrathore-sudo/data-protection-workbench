// Assessments: the workbench's assessment document, stored per organisation with
// optimistic concurrency (version) and saved checkpoints.
import { Router } from "express";
import { z } from "zod";
import { tx } from "../db.js";
import { audit, canAccessOrg, requireRole, sha256, visibleOrgIds } from "../security.js";
import "../../../web/access.js";

const ACCESS = globalThis.DPW_ACCESS;

const uuid = z.string().uuid();
const CONFLICT = "Someone else saved this assessment after you opened it. Reload to see their changes.";
const MAX_STATE_BYTES = 8 * 1024 * 1024;
const state = z.record(z.string(), z.unknown()).refine((s) => JSON.stringify(s).length <= MAX_STATE_BYTES, "Assessment is too large.");
const summary = (a) => ({ id: a.id, orgId: a.org_id, orgName: a.org_name, name: a.name, version: a.version, gaps: a.gaps, updatedAt: a.updated_at, createdAt: a.created_at, updatedBy: a.updated_by_email || null });

/* "Compliant" without a file or link needs a consultant's recorded reason (state.evOk). Only intellect& staff may
   record or change one, and the server sets the name and date, so neither can be edited in the browser. */
const reason = z.object({ reason: z.string().trim().min(10).max(1000), on: z.array(z.string().max(220)).max(200) });
const isStaff = (u) => ["platform_admin", "consultant"].includes(u.role);
/* A client account gets the client version: its own answers and the documents released to it. It never receives ratings,
   drafts, self-reviews or the number of gaps, and what it sends cannot change them. */
const seen = (u, state) => (isStaff(u) ? state : ACCESS.clientView(state));
const forUser = (u, s) => (isStaff(u) ? s : { ...s, gaps: null });
function seal(user, given, prev) {
  prev = prev && typeof prev === "object" ? prev : {};
  if (!isStaff(user)) return { state: ACCESS.mergeClient(given, prev), recorded: [], log: [] };
  const a = sealReasons(user, given, prev.evOk);
  const w = ACCESS.sealWork(a.state.wp, prev.wp, { name: user.name || user.email, canApprove: !!user.can_approve, today: new Date().toISOString().slice(0, 10), sha: sha256 });
  return { state: { ...a.state, wp: w.list }, recorded: a.recorded, log: w.log };
}
const reply = (user, state) => (isStaff(user) ? { evOk: state.evOk, wp: state.wp.map((w) => ({ id: w.id, legal: w.legal, rel: w.rel })) } : {});
// The 2020 payment regulations were replaced, so the browser moves their reasons to the matching articles (web/modules.js). A moved reason keeps its author and date.
const MOVED = { "req:SAMA-PSP|Art. 37(2)": ["req:SAMA-PSP|11.6-a", "req:SAMA-PSP|11.6-b"], "req:SAMA-PSP|Art. 37(3)": ["req:SAMA-PSP|11.6-c"] };
function sealReasons(user, next, prev) {
  prev = prev && typeof prev === "object" ? prev : {};
  const given = next.evOk && typeof next.evOk === "object" ? next.evOk : {};
  if (!isStaff(user)) return { state: { ...next, evOk: prev }, recorded: [] };
  const evOk = {}, recorded = [];
  for (const [k, v] of Object.entries(given).slice(0, 2000)) {
    const p = reason.safeParse(v);
    if (!p.success || k.length > 220 || k === "__proto__") continue;
    const old = Object.hasOwn(prev, k) ? prev[k] : null;
    if (old && old.reason === p.data.reason && JSON.stringify(old.on) === JSON.stringify(p.data.on)) { evOk[k] = old; continue; }
    const from = (MOVED[k] || []).map((x) => (Object.hasOwn(prev, x) && !Object.hasOwn(given, x) ? prev[x] : null)).find((o) => o && o.reason === p.data.reason);
    if (from) { evOk[k] = { ...p.data, by: from.by, at: from.at }; continue; }
    evOk[k] = { ...p.data, by: user.name || user.email, at: new Date().toISOString().slice(0, 10) };
    recorded.push(k);
  }
  return { state: { ...next, evOk }, recorded };
}

export function assessmentRoutes(pool) {
  const r = Router();

  // Loads the assessment and checks access; responds 404 for both missing and forbidden.
  async function load(req, res, withState = true) {
    const id = uuid.safeParse(req.params.id);
    if (!id.success) { res.status(404).json({ error: "not_found", message: "No such assessment." }); return null; }
    const { rows } = await pool.query(
      `SELECT a.id, a.org_id, a.name, a.version, a.gaps, a.updated_at, a.created_at ${withState ? ", a.state" : ""}, o.name AS org_name, o.data_region
         FROM assessments a JOIN organisations o ON o.id = a.org_id WHERE a.id = $1 AND NOT a.archived`, [id.data]);
    const a = rows[0];
    if (!a || !(await canAccessOrg(pool, req.user, a.org_id))) { res.status(404).json({ error: "not_found", message: "No such assessment." }); return null; }
    return a;
  }

  r.get("/", async (req, res) => {
    const ids = await visibleOrgIds(pool, req.user);
    const org = req.query.org ? uuid.safeParse(req.query.org) : null;
    if (org && !org.success) return res.status(400).json({ error: "invalid", message: "Invalid organisation." });
    const filter = org ? [org.data].filter((o) => ids === null || ids.includes(o)) : ids;
    const { rows } = await pool.query(
      `SELECT a.id, a.org_id, a.name, a.version, a.gaps, a.updated_at, a.created_at, o.name AS org_name, u.email AS updated_by_email
         FROM assessments a JOIN organisations o ON o.id = a.org_id LEFT JOIN users u ON u.id = a.updated_by
        WHERE NOT a.archived AND ($1::uuid[] IS NULL OR a.org_id = ANY($1))
        ORDER BY a.updated_at DESC LIMIT 500`, [filter]);
    res.json({ assessments: rows.map((a) => forUser(req.user, summary(a))) });
  });

  r.post("/", async (req, res) => {
    const body = z.object({ orgId: uuid.optional(), name: z.string().trim().min(1).max(200), state, gaps: z.number().int().min(0).max(100000).default(0) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: body.error.issues[0]?.message || "Invalid assessment." });
    const orgId = body.data.orgId || req.user.org_id;
    if (!(await canAccessOrg(pool, req.user, orgId))) return res.status(403).json({ error: "forbidden", message: "Choose an organisation you have access to." });
    const sealed = seal(req.user, body.data.state, null);
    const { rows } = await pool.query(
      `INSERT INTO assessments (org_id, name, state, gaps, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$5)
       RETURNING id, org_id, name, version, gaps, updated_at, created_at`, [orgId, body.data.name, sealed.state, isStaff(req.user) ? body.data.gaps : 0, req.user.id]);
    await audit(pool, req, "assessment_created", { orgId, target: rows[0].id });
    if (sealed.recorded.length) await audit(pool, req, "rating_accepted_without_file", { orgId, target: rows[0].id, detail: { refs: sealed.recorded.slice(0, 50) } });
    for (const [ev, ref] of sealed.log) await audit(pool, req, ev, { orgId, target: rows[0].id, detail: { ref } });
    res.status(201).json({ assessment: { ...forUser(req.user, summary(rows[0])), ...reply(req.user, sealed.state) } });
  });

  r.get("/:id", async (req, res) => {
    const a = await load(req, res);
    if (a) res.json({ assessment: { ...forUser(req.user, summary(a)), state: seen(req.user, a.state) } });
  });

  // Autosave. The client sends the version it last loaded; a mismatch means someone else saved first.
  r.put("/:id", async (req, res) => {
    const body = z.object({ version: z.number().int().min(1), name: z.string().trim().min(1).max(200).optional(), state, gaps: z.number().int().min(0).max(100000).optional() }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: body.error.issues[0]?.message || "Invalid assessment." });
    const a = await load(req, res, false);
    if (!a) return;
    // If another save lands after this read, the version check below refuses the update.
    const prev = (await pool.query("SELECT state FROM assessments WHERE id = $1 AND version = $2", [a.id, body.data.version])).rows[0];
    if (!prev) return res.status(409).json({ error: "conflict", message: CONFLICT, version: a.version });
    const sealed = seal(req.user, body.data.state, prev.state);
    if (JSON.stringify(sealed.state).length > MAX_STATE_BYTES) return res.status(400).json({ error: "invalid", message: "Assessment is too large." });
    const { rows } = await pool.query(
      `UPDATE assessments SET state = $3, name = COALESCE($4, name), gaps = COALESCE($5, gaps), version = version + 1, updated_by = $6, updated_at = now()
        WHERE id = $1 AND version = $2 RETURNING id, org_id, name, version, gaps, updated_at, created_at`,
      [a.id, body.data.version, sealed.state, body.data.name ?? null, isStaff(req.user) ? body.data.gaps ?? null : null, req.user.id]);
    if (!rows[0]) return res.status(409).json({ error: "conflict", message: CONFLICT, version: a.version });
    if (sealed.recorded.length) await audit(pool, req, "rating_accepted_without_file", { orgId: a.org_id, target: a.id, detail: { refs: sealed.recorded.slice(0, 50) } });
    for (const [ev, ref] of sealed.log) await audit(pool, req, ev, { orgId: a.org_id, target: a.id, detail: { ref } });
    res.json({ assessment: { ...forUser(req.user, summary({ ...rows[0], org_name: a.org_name })), ...reply(req.user, sealed.state) } });
  });

  r.delete("/:id", requireRole("platform_admin", "consultant", "client_admin"), async (req, res) => {
    const a = await load(req, res, false);
    if (!a) return;
    await pool.query("UPDATE assessments SET archived = true, updated_by = $2, updated_at = now() WHERE id = $1", [a.id, req.user.id]);
    await audit(pool, req, "assessment_archived", { orgId: a.org_id, target: a.id });
    res.json({ ok: true });
  });

  /* ---------- Checkpoints ("Save" in the workbench) ---------- */
  r.post("/:id/checkpoints", async (req, res) => {
    const body = z.object({ label: z.string().trim().max(200).default("") }).safeParse(req.body || {});
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Invalid label." });
    const a = await load(req, res);
    if (!a) return;
    const cp = await tx(pool, async (c) => (await c.query(
      `INSERT INTO assessment_checkpoints (assessment_id, version, label, state, gaps, saved_by) VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING id, version, label, gaps, saved_at`, [a.id, a.version, body.data.label, a.state, a.gaps, req.user.id])).rows[0]);
    await audit(pool, req, "checkpoint_saved", { orgId: a.org_id, target: a.id, detail: { checkpoint: cp.id } });
    res.status(201).json({ checkpoint: forUser(req.user, cp) });
  });

  r.get("/:id/checkpoints", async (req, res) => {
    const a = await load(req, res, false);
    if (!a) return;
    const { rows } = await pool.query(
      `SELECT c.id, c.version, c.label, c.gaps, c.saved_at, u.email AS saved_by FROM assessment_checkpoints c
         LEFT JOIN users u ON u.id = c.saved_by WHERE c.assessment_id = $1 ORDER BY c.saved_at DESC LIMIT 200`, [a.id]);
    res.json({ checkpoints: rows.map((c) => forUser(req.user, c)) });
  });

  r.get("/:id/checkpoints/:cp", async (req, res) => {
    const a = await load(req, res, false);
    if (!a) return;
    const cp = z.coerce.number().int().positive().safeParse(req.params.cp);
    if (!cp.success) return res.status(404).json({ error: "not_found", message: "No such checkpoint." });
    const { rows } = await pool.query("SELECT id, version, label, gaps, saved_at, state FROM assessment_checkpoints WHERE id = $1 AND assessment_id = $2", [cp.data, a.id]);
    if (!rows[0]) return res.status(404).json({ error: "not_found", message: "No such checkpoint." });
    res.json({ checkpoint: { ...forUser(req.user, rows[0]), state: seen(req.user, rows[0].state) } });
  });

  return r;
}
