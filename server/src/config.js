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
    termsVersion: env.TERMS_VERSION || "2026-12-28",
    // Audit entries are kept this many days, then deleted (docs/legal/RETENTION_SCHEDULE.md).
    auditRetentionDays: Number(env.AUDIT_RETENTION_DAYS || 730),
    // Lets intellect& staff open a client's public web page from step 1.5. Off by default: it needs outgoing internet access.
    siteCheck: env.SITE_CHECK === "true",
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
      previousKeys: (env.EVIDENCE_KEYS_PREVIOUS || "").split(",").map((k) => k.trim()).filter(Boolean),
    },
    // Encrypts two-step sign-in keys in the database. Falls back to a key derived from EVIDENCE_KEY.
    secretKeys: [env.SECRET_KEY, ...(env.SECRET_KEYS_PREVIOUS || "").split(","), env.EVIDENCE_KEY, ...(env.EVIDENCE_KEYS_PREVIOUS || "").split(",")].map((k) => (k || "").trim()).filter(Boolean),
    // Who must use an authenticator app: "all", "staff" (intellect& accounts) or "off". Anyone may switch it on.
    mfaRequired: env.MFA_REQUIRED || "staff",
    // Single sign-on (OpenID Connect). Accounts are still created by an administrator; sign-in matches them.
    oidc: {
      issuer: env.OIDC_ISSUER || "", clientId: env.OIDC_CLIENT_ID || "", clientSecret: env.OIDC_CLIENT_SECRET || "",
      redirectUri: (env.PUBLIC_URL || "").replace(/\/$/, "") + "/api/auth/sso/callback", label: env.OIDC_LABEL || "single sign-on",
      // Accept the provider's email address without its email_verified claim. Only for a single-tenant provider you control.
      trustEmail: env.OIDC_TRUST_EMAIL === "true",
      // Only platform admins may still use a password (the emergency way in).
      only: env.OIDC_ONLY === "true",
    },
    // Malware scanning of uploads: a ClamAV daemon in the same country.
    scan: { host: env.CLAMD_HOST || "", port: Number(env.CLAMD_PORT || 3310) },
    ...overrides,
  };
  if (!cfg.databaseUrl) cfg.databaseUrl = required("DATABASE_URL");
  if (!["all", "staff", "off"].includes(cfg.mfaRequired)) throw new Error("MFA_REQUIRED must be all, staff or off");
  if (cfg.mfaRequired !== "off" && !cfg.secretKeys.length) throw new Error("Two-step sign-in needs SECRET_KEY (openssl rand -base64 32), or set MFA_REQUIRED=off");
  if (cfg.oidc.issuer && (!cfg.oidc.clientId || !cfg.oidc.clientSecret || !/^https?:/.test(cfg.oidc.redirectUri))) throw new Error("Single sign-on needs OIDC_CLIENT_ID, OIDC_CLIENT_SECRET and PUBLIC_URL");
  if (!/^[A-Z]{2}$/.test(cfg.dataRegion)) throw new Error("DATA_REGION must be a two-letter country code, e.g. SA");
  return cfg;
}
