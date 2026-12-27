// Runtime configuration, read once from environment variables. See /.env.example.
const env = process.env;

function required(name) {
  const v = env[name];
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}

export function loadConfig(overrides = {}) {
  const cfg = {
    port: Number(env.PORT || 8080),
    databaseUrl: env.DATABASE_URL || "",
    // The one data region this deployment holds client data for (ISO country code, e.g. SA, AE, QA).
    // Organisations for another region are refused: run a separate deployment in that country.
    dataRegion: (env.DATA_REGION || "").toUpperCase(),
    // Secure cookies need HTTPS. Leave on in production; turn off only for local http development.
    cookieSecure: env.COOKIE_SECURE !== "false",
    sessionHours: Number(env.SESSION_HOURS || 12),
    // Version of the terms of use and privacy notice (web/terms.html, web/privacy.html). Change it when
    // either text changes: every user is asked to accept the new version at their next sign-in.
    termsVersion: env.TERMS_VERSION || "2026-12-27",
    // Audit entries are kept this many days, then deleted (docs/legal/RETENTION_SCHEDULE.md).
    auditRetentionDays: Number(env.AUDIT_RETENTION_DAYS || 730),
    trustProxy: env.TRUST_PROXY || "loopback",
    ai: {
      // AI document reading is off unless a provider key is configured AND the organisation allows it.
      enabled: env.AI_ENABLED === "true",
      model: env.AI_MODEL || "claude-opus-5-6",
      effort: env.AI_EFFORT || "medium",
      maxPromptChars: Number(env.AI_MAX_PROMPT_CHARS || 400000),
      // Where inference runs matters for data residency: see docs/DEPLOYMENT.md.
      baseUrl: env.ANTHROPIC_BASE_URL || undefined,
    },
    // Evidence files: encrypted at rest and stored in EVIDENCE_DIR (an in-country persistent volume).
    // Off when either is unset; the rest of the app works without it.
    evidence: {
      dir: env.EVIDENCE_DIR || "",
      key: env.EVIDENCE_KEY || "",
    },
    ...overrides,
  };
  if (!cfg.databaseUrl) cfg.databaseUrl = required("DATABASE_URL");
  if (!/^[A-Z]{2}$/.test(cfg.dataRegion)) throw new Error("DATA_REGION must be a two-letter country code, e.g. SA");
  return cfg;
}
