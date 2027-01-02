// Integration tests for the legal and governance controls: terms acceptance, AI authorisation,
// organisation export and deletion, user erasure, own-data access and audit retention.
// Run with: TEST_DATABASE_URL=postgres://... npm test   (the database is wiped first)
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { after, before, describe, test } from "node:test";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { createPool } from "../src/db.js";
import { migrate } from "../src/migrate.js";
import { pruneRetention } from "../src/retention.js";
import { hashPassword } from "../src/security.js";
import { createStorage } from "../src/storage.js";

const DB = process.env.TEST_DATABASE_URL;
if (!DB) throw new Error("Set TEST_DATABASE_URL to a disposable PostgreSQL database");

let pool, server, base, dir, storage, cfg, orgA, orgB;
const PW = "Correct-horse-42";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\nEVIDENCE-BODY-123\n%%EOF\n");

function client() {
  let cookie = "";
  const call = async (method, p, body, { headers: extra = {}, raw } = {}) => {
    const headers = { "X-DPW": "1", ...extra };
    if (cookie) headers.cookie = cookie;
    if (body !== undefined && !raw) headers["content-type"] = "application/json";
    const res = await fetch(base + p, { method, headers, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const buf = Buffer.from(await res.arrayBuffer());
    let json = null; try { json = JSON.parse(buf.toString()); } catch { /* binary */ }
    return { status: res.status, body: json, buf, text: buf.toString(), headers: res.headers };
  };
  return {
    get: (p) => call("GET", p), post: (p, b) => call("POST", p, b ?? {}), patch: (p, b) => call("PATCH", p, b), del: (p, b) => call("DELETE", p, b),
    upload: (p, name, bytes) => call("POST", p, undefined, { raw: bytes, headers: { "content-type": "application/octet-stream", "X-File-Name": encodeURIComponent(name) } }),
  };
}
async function addUser(email, role, orgId = null, terms = true) {
  const { rows } = await pool.query("INSERT INTO users (email, name, role, org_id, password_hash, must_change_password, terms_version) VALUES ($1,$1,$2,$3,$4,false,$5) RETURNING id",
    [email, role, orgId, await hashPassword(PW), terms ? cfg.termsVersion : null]);
  return rows[0].id;
}
async function signedIn(email) { const c = client(); const r = await c.post("/api/auth/login", { email, password: PW }); assert.equal(r.status, 200, r.text); return c; }

// Read the entries of a ZIP produced by src/zip.js.
function unzip(buf) {
  const out = {};
  let o = 0;
  while (buf.readUInt32LE(o) === 0x04034b50) {
    const csize = buf.readUInt32LE(o + 18), nlen = buf.readUInt16LE(o + 26), xlen = buf.readUInt16LE(o + 28);
    const name = buf.subarray(o + 30, o + 30 + nlen).toString();
    const start = o + 30 + nlen + xlen;
    out[name] = zlib.inflateRawSync(buf.subarray(start, start + csize));
    o = start + csize;
  }
  return out;
}

before(async () => {
  process.env.DATABASE_URL = DB;
  process.env.DATA_REGION = "SA";
  pool = createPool(DB);
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await migrate(pool);
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "dpw-gov-"));
  storage = createStorage({ dir, masterKey: crypto.randomBytes(32).toString("base64") });
  cfg = loadConfig({ mfaRequired: "off", cookieSecure: false });
  server = createApp({ pool, cfg, storage }).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  orgA = (await pool.query("INSERT INTO organisations (name, data_region) VALUES ('Org A','SA') RETURNING id")).rows[0].id;
  orgB = (await pool.query("INSERT INTO organisations (name, data_region) VALUES ('Org B','SA') RETURNING id")).rows[0].id;
  await addUser("admin@intellect.test", "platform_admin");
  await addUser("consult@intellect.test", "consultant");
  await addUser("cadmin@a.test", "client_admin", orgA);
  await addUser("user@a.test", "client_user", orgA);
  await addUser("cadmin@b.test", "client_admin", orgB);
  await addUser("new@a.test", "client_user", orgA, false);
});
after(async () => { server.close(); await pool.end(); await fs.rm(dir, { recursive: true, force: true }); });

describe("terms of use and privacy notice", () => {
  test("a user who has not accepted the current version can only use the sign-in routes", async () => {
    const c = await signedIn("new@a.test");
    const me = await c.get("/api/auth/me");
    assert.equal(me.body.termsAccepted, false);
    assert.equal(me.body.termsVersion, cfg.termsVersion);
    const blocked = await c.get("/api/assessments?org=" + orgA);
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.error, "terms_required");
  });
  test("acceptance needs the current version and is recorded with it", async () => {
    const c = await signedIn("new@a.test");
    assert.equal((await c.post("/api/auth/terms", { version: "old", accept: true })).status, 400);
    assert.equal((await c.post("/api/auth/terms", { version: cfg.termsVersion })).status, 400);
    assert.equal((await c.post("/api/auth/terms", { version: cfg.termsVersion, accept: true })).status, 200);
    assert.equal((await c.get("/api/assessments?org=" + orgA)).status, 200);
    const u = (await pool.query("SELECT terms_version, terms_accepted_at FROM users WHERE email = 'new@a.test'")).rows[0];
    assert.equal(u.terms_version, cfg.termsVersion);
    assert.ok(u.terms_accepted_at);
    const log = (await pool.query("SELECT detail FROM audit_log WHERE action = 'terms_accepted'")).rows;
    assert.equal(log[0].detail.version, cfg.termsVersion);
  });
});

