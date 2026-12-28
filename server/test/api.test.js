// Integration tests against a real PostgreSQL database.
// Run with: TEST_DATABASE_URL=postgres://... npm test   (the database is wiped first)
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { createPool } from "../src/db.js";
import { migrate } from "../src/migrate.js";
import { hashPassword } from "../src/security.js";

const DB = process.env.TEST_DATABASE_URL;
if (!DB) throw new Error("Set TEST_DATABASE_URL to a disposable PostgreSQL database");

let pool, server, base;
const PW = "Correct-horse-42";
const fakeAi = {
  calls: 0,
  beta: { messages: { stream: (req) => { fakeAi.calls++; fakeAi.last = req; return { finalMessage: async () => ({ stop_reason: "end_turn", model: req.model, usage: { input_tokens: 10, output_tokens: 5 }, content: [{ type: "text", text: '```json\n{"summary":"Policy","checks":[]}\n```' }] }) }; } } },
};

// A tiny cookie-keeping client per user.
function client() {
  let cookie = "";
  const call = async (method, path, body, { csrf = true } = {}) => {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    if (csrf) headers["X-DPW"] = "1";
    if (body !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(base + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* not json */ }
    return { status: res.status, body: json, text, headers: res.headers };
  };
  return { call, get: (p) => call("GET", p), post: (p, b) => call("POST", p, b ?? {}), put: (p, b) => call("PUT", p, b), patch: (p, b) => call("PATCH", p, b), del: (p) => call("DELETE", p) };
}

async function addUser(email, role, orgId = null, mustChange = false) {
  const { rows } = await pool.query("INSERT INTO users (email, role, org_id, password_hash, must_change_password, terms_version) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id", [email, role, orgId, await hashPassword(PW), mustChange, loadConfig({ mfaRequired: "off" }).termsVersion]);
  return rows[0].id;
}
async function signedIn(email) { const c = client(); const r = await c.post("/api/auth/login", { email, password: PW }); assert.equal(r.status, 200, r.text); return c; }

before(async () => {
  process.env.DATABASE_URL = DB;
  process.env.DATA_REGION = "SA";
  pool = createPool(DB);
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await migrate(pool);
  const cfg = loadConfig({ mfaRequired: "off", cookieSecure: false, ai: { enabled: true, model: "claude-opus-5-6", effort: "medium", maxPromptChars: 400000 } });
  server = createApp({ pool, cfg, aiClient: fakeAi }).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  await addUser("admin@intellect.test", "platform_admin");
});
after(async () => { server.close(); await pool.end(); });

describe("authentication", () => {
  test("rejects a wrong password and locks after five failures", async () => {
    await addUser("lock@intellect.test", "consultant");
    const c = client();
    for (let i = 0; i < 5; i++) assert.equal((await c.post("/api/auth/login", { email: "lock@intellect.test", password: "wrong-password-1" })).status, 401);
    const r = await c.post("/api/auth/login", { email: "lock@intellect.test", password: PW });
    assert.equal(r.status, 401);
    assert.match(r.body.message, /Too many failed attempts/);
  });

  test("unknown email gets the same answer as a wrong password", async () => {
    const r = await client().post("/api/auth/login", { email: "nobody@intellect.test", password: PW });
    assert.equal(r.status, 401);
    assert.equal(r.body.message, "That email and password do not match.");
  });

  test("session cookie is HttpOnly and SameSite=Strict", async () => {
    const c = client();
    const r = await c.post("/api/auth/login", { email: "admin@intellect.test", password: PW });
    const set = r.headers.get("set-cookie");
    assert.match(set, /HttpOnly/);
    assert.match(set, /SameSite=Strict/);
  });

  test("a temporary password must be changed before anything else", async () => {
    await addUser("temp@intellect.test", "consultant", null, true);
    const c = await signedIn("temp@intellect.test");
    assert.equal((await c.get("/api/assessments")).body.error, "password_change_required");
    assert.equal((await c.post("/api/auth/password", { current: PW, next: "short" })).status, 400);
    assert.equal((await c.post("/api/auth/password", { current: PW, next: "A-much-better-pass-99" })).status, 200);
    assert.equal((await c.get("/api/assessments")).status, 200);
  });

  test("state-changing requests without the CSRF header are refused", async () => {
    const c = await signedIn("admin@intellect.test");
    const r = await c.call("POST", "/api/orgs", { name: "X", dataRegion: "SA" }, { csrf: false });
    assert.equal(r.status, 403);
    assert.equal(r.body.error, "csrf");
  });

  test("logout ends the session", async () => {
    const c = await signedIn("admin@intellect.test");
    await c.post("/api/auth/logout");
    assert.equal((await c.get("/api/auth/me")).status, 401);
  });
});

describe("tenancy and data residency", () => {
  let admin, orgA, orgB, userA, aId;
  before(async () => {
    admin = await signedIn("admin@intellect.test");
    orgA = (await admin.post("/api/orgs", { name: "Client A", dataRegion: "sa" })).body.org.id;
    orgB = (await admin.post("/api/orgs", { name: "Client B", dataRegion: "SA" })).body.org.id;
    await addUser("a.user@client-a.test", "client_user", orgA);
    await addUser("b.admin@client-b.test", "client_admin", orgB);
    userA = await signedIn("a.user@client-a.test");
  });

  test("organisations for another country are refused on this deployment", async () => {
    const r = await admin.post("/api/orgs", { name: "UAE Co", dataRegion: "AE" });
    assert.equal(r.status, 400);
    assert.equal(r.body.error, "wrong_region");
  });

  test("a client user creates and autosaves an assessment in their own organisation", async () => {
    const r = await userA.post("/api/assessments", { name: "Client A 2027", state: { v: 4, profile: { name: "Client A" } }, gaps: 3 });
    assert.equal(r.status, 201);
    aId = r.body.assessment.id;
    assert.equal(r.body.assessment.orgId, orgA);
    const s = await userA.put("/api/assessments/" + aId, { version: 1, state: { v: 4, profile: { name: "Client A" }, ropa: [1] }, gaps: 4 });
    assert.equal(s.status, 200);
    assert.equal(s.body.assessment.version, 2);
  });

  test("a stale version is rejected instead of overwriting someone else's save", async () => {
    const r = await userA.put("/api/assessments/" + aId, { version: 1, state: { v: 4 } });
    assert.equal(r.status, 409);
    assert.equal(r.body.error, "conflict");
  });

  test("another organisation cannot see or change the assessment", async () => {
    const b = await signedIn("b.admin@client-b.test");
    assert.equal((await b.get("/api/assessments/" + aId)).status, 404);
    assert.equal((await b.put("/api/assessments/" + aId, { version: 2, state: {} })).status, 404);
    assert.equal((await b.get("/api/assessments")).body.assessments.length, 0);
    assert.equal((await b.post("/api/assessments", { orgId: orgA, name: "Sneaky", state: {} })).status, 403);
  });

  test("a consultant sees a client only once assigned", async () => {
    const cid = await addUser("consultant@intellect.test", "consultant");
    const c = await signedIn("consultant@intellect.test");
    assert.equal((await c.get("/api/assessments/" + aId)).status, 404);
    assert.equal((await admin.put(`/api/orgs/${orgA}/consultants/${cid}`, {})).status, 200);
    assert.equal((await c.get("/api/assessments/" + aId)).status, 200);
    const orgs = (await c.get("/api/orgs")).body.orgs.map((o) => o.id);
    assert.deepEqual(orgs, [orgA]);
  });

  test("checkpoints keep saved versions", async () => {
    assert.equal((await userA.post(`/api/assessments/${aId}/checkpoints`, { label: "Baseline" })).status, 201);
    const list = (await userA.get(`/api/assessments/${aId}/checkpoints`)).body.checkpoints;
    assert.equal(list.length, 1);
    assert.equal(list[0].label, "Baseline");
    const cp = (await userA.get(`/api/assessments/${aId}/checkpoints/${list[0].id}`)).body.checkpoint;
    assert.deepEqual(cp.state.ropa, [1]);
  });

  test("client users cannot archive or manage accounts; client admins cannot create intellect& staff", async () => {
    assert.equal((await userA.del("/api/assessments/" + aId)).status, 403);
    assert.equal((await userA.post("/api/users", { email: "x@client-a.test", role: "client_user" })).status, 403);
    const b = await signedIn("b.admin@client-b.test");
    assert.equal((await b.post("/api/users", { email: "evil@client-b.test", role: "platform_admin" })).status, 403);
    const ok = await b.post("/api/users", { email: "new@client-b.test", role: "client_user", orgId: orgA });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.user.orgId, orgB, "client admins can only add users to their own organisation");
    assert.ok(ok.body.temporaryPassword.length >= 12);
  });

  test("the audit trail records actions without assessment content", async () => {
    const r = await admin.get("/api/audit?org=" + orgA);
    const actions = r.body.entries.map((e) => e.action);
    assert.ok(actions.includes("assessment_created"));
    assert.ok(actions.includes("checkpoint_saved"));
    assert.ok(!JSON.stringify(r.body.entries).includes("ropa"));
  });

  describe("AI document reading", () => {
    test("is refused while the organisation has not allowed it", async () => {
      const r = await userA.post("/api/ai/json", { orgId: orgA, kind: "analyse", name: "policy.docx", text: "Read this policy", columns: [["activity", "Processing activity"]] });
      assert.equal(r.status, 403);
      assert.equal(r.body.error, "not_granted");
      assert.equal(fakeAi.calls, 0);
    });

    test("works once allowed, and is limited to the user's organisations", async () => {
      await admin.patch("/api/orgs/" + orgA, { aiEnabled: true, aiAuthorisation: "Letter ref TEST-1" });
      const r = await userA.post("/api/ai/json", { orgId: orgA, kind: "analyse", name: "policy.docx", text: "Read this policy", columns: [["activity", "Processing activity"]] });
      assert.equal(r.status, 200, r.text);
      assert.equal(r.body.data.summary, "Policy");
      assert.equal(fakeAi.last.fallbacks, "default");
      const b = await signedIn("b.admin@client-b.test");
      assert.equal((await b.post("/api/ai/json", { orgId: orgA, kind: "analyse", name: "policy.docx", text: "Read this policy", columns: [["activity", "Processing activity"]] })).status, 403);
      const log = (await admin.get("/api/audit?org=" + orgA)).body.entries.find((e) => e.action === "ai_document_read");
      assert.ok(log && !JSON.stringify(log).includes("Read this policy"), "prompts are not logged");
    });
  });
});

describe("web pages", () => {
  test("serve the workbench with a strict content security policy", async () => {
    const r = await client().get("/");
    assert.equal(r.status, 200);
    assert.match(r.text, /<script src="hosted.js"><\/script>/);
    const csp = r.headers.get("content-security-policy");
    assert.match(csp, /script-src 'self';/);
    assert.doesNotMatch(csp, /https?:/, "no third-party origins in the policy");
    assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
    assert.match(csp, /frame-ancestors 'none'/);
  });

  test("serve bundled libraries from the app, versioned files cached long-term", async () => {
    const r = await client().get("/vendor/jszip-3.10.1.min.js");
    assert.equal(r.status, 200);
    assert.match(r.headers.get("cache-control"), /immutable/);
    const css = await client().get("/vendor/fonts.css");
    assert.equal(css.status, 200);
    assert.doesNotMatch(css.headers.get("cache-control") || "", /immutable/);
  });

  test("health check reports the data region", async () => {
    const r = await client().get("/healthz");
    assert.deepEqual(r.body, { ok: true, region: "SA" });
  });
});
