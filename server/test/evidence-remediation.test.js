// Integration tests for evidence files and remediation tracking.
// Run with: TEST_DATABASE_URL=postgres://... npm test   (the database is wiped first)
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { createPool } from "../src/db.js";
import { migrate } from "../src/migrate.js";
import { hashPassword } from "../src/security.js";
import { createStorage } from "../src/storage.js";

const DB = process.env.TEST_DATABASE_URL;
if (!DB) throw new Error("Set TEST_DATABASE_URL to a disposable PostgreSQL database");

let pool, server, base, dir, storage, orgA, orgB, asmtA;
const PW = "Correct-horse-42";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\nSECRET-POLICY-TEXT\n%%EOF\n");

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
    call, get: (p) => call("GET", p), post: (p, b) => call("POST", p, b ?? {}), patch: (p, b) => call("PATCH", p, b), del: (p) => call("DELETE", p),
    upload: (p, name, bytes) => call("POST", p, undefined, { raw: bytes, headers: { "content-type": "application/octet-stream", "X-File-Name": encodeURIComponent(name) } }),
  };
}
async function addUser(email, role, orgId = null) {
  const { rows } = await pool.query("INSERT INTO users (email, name, role, org_id, password_hash, must_change_password, terms_version) VALUES ($1,$1,$2,$3,$4,false,$5) RETURNING id", [email, role, orgId, await hashPassword(PW), loadConfig({ mfaRequired: "off" }).termsVersion]);
  return rows[0].id;
}
async function signedIn(email) { const c = client(); const r = await c.post("/api/auth/login", { email, password: PW }); assert.equal(r.status, 200, r.text); return c; }

before(async () => {
  process.env.DATABASE_URL = DB;
  process.env.DATA_REGION = "SA";
  pool = createPool(DB);
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await migrate(pool);
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "dpw-evidence-"));
  storage = createStorage({ dir, masterKey: crypto.randomBytes(32).toString("base64") });
  const cfg = loadConfig({ mfaRequired: "off", cookieSecure: false });
  server = createApp({ pool, cfg, storage }).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  orgA = (await pool.query("INSERT INTO organisations (name, data_region) VALUES ('Org A','SA') RETURNING id")).rows[0].id;
  orgB = (await pool.query("INSERT INTO organisations (name, data_region) VALUES ('Org B','SA') RETURNING id")).rows[0].id;
  await addUser("admin@intellect.test", "platform_admin");
  await addUser("cadmin@a.test", "client_admin", orgA);
  await addUser("user@a.test", "client_user", orgA);
  await addUser("user2@a.test", "client_user", orgA);
  await addUser("user@b.test", "client_user", orgB);
  await addUser("consult@intellect.test", "consultant");
  const ua = await signedIn("user@a.test");
  const created = await ua.post("/api/assessments", { orgId: orgA, name: "Baseline", state: { v: 4 } });
  assert.equal(created.status, 201, created.text);
  asmtA = created.body.assessment.id;
});
after(async () => { server.close(); await pool.end(); await fs.rm(dir, { recursive: true, force: true }); });

