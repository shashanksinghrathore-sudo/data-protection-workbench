// The evidence rule on the server: who may accept a rating without a file, and which ratings a file can support.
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
const today = new Date().toISOString().slice(0, 10);
const R1 = { "area:1": { reason: "Policy seen on screen in the walkthrough", on: ["1.0"], by: "Someone else", at: "2001-01-01" } };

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

test("a client cannot create an assessment with an accepted rating", async () => {
  const r = await user("POST", "/api/assessments", { orgId: org, name: "A", state: { v: 4, evOk: R1 } });
  assert.equal(r.status, 201); id = r.body.assessment.id;
  assert.equal((await get(user)).state.evOk, undefined); assert.equal((await get(cons)).state.evOk, undefined);
});
test("client accounts cannot record a reason or a rating; their own answers are kept", async () => {
  for (const c of [user, cadm]) { assert.equal((await save(c, { v: 4, pdpl: { "1.0": "C" }, evOk: R1, dpq: { "1.0": { a: "y", n: "ours" } } })).status, 200); const s = (await get(cons)).state; assert.equal(s.evOk, undefined); assert.equal(s.pdpl, undefined); assert.equal(s.dpq["1.0"].n, "ours"); }
});
test("staff can, and the server sets the name and date and audits it", async () => {
  const r = await save(cons, { v: 4, evOk: R1 });
  assert.equal(r.status, 200);
  const ok = r.body.assessment.evOk["area:1"];
  assert.deepEqual([ok.by, ok.at, ok.on], ["Name of platform_admin", today, ["1.0"]]);
  const { rows } = await pool.query("SELECT detail FROM audit_log WHERE action = 'rating_accepted_without_file'");
  assert.equal(rows.length, 1); assert.deepEqual(rows[0].detail.refs, ["area:1"]);
  assert.ok(!JSON.stringify(rows[0].detail).includes("walkthrough"), "the audit trail must not hold assessment content");
});
test("a client can neither change nor remove a recorded reason", async () => {
  const kept = (await get(cons)).state.evOk;
  for (const evOk of [{}, undefined, { "area:1": { ...kept["area:1"], on: ["1.0", "1.1"] } }, { ...kept, "area:2": R1["area:1"] }]) { await save(user, { v: 4, evOk }); assert.deepEqual((await get(cons)).state.evOk, kept); assert.equal((await get(user)).state.evOk, undefined); }
});
test("an unchanged reason keeps its original date; staff can withdraw it; short reasons are refused", async () => {
  await pool.query("UPDATE assessments SET state = jsonb_set(state, '{evOk,area:1,at}', '\"2020-02-02\"') WHERE id = $1", [id]);
  await save(cons, { v: 4, evOk: { ...R1, "area:3": { reason: "ok", on: ["3.0"] } } });
  const ok = (await get(cons)).state.evOk; assert.equal(ok["area:1"].at, "2020-02-02"); assert.equal(ok["area:3"], undefined);
  await save(cons, { v: 4, evOk: {} }); assert.deepEqual((await get(cons)).state.evOk, {});
});
test("a reason moved to the article that replaced its rule keeps its author; a copied one does not", async () => {
  const o = { reason: "Seen on screen in the walkthrough", by: "First Consultant", at: "2020-02-02", on: ["SAMA-PSP|11.6-c"] };
  await pool.query("UPDATE assessments SET state = jsonb_set(state, '{evOk}', $2::jsonb) WHERE id = $1", [id, JSON.stringify({ "req:SAMA-PSP|11.6-c": o })]);
  await save(cons, { v: 4, evOk: { "req:SAMA-PSP|Art. 37(3)": { ...o, on: ["SAMA-PSP|Art. 37(3)"] }, "area:5": { ...o, on: ["5.0"] } } });
  const ok = (await get(cons)).state.evOk; assert.equal(ok["req:SAMA-PSP|Art. 37(3)"].by, "First Consultant"); assert.equal(ok["req:SAMA-PSP|Art. 37(3)"].at, "2020-02-02"); assert.notEqual(ok["area:5"].by, "First Consultant");
  await save(cons, { v: 4, evOk: {} });
});
test("a file can support every kind of rating", async () => {
  for (const l of ["area:1", "req:SAMA-CSF|3.4.1", "inst:SA|A rule, with a comma", "dm:DG", "ai:AI-1"]) {
    const i = l.indexOf(":"), q = l.slice(0, i) + ":" + encodeURIComponent(l.slice(i + 1));
    const r = await user("POST", `/api/evidence?org=${org}&links=${encodeURIComponent(q)}`, Buffer.from("%PDF-1.4 test"), "proof.pdf");
    assert.equal(r.status, 201, JSON.stringify(r.body)); assert.deepEqual(r.body.evidence.links, [{ kind: l.slice(0, i), ref: l.slice(i + 1) }]);
  }
});
