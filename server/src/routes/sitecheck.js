// Website test, step 1.5: intellect& staff open a client's public page. The page is returned to the browser, which checks it. Nothing is stored here.
import { Router } from "express";
import { z } from "zod";
import { STAFF, audit, canAccessOrg, rateLimit } from "../security.js";
import { SiteError } from "../sitefetch.js";

export function siteCheckRoutes(pool, cfg, fetchSite) {
  const r = Router();
  const limiter = rateLimit(pool, { windowMs: 60 * 60 * 1000, max: 60, key: (req) => "site:" + req.user.id });
  const staff = (req, res, next) => (STAFF.includes(req.user.role) ? next() : res.status(403).json({ error: "forbidden", message: "Only intellect& staff can use this." }));
  r.post("/site-check", staff, limiter, async (req, res) => {
    if (!cfg.siteCheck) return res.status(503).json({ error: "site_check_off", message: "Opening websites is switched off on this deployment." });
    const body = z.object({ orgId: z.string().uuid(), url: z.string().trim().min(4).max(2000), agreed: z.literal(true) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Record the organisation's agreement and give a complete web address." });
    if (!(await canAccessOrg(pool, req.user, body.data.orgId))) return res.status(403).json({ error: "forbidden", message: "You do not have access to this organisation." });
    let host = ""; try { host = new URL(body.data.url).hostname; } catch { /* refused below */ }
    try {
      const page = await fetchSite(body.data.url);
      await audit(pool, req, "site_checked", { orgId: body.data.orgId, target: host.slice(0, 200), detail: { status: page.status } });
      res.json(page);
    } catch (e) {
      if (!(e instanceof SiteError)) throw e;
      await audit(pool, req, "site_check_failed", { orgId: body.data.orgId, target: host.slice(0, 200), detail: { reason: e.code } });
      res.status(["bad_url", "not_public"].includes(e.code) ? 400 : 502).json({ error: e.code, message: e.message });
    }
  });
  return r;
}
