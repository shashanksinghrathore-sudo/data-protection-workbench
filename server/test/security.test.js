// Two-step sign-in, single sign-on, malware scanning, key rotation, library approvals and law changes.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { after, before, beforeEach, describe, test } from "node:test";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { createPool } from "../src/db.js";
import { entries } from "../src/library.js";
import { migrate } from "../src/migrate.js";
import { createOidc } from "../src/oidc.js";
import { createScanner } from "../src/scanner.js";
import { createSecretBox } from "../src/secretbox.js";
import { hashPassword } from "../src/security.js";
import { createStorage } from "../src/storage.js";
import { code, stepNow, verify } from "../src/totp.js";

const DB = process.env.TEST_DATABASE_URL;
const PW = "Correct-horse-42";
const KEY = crypto.randomBytes(32).toString("base64");
let pool, server, base, cfg, idp, idpUrl, clamd, dir, storage, ids = {}, orgA, orgB;
const idpState = { claims: {}, key: crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }), alg: "RS256", codes: new Map() };

function client() {
  const jar = {};
  const call = async (method, p, body, { raw } = {}) => {
    const headers = { "X-DPW": "1", cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ") };
    if (raw) { headers["content-type"] = "application/octet-stream"; headers["X-File-Name"] = raw; } else if (body !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(p.startsWith("http") ? p : base + p, { method, headers, redirect: "manual", body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined });
    for (const c of res.headers.getSetCookie()) { const [k, v] = c.split(";")[0].split("="); if (/Max-Age=0/.test(c)) delete jar[k]; else jar[k] = v; }
    const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* html */ }
    return { status: res.status, body: json, text, headers: res.headers };
  };
  return { jar, call, get: (p) => call("GET", p), post: (p, b) => call("POST", p, b ?? {}), patch: (p, b) => call("PATCH", p, b) };
}
const addUser = async (email, role, org = null) => (await pool.query(
  "INSERT INTO users (email, name, role, org_id, password_hash, must_change_password, terms_version) VALUES ($1,$1,$2,$3,$4,false,$5) RETURNING id",
  [email, role, org, await hashPassword(PW), cfg.termsVersion])).rows[0].id;
const login = async (email) => { const c = client(); const r = await c.post("/api/auth/login", { email, password: PW }); assert.equal(r.status, 200, r.text); return Object.assign(c, { login: r.body }); };
const b64u = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");

before(async () => {
  pool = createPool(DB);
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  await migrate(pool);
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "dpw-sec-"));
  storage = createStorage({ dir, masterKey: KEY });
  // A small identity provider.
  idp = http.createServer((req, res) => {
    const send = (o) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
    if (req.url === "/.well-known/openid-configuration") return send({ issuer: idpUrl, authorization_endpoint: idpUrl + "/auth", token_endpoint: idpUrl + "/token", jwks_uri: idpUrl + "/jwks" });
    if (req.url === "/jwks") return send({ keys: [{ ...idpState.key.publicKey.export({ format: "jwk" }), kid: "k1", use: "sig" }] });
    if (req.url === "/token") {
      let b = ""; req.on("data", (d) => (b += d)).on("end", () => {
        const q = new URLSearchParams(b), c = idpState.codes.get(q.get("code"));
        if (!c || crypto.createHash("sha256").update(q.get("code_verifier")).digest("base64url") !== c.challenge) { res.statusCode = 400; return res.end(); }
        const now = Math.floor(Date.now() / 1000);
        const body = b64u({ alg: idpState.alg, kid: "k1" }) + "." + b64u({ iss: idpUrl, aud: "wb", sub: "s1", exp: now + 300, iat: now, nonce: c.nonce, ...idpState.claims });
        const sig = idpState.alg === "none" ? "" : crypto.sign("RSA-SHA256", Buffer.from(body), (idpState.signer || idpState.key).privateKey).toString("base64url");
        send({ id_token: body + "." + sig });
      }); return;
    }
    res.statusCode = 404; res.end();
  }).listen(0);
  idpUrl = "http://localhost:" + idp.address().port;
  // A stand-in for clamd that finds the standard test signature.
  clamd = net.createServer((s) => {
    let b = Buffer.alloc(0);
    s.on("data", (d) => { b = Buffer.concat([b, d]); if (b.subarray(-4).equals(Buffer.alloc(4))) s.end(b.includes("TEST-VIRUS") ? "stream: Eicar-Test-Signature FOUND\0" : "stream: OK\0"); });
    s.on("error", () => {});
  }).listen(0);
  cfg = loadConfig({ databaseUrl: DB, mfaRequired: "staff", cookieSecure: false, dataRegion: "SA", secretKeys: [KEY],
    oidc: { issuer: idpUrl, clientId: "wb", clientSecret: "s", redirectUri: "http://localhost/api/auth/sso/callback", label: "Test ID" } });
  server = createApp({ pool, cfg, storage, scanner: createScanner({ host: "127.0.0.1", port: clamd.address().port }) }).listen(0);
  base = "http://localhost:" + server.address().port;
  orgA = (await pool.query("INSERT INTO organisations (name, data_region) VALUES ('A','SA') RETURNING id")).rows[0].id;
  orgB = (await pool.query("INSERT INTO organisations (name, data_region) VALUES ('B','SA') RETURNING id")).rows[0].id;
  ids.admin = await addUser("admin@x.test", "platform_admin"); ids.cons = await addUser("cons@x.test", "consultant");
  ids.user = await addUser("user@a.test", "client_user", orgA); ids.sso = await addUser("sso@a.test", "client_user", orgA); ids.b = await addUser("user@b.test", "client_admin", orgB);
  await pool.query("INSERT INTO consultant_access (user_id, org_id) VALUES ($1,$2)", [ids.cons, orgA]);
});
beforeEach(() => pool.query("DELETE FROM rate_limits"));
after(async () => { server.close(); idp.close(); clamd.close(); await pool.end(); await fs.rm(dir, { recursive: true, force: true }); });

