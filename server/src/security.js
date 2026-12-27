import crypto from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(crypto.scrypt);
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const COOKIE = "dpw_sid";
export const STAFF = ["platform_admin", "consultant"];

/* ---------- Passwords ---------- */
export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt, 64, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(pw, stored) {
  const [alg, N, r, p, salt, key] = String(stored).split("$");
  if (alg !== "scrypt") return false;
  const want = Buffer.from(key, "base64");
  const got = await scrypt(pw, Buffer.from(salt, "base64"), want.length, { N: +N, r: +r, p: +p, maxmem: SCRYPT.maxmem });
  return crypto.timingSafeEqual(want, got);
}

export function passwordProblem(pw) {
  if (typeof pw !== "string" || pw.length < 12) return "Use at least 12 characters.";
  if (pw.length > 200) return "Use at most 200 characters.";
  if (!/[a-z]/i.test(pw) || !/[0-9]/.test(pw)) return "Use letters and at least one number.";
  return null;
}

// A one-time password shown once to the admin who creates or resets an account.
export function tempPassword() {
  return crypto.randomBytes(12).toString("base64url") + "7";
}

/* ---------- Sessions ---------- */
export const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

export function parseCookies(header = "") {
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function sessionCookie(token, cfg, maxAgeSec) {
  return [
    `${COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    cfg.cookieSecure ? "Secure" : "",
    `Max-Age=${maxAgeSec}`,
  ].filter(Boolean).join("; ");
}

// Loads req.user from the session cookie, or leaves it null.
export function sessionMiddleware(pool, cfg) {
  return async (req, _res, next) => {
    req.user = null;
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (!token) return next();
    try {
      const { rows } = await pool.query(
        `SELECT u.id, u.org_id, u.email, u.name, u.role, u.must_change_password, u.terms_version, s.token_hash,
                o.name AS org_name, o.data_region, o.ai_enabled
           FROM sessions s JOIN users u ON u.id = s.user_id
           LEFT JOIN organisations o ON o.id = u.org_id
          WHERE s.token_hash = $1 AND s.expires_at > now() AND NOT u.disabled`,
        [sha256(token)]
      );
      if (rows[0]) {
        req.user = rows[0];
        req.user.terms_ok = !cfg.termsVersion || rows[0].terms_version === cfg.termsVersion;
        pool.query("UPDATE sessions SET last_seen_at = now() WHERE token_hash = $1", [rows[0].token_hash]).catch(() => {});
      }
      next();
    } catch (e) {
      next(e);
    }
  };
}

/* ---------- Request guards ---------- */
// State-changing API calls must carry this header. Browsers cannot add it to a cross-site
// request without a CORS preflight, which this server never grants. Together with
// SameSite=Strict cookies this blocks cross-site request forgery.
export function csrfGuard(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (req.get("X-DPW") !== "1") return res.status(403).json({ error: "csrf", message: "Missing request header." });
  next();
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "unauthenticated", message: "Sign in first." });
  // A user with a temporary password may only change it or sign out.
  if (req.user.must_change_password && !/^\/api\/auth\/(password|logout|me)$/.test(req.originalUrl.split("?")[0]))
    return res.status(403).json({ error: "password_change_required", message: "Choose a new password first." });
  // Until the current terms of use and privacy notice are accepted, only the sign-in routes work.
  if (!req.user.terms_ok && !/^\/api\/auth\/(password|logout|me|terms)$/.test(req.originalUrl.split("?")[0]))
    return res.status(403).json({ error: "terms_required", message: "Accept the terms of use and privacy notice first." });
  next();
}

export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : res.status(403).json({ error: "forbidden", message: "You do not have access to this." });

// Whether the signed-in user may work on an organisation's records.
export async function canAccessOrg(pool, user, orgId) {
  if (!orgId) return false;
  if (user.role === "platform_admin") return true;
  if (user.role === "consultant") {
    const { rowCount } = await pool.query("SELECT 1 FROM consultant_access WHERE user_id = $1 AND org_id = $2", [user.id, orgId]);
    return rowCount > 0;
  }
  return user.org_id === orgId;
}

// Organisation ids the user can see (null means all).
export async function visibleOrgIds(pool, user) {
  if (user.role === "platform_admin") return null;
  if (user.role === "consultant") return (await pool.query("SELECT org_id FROM consultant_access WHERE user_id = $1", [user.id])).rows.map((r) => r.org_id);
  return [user.org_id];
}

/* ---------- Simple in-memory rate limiter (per process) ---------- */
export function rateLimit({ windowMs, max, key }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const k = key(req);
    const now = Date.now();
    const h = hits.get(k) || { n: 0, reset: now + windowMs };
    if (h.reset < now) { h.n = 0; h.reset = now + windowMs; }
    h.n++;
    hits.set(k, h);
    if (h.n > max) {
      res.set("Retry-After", String(Math.ceil((h.reset - now) / 1000)));
      return res.status(429).json({ error: "rate_limited", message: "Too many requests. Try again shortly." });
    }
    next();
  };
}

/* ---------- Audit ---------- */
export function audit(pool, req, action, { orgId = null, target = null, detail = {} } = {}) {
  return pool.query("INSERT INTO audit_log (user_id, org_id, action, target, detail, ip) VALUES ($1,$2,$3,$4,$5,$6)", [
    req.user?.id || null, orgId, action, target, detail, req.ip || null,
  ]);
}