describe("evidence files", () => {
  let fileId;
  test("uploads a file, encrypts it at rest and links it", async () => {
    const ua = await signedIn("user@a.test");
    const r = await ua.upload(`/api/evidence?org=${orgA}&assessment=${asmtA}&links=law:1.0,rfi:3`, "Privacy policy.pdf", PDF);
    assert.equal(r.status, 201, r.text);
    fileId = r.body.evidence.id;
    assert.equal(r.body.evidence.contentType, "application/pdf");
    assert.equal(r.body.evidence.sha256, crypto.createHash("sha256").update(PDF).digest("hex"));
    const { rows } = await pool.query("SELECT storage_key FROM evidence_files WHERE id = $1", [fileId]);
    const raw = await storage.raw(rows[0].storage_key);
    assert.ok(!raw.includes(Buffer.from("SECRET-POLICY-TEXT")), "stored bytes must be encrypted");
    const list = await ua.get(`/api/evidence?org=${orgA}&kind=law&ref=1.0`);
    assert.equal(list.body.evidence.length, 1);
    assert.deepEqual(list.body.evidence[0].links.map((l) => l.kind + ":" + l.ref).sort(), ["law:1.0", "rfi:3"]);
  });

  test("downloads the original bytes with safe headers", async () => {
    const ua = await signedIn("user2@a.test");
    const r = await ua.get(`/api/evidence/${fileId}/download`);
    assert.equal(r.status, 200);
    assert.ok(r.buf.equals(PDF));
    assert.match(r.headers.get("content-disposition"), /^attachment;/);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  });

  test("other organisations cannot see, download or delete it", async () => {
    const ub = await signedIn("user@b.test");
    assert.equal((await ub.get(`/api/evidence?org=${orgA}`)).status, 403);
    assert.equal((await ub.get(`/api/evidence/${fileId}/download`)).status, 404);
    assert.equal((await ub.del(`/api/evidence/${fileId}`)).status, 404);
    assert.equal((await ub.upload(`/api/evidence?org=${orgA}`, "x.pdf", PDF)).status, 403);
    const consultant = await signedIn("consult@intellect.test");
    assert.equal((await consultant.get(`/api/evidence/${fileId}/download`)).status, 404, "unassigned consultant");
  });

  test("rejects disallowed or disguised files", async () => {
    const ua = await signedIn("user@a.test");
    assert.equal((await ua.upload(`/api/evidence?org=${orgA}`, "run.exe", Buffer.from("MZ..."))).status, 415);
    assert.equal((await ua.upload(`/api/evidence?org=${orgA}`, "fake.pdf", Buffer.from("<html>"))).status, 415);
    assert.equal((await ua.upload(`/api/evidence?org=${orgA}`, "page.html", Buffer.from("<html>"))).status, 415);
    assert.equal((await ua.upload(`/api/evidence?org=${orgA}`, "empty.txt", Buffer.alloc(0))).status, 400);
    assert.equal((await ua.upload(`/api/evidence?org=${orgA}&assessment=${asmtA}`, "big.txt", Buffer.alloc(26 * 1024 * 1024, 97))).status, 413);
  });

  test("only the uploader or an admin can delete; the file is removed at once and the deletion audited", async () => {
    const u2 = await signedIn("user2@a.test");
    assert.equal((await u2.del(`/api/evidence/${fileId}`)).status, 403);
    const { rows } = await pool.query("SELECT storage_key FROM evidence_files WHERE id = $1", [fileId]);
    const ca = await signedIn("cadmin@a.test");
    assert.equal((await ca.del(`/api/evidence/${fileId}`)).status, 200);
    await assert.rejects(storage.raw(rows[0].storage_key));
    assert.equal((await ca.get(`/api/evidence/${fileId}/download`)).status, 404);
    const audit = await pool.query("SELECT action, detail::text FROM audit_log WHERE target = $1 ORDER BY id", [fileId]);
    assert.deepEqual(audit.rows.map((x) => x.action), ["evidence_uploaded", "evidence_downloaded", "evidence_deleted"]);
    assert.ok(!audit.rows.some((x) => x.detail.includes("Privacy policy")), "filenames stay out of the audit log");
  });
});

