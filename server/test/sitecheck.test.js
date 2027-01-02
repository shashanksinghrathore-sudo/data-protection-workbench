// Website test (step 2.1) and system updates (step 4.5) on the server: who may open a page, which addresses are refused, and what each side can change.
// Run with: TEST_DATABASE_URL=postgres://... npm test   (the database is wiped first)
import assert from "node:assert/strict";
import http from "node:http";
import zlib from "node:zlib";
import { after, before, test } from "node:test";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { createPool } from "../src/db.js";
import { migrate } from "../src/migrate.js";
import { hashPassword } from "../src/security.js";
import { createSiteFetcher, isPublicAddress } from "../src/sitefetch.js";

const DB = process.env.TEST_DATABASE_URL, PW = "Correct-horse-42";
if (!DB) throw new Error("Set TEST_DATABASE_URL to a disposable PostgreSQL database");
let pool, server, off, site, port, org, other, staff, outsider, client, calls = 0;
const local = () => createSiteFetcher({ allowAddress: (ip) => ip === "127.0.0.1", allowPort: () => true, resolve: async (h) => [{ address: h === "inside.test" ? "10.0.0.5" : "127.0.0.1", family: 4 }] });
const listen = (a) => new Promise((r) => { const s = a.listen(0, "127.0.0.1", () => r(s)); });
async function signedIn(email, role, orgId = null) {
  const id = (await pool.query("INSERT INTO users (email, name, role, org_id, password_hash, must_change_password, terms_version) VALUES ($1,$1,$2,$3,$4,false,$5) RETURNING id", [email, role, orgId, await hashPassword(PW), loadConfig({ mfaRequired: "off" }).termsVersion])).rows[0].id;
  let cookie = "";
  const call = async (method, p, body, srv = server) => { const res = await fetch(`http://127.0.0.1:${srv.address().port}${p}`, { method, headers: { "X-DPW": "1", cookie, "content-type": "application/json" }, body: body && JSON.stringify(body) }); if (res.headers.get("set-cookie")) cookie = res.headers.get("set-cookie").split(";")[0]; return { status: res.status, body: await res.json() }; };
  assert.equal((await call("POST", "/api/auth/login", { email, password: PW })).status, 200); call.id = id; return call;
}
before(async () => {
  process.env.DATABASE_URL = DB; process.env.DATA_REGION = "SA";
  pool = createPool(DB); await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;"); await migrate(pool);
  site = await listen(http.createServer((q, r) => { calls++;
    if (q.url === "/go") { r.writeHead(302, { location: "/page?session=secret", "set-cookie": "first=secret-value; Path=/" }); return r.end(); }
    if (q.url === "/in") { r.writeHead(302, { location: "http://inside.test/" }); return r.end(); }
    if (q.url === "/loop") { r.writeHead(302, { location: "/loop" }); return r.end(); }
    if (q.url === "/file") { r.writeHead(302, { location: "file:///etc/passwd" }); return r.end(); }
    if (q.url === "/json") { r.writeHead(200, { "content-type": "application/json" }); return r.end("{}"); }
    if (q.url === "/bomb") { r.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" }); return r.end(zlib.gzipSync(Buffer.alloc(9e6, 65))); }
    r.writeHead(200, { "content-type": "text/html", "x-internal": "no", "set-cookie": "sid=abc; Secure" }); r.end("<html><body>Hello</body></html>"); }));
  port = site.address().port; const cfg = { mfaRequired: "off", cookieSecure: false };
  server = await listen(createApp({ pool, cfg: loadConfig({ ...cfg, siteCheck: true }), siteFetch: local() })); off = await listen(createApp({ pool, cfg: loadConfig(cfg), siteFetch: local() }));
  org = (await pool.query("INSERT INTO organisations (name, data_region) VALUES ('Org','SA') RETURNING id")).rows[0].id; other = (await pool.query("INSERT INTO organisations (name, data_region) VALUES ('Other','SA') RETURNING id")).rows[0].id;
  staff = await signedIn("admin@intellect.test", "platform_admin"); outsider = await signedIn("cons@intellect.test", "consultant"); client = await signedIn("user@a.test", "client_admin", org);
});
after(async () => { site.close(); server.close(); off.close(); await pool.end(); });

test("private, internal and special addresses are not public", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "fe80::1", "fc00::1", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "64:ff9b::7f00:1", "2002:7f00:1::", "2001:db8::1", "not-an-ip"]) assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) assert.equal(isPublicAddress(ip), true, ip);
});
test("the real fetcher refuses internal addresses, other ports, credentials and other schemes", async () => {
  const f = createSiteFetcher(), n = calls;
  for (const u of ["http://127.0.0.1/", "http://[::1]/", "http://2130706433/", "http://0x7f.1/", "http://169.254.169.254/latest/meta-data", "http://localhost/"]) await assert.rejects(f(u), (e) => ["not_public", "not_found"].includes(e.code), u);
  for (const u of [`http://127.0.0.1:${port}/`, "http://a:b@example.com/", "file:///etc/passwd", "ftp://example.com/", "nonsense"]) await assert.rejects(f(u), { code: "bad_url" }, u);
  assert.equal(calls, n);
});
test("redirects are checked again, and size, type and count are limited", async () => {
  const f = local(), u = (p) => `http://shop.test:${port}${p}`, ok = await f(u("/go"));
  assert.equal(ok.html, "<html><body>Hello</body></html>"); assert.equal(ok.url, u("/page")); assert.deepEqual(ok.cookies, [{ name: "first", secure: false }, { name: "sid", secure: true }]); assert.ok(!JSON.stringify(ok).includes("secret")); assert.equal(ok.headers["x-internal"], undefined);
  for (const [p, code] of [["/in", "not_public"], ["/loop", "redirects"], ["/file", "bad_url"], ["/json", "not_html"], ["/bomb", "too_large"]]) await assert.rejects(f(u(p)), { code }, p);
});
test("only staff with access may open a page, with the agreement recorded, and it is audited", async () => {
  const b = { orgId: org, url: `http://shop.test:${port}/page`, agreed: true };
  assert.equal((await client("POST", "/api/site-check", b)).status, 403); assert.equal((await outsider("POST", "/api/site-check", b)).status, 403);
  assert.equal((await staff("POST", "/api/site-check", { ...b, agreed: false })).status, 400); assert.equal((await staff("POST", "/api/site-check", b, off)).status, 503);
  assert.equal((await staff("POST", "/api/site-check", { ...b, url: "http://inside.test/" })).status, 400);
  const r = await staff("POST", "/api/site-check", b); assert.equal(r.status, 200); assert.match(r.body.html, /Hello/);
  const a = (await pool.query("SELECT action, target FROM audit_log WHERE action LIKE 'site_check%' ORDER BY id")).rows; assert.deepEqual(a.map((x) => [x.action, x.target]), [["site_check_failed", "inside.test"], ["site_checked", "shop.test"]]);
});
test("a client gives links and shows updates, but never sees or changes the test and the decision", async () => {
  const state = { v: 4, profile: { name: "Org" }, ut: { c4: { r: "N", obs: "Internal finding" } }, utAuto: [{ id: "a" }], chg: { cookies: { dec: { ok: false } } }, sysReq: { cookies: { t: "Hold back trackers", test: "Record", at: "2027-01-01T00:00:00Z", internal: "x", dec: { ok: false, at: "2027-01-02T00:00:00Z", note: "Still loads", by: "Staff name" } } } };
  const id = (await staff("POST", "/api/assessments", { orgId: org, name: "A", state })).body.assessment.id, get = async (c) => (await c("GET", "/api/assessments/" + id)).body.assessment;
  const a = await get(client); assert.equal(a.state.ut, undefined); assert.equal(a.state.utAuto, undefined); assert.equal(a.state.chg, undefined); assert.deepEqual(a.state.sysReq.cookies, { t: "Hold back trackers", test: "Record", ask: "", at: "2027-01-01T00:00:00Z", dec: { ok: false, at: "2027-01-02T00:00:00Z", note: "Still loads" } });
  const put = await client("PUT", "/api/assessments/" + id, { version: a.version, state: { ...a.state, applinks: { list: [{ id: "l", type: "web", url: "https://a.example" }], ok: true }, ut: { c4: { r: "C" } }, sysReq: { cookies: { dec: { ok: true } } }, sysA: { cookies: { note: "Done", done: true }, other: { note: "not asked" } } } });
  assert.equal(put.status, 200); const s = (await get(staff)).state; assert.equal(s.ut.c4.r, "N"); assert.equal(s.sysReq.cookies.dec.ok, false); assert.equal(s.applinks.list.length, 1); assert.deepEqual(Object.keys(s.sysA), ["cookies"]);
});