describe("two-step sign-in", () => {
  let secret, recovery;
  test("codes match the RFC 6238 test values", () => {
    const s = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // "12345678901234567890"
    assert.equal(code(s, 1), "287082"); assert.equal(code(s, Math.floor(1111111109 / 30)), "081804"); assert.equal(code(s, Math.floor(20000000000 / 30)), "353130");
    assert.equal(verify(s, "287082", 0, 59000), 1); assert.equal(verify(s, "287082", 1, 59000), null); assert.equal(verify(s, "abc", 0, 59000), null);
  });
  test("staff can do nothing until they set it up; client users may", async () => {
    const a = await login("admin@x.test");
    assert.equal((await a.get("/api/orgs")).body.error, "mfa_setup_required");
    assert.equal((await a.get("/api/auth/me")).body.mfaSetupRequired, true);
    assert.equal((await (await login("user@a.test")).get("/api/orgs")).status, 200);
    assert.equal((await a.post("/api/auth/mfa/setup", { password: "wrong-pass-1" })).status, 400);
    const s = await a.post("/api/auth/mfa/setup", { password: PW });
    secret = s.body.secret; assert.match(s.body.uri, /^otpauth:\/\/totp\//);
    const stored = (await pool.query("SELECT mfa_secret FROM users WHERE id = $1", [ids.admin])).rows[0].mfa_secret;
    assert.ok(!stored.includes(secret), "the key is encrypted in the database");
    assert.equal((await a.post("/api/auth/mfa/enable", { code: "000000" })).status, 400);
    const e = await a.post("/api/auth/mfa/enable", { code: code(secret, stepNow() - 1) });
    assert.equal(e.status, 200, e.text); recovery = e.body.recoveryCodes; assert.equal(recovery.length, 10);
    assert.equal((await a.get("/api/orgs")).status, 200);
  });
  test("the password alone no longer opens a session, and codes work once", async () => {
    const c = await login("admin@x.test");
    assert.equal(c.login.mfaRequired, true); assert.equal(c.jar.dpw_sid, undefined);
    assert.equal((await c.get("/api/orgs")).status, 401);
    const k = code(secret, stepNow());
    assert.equal((await c.post("/api/auth/mfa", { ticket: c.login.ticket, code: k })).status, 200);
    assert.equal((await c.get("/api/orgs")).status, 200);
    const d = await login("admin@x.test");
    assert.equal((await d.post("/api/auth/mfa", { ticket: d.login.ticket, code: k })).body.error, "invalid_code", "replayed code");
    assert.equal((await d.post("/api/auth/mfa", { ticket: d.login.ticket, code: recovery[0] })).status, 200);
    const f = await login("admin@x.test");
    assert.equal((await f.post("/api/auth/mfa", { ticket: f.login.ticket, code: recovery[0] })).status, 401, "a recovery code works once");
    assert.equal((await f.post("/api/auth/mfa", { ticket: "made-up", code: recovery[1] })).body.error, "ticket_expired");
  });
  test("wrong codes lock the account; staff cannot switch it off", async () => {
    await pool.query("UPDATE users SET failed_logins = 0 WHERE id = $1", [ids.admin]);
    const c = await login("admin@x.test");
    for (let i = 0; i < 5; i++) assert.equal((await c.post("/api/auth/mfa", { ticket: c.login.ticket, code: "00000" + i })).status, 401);
    assert.equal((await client().post("/api/auth/login", { email: "admin@x.test", password: PW })).status, 401, "locked");
    await pool.query("UPDATE users SET locked_until = NULL WHERE id = $1", [ids.admin]);
    ids.a = await signedInAdmin();
    assert.equal((await ids.a.post("/api/auth/mfa/disable", { password: PW, code: recovery[2] })).body.error, "mfa_required");
  });
  async function signedInAdmin() { const c = await login("admin@x.test"); const r = await c.post("/api/auth/mfa", { ticket: c.login.ticket, code: recovery[3] }); assert.equal(r.status, 200, r.text); return c; }
});

describe("single sign-on", () => {
  async function sso(claims = {}, tamper = {}) {
    Object.assign(idpState, { claims, alg: "RS256", signer: null }, tamper.idp);
    const c = client();
    const s = await c.get("/api/auth/sso/start?next=" + encodeURIComponent(tamper.next || "/tracker.html"));
    assert.equal(s.status, 302);
    const u = new URL(s.headers.get("location")); assert.equal(u.searchParams.get("code_challenge_method"), "S256");
    idpState.codes.set("c1", { challenge: u.searchParams.get("code_challenge"), nonce: tamper.nonce || u.searchParams.get("nonce") });
    const who = tamper.otherBrowser ? client() : c;
    const r = await who.get(`/api/auth/sso/callback?code=c1&state=${u.searchParams.get("state")}`);
    return { c: who, r, state: u.searchParams.get("state") };
  }
  const ok = { email: "SSO@a.test", email_verified: true, sub: "sub-1" };
  test("signs in an existing account and returns to the page asked for", async () => {
    const { c, r } = await sso(ok);
    assert.match(r.text, /url=\/tracker\.html/); assert.ok(c.jar.dpw_sid);
    assert.equal((await c.get("/api/auth/me")).body.user.email, "sso@a.test");
  });
  test("later sign-ins follow the provider's subject, not the email address", async () => {
    assert.ok((await sso({ email: "renamed@a.test", sub: "sub-1" })).c.jar.dpw_sid);
    assert.equal((await sso({ ...ok, sub: "attacker" })).c.jar.dpw_sid, undefined);
  });
  test("refuses unverified email, unknown people, bad tokens, other browsers, replays and open redirects", async () => {
    assert.match((await sso({ email: "user@a.test", sub: "x" })).r.text, /no_account/);
    assert.match((await sso({ email: "nobody@a.test", email_verified: true, sub: "y" })).r.text, /no_account/);
    for (const t of [{ idp: { alg: "none" } }, { idp: { signer: crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }) } }, { nonce: "other" }, { otherBrowser: true }])
      assert.equal((await sso(ok, t)).c.jar.dpw_sid, undefined, JSON.stringify(Object.keys(t)));
    assert.equal((await sso({ ...ok, aud: "someone-else" })).c.jar.dpw_sid, undefined);
    assert.equal((await sso({ ...ok, exp: 1000 })).c.jar.dpw_sid, undefined);
    const again = await sso(ok);
    again.c.jar.dpw_sso = again.state;
    assert.match((await again.c.get(`/api/auth/sso/callback?code=c1&state=${again.state}`)).text, /sso=failed/);
    assert.match((await sso(ok, { next: "//evil.test" })).r.text, /url=\/"/);
  });
  test("needs https for a real provider", () => assert.throws(() => createOidc({ issuer: "http://idp.example.com", clientId: "a" }), /https/));
});

