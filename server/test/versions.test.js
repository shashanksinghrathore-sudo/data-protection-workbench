// The client version and the intellect& version on the server: what each may see and change, and who can approve and release a document.
// Run with: TEST_DATABASE_URL=postgres://... npm test   (the database is wiped first)
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { createPool } from "../src/db.js";
import { migrate } from "../src/migrate.js";
import { hashPassword } from "../src/security.js";
import { createStorage } from "../src/storage.js";

const DB = process.env.TEST_DATABASE_URL, PW = "Correct-horse-42";
if (!DB) throw new Error("Set TEST_DATABASE_URL to a disposable PostgreSQL database");
let pool, server, base, dir, org, cons, user, cadm, id;
await import("../../web/access.js"); const ACC = globalThis.DPW_ACCESS;
const today = new Date().toISOString().slice(0, 10);
const doc = { title: "Privacy notice", blocks: [{ p: "We use [data]." }] };

async function signedIn(email, role, orgId = null) {
  await pool.query("INSERT INTO users (email, name, role, org_id, password_hash, must_change_password, terms_version) VALUES ($1,$2,$3,$4,$5,false,$6)", [email, "Name of " + role, role, orgId, await hashPassword(PW), loadConfig({ mfaRequired: "off" }).termsVersion]);
  let cookie = "";
  const call = async (method, p, body, raw) => {
    const res = await fetch(base + p, { method, headers: { "X-DPW": "1", cookie, ...(raw ? { "X-File-Name": raw } : { "content-type": "application/json" }) }, body: raw ? body : body && JSON.stringify(body) });
    if (res.headers.get("set-cookie")) cookie = res.headers.get("set-cookie").split(";")[0];
    return { status: res.status, body: await res.json() };
  };
  assert.equal((await call("POST", "/api/auth/login", { email, password: PW })).status, 200);
  return call;
}
const get = async (as) => (await as("GET", "/api/assessments/" + id)).body.assessment;
const save = async (as, state) => as("PUT", "/api/assessments/" + id, { version: (await get(as)).version, state });

before(async () => {
  process.env.DATABASE_URL = DB; process.env.DATA_REGION = "SA";
  pool = createPool(DB);
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;"); await migrate(pool);
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "dpw-rule-"));
  server = createApp({ pool, cfg: loadConfig({ mfaRequired: "off", cookieSecure: false }), storage: createStorage({ dir, masterKey: crypto.randomBytes(32).toString("base64") }) }).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  org = (await pool.query("INSERT INTO organisations (name, data_region) VALUES ('Org','SA') RETURNING id")).rows[0].id;
  cons = await signedIn("admin@intellect.test", "platform_admin"); user = await signedIn("user@a.test", "client_user", org); cadm = await signedIn("cadm@a.test", "client_admin", org);
});
after(async () => { server.close(); await pool.end(); await fs.rm(dir, { recursive: true, force: true }); });

