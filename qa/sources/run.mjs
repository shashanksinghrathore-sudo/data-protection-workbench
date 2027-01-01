// Real-world input: template text left in a RoPA, sources that contradict each other, recordings, store pages, SAMA scope.
// Everything here is invented. Usage: node tools/build-prototype.mjs && node qa/sources/run.mjs
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = new URL("../../prototype/", import.meta.url).pathname, vend = new URL("../../web/vendor/", import.meta.url).pathname, shots = process.argv[2];
const TYPES = { html: "text/html", json: "application/json", js: "text/javascript", mjs: "text/javascript" };
const srv = http.createServer((q, r) => { let u = q.url.split("?")[0]; if (u.endsWith("/")) u += "index.html"; const f = path.join(root, path.normalize(u)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(0);
await new Promise((r) => srv.once("listening", r));
const b = await chromium.launch(), errs = [];
// The library downloads come from web/vendor, so the test needs no network.
const LIBF = [[/docx@/, /^docx/], [/jspdf-autotable/, /autotable/], [/jspdf@/, /^jspdf-?\d/], [/jszip/, /^jszip/], [/pdf\.worker/, /pdfjs.*worker/], [/pdf\.min/, /pdfjs.*legacy\.min/]], vf = fs.readdirSync(vend);
async function open(url) { const c = await b.newContext({ viewport: { width: 1280, height: 950 }, acceptDownloads: true }), p = await c.newPage(); p.on("pageerror", (e) => errs.push(url + " " + e.message)); await p.route(/^https:/, (rt) => { const u = rt.request().url(), m = LIBF.find(([x]) => x.test(u)), f = m && vf.find((n) => m[1].test(n)); return f ? rt.fulfill({ path: vend + f, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" } }) : rt.abort(); }); await p.goto(`http://localhost:${srv.address().port}/${url}`); await p.waitForFunction(() => typeof X !== "undefined" && X); return p; }
let bad = 0, n = 0; const T = async (name, f) => { n++; try { const r = await f(); console.log("PASS", name, r ? "- " + r : ""); } catch (e) { bad++; console.log("FAIL", name, "-", e.message.slice(0, 900)); } };
const ok = (v, m) => { if (!v) throw Error(typeof m === "string" ? m : JSON.stringify(m)); };
const A0 = await open(""), tmp = fs.mkdtempSync("/tmp/dpw-sources-");const org = (o) => A0.evaluate((o) => { S = blank(); S.profile.name = "Dune Pay (UAT)"; S.profile.sector = o.sector || "FIN"; S.profile.licence = o.licence ?? "PSP"; (o.est || ["SA"]).forEach((j) => (S.profile.juris[j] = "est")); S.profile.q = o.q || {}; changed(); }, o);
const EG = "[Examples (for reference only): \n- data is encrypted;\n- access is restricted]";
const upload = async (sheets, name) => { const b64 = await A0.evaluate(async (sh) => { await loadScript(LIB.xlsx); const wb = XLSX.utils.book_new(); sh.forEach(([n, r]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(r), n)); return XLSX.write(wb, { type: "base64", bookType: "xlsx" }); }, sheets); await go("1.2"); await A0.setInputFiles("#f-up", { name, mimeType: "application/octet-stream", buffer: Buffer.from(b64, "base64") }); await A0.waitForSelector("#b-up-apply"); };
const go = (s) => A0.evaluate((s) => go(s), s);
const page = (html) => A0.evaluate((h) => pageFindings(h), html), har = (e) => A0.evaluate((e) => harFindings({ log: { entries: e } }), e);
const E = (url, o = {}) => ({ startedDateTime: "2026-12-01T10:00:00Z", request: { url }, response: { status: 200, headers: o.h || [], cookies: o.c || [], content: { mimeType: o.m || "application/javascript" } } });
const find = (r, ck, lv) => r.f.filter((x) => x.ck === ck && x.lv === lv).map((x) => x.t).join(" ");

await T("Payment licensees get the 2023 SAMA regulations, not the ones they replaced", async () => {
  await org({}); const r = await A0.evaluate(() => X.regs.SA.map((x) => [x.name, x.tier, rdNow(x), (setFor(x.key) || {}).id || ""]));
  ok(!r.some((x) => /Payment Services Provider Regulations/.test(x[0])), "the 2020 regulations are still listed"); ["SAMA-PSP", "SAMA-PDPL", "SAMA-FCP", "SAMA-CIRC"].forEach((i) => ok(r.some((x) => x[3] === i && x[2] === "apply"), i + " missing"));
  ok(r.filter((x) => /accreditation certificate|legal opinion|Secondary Use/i.test(x[0])).every((x) => x[2] === "ref"), "optional rules are shown as applying");
  await org({ licence: "BANK" }); ok(!(await A0.evaluate(() => X.insts.some((x) => x.on && x.set && x.set.id === "SAMA-PSP"))), "payment rules on for a bank");
  const m = await A0.evaluate(() => { const s = blank(), o = "SA|Payment Services Provider Regulations (Customer Protection: 11.6 Data protection and confidentiality)"; s.instSt[o] = "P"; migrateState(s); return s.instSt; }); ok(Object.keys(m).join() === "SA|Implementing Regulations of the Law of Payments and Payment Services", m);
});
await T("Template text in a RoPA counts as blank, and the gaps follow", async () => {
  await org({ q: { xb: "ns", data: ["id", "hlt"] } }); const H = ["Processing activity", "Purpose of processing", "Legal basis", "Categories of personal data", "Categories of data subjects", "Retention period"];
  const cols = await A0.evaluate(() => ropaExportCols().map((c) => [c[0], c[1]])), val = { activity: 0, purpose: "Service", basis: "Legitimate interest", cats: "Name, health condition", subjects: "Customers", retention: "1 year", systems: "[please specify]", recipients: EG, transfer: "[please specify]", toms: EG, volume: "Less than 100", t_linking: "Yes" };
  const rows = Array.from({ length: 24 }, (_, i) => cols.map(([k]) => (k === "activity" ? "Activity " + (i + 1) : k === "toms" && i === 0 ? EG + "\nAccess reviewed each quarter" : k === "t_sensitive" ? (i < 2 ? "Yes" : "No") : val[k] ?? "")));
  await upload([["Operations", [cols.map((c) => c[1]), ...rows]]], "ropa.xlsx"); await A0.click("#b-up-apply");
  const r = await A0.evaluate(() => ({ n: S.ropa.length, toms: S.ropa.filter((x) => placeholder(x.toms)).length, share: X.rows.filter((x) => x.i.share).length, st: S.pdpl, a15: X.pdpl.some((x) => x.a.n === 15), xc: xChecks().map((x) => x.id) }));
  ok(r.n === 24 && r.toms === 23 && r.share === 0, r); ok(r.a15 && r.st["15.0"] === "N" && r.st["8.0"] === "P" && r.st["10.1"] === "P" && r.st["1.2"] === "P", r.st); ok(r.xc.includes("xc:same") && r.xc.includes("xc:lisens"), r.xc);
});
await T("Yes with work still to come is partial, and passed-on questions stay open", async () => {
  const r = await A0.evaluate(() => [suggestNdmo("Yes", ""), suggestNdmo("Yes", "Not yet defined"), suggestNdmo("Yes, planned for March"), suggestNdmo("No", "in progress"), TOANS.test("Legal team to respond."), TOANS.test("We respond to requests in 10 days")]); ok(r.join() === "C,P,P,N,true,false", r);
  await org({ q: {} }); const q = await A0.evaluate(() => survAll().find((d) => d[0] === "PDP")); await upload([["Assessment Survey", [["#", "Domain", "Question", "Response", "Evidences, if any"], ["1", q[1], q[2][0], "", "Security team to respond."], ["2", q[1], q[2][1], "No", ""]]]], "survey.xlsx"); ok(/1 questionnaire answer/.test(await A0.innerText(".up-files")) && /1 passed to another team/.test(await A0.innerText(".up-files")), await A0.innerText(".up-files")); await A0.click("#b-up-apply");
  ok(await A0.evaluate(() => !(S.survey["PDP.0"] || {}).r && S.survey["PDP.1"].r === "No"), "answers");
});
const POL = "Privacy notice. Dune Pay (UAT) is the controller. Contact: privacy@example.com. Data Protection Officer: dpo@example.com. We collect your name. Purpose: to run the service. Legal basis: agreement. Optional fields are marked. We share data with processors. We transfer data outside the country. We retain it for one year, store it in the country and destroy it after that. Your rights: access and correct. You can withdraw consent. Optional cookies need your consent. Automated decisions are explained. We keep it secure. Last updated: 1 December 2026. ";
await T("Sources that disagree are listed as open items, and nothing is decided", async () => {
  const r = await A0.evaluate((t) => { fileAdd("notice.txt", t, "notice"); S.utAuto = [{ id: "a", f: [{ lv: "bad", ck: "c4", t: "x" }, { lv: "warn", ck: "t2", t: "y" }] }]; S.profile.q.xb = "n"; S.rfi[4] = { avail: "No", doc: "roles.docx" }; const before = JSON.stringify(S.pdpl); changed(); return { ids: xChecks().map((x) => x.id), same: before === JSON.stringify(S.pdpl), sheet: openSheet()[2].some((x) => String(x[0]).startsWith("xc:")) }; }, POL);
  ["xc:dpo", "xc:xfer", "xc:cookie", "xc:rfi4"].forEach((i) => ok(r.ids.includes(i), i + " not in " + r.ids)); ok(r.same && !r.sheet, r); await go("2.1"); ok(/Answers that do not agree/.test(await A0.innerText("#main")), "not shown in 2.1");
});
await T("A notice must name the authority of the country in scope", async () => {
  const st = (t) => A0.evaluate((t) => { const c = IN.check("notice", t, areaOn).find((x) => x.k === "complain"); return c.st + "|" + (c.need || ""); }, t);
  await org({}); ok((await st(POL + "You can complain to the central bank.")) === "weak|SDAIA", await st(POL + "You can complain to the central bank.")); ok((await st(POL + "You can complain to SDAIA.")) === "ok|", "SDAIA"); ok(await A0.evaluate((t) => IN.check("notice", t, areaOn).some((c) => c.k === "means"), POL), "collection, storage and destruction");
  await org({ est: ["UK"], licence: "" }); ok((await st(POL + "You can complain to SDAIA.")).startsWith("weak"), "UK"); ok((await st(POL + "You can complain to the ICO.")) === "ok|", "ICO"); ok(await A0.evaluate((t) => !IN.check("notice", t, areaOn).some((c) => c.k === "means"), POL), "Saudi point asked in the UK");
  for (const j of ["SA", "UK", "QA", "DE", "KE"]) { await org({ est: [j], licence: "", sector: "ALL" }); const bad = await A0.evaluate(() => { const t = docText({ blocks: draftBlocks("notice") }); return IN.check("notice", t, areaOn).filter((c) => c.st !== "ok").map((c) => c.t); }); ok(!bad.length, j + " draft notice: " + bad); }
});
await T("Arabic: a notice is checked, other documents are left to a person", async () => {
  await org({}); const ar = "سياسة الخصوصية لشركة الكثبان. جهة التحكم هي الشركة ويمكن التواصل معها عبر البريد. مسؤول حماية البيانات. البيانات التي يتم جمعها والغرض منها والمسوغ النظامي. بيانات اختيارية. مشاركة البيانات مع أطراف أخرى. نقل البيانات خارج المملكة. مدة الاحتفاظ ثم إتلاف البيانات وطريقة تخزين البيانات. حقوق صاحب البيانات في الوصول والتصحيح وسحب الموافقة. المعالجة الآلية. حماية البيانات. تاريخ آخر تحديث. ";
  const r = await A0.evaluate((t) => ({ a: IN.check("notice", t, areaOn).filter((c) => c.st !== "ok").map((c) => c.k), b: IN.check("notice", t + "تقديم شكوى إلى سدايا.", areaOn).filter((c) => c.st !== "ok").map((c) => c.k), o: IN.check("retention", t, areaOn).length }), ar); ok(r.a.join() === "complain" && !r.b.length && r.o === 0, r);
  await A0.evaluate((t) => { fileAdd("retention-ar.txt", t, "retention"); changed(); }, ar); await go("4.1"); const t = await A0.locator('[data-keep="pol-retention"]').innerText(); ok(/a person must check it/.test(t) && !/covers every required point/.test(t), t.slice(0, 200));
});
await T("A recording shows proxied analytics, long cookies, regions abroad and missing headers", async () => {
  const r = await har([E("https://www.example.com/", { m: "text/html", h: [{ name: "content-type", value: "text/html" }, { name: "Set-Cookie", value: "src=direct; Path=/; Max-Age=2592000\nph_phc_abc_posthog=1; Path=/; Max-Age=31536000; Secure" }] }), E("https://e.example.com/array/phc_abc/config.js"), E("https://o1.ingest.us.sentry.io/api/1/envelope/"), E("https://api.fingerprint.example.net/v2")]);
  ok(/PostHog/.test(find(r, "c4", "bad")) && /365 days/.test(find(r, "c4", "bad")), r); ok(/src/.test(find(r, "x3", "warn")) && !/ph_phc/.test(find(r, "x3", "warn")), "secure"); ok(/United States/.test(find(r, "t2", "warn")), "region"); ok(/Strict-Transport/.test(find(r, "x1", "warn")), "hsts"); ok(/fingerprinting, error monitoring/.test(find(r, "t1", "warn")), "services"); ok(find(r, "c3", "warn"), "banner");
  const c = await har([E("https://www.example.com/", { m: "text/html", h: [{ name: "strict-transport-security", value: "max-age=1" }] }), E("https://cdn.example.com/about-us.js"), E("https://business.example.com/campus.js")]); ok(!c.f.some((x) => x.lv === "bad" || x.lv === "warn"), c);
});
await T("Store pages are read, and contradictions are flagged", async () => {
  await org({ q: { data: ["id", "fin"] } }); const P = (b) => page(`<html><head><title>Dune on Google Play</title><link rel="canonical" href="https://play.google.com/store/apps/datasafety"></head><body>${b.split("|").map((x) => `<div>${x}</div>`).join("")}</body></html>`);
  let r = await P("Data shared|Personal info|Name|Installed apps|No data collected|Security practices"); ok(r.kind === "Store page" && /One of the two is wrong/.test(find(r, "p3", "bad")) && /financial data/.test(find(r, "p3", "warn")) && /installed apps/.test(find(r, "s1", "warn")), r);
  r = await P("Data collected|Personal info|Financial info|Security practices"); ok(!r.f.some((x) => x.lv === "bad" || x.lv === "warn"), r); r = await P("Data safety|No data collected|See details"); ok(r.f.length === 1 && r.f[0].lv === "info", r);
  r = await page('<html><head><title>Dune on the App Store</title><link rel="canonical" href="https://apps.apple.com/app/1"></head><body><h2>App Privacy</h2><p>Data Used to Track You</p><p>Location</p><p>Data Linked to You</p><p>Contact Info</p><p>Financial Info</p><h2>Accessibility</h2></body></html>'); ok(/track people.*Location/.test(find(r, "c4", "warn")), r);
  ok((await page("<html><head><title>Shop</title></head><body><p>Get it on Google Play</p><a href='/privacy'>Privacy</a></body></html>")).kind === "Web page", "ordinary page read as a store page");
});
ok(!errs.length, errs.join("\n")); console.log(`${n - bad} of ${n} passed`); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