describe("malware scanning and key rotation", () => {
  test("clean files are stored, infected ones refused", async () => {
    const u = await login("user@a.test");
    const ok = await u.call("POST", "/api/evidence?org=" + orgA, "Our policy", { raw: "policy.txt" });
    assert.equal(ok.status, 201, ok.text); assert.equal(ok.body.evidence.scan, "clean");
    const bad = await u.call("POST", "/api/evidence?org=" + orgA, "TEST-VIRUS", { raw: "policy.txt" });
    assert.equal(bad.body.error, "malware");
    assert.equal((await pool.query("SELECT count(*)::int n FROM evidence_files")).rows[0].n, 1);
  });
  test("uploads are refused when the scanner does not answer", async () => {
    const s2 = createApp({ pool, cfg, storage, scanner: createScanner({ host: "127.0.0.1", port: 1 }) }).listen(0);
    const u = await login("user@a.test");
    const r = await u.call("POST", `http://localhost:${s2.address().port}/api/evidence?org=${orgA}`, "x", { raw: "a.txt" });
    s2.close(); assert.equal(r.status, 503);
  });
  test("files stay readable through a key change and lose the old key after re-wrapping", async () => {
    const K2 = crypto.randomBytes(32).toString("base64"), k = await storage.put(Buffer.from("secret plan"));
    await assert.rejects(createStorage({ dir, masterKey: K2 }).get(k));
    const both = createStorage({ dir, masterKey: K2, previousKeys: [KEY] });
    assert.equal((await both.get(k)).toString(), "secret plan");
    assert.equal(await both.rewrap(k), true); assert.equal(await both.rewrap(k), false);
    assert.equal((await createStorage({ dir, masterKey: K2 }).get(k)).toString(), "secret plan");
    await assert.rejects(storage.get(k));
    const box = createSecretBox([KEY]); assert.equal(createSecretBox([K2, KEY]).open(box.seal("s")), "s"); assert.throws(() => createSecretBox([K2]).open(box.seal("s")));
  });
});