test("what a client receives holds no ratings, drafts, staff files or gap count", async () => {
  id = (await cons("POST", "/api/assessments", { orgId: org, name: "A", gaps: 7, state: { v: 4, profile: { name: "Org" }, pdpl: { "1.0": "N" }, recs: { r: 1 }, qa: [{ id: "q1", q: "Internal" }, { id: "q2", q: "Please send the policy", sent: today }], files: [{ id: "f1", name: "ours.pdf", own: "staff" }, { id: "f2", name: "theirs.pdf", own: "client" }], wp: [{ id: "w1", kind: "policy", title: "Draft", doc }] } })).body.assessment.id;
  await cons("POST", `/api/assessments/${id}/checkpoints`, {});
  for (const c of [user, cadm]) {
    const a = await get(c); assert.equal(a.gaps, null); assert.equal(a.state.pdpl, undefined); assert.equal(a.state.recs, undefined); assert.deepEqual(a.state.wp, []);
    assert.deepEqual(a.state.qa.map((q) => q.id), ["q2"]); assert.deepEqual(a.state.files.map((f) => f.id), ["f2"]);
    const list = (await c("GET", `/api/assessments/${id}/checkpoints`)).body.checkpoints; assert.equal(list[0].gaps, null);
    const cp = (await c("GET", `/api/assessments/${id}/checkpoints/${list[0].id}`)).body.checkpoint; assert.equal(cp.gaps, null); assert.equal(cp.state.pdpl, undefined);
    assert.equal((await c("GET", "/api/assessments")).body.assessments[0].gaps, null);
  }
});
test("a client save keeps intellect&'s analysis and cannot change it", async () => {
  assert.equal((await save(user, { v: 4, profile: { name: "Org renamed", fw: { dm: true } }, dpq: { "1.0": { a: "n" } }, pdpl: { "1.0": "C" }, wp: [], files: [], qa: [] })).status, 200);
  const s = (await get(cons)).state; assert.equal(s.pdpl["1.0"], "N"); assert.equal(s.wp.length, 1); assert.equal(s.profile.name, "Org renamed"); assert.equal(s.profile.fw.dm, false); assert.equal(s.qa.length, 2); assert.deepEqual(s.files.map((f) => f.id), ["f1"]);
});
const change = async (as, f) => { const s = (await get(as)).state; f(s); return (await save(as, s)).body.assessment; };
test("staff who are not named reviewers cannot approve, and nothing unapproved can be released", async () => {
  await change(cons, (s) => { s.wp[0].legal = { dec: "ok", key: "k1", by: "Forged", h: ACC.mark(doc) }; s.wp[0].rel = { at: today, by: "Forged" }; });
  const w = (await get(cons)).state.wp[0]; assert.equal(w.legal, undefined); assert.equal(w.rel, undefined);
});
test("a named reviewer approves under their own name; the client sees the document only after release", async () => {
  await pool.query("UPDATE users SET can_approve = true WHERE email = 'admin@intellect.test'");
  await change(cons, (s) => { s.wp[0].legal = { dec: "ok", key: "k2", qual: "Counsel", by: "Forged", at: "2001-01-01" }; });
  let w = (await get(cons)).state.wp[0]; assert.equal(w.legal.by, "Name of platform_admin"); assert.equal(w.legal.at, today); assert.match(w.legal.sha, /^[0-9a-f]{64}$/); assert.equal((await get(user)).state.wp.length, 0);
  await change(cons, (s) => { s.wp[0].rel = { note: "Final" }; });
  w = (await get(user)).state.wp; assert.equal(w.length, 1); assert.equal(w[0].legal.by, undefined);
  const { rows } = await pool.query("SELECT action FROM audit_log WHERE action IN ('work_approved','work_released') ORDER BY id"); assert.deepEqual(rows.map((r) => r.action), ["work_approved", "work_released"]);
});
test("a client adds details to a released document but cannot change its wording", async () => {
  await change(user, (s) => { s.cdocs = { w1: { fill: { "[data]": "names" } }, nope: { fill: {} } }; s.wp[0].doc.blocks[0].p = "Changed"; });
  const s = (await get(cons)).state; assert.equal(s.cdocs.w1.fill["[data]"], "names"); assert.equal(s.cdocs.nope, undefined); assert.equal(s.wp[0].doc.blocks[0].p, "We use [data].");
});
test("editing an approved document withdraws the approval and the release", async () => {
  await change(cons, (s) => { s.wp[0].doc.blocks[0].p = "New wording"; });
  const w = (await get(cons)).state.wp[0]; assert.ok(!ACC.approved(w)); assert.equal(w.rel, undefined); assert.equal((await get(user)).state.wp.length, 0);
});
test("the legal and redraft AI tasks are for intellect& only", async () => {
  await pool.query("UPDATE organisations SET ai_enabled = true WHERE id = $1", [org]); let asked = 0;
  const srv = createApp({ pool, cfg: loadConfig({ mfaRequired: "off", cookieSecure: false }), aiClient: { messages: { create: async () => { asked++; throw new Error("not expected"); } } } }).listen(0), keep = base; base = `http://127.0.0.1:${srv.address().port}`;
  try { for (const kind of ["legal", "revise"]) { const r = await user("POST", "/api/ai/json", { kind, name: "x", text: "text", orgId: org, columns: [["a", "b"]] }); assert.equal(r.status, 403, JSON.stringify(r)); assert.equal(r.body.error, "forbidden"); } assert.equal(asked, 0); } finally { srv.close(); base = keep; }
});
