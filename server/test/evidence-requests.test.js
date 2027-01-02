// Evidence requests: who may ask, send, accept and send back; tenant separation; expiry.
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
let pool, server, base, dir, org, org2, cons, user, cadm, other, id, fileId;
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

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
const uidOf = async (email) => (await pool.query("SELECT id FROM users WHERE email = $1", [email])).rows[0].id;
const send = (as, link, name = "proof.pdf", o = org) => as("POST", `/api/evidence?org=${o}&links=${link}`, Buffer.from("%PDF-1.4 " + name), name);
const ask = (as, over = {}) => as("POST", "/api/evidence-requests", { orgId: org, dueDate: day(14), items: [{ title: "Privacy policy", kind: "area", ref: "1" }], ...over });
const one = async (as, i = id) => as("GET", "/api/evidence-requests/" + i);
const file = async () => (await cons("GET", "/api/evidence?org=" + org)).body.evidence.find((f) => f.id === fileId);

before(async () => {
  process.env.DATABASE_URL = DB; process.env.DATA_REGION = "SA";
  pool = createPool(DB);
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;"); await migrate(pool);
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "dpw-req-"));
  server = createApp({ pool, cfg: loadConfig({ mfaRequired: "off", cookieSecure: false }), storage: createStorage({ dir, masterKey: crypto.randomBytes(32).toString("base64") }) }).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  [org, org2] = (await pool.query("INSERT INTO organisations (name, data_region) VALUES ('Org','SA'),('Org 2','SA') RETURNING id")).rows.map((r) => r.id);
  cons = await signedIn("admin@intellect.test", "platform_admin"); user = await signedIn("user@a.test", "client_user", org);
  cadm = await signedIn("cadm@a.test", "client_admin", org); other = await signedIn("cadm@b.test", "client_admin", org2);
});
after(async () => { server.close(); await pool.end(); await fs.rm(dir, { recursive: true, force: true }); });

