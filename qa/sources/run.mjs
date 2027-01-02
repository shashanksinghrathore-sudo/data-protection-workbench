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
const upload = async (sheets, name) => { const b64 = await A0.evaluate(async (sh) => { await loadScript(LIB.xlsx); const wb = XLSX.utils.book_new(); sh.forEach(([n, r]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(r), n)); return XLSX.write(wb, { type: "base64", bookType: "xlsx" }); }, sheets); await go("1.2"); await A0.setInputFiles("#f-up", { name, mimeType: "application/octet-stream", buffer: Buffer.from(b64, "base64") }); await A0.waitForSelector("#b-up-apply", { timeout: 6000 }); };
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
  ["xc:dpo", "xc:xfer", "xc:cookie", "xc:rfi4"].forEach((i) => ok(r.ids.includes(i), i + " not in " + r.ids)); ok(r.same && !r.sheet, r); await A0.evaluate(() => (ui.sub["1.4"] = "ask")); await go("1.4"); ok(/Answers that do not agree/.test(await A0.innerText("#main")), "not shown in 2.1");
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
  ok(/PostHog/.test(find(r, "c4", "bad")) && /365 days/.test(find(r, "c4", "bad")), r); ok(/src/.test(find(r, "x1", "warn")) && !/ph_phc/.test(find(r, "x1", "warn")), "secure"); ok(/United States/.test(find(r, "t2", "warn")), "region"); ok(/Strict-Transport/.test(find(r, "x1", "warn")), "hsts"); ok(/fingerprinting, error monitoring/.test(find(r, "t1", "warn")), "services"); ok(find(r, "c3", "warn"), "banner");
  const c = await har([E("https://www.example.com/", { m: "text/html", h: [{ name: "strict-transport-security", value: "max-age=1" }] }), E("https://cdn.example.com/about-us.js"), E("https://business.example.com/campus.js")]); ok(!c.f.some((x) => x.lv === "bad" || x.lv === "warn"), c);
});
await T("Store pages are read, and contradictions are flagged", async () => {
  await org({ q: { data: ["id", "fin"] } }); const P = (b) => page(`<html><head><title>Dune on Google Play</title><link rel="canonical" href="https://play.google.com/store/apps/datasafety"></head><body>${b.split("|").map((x) => `<div>${x}</div>`).join("")}</body></html>`);
  let r = await P("Data shared|Personal info|Name|Installed apps|No data collected|Security practices"); ok(r.kind === "Store page" && /One of the two is wrong/.test(find(r, "p3", "bad")) && /financial data/.test(find(r, "p3", "warn")) && /installed apps/.test(find(r, "s1", "warn")), r);
  r = await P("Data collected|Personal info|Financial info|Security practices"); ok(!r.f.some((x) => x.lv === "bad" || x.lv === "warn"), r); r = await P("Data safety|No data collected|See details"); ok(r.f.length === 1 && r.f[0].lv === "info", r);
  r = await page('<html><head><title>Dune on the App Store</title><link rel="canonical" href="https://apps.apple.com/app/1"></head><body><h2>App Privacy</h2><p>Data Used to Track You</p><p>Location</p><p>Data Linked to You</p><p>Contact Info</p><p>Financial Info</p><h2>Accessibility</h2></body></html>'); ok(/track people.*Location/.test(find(r, "c4", "warn")), r);
  ok((await page("<html><head><title>Shop</title></head><body><p>Get it on Google Play</p><a href='/privacy'>Privacy</a></body></html>")).kind === "Web page", "ordinary page read as a store page");
});
await T("A yes with details is a transfer, and a conditional note is not an answer", async () => {
  const r = await A0.evaluate(() => [["Yes", "Yes, cloud in Ireland", "yes - partly", "Yes / No", "No"].map(yes), ["Yes, cloud", "No", "N/A", "Internal", "If the vendor is abroad, use clauses", "[please specify]", ""].map(xferOpen)]);
  ok(JSON.stringify(r) === "[[true,true,true,false,false],[false,false,false,false,true,true,true]]", r);
});
await T("Real answers are kept, and finished controls stay finished", async () => {
  const r = await A0.evaluate(() => ({ to: ["Yes, we have a team to respond to data subject requests", "Pending requests are closed in 10 days", "Security team to respond.", "Pending", "Awaiting input from HR"].map((t) => TOANS.test(t)), s: ["Records will be kept for ten years", "The draft is checked by Legal before release", "Not yet defined", "Policy will be shared", "Planned for March", "In progress"].map((t) => suggestNdmo("Yes", t)) }));
  ok(JSON.stringify(r.to) === "[false,false,true,true,true]", r.to); ok(r.s.join("") === "CCPPPP", r.s);
  const e = await A0.evaluate((x) => [x + " Stored in Riyadh [HQ]", x, "Example Logistics (reference customer)"].map(noEg), EG); ok(e[0] === "Stored in Riyadh [HQ]" && !e[1] && e[2] === "Example Logistics (reference customer)", e);
});
await T("Several RoPA files fill each other in, and different answers go to a person", async () => {
  await org({ q: { xb: "ns" } }); const H = ["Processing activity", "Purpose of processing", "Legal basis", "Categories of personal data", "Is data transferred outside the Kingdom?", "Retention period"], mk = (t, r, b) => [H, ["Payroll", "Pay staff", b, "Name", t, r]];
  const cols = await A0.evaluate(() => Object.fromEntries(ropaExportCols().map((c) => [c[0], c[1]]))); H.splice(0, 6, cols.activity, cols.purpose, cols.basis, cols.cats, cols.transfer, cols.retention);
  const b64 = async (rows) => Buffer.from(await A0.evaluate(async (r) => { await loadScript(LIB.xlsx); const w = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(w, XLSX.utils.aoa_to_sheet(r), "HR"); return XLSX.write(w, { type: "base64", bookType: "xlsx" }); }, rows), "base64");
  await upload([["X", [["a"]]]], "blank.xlsx").catch(() => {}); await go("1.2"); await A0.setInputFiles("#f-up", [{ name: "one.xlsx", mimeType: "application/octet-stream", buffer: await b64(mk("[please specify]", "", "Contract")) }, { name: "two.xlsx", mimeType: "application/octet-stream", buffer: await b64(mk("Yes, cloud in Ireland", "5 years", "Consent")) }]);
  await A0.waitForFunction(() => UP.props.some((p) => p.g === "ropa" && p.src.includes("two.xlsx"))); await A0.click("#b-up-apply"); const r = await A0.evaluate(() => ({ r: S.ropa, x: xChecks().map((x) => x.id), t: X.rows[0].i.transfer }));
  ok(r.r.length === 1 && r.t && r.r[0].retention === "5 years" && r.r[0].basis === "Contract" && /legal basis: "Contract" \(one\.xlsx\) or "Consent" \(two\.xlsx\)/.test(r.r[0].diff), r); ok(r.x.includes("xc:files"), r.x);
});
await T("A record laid out in columns is read, a blank form says so, and a questionnaire is not a record", async () => {
  await org({ q: {} }); const L = [["Processing Activity / Module", "Sign-up", "Support"], ["Purpose(s) of Processing", "Open accounts", "Answer questions"], ["Categories of Personal Data", "Name", "Email"], ["Legal Basis / Condition", "Contract", "Contract"], ["Recipients / Data Processors", "Example KYC", "Example Desk"], ["Cross-Border Transfers", "If the vendor is abroad, use clauses", "No"], ["Security & Safeguards", "Encryption", "Access control"]];
  await upload([["Sheet1", L]], "map.xlsx"); const r = await A0.evaluate(() => UP.props.filter((p) => p.g === "ropa").map((p) => p.data)); ok(r.length === 2 && r[0].activity === "Sign-up" && r[1].recipients === "Example Desk", r);
  await org({ q: {} }); await upload([["Systems", [["#", "System name", "Owner", "Vendor", "Data held"], ["1", "", "", "", ""], ["2", "", "", "", ""]]]], "systems.xlsx").catch(() => {}); ok(/blank form/.test(await A0.innerText(".up-files")), "blank form");
  const q = [["#", "Domain", "Question", "Response", "Evidences, if any"], ["1", "PDP", "Is the processing activity recorded with its purpose?", "Yes", "x"], ["2", "PDP", "Are lawful bases documented?", "Yes", "x"], ["3", "PDP", "Is retention defined?", "No", ""], ["4", "PDP", "Is security tested?", "No", ""], ["5", "PDP", "Who is the recipient?", "Team", ""]];
  ok(!(await A0.evaluate((a) => ropaDown(a, "Assessment Survey").length, q)), "questionnaire read as a record");
});
await T("A slide deck of regulator findings is matched with the common list for a person to confirm", async () => {
  await org({ q: {} }); await go("1.2"); const b = await A0.evaluate(async () => { await loadScript(LIB.zip); const z = new JSZip(), sl = (t) => `<p:sld xmlns:a="a" xmlns:p="p">${t.map((x) => `<a:p><a:r><a:t>${x}</a:t></a:r></a:p>`).join("")}</p:sld>`; z.file("ppt/slides/slide1.xml", sl(["Regulator observations"])); z.file("ppt/slides/slide2.xml", sl(["It was observed that no data loss prevention (DLP) solution is in place and SIEM is not integrated.", "The regulator noted that visitors&apos; badges are not collected at the front desk on weekends."])); return z.generateAsync({ type: "base64" }); });
  await A0.setInputFiles("#f-up", { name: "regulator observations.pptx", mimeType: "application/octet-stream", buffer: Buffer.from(b, "base64") }); await A0.waitForFunction(() => UP.props.filter((p) => p.g === "obs").length === 2);
  const r = await A0.evaluate(() => UP.props.filter((p) => p.g === "obs").map((p) => [p.lib != null ? M.sama[p.lib][1] : "", p.on])); ok(/DLP/.test(r[0][0]) && r[1][0] === "" && r[1][1] === false, r); await A0.click("#b-up-apply"); ok((await A0.evaluate(() => S.sama.length)) === 1, "only the confirmed finding is kept");
});
await T("Not sure about transfers: the deciding question is asked, and a no settles it", async () => {
  await org({ q: { xb: "ns" } }); const r = await A0.evaluate(() => { const i = dpqItems().find((x) => /another country store or see/.test(x.t)), a = !!X.c.flags.transfers; if (!i) return 0; (S.dpq = S.dpq || {})[i.k] = { a: "n" }; changed(); const n = !!X.c.flags.transfers; S.dpq[i.k].a = "y"; changed(); return [a, n, !!X.c.flags.transfers]; }); ok(JSON.stringify(r) === "[true,false,true]", r);
});
await T("Ordinary hosts, icons and deleted cookies are not findings", async () => {
  const H = { m: "text/html", h: [{ name: "strict-transport-security", value: "max-age=1" }, { name: "Set-Cookie", value: "_ga=; Path=/; Max-Age=0" }] }, r = await har([E("https://www.example.com/", H), E("https://sign-in.partner.net/a"), E("https://contact-us.partner.org/a"), E("https://www.cheap.com/x"), E("https://cdn.whatsapp.link/a"), E("https://www.example.com/icons/fingerprint.svg", { m: "image/svg+xml" })]);
  ok(!r.f.some((x) => x.lv === "bad" || x.ck === "t2" || (x.lv === "warn" && x.ck === "x3")), r.f); const g = await har([E("https://www.example.com/", H), E("https://www.google-analytics.com/g/collect?v=2&tid=G-1")]); ok(/Google Analytics/.test(find(g, "c4", "bad")) && !/own address/.test(JSON.stringify(g.f)), g.f);
  ok(/United States/.test(find(await har([E("https://www.example.com/", H), E("https://o1.ingest.us.sentry.io/a")]), "t2", "warn")), "a real region is missed");
  await org({ q: { data: ["fin"] } }); ok(/no data is collected/.test(find(await page('<html><head><title>Dune on Google Play</title><link rel="canonical" href="https://play.google.com/store/apps/datasafety"></head><body><div>Data safety</div><div>No data shared with third parties</div><div>No data collected</div></body></html>'), "p3", "bad")), "empty declaration");
});
await T("Old SAMA payment ratings move to the 2023 articles, and the worse one wins", async () => {
  await org({});
  const r = await A0.evaluate(() => { const s = blank(); s.req = { "SAMA-PSP|11.6-a": "C", "SAMA-PSP|11.6-b": "N", "SAMA-PSP|11.6-c": "P" }; s.reqEv = { "SAMA-PSP|11.6-a": "one", "SAMA-PSP|11.6-b": "two" }; migrateState(s); const ids = setFor("SA|Implementing Regulations of the Law of Payments and Payment Services") || X.insts.find((x) => x.set && x.set.id === "SAMA-PSP").set; return { q: s.req, e: s.reqEv, known: Object.keys(s.req).every((k) => JSON.stringify(ids).includes(k.split("|")[1])) }; });
  ok(r.q["SAMA-PSP|Art. 37(2)"] === "N" && r.q["SAMA-PSP|Art. 37(3)"] === "P" && Object.keys(r.q).length === 2 && r.known && /one; two/.test(r.e["SAMA-PSP|Art. 37(2)"]), r);
});
await T("Notices: withdrawal of consent, regulators by country, and Arabic stored as printed shapes", async () => {
  const st = (k, t) => A0.evaluate(([k, t]) => (IN.check("notice", t, areaOn).find((c) => c.k === k) || {}).st, [k, t]);
  await org({}); ok((await st("wd", POL.replace(/[^.]*withdraw[^.]*\./gi, "") + " You can withdraw money at any ATM.")) !== "ok", "cash"); ok((await st("wd", "You may withdraw your consent at any time.")) === "ok", "consent");
  await org({ est: ["AE", "DIFC"], licence: "", sector: "ALL" }); ok((await st("complain", POL + " You can complain to the DIFC Commissioner of Data Protection and to the UAE Data Office.")) === "ok", "DIFC");
  await org({ est: ["EG"], licence: "", sector: "ALL" }); ok((await st("complain", POL + " You can complain to the Personal Data Protection Center.")) === "ok", "EG");
  await org({ est: ["KW"], licence: "", sector: "ALL" }); const ar = "سياسة الخصوصية ".repeat(30) + "يمكن تقديم شكوى إلى الهيئة العامة للاتصالات وتقنية المعلومات"; ok((await st("complain", ar)) === "ok", "KW");
  const r = await A0.evaluate((t) => { const m = { ا: "\uFE8D", ل: "\uFEDF", ي: "\uFEF3", ن: "\uFEE7", ت: "\uFE97", م: "\uFEE3", س: "\uFEB3", ر: "\uFEAD" }, u = [...t].map((c) => m[c] || c).join(""), f = (x) => IN.check("notice", x, areaOn).map((c) => c.k + c.st).join(); return f(t) === f(u) && IN.isAr(u); }, ar); ok(r, "printed shapes");
});
await T("A contradiction reaches the client with its details, and intellect& can settle it until the facts change", async () => {
  await org({ q: {} }); await A0.evaluate(() => { S.rfi[4] = { avail: "No", doc: "roles.docx" }; changed(); ui.sub["1.4"] = "ask"; }); await go("1.4"); await A0.evaluate(() => { const d = document.querySelector('[data-qafrom="xc:rfi4"]').closest("details"); d.open = true; }); await A0.click('[data-qafrom="xc:rfi4"]'); ok(/roles\.docx/.test(await A0.evaluate(() => S.qa.at(-1).q)), "no details");
  await A0.evaluate(() => { document.querySelector('[data-xcok="xc:rfi4"]').closest("details").open = true; }); await A0.click('[data-xcok="xc:rfi4"]'); ok(await A0.evaluate(() => xChecks().some((x) => x.id === "xc:rfi4")), "settled with no reason");
  await A0.fill('[id="xcw-xc:rfi4"]', "The old file was replaced"); await A0.fill('[id="xcb-xc:rfi4"]', "Test Reviewer"); await A0.evaluate(() => { document.querySelector('[data-xcok="xc:rfi4"]').closest("details").open = true; }); await A0.click('[data-xcok="xc:rfi4"]'); ok(await A0.evaluate(() => !xChecks().some((x) => x.id === "xc:rfi4")), "not settled"); ok(/The old file was replaced/.test(await A0.innerText("#main")), "reason not shown");
  await A0.evaluate(() => { S.rfi[4].doc = "roles v2.docx"; changed(); }); ok(await A0.evaluate(() => xChecks().some((x) => x.id === "xc:rfi4")), "not reopened when the facts changed");
});
await T("Documents print no template examples, no invented answers and no early all-clear", async () => {
  await org({ q: {} }); const r = await A0.evaluate((EG) => { S.ropa = [{ id: "r1", dept: "Finance", activity: "Paying suppliers", purpose: "Payments", cats: "Name", subjects: "Suppliers", basis: "Contract", retention: "5 years", recipients: EG, toms: EG, transfer: "[please specify]", systems: "" }]; changed(); const t = () => docText({ blocks: dpiaDoc("r1").blocks }), a = t(), reg = docText({ blocks: draftBlocks("registers") }); S.ropa[0].transfer = "No"; S.ropa[0].t_sensitive = "No"; S.dpia = { r1: { risks: Object.fromEntries(riskKeys(S.ropa[0]).map((k) => [k, { l: 1, i: 1, res: 1 }])) } }; changed(); return { a, reg, b: t() }; }, EG);
  ok(!/reference only/.test(r.a + r.reg) && /Recipients: \[please specify\]/.test(r.a), r.a); ok(/Transfers abroad: \[please confirm/.test(r.a) && !/No residual high risk/.test(r.a) && !/No screening criterion/.test(r.a), r.a); ok(/Transfers abroad: No/.test(r.b) && /No residual high risk/.test(r.b), r.b);
});
await T("A public notice leaves out internal work and never describes suspicious activity reports", async () => {
  await org({ q: {} }); const r = await A0.evaluate(() => { const R = (id, activity, subjects) => ({ id, dept: "D", activity, purpose: activity, cats: "Data " + id, subjects, basis: "Law", retention: "1 year", recipients: "To " + id, transfer: "No" }); S.ropa = [R("a", "Opening accounts", "Customers"), R("b", "Suspicious activity reporting", "Customers"), R("c", "Payroll", "Employees (and customers if named)"), R("d", "Internal audit fieldwork", "Customers, employees"), R("e", "Board minutes", "Board members"), R("f", "Answering support calls", "")]; changed(); const w = wpNew("policy", "notice", "N", draftBlocks("notice")); return { t: docText(w.doc), ar: docText({ blocks: draftBlocks("notice_ar") }), s: selfCheck(w).map((x) => x.issue).join() }; });
  for (const t of [r.t, r.ar]) ok(/Data a/.test(t) && /Data f/.test(t) && !/Data [bcde]\b|To [bcde]\b|[Ss]uspicious|Payroll/.test(t), t); ok(/financial crime rules/.test(r.t) && /2 activities about staff/.test(r.s), r.s);
});
await T("Drafts name only the laws in scope", async () => {
  const t = (id) => A0.evaluate((id) => docText({ blocks: draftBlocks(id) }), id); await org({}); ok(!/UK|GDPR|2021\/91|DIFC/.test((await t("dsr")) + (await t("joint")) + (await t("c2p"))) && /SDAIA/.test(await t("c2p")), "Saudi drafts"); await org({ est: ["UK"], sector: "ALL", licence: "" }); ok(/acknowledge within 30 days/.test(await t("dsr")) && /IDTA/.test(await t("c2p")) && !/SDAIA|Saudi/.test((await t("c2p")) + (await t("dsa"))), "UK drafts");
});
await T("Not known is not an answer, and files that disagree are shown whole", async () => {
  await org({ q: {} }); const r = await A0.evaluate(() => { const o = ["Not known yet", "Not sure", "No information", "Unknown", "No", "None", "Not applicable", "Not transferred", "Yes, to Ireland"].map(xferOpen); upReset(); const p = (src, retention, transfer) => addProp({ g: "ropa", src, data: { dept: "D", activity: "A", retention, transfer } }); p("one.xlsx", "5 years; then delete", "Not known"); p("two.xlsx", "6 years; then delete", "No"); p("three.xlsx", "7 years; then delete", "No"); const q = UP.props[0].data; upReset(); return { o, d: q.diff, t: q.transfer }; });
  ok(r.o.join() === "true,true,true,true,false,false,false,false,false", r.o); ok(/"5 years; then delete" \(one\.xlsx\) or "6 years; then delete" \(two\.xlsx\)/.test(r.d) && /"7 years; then delete" \(three\.xlsx\)/.test(r.d) && r.t === "No", r);
});
await T("A contract that mentions audit and review is a contract, and the free zones have their own regulator", async () => {
  await org({}); const f = await A0.evaluate(() => [IN.fileType("scan_004.pdf", "Data Processing Agreement. The processor allows audit and review by the controller."), IN.fileType("letter.pdf", "SAMA supervision: observations from the visit"), IN.fileType("deck.pptx", "Dune Pay compliance assessment. SAMA Observations Review. 1. Create its RoPA. 2. Review the privacy policy"), IN.fileType("x.pdf", "Data Processing Agreement. Audit findings are shared with the controller.")]); ok(f.join() === "dpa,find,find,dpa", f);
  const st = (z) => A0.evaluate((z) => { S.profile.aez = z; changed(); return ["DIFC Commissioner of Data Protection", "UAE Data Office"].map((a) => IN.check("notice", "You can complain to the " + a + ".", areaOn).find((c) => c.k === "complain").st).join(); }, z); await org({ est: ["AE"], licence: "", sector: "ALL" }); const a = await st({ ON: false, DIFC: true }), b = await st({ ON: true }); ok(a === "ok,weak" && b === "weak,ok", a + " / " + b);
});
await T("A moved payment reason still supports its rating", async () => {
  await org({}); const r = await A0.evaluate(() => { const s = blank(); s.profile = S.profile; s.req = { "SAMA-PSP|11.6-c": "C" }; s.evOk = { "req:SAMA-PSP|11.6-c": { reason: "Seen on screen in the walkthrough", by: "T", at: "2026-01-01", on: ["SAMA-PSP|11.6-c"] } }; S = migrateState(s); changed(); return !!evSup("req:SAMA-PSP|Art. 37(3)"); }); ok(r, "lost");
});
await T("Website findings appear once, under the right check, and name what the policy misses", async () => {
  await org({ q: { acts: ["app"] } }); const r = await A0.evaluate((t) => { fileAdd("notice.txt", t, "notice"); const f = [{ lv: "warn", ck: "c3", t: "No consent tool." }]; S.utAuto = [{ id: "a", f }, { id: "b", f }]; changed(); S.applinks = { list: [{ id: "w", type: "web", url: "https://dune.example" }], ok: true }; ui.sub["2.1"] = "test"; go("2.1"); $("#b-ut-sug").click(); return [utS("c3").obs, utS("n3").obs]; }, POL); ok(r[0] === "No consent tool." && /does not fully cover: .*SDAIA/.test(r[1]), r);
  const h = await har([E("https://www.example.com/", { m: "text/html", h: [{ name: "Set-Cookie", value: "src=1; Path=/" }] })]); ok(!h.f.some((x) => x.ck === "x3") && /src/.test(find(h, "x1", "warn")), h.f);
});
await T("Every template can be drafted in every kind of country", async () => {
  for (const est of [["SA"], ["UK"], ["DE"], ["AE"], ["SA", "AE", "DE", "UK"], ["BR"]]) { await org({ est, sector: "HEALTH", licence: "", q: {} }); const r = await A0.evaluate(() => { S.ropa = [{ id: "r1", dept: "D", activity: "A", basis: "Legitimate interest", subjects: "Customers" }]; changed(); return DPW_DOCS.docs.filter((t) => t.b).map((t) => { try { docText({ blocks: draftBlocks(t.id) }); return ""; } catch (e) { return t.id + ": " + e.message; } }).filter(Boolean); }); ok(!r.length, est + " " + r.join("; ")); }
});
ok(!errs.length, errs.join("\n")); console.log(`${n - bad} of ${n} passed`); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
