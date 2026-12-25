import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createPool } from "./db.js";
import { migrate } from "./migrate.js";

const cfg = loadConfig();
const pool = createPool(cfg.databaseUrl);

const applied = await migrate(pool);
if (applied.length) console.log(`Applied migrations: ${applied.join(", ")}`);

const server = createApp({ pool, cfg }).listen(cfg.port, () => {
  console.log(`Data Protection Workbench listening on :${cfg.port} (data region ${cfg.dataRegion}, AI ${cfg.ai.enabled ? "on" : "off"})`);
});

const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