describe("AI reading needs the client's recorded authorisation", () => {
  test("switching AI on without an authorisation reference is refused", async () => {
    const admin = await signedIn("admin@intellect.test");
    const r = await admin.patch("/api/orgs/" + orgA, { aiEnabled: true });
    assert.equal(r.status, 400);
    assert.equal(r.body.error, "authorisation_required");
  });
  test("the reference, date and approver are stored, and cleared when AI is switched off", async () => {
    const admin = await signedIn("admin@intellect.test");
    assert.equal((await admin.patch("/api/orgs/" + orgA, { aiEnabled: true, aiAuthorisation: "DPO letter 2026-12-01" })).status, 200);
    let o = (await pool.query("SELECT ai_enabled, ai_authorisation, ai_authorised_at, ai_authorised_by FROM organisations WHERE id = $1", [orgA])).rows[0];
    assert.equal(o.ai_enabled, true); assert.equal(o.ai_authorisation, "DPO letter 2026-12-01"); assert.ok(o.ai_authorised_at); assert.ok(o.ai_authorised_by);
    const listed = (await admin.get("/api/orgs")).body.orgs.find((x) => x.id === orgA);
    assert.equal(listed.aiAuthorisation, "DPO letter 2026-12-01");
    await admin.patch("/api/orgs/" + orgA, { aiEnabled: false });
    o = (await pool.query("SELECT ai_enabled, ai_authorisation, ai_authorised_at FROM organisations WHERE id = $1", [orgA])).rows[0];
    assert.equal(o.ai_enabled, false); assert.equal(o.ai_authorisation, ""); assert.equal(o.ai_authorised_at, null);
  });
});

describe("organisation export", () => {
  let fileId;
  before(async () => {
    const ua = await signedIn("user@a.test");
    const a = await ua.post("/api/assessments", { orgId: orgA, name: "Baseline", state: { v: 4, profile: { name: "Org A" } } });
    assert.equal(a.status, 201, a.text);
    const up = await ua.upload(`/api/evidence?org=${orgA}&assessment=${a.body.assessment.id}&links=law:1.0`, "Policy.pdf", PDF);
    assert.equal(up.status, 201, up.text);
    fileId = up.body.evidence.id;
  });
  test("the client admin gets every record and the decrypted evidence in one ZIP", async () => {
    const c = await signedIn("cadmin@a.test");
    const r = await c.get(`/api/orgs/${orgA}/export`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), "application/zip");
    const files = unzip(r.buf);
    for (const f of ["README.txt", "organisation.json", "users.json", "assessments.json", "evidence.json", "remediationActions.json", "evidenceRequests.json", "evidenceRequestUpdates.json", "auditTrail.json"]) assert.ok(files[f], f);
    assert.equal(JSON.parse(files["assessments.json"])[0].name, "Baseline");
    assert.ok(!files["users.json"].toString().includes("password"), "no password hashes");
    const ev = Object.keys(files).find((k) => k.startsWith(`evidence/${fileId}-`));
    assert.ok(ev);
    assert.ok(files[ev].equals(PDF), "evidence decrypted and intact");
  });
  test("another client's admin, a client user and an unassigned consultant cannot export", async () => {
    assert.equal((await (await signedIn("cadmin@b.test")).get(`/api/orgs/${orgA}/export`)).status, 404);
    assert.equal((await (await signedIn("user@a.test")).get(`/api/orgs/${orgA}/export`)).status, 403);
    assert.equal((await (await signedIn("consult@intellect.test")).get(`/api/orgs/${orgA}/export`)).status, 403);
  });
});

