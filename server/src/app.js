import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import { createSiteFetcher } from "./sitefetch.js";
import { siteCheckRoutes } from "./routes/sitecheck.js";
import { adminRoutes } from "./routes/admin.js";
import { aiRoutes } from "./routes/ai.js";
import { assessmentRoutes } from "./routes/assessments.js";
import { authRoutes } from "./routes/auth.js";
import { evidenceRoutes } from "./routes/evidence.js";
import { governanceRoutes } from "./routes/governance.js";
import { libraryRoutes } from "./routes/library.js";
import { createOidc } from "./oidc.js";
import { createScanner } from "./scanner.js";
import { createSecretBox } from "./secretbox.js";
import { requestRoutes } from "./routes/requests.js";
import { remediationRoutes } from "./routes/remediation.js";
import { csrfGuard, requireUser, sessionMiddleware } from "./security.js";

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "web");

export function createApp({ pool, cfg, aiClient, storage, scanner, oidc, siteFetch } = {}) {
  cfg = { ...cfg, evidenceOn: !!storage };
  const box = createSecretBox(cfg.secretKeys || []);
  oidc = oidc || (cfg.oidc?.issuer ? createOidc(cfg.oidc) : null);
  scanner = scanner || createScanner(cfg.scan || {});
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", cfg.trustProxy);

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        "default-src": ["'self'"],
        // Everything, libraries and fonts included, is served from this app (web/vendor): no third-party origins.
        "script-src": ["'self'"],
        "worker-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "font-src": ["'self'"],
        "img-src": ["'self'", "data:", "blob:"],
        "connect-src": ["'self'"],
        "frame-ancestors": ["'none'"],
        "form-action": ["'self'"],
        "base-uri": ["'self'"],
        "object-src": ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }));

  app.get("/healthz", async (_req, res) => {
    try { await pool.query("SELECT 1"); res.json({ ok: true, region: cfg.dataRegion }); }
    catch { res.status(503).json({ ok: false }); }
  });

  const api = express.Router();
  api.use(express.json({ limit: "12mb" }));
  api.use(sessionMiddleware(pool, cfg));
  api.use(csrfGuard);
  api.use("/auth", authRoutes(pool, cfg, { oidc, box }));
  api.use(requireUser);
  api.use("/assessments", assessmentRoutes(pool));
  api.use("/ai", aiRoutes(pool, cfg, { client: aiClient }));
  api.use("/", siteCheckRoutes(pool, cfg, siteFetch || createSiteFetcher()));
  api.use("/", evidenceRoutes(pool, storage, scanner));
  api.use("/", requestRoutes(pool));
  api.use("/", libraryRoutes(pool));
  api.use("/", remediationRoutes(pool));
  api.use("/", governanceRoutes(pool, cfg, storage));
  api.use("/", adminRoutes(pool, cfg));
  api.use((_req, res) => res.status(404).json({ error: "not_found", message: "Unknown API route." }));
  // eslint-disable-next-line no-unused-vars
  api.use((err, _req, res, _next) => {
    if (err.type === "entity.too.large") return res.status(413).json({ error: "too_large", message: "The file or request is too large (files up to 25 MB)." });
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "invalid", message: "The request is not valid JSON." });
    console.error(err);
    res.status(500).json({ error: "server_error", message: "Something went wrong on the server." });
  });
  app.use("/api", api);

  app.use(express.static(WEB, { index: "index.html", extensions: ["html"], setHeaders: (res, p) => {
    if (p.endsWith(".html")) res.set("Cache-Control", "no-store");
    // Bundled libraries and fonts carry their version in the file name, so they never change in place.
    else if (/[\\/]vendor[\\/].+\.(js|woff2)$/.test(p)) res.set("Cache-Control", "public, max-age=31536000, immutable");
  } }));
  return app;
}
