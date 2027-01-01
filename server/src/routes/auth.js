import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { newSecret, otpauth, recoveryCodes, verify as verifyTotp } from "../totp.js";
import {
  COOKIE, STAFF, audit, hashPassword, parseCookies, passwordProblem, rateLimit, requireUser, sessionCookie, sha256, verifyPassword,
} from "../security.js";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = "scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(64).toString("base64");

export function publicUser(u) {
  return {
    id: u.id, email: u.email, name: u.name, role: u.role, mustChangePassword: u.must_change_password && u.method !== "sso", mfa: !!u.mfa_enabled_at, canApprove: !!u.can_approve,
    org: u.org_id ? { id: u.org_id, name: u.org_name, dataRegion: u.data_region, aiEnabled: u.ai_enabled } : null,
  };
}

export function authRoutes(pool, cfg, { oidc, box } = {}) {
  const r = Router();
  const loginLimiter = rateLimit(pool, { windowMs: 15 * 60 * 1000, max: 40, key: (req) => "login:" + req.ip });
  // Counted apart: a whole office can share one address, and each sign-in takes several requests.
  const stepLimiter = rateLimit(pool, { windowMs: 15 * 60 * 1000, max: 60, key: (req) => "step:" + req.ip });
  const ssoLimiter = rateLimit(pool, { windowMs: 15 * 60 * 1000, max: 200, key: (req) => "sso:" + req.ip });

  async function openSession(req, res, u, method) {
    const token = crypto.randomBytes(32).toString("base64url");
    const expires = new Date(Date.now() + cfg.sessionHours * 3600 * 1000);
    await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at, ip, user_agent, method) VALUES ($1,$2,$3,$4,$5,$6)", [
      sha256(token), u.id, expires, req.ip, String(req.get("user-agent") || "").slice(0, 300), method,
    ]);
    await pool.query("UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = now() WHERE id = $1", [u.id]);
    req.user = u;
    await audit(pool, req, "login", { orgId: u.org_id, target: u.id, detail: { method } });
    res.append("Set-Cookie", sessionCookie(token, cfg, cfg.sessionHours * 3600));
  }
  async function countFailure(req, u) {
    const { rows } = await pool.query(
      `UPDATE users SET failed_logins = CASE WHEN failed_logins + 1 >= $2 THEN 0 ELSE failed_logins + 1 END,
              locked_until = CASE WHEN failed_logins + 1 >= $2 THEN now() + make_interval(mins => $3) ELSE locked_until END WHERE id = $1 RETURNING locked_until > now() AS locked`,
      [u.id, MAX_FAILS, LOCK_MINUTES]);
    await audit(pool, { ip: req.ip, user: null }, "login_failed", { orgId: u.org_id, target: u.id });
    return !!rows[0]?.locked;
  }

  r.get("/options", (_req, res) => res.json({ sso: oidc ? cfg.oidc.label : null, ssoOnly: !!(oidc && cfg.oidc.only) }));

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
      await countFailure(req, u);
      return fail();
    }
    if (oidc && cfg.oidc.only && u.role !== "platform_admin") return res.status(403).json({ error: "sso_only", message: "Your organisation signs in with single sign-on. Use that button instead." });
    if (u.mfa_enabled_at) {
      const ticket = crypto.randomBytes(32).toString("base64url");
      await pool.query("INSERT INTO login_tickets (token_hash, user_id, expires_at) VALUES ($1,$2, now() + interval '5 minutes')", [sha256(ticket), u.id]);
      return res.json({ ok: true, mfaRequired: true, ticket });
    }
    await openSession(req, res, u, "password");
    res.json({ ok: true, mustChangePassword: u.must_change_password });
  });

  // Second step: an authenticator code or a recovery code, for the ticket issued after the password.
  r.post("/mfa", stepLimiter, async (req, res) => {
    const body = z.object({ ticket: z.string().max(100), code: z.string().trim().min(6).max(40) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Enter the 6-digit code." });
    const again = () => res.status(401).json({ error: "ticket_expired", message: "Sign in again with your password." });
    const { rows } = await pool.query(
      `UPDATE login_tickets t SET tries = tries + 1 FROM users u WHERE t.token_hash = $1 AND t.expires_at > now() AND t.tries < 5 AND u.id = t.user_id AND NOT u.disabled
         AND (u.locked_until IS NULL OR u.locked_until < now()) RETURNING u.*`, [sha256(body.data.ticket)]);
    const u = rows[0];
    if (!u || !u.mfa_secret) return again();
    if (!(await useSecondFactor(u, body.data.code))) {
      await countFailure(req, u);
      return res.status(401).json({ error: "invalid_code", message: "That code is not correct. Wait for a new one and try again." });
    }
    const { rowCount } = await pool.query("DELETE FROM login_tickets WHERE token_hash = $1", [sha256(body.data.ticket)]);
    if (!rowCount) return again();
    await openSession(req, res, u, "password+code");
    res.json({ ok: true, mustChangePassword: u.must_change_password });
  });

  // True when the code is valid. Each code and recovery code works once.
  async function useSecondFactor(u, given) {
    const step = verifyTotp(box.open(u.mfa_secret), given, Number(u.mfa_last_step));
    if (step) return (await pool.query("UPDATE users SET mfa_last_step = $2 WHERE id = $1 AND mfa_last_step < $2", [u.id, step])).rowCount === 1;
    const h = sha256(given.toLowerCase().replace(/[^a-z0-9]/g, ""));
    return (await pool.query("UPDATE users SET mfa_recovery = array_remove(mfa_recovery, $2) WHERE id = $1 AND $2 = ANY(mfa_recovery)", [u.id, h])).rowCount === 1;
  }
  const confirmPassword = async (req, pw) => verifyPassword(String(pw || "").slice(0, 200), (await pool.query("SELECT password_hash FROM users WHERE id = $1", [req.user.id])).rows[0].password_hash);
  const mfaLimiter = rateLimit(pool, { windowMs: 15 * 60 * 1000, max: 20, key: (req) => "mfa:" + req.user.id });

  r.post("/mfa/setup", requireUser, mfaLimiter, async (req, res) => {
    if (!box) return res.status(503).json({ error: "mfa_unavailable", message: "Two-step sign-in is not set up on this deployment." });
    if (req.user.mfa_enabled_at) return res.status(400).json({ error: "mfa_on", message: "Two-step sign-in is already on." });
    if (!(await confirmPassword(req, req.body?.password))) return res.status(400).json({ error: "wrong_password", message: "Your password is not correct." });
    const secret = newSecret();
    await pool.query("UPDATE users SET mfa_secret = $2, mfa_last_step = 0 WHERE id = $1 AND mfa_enabled_at IS NULL", [req.user.id, box.seal(secret)]);
    res.json({ secret, uri: otpauth(secret, req.user.email) });
  });

  r.post("/mfa/enable", requireUser, mfaLimiter, async (req, res) => {
    const u = (await pool.query("SELECT * FROM users WHERE id = $1", [req.user.id])).rows[0];
    if (!box || !u.mfa_secret || u.mfa_enabled_at) return res.status(400).json({ error: "invalid", message: "Start the set-up again." });
    const step = verifyTotp(box.open(u.mfa_secret), String(req.body?.code || ""), 0);
    if (!step) return res.status(400).json({ error: "invalid_code", message: "That code is not correct. Check the time on your phone and try the next code." });
    const codes = recoveryCodes();
    await pool.query("UPDATE users SET mfa_enabled_at = now(), mfa_last_step = $2, mfa_recovery = $3 WHERE id = $1", [u.id, step, codes.map((c) => sha256(c.replace(/-/g, "")))]);
    await pool.query("DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2", [u.id, req.user.token_hash]);
    await audit(pool, req, "mfa_enabled", { orgId: u.org_id, target: u.id });
    res.json({ ok: true, recoveryCodes: codes });
  });

  r.post("/mfa/disable", requireUser, mfaLimiter, async (req, res) => {
    if (cfg.mfaRequired === "all" || (cfg.mfaRequired === "staff" && STAFF.includes(req.user.role)))
      return res.status(400).json({ error: "mfa_required", message: "Your role must use two-step sign-in." });
    const u = (await pool.query("SELECT * FROM users WHERE id = $1", [req.user.id])).rows[0];
    if (!u.mfa_enabled_at) return res.json({ ok: true });
    if (!(await confirmPassword(req, req.body?.password)) || !(await useSecondFactor(u, String(req.body?.code || ""))))
      return res.status(400).json({ error: "invalid_code", message: "Your password or code is not correct." });
    await pool.query("UPDATE users SET mfa_enabled_at = NULL, mfa_secret = NULL, mfa_recovery = '{}' WHERE id = $1", [u.id]);
    await audit(pool, req, "mfa_disabled", { orgId: u.org_id, target: u.id });
    res.json({ ok: true });
  });

  /* ---------- Single sign-on ---------- */
  const SSO_COOKIE = "dpw_sso";
  const ssoCookie = (v, age) => [`${SSO_COOKIE}=${v}`, "Path=/api/auth/sso", "HttpOnly", "SameSite=Lax", cfg.cookieSecure ? "Secure" : "", `Max-Age=${age}`].filter(Boolean).join("; ");
  const safeNext = (n) => (typeof n === "string" && /^\/(?![\/\\])[\w\-./?=&#%]*$/.test(n) ? n.slice(0, 500) : "/");
  // The session cookie is SameSite=Strict, so the browser must leave the provider's redirect chain before it is sent.
  const bounce = (res, to) => res.set("Cache-Control", "no-store").type("html").send(`<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${to.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"><title>Signing in</title>`);

  r.get("/sso/start", ssoLimiter, async (req, res) => {
    if (!oidc) return res.status(404).json({ error: "not_found", message: "Single sign-on is not set up." });
    try {
      const s = await oidc.start();
      await pool.query("INSERT INTO sso_states (state_hash, nonce, verifier, next, expires_at) VALUES ($1,$2,$3,$4, now() + interval '10 minutes')", [sha256(s.state), s.nonce, s.verifier, safeNext(req.query.next)]);
      res.append("Set-Cookie", ssoCookie(s.state, 600));
      res.redirect(302, s.url);
    } catch (e) { console.error("SSO start failed:", e.message); bounce(res, "/login.html?sso=unavailable"); }
  });

  r.get("/sso/callback", ssoLimiter, async (req, res) => {
    if (!oidc) return res.status(404).json({ error: "not_found", message: "Single sign-on is not set up." });
    res.append("Set-Cookie", ssoCookie("", 0));
    const state = String(req.query.state || "");
    if (!state || parseCookies(req.headers.cookie)[SSO_COOKIE] !== state) return bounce(res, "/login.html?sso=failed");
    const st = (await pool.query("DELETE FROM sso_states WHERE state_hash = $1 AND expires_at > now() RETURNING *", [sha256(state)])).rows[0];
    if (!st || !req.query.code) return bounce(res, "/login.html?sso=failed");
    let c;
    try { c = await oidc.finish(String(req.query.code), st.nonce, st.verifier); }
    catch (e) { console.error("SSO failed:", e.message); return bounce(res, "/login.html?sso=failed"); }
    // The provider's permanent subject identifies a returning user. The email address links an account once,
    // and only when the provider vouches for it: anyone can type an address into some providers.
    const subject = oidc.issuer + "|" + c.sub;
    let u = (await pool.query("SELECT * FROM users WHERE sso_subject = $1", [subject])).rows[0];
    if (!u && c.email && (c.email_verified === true || cfg.oidc.trustEmail))
      u = (await pool.query("UPDATE users SET sso_subject = $2 WHERE lower(email) = lower($1) AND sso_subject IS NULL AND NOT disabled RETURNING *", [c.email, subject])).rows[0];
    if (!u || u.disabled) { await audit(pool, { ip: req.ip, user: null }, "sso_refused", {}); return bounce(res, "/login.html?sso=no_account"); }
    await openSession(req, res, u, "sso");
    bounce(res, st.next);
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
    res.json({ user: publicUser(req.user), region: cfg.dataRegion, ai: cfg.ai.enabled, evidence: !!cfg.evidenceOn, siteCheck: !!cfg.siteCheck,
      termsVersion: cfg.termsVersion, termsAccepted: !!req.user.terms_ok,
      mfaSetupRequired: !!req.user.mfa_missing, mfaAvailable: !!box });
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