describe("library approvals and law changes", () => {
  const KEYA = "CITE|1|SA";
  const web = (f) => JSON.parse(readFileSync(new URL("../../web/" + f, import.meta.url), "utf8"));
  const found = globalThis.DPW_LIB.items(web("methodology.json"), web("obligations.json"), web("alignment.json")).find((i) => i.key === KEYA);
  const ITEMA = { key: KEYA, ref: found.ref, text: found.text };
  test("only a named reviewer can approve, and the record says who, what and when", async () => {
    const a = ids.a;
    assert.ok(entries.has(KEYA));
    assert.equal((await a.post("/api/library/approvals", { key: KEYA, action: "approve", qualification: "Counsel" })).status, 403);
    assert.equal((await a.patch("/api/users/" + ids.user, { canApprove: true })).status, 403, "client users can never be reviewers");
    // The admin names a consultant; nobody but a platform admin may.
    assert.equal((await a.patch("/api/users/" + ids.cons, { canApprove: true })).status, 200);
    await pool.query("UPDATE users SET mfa_enabled_at = now() WHERE id = $1", [ids.cons]);
    await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1,$2, now() + interval '1 hour')", [crypto.createHash("sha256").update("t").digest("hex"), ids.cons]);
    const c = client(); c.jar.dpw_sid = "t"; ids.c = c;
    assert.equal((await c.post("/api/library/approvals", { ...ITEMA, action: "approve" })).status, 400, "a qualification is needed");
    assert.equal((await c.post("/api/library/approvals", { key: "nope", action: "approve", qualification: "Counsel" })).status, 404);
    assert.equal((await c.post("/api/library/approvals", { ...ITEMA, text: "Older wording", action: "approve", qualification: "Counsel" })).status, 409, "only the wording on screen can be approved");
    assert.equal((await c.post("/api/library/approvals", { ...ITEMA, action: "approve", qualification: "Counsel" })).status, 200);
    const l = (await c.get("/api/library/approvals")).body; assert.equal(l.approvals.length, 1);
    assert.equal(l.approvals[0].name, "cons@x.test"); assert.equal(l.approvals[0].current, true); assert.ok(l.approvals[0].at);
    await pool.query("UPDATE library_approvals SET text_hash = 'old'");
    assert.equal((await c.get("/api/library/approvals")).body.approvals[0].current, false, "lapses when the wording changes");
    await c.post("/api/library/approvals", { key: KEYA, action: "revoke" });
    assert.equal((await c.get("/api/library/approvals")).body.approvals.length, 0);
    assert.equal((await pool.query("SELECT count(*)::int n FROM library_approvals")).rows[0].n, 1, "history is kept");
  });
  test("law changes list only assessments the user can see, and flag their actions", async () => {
    const st = (basis) => ({ v: 4, profile: { sector: "ALL", juris: { SA: "est" }, flags: {}, fw: {} }, basis });
    for (const [o, b] of [[orgA, { SA: "2026-11-28" }], [orgB, { SA: "2099-01-01" }]]) await pool.query("INSERT INTO assessments (org_id, name, state) VALUES ($1,'x',$2)", [o, st(b)]);
    const mine = (await ids.c.get("/api/law-changes")).body.assessments;
    assert.equal(mine.length, 1); assert.ok(mine[0].changes > 0);
    const all = (await ids.a.get("/api/law-changes")).body.assessments; assert.equal(all.length, 2); assert.equal(all.find((x) => x.orgId === orgB).changes, 0);
    await pool.query("INSERT INTO remediation_actions (org_id, source, source_ref, title) VALUES ($1,'initiative','C01','t')", [orgA]);
    assert.equal((await ids.c.post("/api/actions/law-flags", { orgId: orgB, items: [{ ref: "C01", note: "n" }] })).status, 403);
    assert.equal((await ids.c.post("/api/actions/law-flags", { orgId: orgA, items: [{ ref: "C01", note: "New rule" }] })).body.flagged, 1);
    const act = (await ids.c.get("/api/actions?org=" + orgA)).body.actions[0]; assert.equal(act.lawFlag, "New rule");
    await ids.c.post("/api/actions/law-flags", { orgId: orgA, items: [{ ref: "C01", note: "Second rule" }] });
    await ids.c.post("/api/actions/law-flags", { orgId: orgA, items: [{ ref: "C01", note: "Second rule" }] });
    assert.equal((await ids.c.get("/api/actions?org=" + orgA)).body.actions[0].lawFlag, "New rule; Second rule", "an unchecked flag is kept");
    assert.equal((await ids.c.post("/api/actions/law-flags", { orgId: orgA, items: [{ ref: "C01", note: "" }] })).status, 400);
    assert.equal((await ids.c.patch("/api/actions/" + act.id, { clearLawFlag: true })).body.action.lawFlag, "");
  });
  test("the rate limit is shared between app instances", async () => {
    await pool.query("DELETE FROM rate_limits");
    const s2 = createApp({ pool, cfg, storage }).listen(0); let last;
    for (let i = 0; i < 41; i++) last = await client().call("POST", (i % 2 ? base : `http://localhost:${s2.address().port}`) + "/api/auth/login", { email: "no@x.test", password: "x" });
    s2.close(); assert.equal(last.status, 429); assert.ok(last.headers.get("retry-after"));
  });
});

