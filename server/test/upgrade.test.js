// A database from the previous release (migrations 001-003) must move to the current schema with its data intact.
import assert from "node:assert/strict";
import fs from "node:fs";
import { after, before, test } from "node:test";
import { createPool } from "../src/db.js";
import { migrate } from "../src/migrate.js";

const OLD = ["001_init.sql", "002_evidence_remediation.sql", "003_governance.sql"];
const TABLES = ["organisations", "users", "sessions", "consultant_access", "assessments", "assessment_checkpoints", "remediation_actions", "remediation_updates", "evidence_files", "evidence_links", "audit_log"];
let pool;
const count = async () => Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, (await pool.query(`SELECT count(*)::int n FROM ${t}`)).rows[0].n])));

before(async () => {
  pool = createPool(process.env.TEST_DATABASE_URL);
  await pool.query("CREATE TABLE schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  for (const f of OLD) {
    await pool.query(fs.readFileSync(new URL("../migrations/" + f, import.meta.url), "utf8"));
    await pool.query("INSERT INTO schema_migrations (name) VALUES ($1)", [f]);
  }
});
after(() => pool.end());

test("an existing deployment upgrades without losing or loosening anything", async () => {
  const one = async (sql, v) => (await pool.query(sql, v)).rows[0].id;
  const org = await one("INSERT INTO organisations (name, data_region, ai_enabled, ai_authorisation) VALUES ('Dune Pay', 'SA', true, 'REF-1') RETURNING id");
  const u = await one("INSERT INTO users (email, name, role, password_hash, must_change_password, terms_version) VALUES ('c@x.test', 'C', 'consultant', 'h', false, 'v1') RETURNING id");
  await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ('t', $1, now() + interval '1 hour')", [u]);
  await pool.query("INSERT INTO consultant_access VALUES ($1, $2)", [u, org]);
  const state = { v: 4, profile: { name: "Dune Pay", juris: { SA: "est" } }, pdpl: { "1.0": "N" } };
  const a = await one("INSERT INTO assessments (org_id, name, state) VALUES ($1, 'A', $2) RETURNING id", [org, state]);
  await pool.query("INSERT INTO assessment_checkpoints (assessment_id, version, state) VALUES ($1, 1, $2)", [a, state]);
  const act = await one("INSERT INTO remediation_actions (org_id, source, source_ref, title) VALUES ($1, 'custom', 'x', 'Fix') RETURNING id", [org]);
  await pool.query("INSERT INTO remediation_updates (action_id, note) VALUES ($1, 'n')", [act]);
  const ev = await one("INSERT INTO evidence_files (org_id, filename, content_type, size_bytes, sha256, storage_key) VALUES ($1, 'p.pdf', 'application/pdf', 1, 'x', 'k') RETURNING id", [org]);
  await pool.query("INSERT INTO evidence_links (evidence_id, kind, ref) VALUES ($1, 'action', $2)", [ev, String(act)]);
  await pool.query("INSERT INTO audit_log (action) VALUES ('login')");
  const before = await count();
  assert.ok(Object.values(before).every((n) => n === 1), JSON.stringify(before));

  assert.ok((await migrate(pool)).length >= 1);
  assert.deepEqual(await count(), before);
  assert.deepEqual((await pool.query("SELECT state FROM assessments")).rows[0].state, state);
  const user = (await pool.query("SELECT mfa_enabled_at, can_approve, sso_subject FROM users")).rows[0];
  assert.deepEqual(user, { mfa_enabled_at: null, can_approve: false, sso_subject: null });
  assert.equal((await pool.query("SELECT scan_status FROM evidence_files")).rows[0].scan_status, "not_scanned");
  assert.deepEqual(await migrate(pool), []);
});