describe("remediation tracking", () => {
  let actionA1;
  const items = [
    { ref: "A1", title: "Appoint a DPO", priority: "High", gapRefs: ["PDPL 1.0"], ownerName: "Legal" },
    { ref: "B2", title: "Complete the RoPA", priority: "Medium", gapRefs: ["PDPL 3.1"] },
  ];

  test("sync creates one action per initiative, and a second sync keeps tracker fields", async () => {
    const ua = await signedIn("user@a.test");
    assert.equal((await ua.post("/api/actions/sync", { assessmentId: asmtA, items })).status, 403, "a client account cannot send initiatives");
    const st = await signedIn("admin@intellect.test");
    let r = await st.post("/api/actions/sync", { assessmentId: asmtA, items });
    assert.equal(r.status, 200, r.text);
    assert.deepEqual(r.body, { created: 2, updated: 0, reopened: 0, noLongerListed: 0 });
    const list = await ua.get(`/api/actions?org=${orgA}`);
    actionA1 = list.body.actions.find((a) => a.ref === "A1").id;
    assert.equal((await ua.patch(`/api/actions/${actionA1}`, { status: "in_progress", progress: 40, dueDate: "2027-03-31", note: "Shortlist ready" })).status, 200);
    r = await st.post("/api/actions/sync", { assessmentId: asmtA, items: [{ ...items[0], title: "Appoint a DPO and define the role" }, items[1]] });
    assert.deepEqual(r.body, { created: 0, updated: 2, reopened: 0, noLongerListed: 0 });
    const a = (await ua.get(`/api/actions/${actionA1}`)).body;
    assert.equal(a.action.title, "Appoint a DPO and define the role");
    assert.equal(a.action.status, "in_progress");
    assert.equal(a.action.progress, 40);
    assert.equal(a.action.dueDate, "2027-03-31");
    assert.ok(a.updates.some((u) => u.note.includes("Shortlist ready") && u.status_to === "in_progress"));
  });

  test("client users cannot verify; done then verified by a client admin", async () => {
    const ua = await signedIn("user@a.test");
    assert.equal((await ua.patch(`/api/actions/${actionA1}`, { status: "verified" })).status, 403);
    const ca = await signedIn("cadmin@a.test");
    assert.equal((await ca.patch(`/api/actions/${actionA1}`, { status: "verified" })).status, 400, "must be done first");
    const done = await ua.patch(`/api/actions/${actionA1}`, { status: "done" });
    assert.equal(done.body.action.progress, 100);
    assert.ok(done.body.action.completedAt);
    const v = await ca.patch(`/api/actions/${actionA1}`, { status: "verified" });
    assert.equal(v.status, 200);
    assert.equal(v.body.action.verifiedBy, "cadmin@a.test");
  });

  test("a reassessment that still finds gaps reopens a closed action; dropped initiatives are flagged", async () => {
    const ua = await signedIn("user@a.test");
    const asmt2 = (await ua.post("/api/assessments", { orgId: orgA, name: "Reassessment", state: { v: 4 } })).body.assessment.id;
    const r = await (await signedIn("admin@intellect.test")).post("/api/actions/sync", { assessmentId: asmt2, items: [items[0]] });
    assert.deepEqual(r.body, { created: 0, updated: 1, reopened: 1, noLongerListed: 1 });
    const list = (await ua.get(`/api/actions?org=${orgA}`)).body.actions;
    assert.equal(list.find((a) => a.ref === "A1").reopened, true);
    assert.equal(list.find((a) => a.ref === "B2").inLatest, false);
  });

  test("evidence links to an action, and links cannot point at another organisation's action", async () => {
    const ua = await signedIn("user@a.test");
    const up = await ua.upload(`/api/evidence?org=${orgA}&links=action:${actionA1}`, "dpo-appointment.txt", Buffer.from("DPO appointed by board resolution."));
    assert.equal(up.status, 201, up.text);
    const a = (await ua.get(`/api/actions/${actionA1}`)).body;
    assert.equal(a.action.evidenceCount, 1);
    assert.equal(a.evidence[0].filename, "dpo-appointment.txt");
    const ub = await signedIn("user@b.test");
    assert.equal((await ub.upload(`/api/evidence?org=${orgB}&links=action:${actionA1}`, "x.txt", Buffer.from("x"))).status, 400);
  });

  test("custom actions, owners limited to the organisation, overdue flag, CSV export", async () => {
    const ua = await signedIn("user@a.test");
    const ubId = (await pool.query("SELECT id FROM users WHERE email = 'user@b.test'")).rows[0].id;
    assert.equal((await ua.post("/api/actions", { orgId: orgA, title: "Bad owner", ownerUserId: ubId })).status, 400);
    const u2Id = (await pool.query("SELECT id FROM users WHERE email = 'user2@a.test'")).rows[0].id;
    const c = await ua.post("/api/actions", { orgId: orgA, title: "=HYPERLINK(\"x\") vendor review", ownerUserId: u2Id, dueDate: "2020-01-01" });
    assert.equal(c.status, 201, c.text);
    assert.equal(c.body.action.overdue, true);
    assert.equal(c.body.action.ownerEmail, "user2@a.test");
    const csv = await ua.get(`/api/actions.csv?org=${orgA}`);
    assert.equal(csv.status, 200);
    assert.match(csv.text, /Ref,Action,Priority/);
    assert.ok(csv.text.includes("'=HYPERLINK"), "formula cells are neutralised");
  });

  test("other organisations cannot read, change or sync actions", async () => {
    const ub = await signedIn("user@b.test");
    assert.equal((await ub.get(`/api/actions?org=${orgA}`)).status, 403);
    assert.equal((await ub.get(`/api/actions/${actionA1}`)).status, 404);
    assert.equal((await ub.patch(`/api/actions/${actionA1}`, { status: "cancelled" })).status, 404);
    assert.equal((await ub.post("/api/actions/sync", { assessmentId: asmtA, items: [] })).status, 403);
    assert.equal((await (await signedIn("consult@intellect.test")).post("/api/actions/sync", { assessmentId: asmtA, items: [] })).status, 404, "a consultant who is not assigned");
    assert.equal((await ub.get(`/api/actions.csv?org=${orgA}`)).status, 404);
  });
});