describe("first sign-in and recovery", () => {
  test("a brand-new staff member can set up two-step sign-in, then accept the terms, then work", async () => {
    await pool.query("DELETE FROM rate_limits");
    const id = await addUser("new.staff@x.test", "consultant");
    await pool.query("UPDATE users SET terms_version = NULL WHERE id = $1", [id]);
    const c = await login("new.staff@x.test");
    assert.equal((await c.get("/api/orgs")).body.error, "mfa_setup_required");
    const s = await c.post("/api/auth/mfa/setup", { password: PW }); assert.equal(s.status, 200, s.text);
    assert.equal((await c.post("/api/auth/mfa/enable", { code: code(s.body.secret, stepNow()) })).status, 200);
    assert.equal((await c.get("/api/orgs")).body.error, "terms_required");
    assert.equal((await c.post("/api/auth/terms", { version: cfg.termsVersion, accept: true })).status, 200);
    assert.equal((await c.get("/api/orgs")).status, 200);
  });
  test("create-admin lets back in an admin who lost the second step", async () => {
    const id = await addUser("lost@x.test", "platform_admin");
    await pool.query("UPDATE users SET mfa_enabled_at = now(), mfa_secret = 'x', mfa_recovery = '{a}' WHERE id = $1", [id]);
    execFileSync(process.execPath, ["scripts/create-admin.js", "lost@x.test"], { env: { ...process.env, DATABASE_URL: DB } });
    const u = (await pool.query("SELECT mfa_enabled_at, mfa_secret, mfa_recovery FROM users WHERE id = $1", [id])).rows[0];
    assert.deepEqual([u.mfa_enabled_at, u.mfa_secret, u.mfa_recovery], [null, null, []]);
  });
  test("erasing a reviewer removes their name and ends their approvals", async () => {
    const id = await addUser("rev@x.test", "consultant");
    await pool.query("INSERT INTO library_approvals (entry_key, text_hash, approver_id, approver_name, qualification) VALUES ('AI|AI-1','h',$1,'Rev Name','Counsel')", [id]);
    assert.equal((await ids.a.call("DELETE", "/api/users/" + id)).status, 200);
    const a = (await pool.query("SELECT approver_name, withdrawn_at FROM library_approvals WHERE approver_id = $1", [id])).rows[0];
    assert.equal(a.approver_name, "Erased user"); assert.ok(a.withdrawn_at);
  });
});