describe("user erasure and own-data access", () => {
  test("a user can download their own account data", async () => {
    const c = await signedIn("user@a.test");
    const r = await c.get("/api/me/data");
    assert.equal(r.status, 200);
    assert.equal(r.body.account.email, "user@a.test");
    assert.ok(r.body.activity.some((a) => a.action === "login"));
    assert.ok(!JSON.stringify(r.body).includes("password_hash"));
  });
  test("a client admin erases a user: identity removed, sessions ended, history kept", async () => {
    const victim = await signedIn("user@a.test");
    const id = (await pool.query("SELECT id FROM users WHERE email = 'user@a.test'")).rows[0].id;
    const c = await signedIn("cadmin@a.test");
    assert.equal((await c.del("/api/users/" + id)).status, 200);
    const u = (await pool.query("SELECT email, name, disabled FROM users WHERE id = $1", [id])).rows[0];
    assert.equal(u.email, `erased-${id}@erased.invalid`); assert.equal(u.name, ""); assert.equal(u.disabled, true);
    assert.equal((await victim.get("/api/auth/me")).status, 401);
    assert.equal(Number((await pool.query("SELECT count(*) FROM audit_log WHERE user_id = $1 AND ip IS NOT NULL", [id])).rows[0].count), 0);
    assert.ok(Number((await pool.query("SELECT count(*) FROM audit_log WHERE user_id = $1", [id])).rows[0].count) > 0, "history kept");
    const r = await client().post("/api/auth/login", { email: "user@a.test", password: PW });
    assert.equal(r.status, 401);
  });
  test("users cannot be erased across organisations, and nobody erases themselves", async () => {
    const id = (await pool.query("SELECT id FROM users WHERE email = 'cadmin@a.test'")).rows[0].id;
    assert.equal((await (await signedIn("cadmin@b.test")).del("/api/users/" + id)).status, 404);
    assert.equal((await (await signedIn("cadmin@a.test")).del("/api/users/" + id)).status, 400);
  });
});

describe("organisation deletion at the end of the contract", () => {
  test("only a platform admin can delete, and must type the name", async () => {
    assert.equal((await (await signedIn("cadmin@a.test")).del("/api/orgs/" + orgA, { confirm: "Org A" })).status, 403);
    assert.equal((await (await signedIn("admin@intellect.test")).del("/api/orgs/" + orgA, { confirm: "Org" })).status, 400);
    assert.equal(Number((await pool.query("SELECT count(*) FROM organisations WHERE id = $1", [orgA])).rows[0].count), 1);
  });
  test("deletes the records and evidence files, scrubs audit details and returns a certificate", async () => {
    const keys = (await pool.query("SELECT storage_key FROM evidence_files WHERE org_id = $1", [orgA])).rows.map((x) => x.storage_key);
    assert.ok(keys.length > 0);
    const admin = await signedIn("admin@intellect.test");
    // PostgreSQL runs cascades in trigger-name order, which depends on object numbers. Force the order that used to fail:
    // the audit trail's link to the organisation is cleared first, and the users go last.
    await pool.query(`DO $$ BEGIN SET LOCAL allow_system_table_mods = on; UPDATE pg_trigger SET tgname = 'RI_ConstraintTrigger_a_zz' WHERE tgconstraint =
      (SELECT oid FROM pg_constraint WHERE conname = 'users_org_id_fkey') AND tgrelid = 'organisations'::regclass AND tgtype & 8 = 8; END $$`);
    await pool.query("ALTER TABLE organisations SET (fillfactor = 100)"); // makes open connections reload the order
    const r = await admin.del("/api/orgs/" + orgA, { confirm: "Org A" });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.body.certificate.organisationId, orgA);
    assert.equal(r.body.certificate.evidenceFilesRemovedFromStorage, keys.length);
    for (const t of ["users", "assessments", "evidence_files", "remediation_actions"])
      assert.equal(Number((await pool.query(`SELECT count(*) FROM ${t} WHERE org_id = $1`, [orgA])).rows[0].count), 0, t);
    for (const k of keys) await assert.rejects(fs.stat(path.join(dir, k)));
    const leftover = (await pool.query("SELECT detail::text AS d, ip FROM audit_log WHERE target = $1 AND action <> 'org_deleted'", [orgA])).rows;
    assert.ok(leftover.every((x) => x.d === "{}" && x.ip === null), "audit details scrubbed");
    assert.ok((await pool.query("SELECT 1 FROM audit_log WHERE action = 'org_deleted' AND target = $1", [orgA])).rowCount === 1);
    // Org B is untouched.
    assert.equal(Number((await pool.query("SELECT count(*) FROM users WHERE org_id = $1", [orgB])).rows[0].count), 1);
  });
});

describe("retention", () => {
  test("audit entries past the retention period and expired sessions are pruned", async () => {
    await pool.query("INSERT INTO audit_log (at, action) VALUES (now() - interval '800 days', 'old_entry'), (now() - interval '10 days', 'recent_entry')");
    const uid = (await pool.query("SELECT id FROM users WHERE email = 'cadmin@b.test'")).rows[0].id;
    await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ('expired-token', $1, now() - interval '1 day')", [uid]);
    const r = await pruneRetention(pool, { auditRetentionDays: 730 });
    assert.ok(r.auditDeleted >= 1); assert.ok(r.sessionsDeleted >= 1);
    assert.equal((await pool.query("SELECT 1 FROM audit_log WHERE action = 'old_entry'")).rowCount, 0);
    assert.equal((await pool.query("SELECT 1 FROM audit_log WHERE action = 'recent_entry'")).rowCount, 1);
  });
});