test("staff and client admins can ask; client users and other clients cannot", async () => {
  assert.equal((await ask(user)).status, 403); assert.equal((await ask(other)).status, 403);
  const r = await ask(cons, { assigneeUserId: await uidOf("user@a.test") });
  assert.equal(r.status, 201, JSON.stringify(r.body)); assert.equal(r.body.created, 1); id = r.body.ids[0];
  assert.equal((await ask(cadm, { items: [{ title: "By hand" }, { title: "By hand" }] })).body.created, 2);
});
test("one open request per requirement", async () => { const r = await ask(cons); assert.deepEqual([r.body.created, r.body.skipped], [0, 1]); });
test("the person asked must belong to the client, and dates must be real", async () => {
  assert.equal((await ask(cons, { assigneeUserId: await uidOf("cadm@b.test") })).status, 400);
  assert.equal((await ask(cons, { dueDate: "2027-02-31" })).status, 400);
  assert.equal((await cons("PATCH", "/api/evidence-requests/" + id, { assigneeUserId: await uidOf("cadm@b.test") })).status, 400);
});
test("another client cannot see, answer or attach to a request", async () => {
  assert.equal((await one(other)).status, 404); assert.equal((await other("GET", "/api/evidence-requests?org=" + org)).status, 403);
  assert.equal((await other("POST", `/api/evidence-requests/${id}/submit`, { note: "hello" })).status, 404);
  assert.equal((await send(other, "request:" + id, "x.pdf", org2)).status, 400);
  assert.equal((await other("POST", "/api/evidence-requests/remind", { orgId: org, ids: [id] })).status, 403);
});
test("sending needs a file or a note, and a sent file does not support the requirement yet", async () => {
  assert.equal((await user("POST", `/api/evidence-requests/${id}/submit`, {})).status, 409);
  const f = await send(user, "request:" + id); assert.equal(f.status, 201, JSON.stringify(f.body)); fileId = f.body.evidence.id;
  assert.equal((await user("POST", `/api/evidence-requests/${id}/submit`, {})).body.request.status, "submitted");
  assert.deepEqual((await file()).links.map((l) => l.kind), ["request"]);
});
test("only staff can review; sending back needs a reason and a new file", async () => {
  for (const c of [user, cadm]) { assert.equal((await c("POST", `/api/evidence-requests/${id}/accept`, { fileIds: [fileId], expiresOn: null })).status, 403); assert.equal((await c("POST", `/api/evidence-requests/${id}/return`, { note: "nope" })).status, 403); }
  assert.equal((await cons("POST", `/api/evidence-requests/${id}/return`, {})).status, 400);
  const r = await cons("POST", `/api/evidence-requests/${id}/return`, { note: "This one is unsigned" }); assert.deepEqual([r.body.request.status, r.body.request.returned], ["requested", true]);
  assert.equal((await user("POST", `/api/evidence-requests/${id}/submit`, {})).status, 409, "the returned file is not enough");
});
test("accepting links only the chosen files to the requirement and sets the expiry", async () => {
  const old = fileId; fileId = (await send(user, "request:" + id, "signed.pdf")).body.evidence.id;
  await user("POST", `/api/evidence-requests/${id}/submit`, { note: "Signed copy" });
  const stray = (await send(user, "area:2", "stray.pdf")).body.evidence.id;
  assert.equal((await cons("POST", `/api/evidence-requests/${id}/accept`, { fileIds: [stray], expiresOn: null })).status, 409);
  assert.equal((await cons("POST", `/api/evidence-requests/${id}/accept`, { fileIds: [fileId], expiresOn: day(-3) })).status, 409);
  assert.equal((await cons("POST", `/api/evidence-requests/${id}/accept`, { fileIds: [fileId], expiresOn: day(365) })).body.request.status, "accepted");
  const f = await file(); assert.ok(f.links.some((l) => l.kind === "area" && l.ref === "1")); assert.deepEqual([f.expiresOn, f.expired], [day(365), false]);
  const o = (await cons("GET", "/api/evidence?org=" + org)).body.evidence.find((x) => x.id === old); assert.ok(!o.links.some((l) => l.kind === "area"), "the returned file must not count");
  assert.equal((await user("POST", `/api/evidence-requests/${id}/submit`, { note: "again" })).status, 409);
  assert.deepEqual((await one(user)).body.updates.map((u) => u.action), ["accept", "submit", "return", "submit", "requested"]);
});
test("a file counts through its last day; only staff can change the date", async () => {
  for (const c of [user, cadm]) assert.equal((await c("PATCH", "/api/evidence/" + fileId, { expiresOn: null })).status, 403);
  assert.equal((await cons("PATCH", "/api/evidence/" + fileId, { expiresOn: day(0) })).status, 200); assert.equal((await file()).expired, false);
  await cons("PATCH", "/api/evidence/" + fileId, { expiresOn: day(-1) }); assert.equal((await file()).expired, true);
  await user("PATCH", "/api/evidence/" + fileId, { note: "n" }); assert.equal((await file()).expiresOn, day(-1), "other edits keep the date");
  assert.equal((await ask(cons)).body.created, 1, "a new version can be requested once the first is closed");
});
test("overdue, reminders and cancelling", async () => {
  const l = (await cons("GET", "/api/evidence-requests?org=" + org)).body.requests.filter((q) => q.status === "requested");
  await cadm("PATCH", "/api/evidence-requests/" + l[0].id, { dueDate: day(-1) }); assert.equal((await one(user, l[0].id)).body.request.overdue, true);
  assert.equal((await cons("POST", "/api/evidence-requests/remind", { orgId: org, ids: [...l.map((q) => q.id), id] })).body.reminded, l.length, "closed requests get no reminder");
  assert.equal((await user("POST", `/api/evidence-requests/${l[0].id}/cancel`, {})).status, 403);
  assert.equal((await cadm("POST", `/api/evidence-requests/${l[0].id}/cancel`, {})).body.request.status, "cancelled");
});
test("the audit trail holds no titles or notes; erasing a person frees their requests", async () => {
  const { rows } = await pool.query("SELECT detail::text AS d FROM audit_log WHERE action LIKE 'evidence_re%'"); assert.ok(rows.length > 5); assert.ok(!rows.some((r) => /Privacy|unsigned|Signed/.test(r.d)));
  const u = await uidOf("user@a.test"); const r = await ask(cons, { assigneeUserId: u, items: [{ title: "For one person" }] });
  await cons("DELETE", "/api/users/" + u, {}); assert.equal((await one(cons, r.body.ids[0])).body.request.assigneeUserId, null);
});
