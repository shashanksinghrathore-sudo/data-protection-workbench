import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createPool } from "./db.js";
import { migrate } from "./migrate.js";
import { pruneRetention } from "./retention.js";
import { createStorage } from "./storage.js";

const cfg = loadConfig();
const pool = createPool(cfg.databaseUrl);

const applied = await migrate(pool);
if (applied.length) console.log(`Applied migrations: ${applied.join(", ")}`);

// Evidence storage is optional; a half-configured setup is an error rather than silently off.
let storage = null;
if (cfg.evidence.dir || cfg.evidence.key) storage = createStorage({ dir: cfg.evidence.dir, masterKey: cfg.evidence.key, previousKeys: cfg.evidence.previousKeys });

const server = createApp({ pool, cfg, storage }).listen(cfg.port, () => {
  console.log(`Data Protection Workbench listening on :${cfg.port} (data region ${cfg.dataRegion}, AI ${cfg.ai.enabled ? "on" : "off"}, evidence ${storage ? "on" : "off"})`);
});

// Retention: prune old audit entries and expired sessions at start-up and then daily.
const prune = () => pruneRetention(pool, cfg).then((r) => { if (r.auditDeleted || r.sessionsDeleted) console.log("Retention:", r); }).catch((e) => console.error("Retention failed:", e.message));
prune();
setInterval(prune, 24 * 3600 * 1000).unref();

const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
