// Organisations, users and consultant assignments.
import { Router } from "express";
import { z } from "zod";
import { tx } from "../db.js";
import { STAFF, audit, canAccessOrg, hashPassword, requireRole, tempPassword, visibleOrgIds } from "../security.js";

const uuid = z.string().uuid();
const ROLES = ["platform_admin", "consultant", "client_admin", "client_user"];

// Which roles each role may create or change.
const MANAGES = {
  platform_admin: ROLES,
  consultant: ["client_admin", "client_user"],
  client_admin: ["client_admin", "client_user"],
  client_user: [],
};

const userCols = "u.id, u.org_id, u.email, u.name, u.role, u.disabled, u.must_change_password, u.last_login_at, u.created_at, u.mfa_enabled_at, u.can_approve";

export function adminRoutes(pool, cfg) {
  const r = Router();

  /* ---------- Organisations ---------- */
  r.get("/orgs", async (req, res) => {
    const ids = await visibleOrgIds(pool, req.user);
    const { rows } = ids === null
      ? await pool.query("SELECT * FROM organisations ORDER BY name")
      : await pool.query("SELECT * FROM organisations WHERE id = ANY($1) ORDER BY name", [ids]);
    res.json({ orgs: rows.map((o) => ({ id: o.id, name: o.name, dataRegion: o.data_region, aiEnabled: o.ai_enabled, aiAuthorisation: o.ai_authorisation, aiAuthorisedAt: o.ai_authorised_at, createdAt: o.created_at })) });
  });

  r.post("/orgs", requireRole("platform_admin"), async (req, res) => {
    const body = z.object({ name: z.string().trim().min(1).max(200), dataRegion: z.string().regex(/^[A-Za-z]{2}$/), aiEnabled: z.boolean().optional() }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Give the organisation a name and a two-letter data region." });
    const region = body.data.dataRegion.toUpperCase();
    // Data residency: this deployment only stores data for its own region.
    if (region !== cfg.dataRegion)
      return res.status(400).json({ error: "wrong_region", message: `This deployment holds data for ${cfg.dataRegion} only. Create the organisation on the ${region} deployment.` });
    const { rows } = await pool.query("INSERT INTO organisations (name, data_region, ai_enabled) VALUES ($1,$2,$3) RETURNING *", [body.data.name, region, !!body.data.aiEnabled]);
    await audit(pool, req, "org_created", { orgId: rows[0].id, target: rows[0].id, detail: { name: body.data.name } });
    res.status(201).json({ org: { id: rows[0].id, name: rows[0].name, dataRegion: rows[0].data_region, aiEnabled: rows[0].ai_enabled } });
  });

  r.patch("/orgs/:id", requireRole("platform_admin"), async (req, res) => {
    const id = uuid.safeParse(req.params.id);
    const body = z.object({ name: z.string().trim().min(1).max(200).optional(), aiEnabled: z.boolean().optional(), aiAuthorisation: z.string().trim().max(500).optional() }).safeParse(req.body);
    if (!id.success || !body.success) return res.status(400).json({ error: "invalid", message: "Invalid request." });
    // AI reading sends document text to the model provider, outside the deployment: it needs the
    // client's written authorisation, recorded here (a reference to the signed letter or contract clause).
    const auth = body.data.aiEnabled ? (body.data.aiAuthorisation || "") : null;
    if (body.data.aiEnabled && auth.length < 3)
      return res.status(400).json({ error: "authorisation_required", message: "Record the client's written authorisation (for example the reference of the signed letter) before allowing AI reading." });
    const { rows } = await pool.query(
      `UPDATE organisations SET name = COALESCE($2, name), ai_enabled = COALESCE($3, ai_enabled),
              ai_authorisation = CASE WHEN $3 IS TRUE THEN $4 WHEN $3 IS FALSE THEN '' ELSE ai_authorisation END,
              ai_authorised_at = CASE WHEN $3 IS TRUE THEN now() WHEN $3 IS FALSE THEN NULL ELSE ai_authorised_at END,
              ai_authorised_by = CASE WHEN $3 IS TRUE THEN $5::uuid WHEN $3 IS FALSE THEN NULL ELSE ai_authorised_by END
        WHERE id = $1 RETURNING *`,
      [id.data, body.data.name ?? null, body.data.aiEnabled ?? null, auth, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "not_found", message: "No such organisation." });
    await audit(pool, req, "org_updated", { orgId: id.data, target: id.data, detail: body.data });
    res.json({ org: { id: rows[0].id, name: rows[0].name, dataRegion: rows[0].data_region, aiEnabled: rows[0].ai_enabled } });
  });

  r.put("/orgs/:id/consultants/:userId", requireRole("platform_admin"), async (req, res) => {
    const id = uuid.safeParse(req.params.id), uid = uuid.safeParse(req.params.userId);
    if (!id.success || !uid.success) return res.status(400).json({ error: "invalid", message: "Invalid request." });
    const { rows } = await pool.query("SELECT role FROM users WHERE id = $1", [uid.data]);
    if (rows[0]?.role !== "consultant") return res.status(400).json({ error: "invalid", message: "Only consultants are assigned to organisations." });
    await pool.query("INSERT INTO consultant_access (user_id, org_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [uid.data, id.data]);
    await audit(pool, req, "consultant_assigned", { orgId: id.data, target: uid.data });
    res.json({ ok: true });
  });

  r.delete("/orgs/:id/consultants/:userId", requireRole("platform_admin"), async (req, res) => {
    const id = uuid.safeParse(req.params.id), uid = uuid.safeParse(req.params.userId);
    if (!id.success || !uid.success) return res.status(400).json({ error: "invalid", message: "Invalid request." });
    await pool.query("DELETE FROM consultant_access WHERE user_id = $1 AND org_id = $2", [uid.data, id.data]);
    await audit(pool, req, "consultant_unassigned", { orgId: id.data, target: uid.data });
    res.json({ ok: true });
  });

  /* ---------- Users ---------- */
  r.get("/users", requireRole("platform_admin", "consultant", "client_admin"), async (req, res) => {
    const ids = await visibleOrgIds(pool, req.user);
    const { rows } = ids === null
      ? await pool.query(`SELECT ${userCols}, COALESCE(array_agg(ca.org_id) FILTER (WHERE ca.org_id IS NOT NULL), '{}') AS assigned
                            FROM users u LEFT JOIN consultant_access ca ON ca.user_id = u.id GROUP BY u.id ORDER BY u.email`)
      : await pool.query(`SELECT ${userCols}, '{}'::uuid[] AS assigned FROM users u WHERE u.org_id = ANY($1) ORDER BY u.email`, [ids]);
    res.json({ users: rows.map(outUser) });
  });

  r.post("/users", requireRole("platform_admin", "consultant", "client_admin"), async (req, res) => {
    const body = z.object({
      email: z.string().trim().email().max(320), name: z.string().trim().max(200).default(""),
      role: z.enum(ROLES), orgId: uuid.nullable().optional(),
    }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Give a valid email and role." });
    const b = body.data;
    if (!MANAGES[req.user.role].includes(b.role)) return res.status(403).json({ error: "forbidden", message: "You cannot create that kind of account." });
    const orgId = STAFF.includes(b.role) ? null : (req.user.role === "client_admin" ? req.user.org_id : b.orgId);
    if (!STAFF.includes(b.role) && !(await canAccessOrg(pool, req.user, orgId)))
      return res.status(403).json({ error: "forbidden", message: "Choose an organisation you have access to." });
    const pw = tempPassword();
    try {
      const { rows } = await pool.query(
        `INSERT INTO users (org_id, email, name, role, password_hash) VALUES ($1,$2,$3,$4,$5)
         RETURNING id, org_id, email, name, role, disabled, must_change_password, last_login_at, created_at`,
        [orgId, b.email, b.name, b.role, await hashPassword(pw)]
      );
      await audit(pool, req, "user_created", { orgId, target: rows[0].id, detail: { role: b.role } });
      // The temporary password is returned once; give it to the person through a separate channel.
      res.status(201).json({ user: outUser({ ...rows[0], assigned: [] }), temporaryPassword: pw });
    } catch (e) {
      if (e.code === "23505") return res.status(409).json({ error: "exists", message: "An account with that email already exists." });
      throw e;
    }
  });

  r.patch("/users/:id", requireRole("platform_admin", "consultant", "client_admin"), async (req, res) => {
    const id = uuid.safeParse(req.params.id);
    const body = z.object({ name: z.string().trim().max(200).optional(), disabled: z.boolean().optional(), role: z.enum(ROLES).optional(), resetPassword: z.boolean().optional(), resetMfa: z.boolean().optional(), canApprove: z.boolean().optional() }).safeParse(req.body);
    if (!id.success || !body.success) return res.status(400).json({ error: "invalid", message: "Invalid request." });
    const { rows } = await pool.query("SELECT * FROM users WHERE id = $1", [id.data]);
    const t = rows[0];
    const may = t && MANAGES[req.user.role].includes(t.role) && (STAFF.includes(t.role) || (await canAccessOrg(pool, req.user, t.org_id)));
    if (!may) return res.status(404).json({ error: "not_found", message: "No such user." });
    if (t.id === req.user.id && (body.data.disabled || body.data.role)) return res.status(400).json({ error: "invalid", message: "You cannot disable or change the role of your own account." });
    const b = body.data;
    if (b.role && (!MANAGES[req.user.role].includes(b.role) || STAFF.includes(b.role) !== STAFF.includes(t.role)))
      return res.status(400).json({ error: "invalid", message: "That role change is not allowed." });
    if (b.canApprove !== undefined && (req.user.role !== "platform_admin" || !STAFF.includes(t.role)))
      return res.status(403).json({ error: "forbidden", message: "Only a platform admin can name reviewers, and only intellect& staff can be reviewers." });
    const pw = b.resetPassword ? tempPassword() : null;
    const out = await tx(pool, async (c) => {
      const u = (await c.query(
        `UPDATE users SET name = COALESCE($2, name), disabled = COALESCE($3, disabled), role = COALESCE($4, role),
                password_hash = COALESCE($5, password_hash), must_change_password = must_change_password OR $6,
                failed_logins = CASE WHEN $6 THEN 0 ELSE failed_logins END, locked_until = CASE WHEN $6 THEN NULL ELSE locked_until END,
                can_approve = COALESCE($7, can_approve),
                mfa_enabled_at = CASE WHEN $8 THEN NULL ELSE mfa_enabled_at END, mfa_secret = CASE WHEN $8 THEN NULL ELSE mfa_secret END, mfa_recovery = CASE WHEN $8 THEN '{}' ELSE mfa_recovery END
          WHERE id = $1 RETURNING id, org_id, email, name, role, disabled, must_change_password, last_login_at, created_at, mfa_enabled_at, can_approve`,
        [t.id, b.name ?? null, b.disabled ?? null, b.role ?? null, pw ? await hashPassword(pw) : null, !!pw, b.canApprove ?? null, !!b.resetMfa]
      )).rows[0];
      if (b.disabled || pw || b.resetMfa) await c.query("DELETE FROM sessions WHERE user_id = $1", [t.id]);
      return u;
    });
    await audit(pool, req, "user_updated", { orgId: t.org_id, target: t.id, detail: { ...b, resetPassword: !!pw } });
    res.json({ user: outUser({ ...out, assigned: [] }), ...(pw ? { temporaryPassword: pw } : {}) });
  });

  /* ---------- Audit trail ---------- */
  r.get("/audit", requireRole("platform_admin", "consultant", "client_admin"), async (req, res) => {
    const org = req.query.org ? uuid.safeParse(req.query.org) : null;
    if (org && !org.success) return res.status(400).json({ error: "invalid", message: "Invalid organisation." });
    if (org) {
      if (!(await canAccessOrg(pool, req.user, org.data))) return res.status(403).json({ error: "forbidden", message: "You do not have access to this." });
    } else if (req.user.role !== "platform_admin") {
      return res.status(400).json({ error: "invalid", message: "Choose an organisation." });
    }
    const { rows } = await pool.query(
      `SELECT a.at, a.action, a.target, a.detail, a.ip, a.org_id, u.email
         FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
        WHERE ($1::uuid IS NULL OR a.org_id = $1) ORDER BY a.at DESC LIMIT 500`,
      [org ? org.data : null]
    );
    res.json({ entries: rows });
  });

  return r;
}

function outUser(u) {
  return { id: u.id, orgId: u.org_id, email: u.email, name: u.name, role: u.role, disabled: u.disabled, mustChangePassword: u.must_change_password, lastLoginAt: u.last_login_at, createdAt: u.created_at, assignedOrgs: u.assigned || [], mfa: !!u.mfa_enabled_at, canApprove: !!u.can_approve };
}
