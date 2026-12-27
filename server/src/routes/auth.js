import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import {
  COOKIE, audit, hashPassword, passwordProblem, rateLimit, requireUser, sessionCookie, sha256, verifyPassword,
} from "../security.js";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = "scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(64).toString("base64");

export function publicUser(u) {
  return {
    id: u.id, email: u.email, name: u.name, role: u.role, mustChangePassword: u.must_change_password,
    org: u.org_id ? { id: u.org_id, name: u.org_name, dataRegion: u.data_region, aiEnabled: u.ai_enabled } : null,
  };
}

export function authRoutes(pool, cfg) {
  const r = Router();
  const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, key: (req) => "login:" + req.ip });

  r.post("/login", loginLimiter, async (req, res) => {
    const body = z.object({ email: z.string().email().max(320), password: z.string().min(1).max(200) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Enter your email and password." });
    const { email, password } = body.data;
    const { rows } = await pool.query("SELECT * FROM users WHERE lower(email) = lower($1)", [email]);
    const u = rows[0];
    const ok = await verifyPassword(password, u ? u.password_hash : DUMMY_HASH);
    const fail = (msg) => res.status(401).json({ error: "invalid_login", message: msg || "That email and password do not match." });
    if (!u) return fail();
    if (u.disabled) return fail();
    if (u.locked_until && u.locked_until > new Date())
      return fail(`Too many failed attempts. Try again after ${LOCK_MINUTES} minutes.`);
    if (!ok) {
      const n = u.failed_logins + 1;
      await pool.query("UPDATE users SET failed_logins = $2, locked_until = $3 WHERE id = $1", [
        u.id, n >= MAX_FAILS ? 0 : n, n >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000) : null,
      ]);
      await audit(pool, { ip: req.ip, user: null }, "login_failed", { orgId: u.org_id, target: u.id });
      return fail();
    }
    const token = crypto.randomBytes(32).toString("base64url");
    const expires = new Date(Date.now() + cfg.sessionHours * 3600 * 1000);
    await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at, ip, user_agent) VALUES ($1,$2,$3,$4,$5)", [
      sha256(token), u.id, expires, req.ip, String(req.get("user-agent") || "").slice(0, 300),
    ]);
    await pool.query("UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = now() WHERE id = $1", [u.id]);
    req.user = u;
    await audit(pool, req, "login", { orgId: u.org_id, target: u.id });
    res.set("Set-Cookie", sessionCookie(token, cfg, cfg.sessionHours * 3600));
    res.json({ ok: true, mustChangePassword: u.must_change_password });
  });

  r.post("/logout", async (req, res) => {
    if (req.user) {
      await pool.query("DELETE FROM sessions WHERE token_hash = $1", [req.user.token_hash]);
      await audit(pool, req, "logout", { orgId: req.user.org_id });
    }
    res.set("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
    res.json({ ok: true });
  });

  r.get("/me", requireUser, (req, res) => {
    res.json({ user: publicUser(req.user), region: cfg.dataRegion, ai: cfg.ai.enabled, evidence: !!cfg.evidenceOn,
      termsVersion: cfg.termsVersion, termsAccepted: !!req.user.terms_ok });
  });

  // Acceptance of the terms of use and privacy notice, recorded with the version accepted.
  r.post("/terms", requireUser, async (req, res) => {
    const body = z.object({ version: z.string().max(40), accept: z.literal(true) }).safeParse(req.body);
    if (!body.success || body.data.version !== cfg.termsVersion)
      return res.status(400).json({ error: "invalid", message: "Accept the current version of the terms of use and privacy notice." });
    await pool.query("UPDATE users SET terms_version = $2, terms_accepted_at = now() WHERE id = $1", [req.user.id, cfg.termsVersion]);
    await audit(pool, req, "terms_accepted", { orgId: req.user.org_id, target: req.user.id, detail: { version: cfg.termsVersion } });
    res.json({ ok: true });
  });

  r.post("/password", requireUser, async (req, res) => {
    const body = z.object({ current: z.string().max(200), next: z.string().max(200) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Enter your current and new password." });
    const problem = passwordProblem(body.data.next);
    if (problem) return res.status(400).json({ error: "weak_password", message: problem });
    const { rows } = await pool.query("SELECT password_hash FROM users WHERE id = $1", [req.user.id]);
    if (!(await verifyPassword(body.data.current, rows[0].password_hash)))
      return res.status(400).json({ error: "wrong_password", message: "Your current password is not correct." });
    if (body.data.current === body.data.next)
      return res.status(400).json({ error: "same_password", message: "Choose a password you have not used here." });
    await pool.query("UPDATE users SET password_hash = $2, must_change_password = false WHERE id = $1", [req.user.id, await hashPassword(body.data.next)]);
    // Sign out every other session of this user.
    await pool.query("DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2", [req.user.id, req.user.token_hash]);
    await audit(pool, req, "password_changed", { orgId: req.user.org_id, target: req.user.id });
    res.json({ ok: true });
  });

  return r;
}
