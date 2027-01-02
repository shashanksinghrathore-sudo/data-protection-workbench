// Browser checks for the article review, data flows, change list, partner terms, wording check and project file.
// Usage: node qa/project/run.mjs [screenshot folder]     (serves web/ itself; no server or database needed)
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = new URL("../../web/", import.meta.url).pathname, shots = process.argv[2];
const TYPES = { html: "text/html", json: "application/json", js: "text/javascript", mjs: "text/javascript", css: "text/css" };
const srv = http.createServer((q, r) => { const u = q.url.split("?")[0]; let f = path.join(root, path.normalize(u === "/" ? "index.html" : u)); if (["/hosted.js", "/evidence.js"].includes(u) || !fs.existsSync(f)) { r.writeHead(u.endsWith(".js") ? 200 : 404, { "content-type": "text/javascript" }); return r.end(); } r.writeHead(200, { "content-type": TYPES[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(0);
await new Promise((r) => srv.once("listening", r));
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1280, height: 950 }, acceptDownloads: true }), p = await c.newPage(), errs = [], ext = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/404|Failed to load/.test(m.text()) && errs.push(m.text())); p.on("request", (q) => { if (!/^(http:\/\/localhost|blob:|data:)/.test(q.url())) ext.push(q.url()); });
let bad = 0, n = 0; const T = async (name, f) => { n++; try { const r = await f(); console.log("PASS", name, r ? "- " + r : ""); } catch (e) { bad++; console.log("FAIL", name, "-", e.message.slice(0, 400)); } };
const ok = (v, m) => { if (!v) throw Error(m); };
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => typeof X !== "undefined" && X, null, { timeout: 15000 }).catch((e) => { console.log(errs); throw e; });
const shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}/${n}.png`, fullPage: true }); };
// Reads what an export would download, without going through the download dialog.
const grab = (k) => p.evaluate(async (k) => { const o = save; let got; save = async (n, b) => { got = [n, b]; }; try { await doExport(k); } finally { save = o; } if (!got) return null; const a = new Uint8Array(await got[1].arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return { name: got[0], size: a.length, b64: btoa(s) }; }, k);
const sheets = (b64) => p.evaluate((b) => { const wb = XLSX.read(b, { type: "base64" }); return wb.SheetNames.map((n) => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" })]); }, b64);

// A fictional fitness app, near the shape of a real engagement: sensitive data, under 18s, transfers, several partners.
const seed = () => p.evaluate(() => { S = blank(); Object.assign(S.profile, { name: "Dune Fit (UAT)", sector: "HLT" in A.SECTORS ? "HLT" : "ALL", juris: { SA: "est" } }); Object.assign(S.profile.flags, { sensitive: true, children: true, transfers: true, processors: true, marketing: true, wellness: true, ecom: true });
  const r = (o) => ({ id: uid(), dept: "Product", ...Object.fromEntries(M.ropaCols.map((c) => [c[0], ""])), ...o });
  S.ropa = [r({ activity: "Posture scan", purpose: "Show posture", cats: "Body images, health data", subjects: "Members, including under 18s", basis: "Consent", transfer: "Yes", xdest: "Norway; Chile", recipients: "Scanner Maker AS", t_sensitive: "Yes", t_capacity: "Yes" }), r({ activity: "Sign-up", purpose: "Create an account", cats: "Name, mobile", subjects: "Members", basis: "Performance of an agreement", retention: "2 years", transfer: "No" })]; S.proj = { start: "2027-01-10", product: "Dune Fit app" }; changed(); });
await seed();
await T("Article review: suggestions, evidence rule and no double counting", async () => {
  const r = await p.evaluate(() => { S.pdpl["1.0"] = "N"; X = compute(); const g0 = X.gaps.length; S.art["SA-PDPL|Art. 5"] = "N"; X = compute(); const g1 = X.gaps.length, link = X.gaps.find((g) => g.n === 1).arts; S.art["SA-PDPL|Art. 14"] = "P"; X = compute(); const g2 = X.gaps.length, own = X.gaps.at(-1) && X.gaps.find((g) => /Art. 14/.test(g.ref)); S.art["SA-TR|Art. 6"] = "C"; const k = artRows(pjArts()[2]).find((x) => x.r[0] === "Art. 6").st; S.artObs["SA-TR|Art. 6"] = "https://files.example/stop.pdf"; const c = artRows(pjArts()[2]).find((x) => x.r[0] === "Art. 6").st; S.profile.flags.children = false; S.ropa[0].t_capacity = ""; S.ropa[0].subjects = "Members"; X = compute(); const hid = !artRows(pjArts()[1]).some((x) => x.r[0] === "Art. 13"); S.profile.flags.children = true; S.ropa[0].t_capacity = "Yes"; X = compute(); return { g0, g1, g2, link, own: own && own.recs.length, k, c, hid, n: pjArts().map((s) => s.arts.length) }; });
  ok(r.g1 === r.g0 && r.link.includes("PDPL Art. 5"), "double counted " + JSON.stringify(r)); ok(r.g2 === r.g1 + 1 && r.own > 0, "new gap " + JSON.stringify(r)); ok(r.k === "K" && r.c === "C", "evidence " + r.k + r.c); ok(r.hid, "guardian article shown without under 18s");
  await p.evaluate(() => { ui.artSet = "SA-IR"; ui.sub["2.2"] = "art"; go("2.2"); }); await p.locator('[data-art="SA-IR|Art. 24"][data-v="P"]').click(); ok((await p.evaluate(() => S.art["SA-IR|Art. 24"])) === "P", "click"); await shot("articles"); return r.n.join("+") + " articles";
});
await T("Transfer test: each route in the Transfer Regulation", async () => {
  const r = await p.evaluate(() => { const b = { ident: "Yes", sens: "No", cont: "Yes", purp: "service", adeq: "No" }, t = (o) => { const x = flowRoute({ ...b, ...o }); return x[0] + ": " + x[1]; }; return { anon: t({ ident: "No" }), none: t({ purp: "none" }), adeq: t({ adeq: "Yes", sens: "Yes" }), svcCert: t({ safe: "cert" }), svcScc: t({ safe: "scc" }), sens: t({ sens: "Yes", safe: "scc" }), sensCert: t({ sens: "Yes", safe: "cert" }), once: t({ cont: "No", few: "Yes", safe: "scc", sens: "Yes" }), onceCert: t({ cont: "No", few: "Yes", safe: "cert", sens: "Yes" }), grp: t({ sens: "Yes", group: "Yes", purp: "central", safe: "bcr" }), res: t({ purp: "research", safe: "scc" }), resSens: t({ purp: "research", safe: "scc", sens: "Yes" }), empty: t({ sens: "" }) }; });
  const want = { anon: "ok", none: "bad", adeq: "ok", svcCert: "ok", svcScc: "warn", sens: "bad", sensCert: "bad", once: "ok", onceCert: "warn", grp: "ok", res: "ok", resSens: "bad", empty: "open" }; for (const k in want) ok(r[k].startsWith(want[k] + ":"), k + " " + r[k]); return Object.keys(want).length + " cases";
});
await T("Flows: one for each destination, no duplicates, partners follow", async () => {
  await p.evaluate(() => { ui.sub["2.1"] = "asm"; ui.sub["2.1a"] = "xf"; go("2.1"); }); await p.click("#b-fl-ropa"); await p.click("#b-fl-ropa"); const n = await p.evaluate(() => S.flows.map((f) => f.to)); ok(n.join() === "Norway,Chile", n.join());
  await p.locator("details[data-keep^=flow-] > summary").first().click(); const id = await p.evaluate(() => S.flows[0].id); for (const [k, v] of [["cont", "Yes"], ["adeq", "No"], ["purp", "service"]]) await p.locator(`[data-pj="flows/${id}/${k}"]`).selectOption(v); await p.locator(`[data-pj="flows/${id}/tra/a"]`).fill("Show posture results, on consent"); await shot("flows");
  const f = await p.evaluate(() => [flowRes(S.flows[0])[1], S.flows[0].tra.a]); ok(/No clear route/.test(f[0]) && /posture/.test(f[1]), f.join()); const o = await p.evaluate(() => S.ropa.map((r) => ropaOpen(r).length)); ok(o[0] > 0, "open points " + o);
  await p.evaluate(() => { ui.sub["4.4"] = "ct"; go("4.4"); }); await p.click("#b-pt-flows"); ok((await p.evaluate(() => S.partners.length)) === 1, "partners"); await shot("partners");
});
await T("Change list follows the scope", async () => {
  await p.evaluate(() => { ui.sub["4.4"] = "ch"; go("4.4"); }); await shot("changes"); const r = await p.evaluate(() => [chgList().map((x) => x.id), chgList().every((x) => x.rule && x.test)]); ok(r[0].includes("guardian") && r[0].includes("notmed") && r[1], r[0].join()); return r[0].length + " changes";
});
await T("Officer rule and wording check, in English and Arabic", async () => {
  const r = await p.evaluate(() => { S.proj.dpo = { pub: "No", mon: "No" }; const a = dpoNeed()[0]; S.proj.dpo.sens = "Yes"; const b = dpoNeed()[0]; const h = (t) => claimHits(t).length; return { a, b, bad: ["Corrects muscle imbalances", "Relieves back pain", "Treats injury", "يعالج آلام الظهر", "يمنع الإصابات"].map(h), good: ["Build strength and balance with a weekly plan.", "برنامج لياقة عام لبناء القوة"].map(h), st: claimStmt("Not intended for medical purposes. هذا المنتج غير مخصص للأغراض الطبية.") }; });
  ok(r.a === "" && r.b === "Yes", "officer"); ok(r.bad.every((x) => x) && r.good.every((x) => !x) && r.st.every(Boolean), JSON.stringify(r)); await p.evaluate(() => go("T.claims")); await p.fill("#claims-t", "Our program treats back pain. <img src=x onerror=alert(1)>"); ok((await p.locator("#claims-out tbody tr").count()) >= 2 && !(await p.locator("#claims-out img").count()), "output"); await shot("claims");
});
await T("Project file: round trip, and a hostile file is made harmless", async () => {
  const r = await p.evaluate(() => { S.evOk = { "area:1": { reason: "trusted by me", by: "x" } }; const t = JSON.stringify({ kind: "dpw-project", state: S }); const a = pjLoad(t); const same = a.ropa.length === S.ropa.length && a.flows[0].tra.a === S.flows[0].tra.a && a.profile.name === S.profile.name; const e = JSON.parse(t); e.state.ropa[0].id = '"><img src=x onerror=window.pwn=1>'; e.state.partners[0].name = "<script>window.pwn=1</scr" + "ipt>"; e.state.profile.juris["ZZ<b>"] = "est"; let refused = 0; const tr = (x) => { try { pjLoad(JSON.stringify(x)); } catch { refused++; } }; tr(e); delete e.state.profile.juris["ZZ<b>"]; const h = pjLoad(JSON.stringify(e)); tr({}); tr({ kind: "dpw-project", state: { v: 1 } }); tr([]); return { same, ok: Object.keys(a.evOk).length, refused, id: h.ropa[0].id, h: JSON.stringify(h) }; });
  ok(r.same && r.ok === 0 && r.refused === 4, JSON.stringify(r).slice(0, 200)); await p.evaluate((h) => { S = JSON.parse(h); changed(); for (const v of ["1.4", "4.3", "4.2", "4.4", "4.5", "4.6", "4.7", "1.5", "2.1", "2.3"]) go(v); }, r.h); ok(!(await p.evaluate(() => window.pwn)), "script ran");
  
});
await T("Outside Saudi Arabia, and with an old saved assessment", async () => {
  const r = await p.evaluate(() => { const out = []; for (const j of [{}, { UK: "est" }, { DE: "est", US: "people" }, { AE: "est" }]) { S = blank(); S.profile.juris = j; X = compute(); for (const k of Object.keys(VIEWS)) go(k); out.push(JSON.stringify([d1(), d2(), d3()]).match(/undefined|NaN|\[object/) || "ok"); } const o = example(); for (const k of ["proj", "flows", "partners", "chg", "launch", "rev", "art", "artObs", "claims", "docs", "regs"]) delete o[k]; S = migrateState(o); for (const k of Object.keys(VIEWS)) go(k); return out; }); ok(r.every((x) => x !== "undefined" && !Array.isArray(x)), JSON.stringify(r)); return r.join(" ");
});
await T("Pages fit a phone, and render in Arabic", async () => {
  await seed(); await p.evaluate(() => { flowsFromRopa(); changed(); }); await p.setViewportSize({ width: 390, height: 844 }); const w = []; for (const v of ["0", "3.1", "3.2", "3.3", "4.1", "4.2", "4.3", "4.4", "4.5", "4.6", "4.7", "T.claims"]) { await p.evaluate((v) => go(v), v); await p.waitForTimeout(80); const x = await p.evaluate(() => document.documentElement.scrollWidth); if (x > 391) w.push(v + ":" + x); if (v === "4.4") await shot("phone-" + v); } ok(!w.length, "too wide " + w);
  await p.setViewportSize({ width: 1280, height: 950 }); await p.evaluate(async () => { await DPW_LANG.set("ar"); go("1.1"); }); await p.waitForTimeout(300); await shot("ar"); await p.evaluate(() => DPW_LANG.set("en"));
});
await T("No console errors and nothing loaded from outside", async () => ok(!errs.length && !ext.length, JSON.stringify([errs.slice(0, 5), ext.slice(0, 3)])));
console.log(`${n - bad} of ${n} passed`); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
