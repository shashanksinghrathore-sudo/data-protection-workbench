// Browser checks for the RoPA template builder, information requests, document library, registrations and compliance map.
// Usage: node qa/toolkit/run.mjs [screenshot folder]     (serves web/ itself; no server or database needed)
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
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => typeof X !== "undefined" && X, null, { timeout: 15000 });
const shot = async (n) => { if (shots) await p.screenshot({ path: `${shots}/${n}.png`, fullPage: true }); };
// Reads what an export would download, without going through the download dialog.
const grab = (k) => p.evaluate(async (k) => { const o = save; let got; save = async (n, b) => { got = [n, b]; }; try { await doExport(k); } finally { save = o; } if (!got) return null; const a = new Uint8Array(await got[1].arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return { name: got[0], size: a.length, b64: btoa(s) }; }, k);
const sheets = (b64) => p.evaluate((b) => { const wb = XLSX.read(b, { type: "base64" }); return wb.SheetNames.map((n) => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" })]); }, b64);

await T("RoPA template: only the selected functions and one sheet per product", async () => {
  await p.evaluate(() => { S = blank(); Object.assign(S.profile, { name: "Dune Pay (UAT)", sector: "FIN", juris: { SA: "est", UK: "people" } }); go("1.5"); document.querySelector('[data-keep="rt"]').open = true; });
  await p.click('[data-rtall="0"]'); await p.click('[data-rtfn="Business operations"]'); await p.click('[data-rtfn="Product"]');
  await p.fill("#rt-person", "Test Person"); await p.fill("#rt-role", "Operations lead"); await p.fill("#rt-dpo", "dpo@dune.test");
  await p.fill("#rt-products", "Corporate cards\nExpense app / mobile: a very long product name"); await p.locator("#rt-products").blur(); await p.waitForTimeout(200); await shot("ropa");
  const g = await grab("ropa-blank-xlsx"), w = await sheets(g.b64), names = w.map((x) => x[0]); globalThis.tpl = g;
  ok(names[0] === "About this file" && names[1] === "Input sheet", names.join()); ok(names.length === 5 && names[2] === "Business operations" && names[3] === "Product - Corporate cards", names.join(" | "));
  const about = w[0][1], at = about.findIndex((r) => r[0] === "Column"), head = w[2][1][0].slice(1); for (const h of head) ok(about.slice(at).some((r) => r[0] === h && r[1] && r[2]), "no definition for " + h);
  const inp = JSON.stringify(w[1][1]); for (const v of ["Dune Pay", "Test Person", "Operations lead", "Corporate cards", "Business operations, Product"]) ok(inp.includes(v), "input sheet lacks " + v);
  if (shots) fs.writeFileSync(shots + "/template.xlsx", Buffer.from(g.b64, "base64")); return names.join(" | ") + `; ${head.length} columns defined`;
});
await T("RoPA template: filled file imports, fills the entity, ignores the guide sheets", async () => {
  const r = await p.evaluate(async (b64) => { const wb = XLSX.read(b64, { type: "base64" }); const n = wb.SheetNames[3], ws = wb.Sheets[n], h = XLSX.utils.sheet_to_json(ws, { header: 1 })[0]; const row = h.map((x) => (/processing activity/i.test(x) ? "Issue a card" : /^purpose/i.test(x) ? "Card issuing" : /transferred|abroad|outside/i.test(x) ? "Yes" : "")); XLSX.utils.sheet_add_aoa(ws, [row], { origin: "A2" }); const f = new File([XLSX.write(wb, { type: "array", bookType: "xlsx" })], "t.xlsx"); S.ropa = []; await importRopa(f); return S.ropa.map((x) => [x.dept, x.activity, x.controller, x.dpo]); }, tpl.b64);
  ok(r.length === 1, "rows: " + JSON.stringify(r).slice(0, 300)); ok(r[0][0].startsWith("Product - Corporate") && r[0][1] === "Issue a card" && /Dune Pay/.test(r[0][2]) && r[0][3] === "dpo@dune.test", JSON.stringify(r)); return JSON.stringify(r[0]);
});
await T("RoPA template: awkward names stay unique and legal; separate files", async () => {
  const r = await p.evaluate(async () => { S.rt.products = "A/B [x]*?\nA B  x\n'Quote'\n" + "Long ".repeat(12) + "1\n" + "Long ".repeat(12) + "2"; const l = rtSheets().map((x) => x.s); const o = save; let z; save = async (n, b) => { z = [n, b]; }; await rtZip(); save = o; const f = Object.keys((await JSZip.loadAsync(z[1])).files); S.rt.products = ""; return { l, f }; });
  ok(new Set(r.l.map((x) => x.toLowerCase())).size === r.l.length && r.l.every((x) => x.length <= 31 && !/[\\/?*[\]:]/.test(x)), r.l.join("|")); ok(r.f.length === r.l.length, r.f.join()); return r.f.length + " files";
});
await T("Information requests: categories, and only what the scope needs", async () => {
  const r = await p.evaluate(() => { const at = (f) => { Object.assign(S.profile.fw, f.fw); Object.assign(S.profile.flags, f.flags); X = compute(); return { r: rfiIdx(), d: survDoms().map((x) => x[0]) }; }; const off = at({ fw: { dm: false }, flags: { ai: false } }), on = at({ fw: { dm: true }, flags: { ai: true } }), ai = at({ fw: { dm: false }, flags: { ai: true } }); at({ flags: { ai: false } }); return { off, on, ai, dm: M.rfi.map((_, i) => i).filter((i) => M.rfiMeta[i].cat === "dm"), all: M.rfi.length }; });
  ok(!r.off.r.some((i) => r.dm.includes(i)) && r.off.d.join() === "PDP,SEC,TPV", "data management items shown while off: " + r.off.d); ok(r.on.d.includes("DG") && r.dm.every((i) => r.on.r.includes(i)), "module on lacks items"); ok(r.ai.r.includes(8) && r.ai.d.includes("AIG"), "AI items missing when only AI is on");
  await p.evaluate(() => { ui.sub["1.4"] = "rfi"; go("1.4"); }); ok((await p.locator("tr.cat").count()) >= 6, "category headings missing"); await shot("rfi"); await p.click('[data-rficat="cyb"]'); ok((await p.locator("tr.cat").count()) === 1, "filter");
  const w = (await sheets((await grab("survey-xlsx")).b64)).filter(([n]) => n !== "Regulations").map(([n, r]) => [n, r.filter((x) => !/^SAMA-CIRC/.test(x[0]))]); /* the register and the SAMA circular name NDMO themselves */ ok(!JSON.stringify(w).includes("NDMO"), "workbook mentions NDMO while the module is off"); return `${r.off.r.length} of ${r.all} without the module, ${r.on.r.length} with it`;
});
await T("Questionnaire workbook: answers import by number, and drive ratings", async () => {
  const g = await grab("survey-xlsx"); const r = await p.evaluate((b64) => { const wb = XLSX.read(b64, { type: "base64" }); const s = wb.Sheets["Request for Information"], a = XLSX.utils.sheet_to_json(s, { header: 1 }), i = a.findIndex((x) => /information security policy and/i.test(x[1])); XLSX.utils.sheet_add_aoa(s, [["Yes", "ISP v3"]], { origin: { r: i, c: 2 } }); const out = parseSurveyWb(wb); return { n: a[i][0], out: JSON.stringify(out).slice(0, 600) }; }, g.b64); ok(/ISP v3/.test(r.out), r.out); return "item " + r.n;
});
await T("Document library: every template exports, for six scopes", async () => {
  await p.evaluate(() => go("R.lib")); await shot("docs"); const r = await p.evaluate(async () => { const F = []; let k = 0; const mix = [{}, { SA: "est" }, { AE: "est", UK: "people" }, { DE: "est", FR: "people" }, { OM: "est", QA: "est", BH: "est", KW: "est" }, { KE: "est", IN: "people", US: "people" }]; for (const j of mix) for (const ex of [0, 1]) { S = ex ? example() : blank(); S.profile.juris = j; S.profile.name = "Dune Pay"; X = compute(); for (const d of DPW_DOCS.docs.filter((x) => x.b)) { const t = JSON.stringify(tkDoc("doc_" + d.id)); k++; if (/undefined|\[object|NaN/.test(t)) F.push(d.id + " " + Object.keys(j) + ": " + t.match(/.{40}(undefined|\[object|NaN).{20}/)?.[0]); const bl = tkDoc("doc_" + d.id).blocks; for (const b of bl) if (b.table && b.table.rows.some((r) => r.length !== b.table.head.length)) F.push(d.id + ": row width in " + b.table.head[0]); } } return { F, k }; });
  ok(!r.F.length, r.F.slice(0, 5).join(" ;; ")); let files = 0; await p.evaluate(() => { S = example(); X = compute(); });
  for (const id of await p.evaluate(() => DPW_DOCS.docs.filter((d) => d.b).map((d) => [d.id, !!d.x, !!d.rtl]))) for (const f of id[1] ? ["xlsx"] : id[2] ? ["docx"] : ["docx", "pdf"]) { const g = await grab(`doc_${id[0]}-${f}`); ok(g && g.size > 3000, id[0] + " " + f); files++; if (shots && ["dpa-docx", "scc-pdf", "registers-xlsx", "notice-docx"].includes(id[0] + "-" + f)) fs.writeFileSync(`${shots}/${id[0]}.${f}`, Buffer.from(g.b64, "base64")); } return `${r.k} built, ${files} files`;
});
await T("Registrations: right entries for the entity", async () => {
  const r = await p.evaluate(() => { const ids = (j, st, x) => { S = blank(); S.profile.juris = j; Object.assign(S.profile.status, st || {}); Object.assign(S.profile, x || {}); X = compute(); return regList().flatMap((g) => g.items).map((i) => i.e.id + ":" + i.w); }; return { priv: ids({ SA: "est" }), gov: ids({ SA: "est" }, { pub: true }), abroad: ids({ SA: "people" }), ae: ids({ AE: "est" }, {}, { aez: { DIFC: true } }), eu: ids({ DE: "est", FR: "people" }), uk: ids({ UK: "people" }), none: ids({}) , jp: ids({ JP: "est" }) }; });
  const has = (l, id) => l.some((x) => x.startsWith(id + ":")); ok(has(r.priv, "sa-reg-private") && !has(r.priv, "sa-reg-gov") && !has(r.priv, "sa-open"), "private " + r.priv); ok(has(r.gov, "sa-reg-gov") && !has(r.gov, "sa-reg-private") && has(r.gov, "sa-open") && has(r.gov, "sa-ndmo"), "gov " + r.gov); ok(has(r.abroad, "sa-reg-foreign") && !has(r.abroad, "sa-reg-private"), "abroad " + r.abroad); ok(!has(r.eu, "eu-rep") && has(r.uk, "uk-rep"), "eu " + r.eu); ok(!r.none.length, "none"); return "AE: " + r.ae.join(" ");
});
await T("Registrations: status saves and reaches the map", async () => {
  await p.evaluate(() => { S = example(); go("T.reg"); document.querySelectorAll("#main details")[0].open = true; }); await shot("reg"); const id = await p.locator("[data-rgs][data-k=st]").first().getAttribute("data-rgs"); await p.locator("[data-rgs][data-k=st]").first().selectOption("done"); await p.locator(`[data-rgs="${id}"][data-k=ref]`).fill("REF-1"); const s = await p.evaluate((id) => JSON.parse(JSON.stringify(S.regs[id])), id); ok(s.st === "done" && s.ref === "REF-1", JSON.stringify(s)); ok((await grab("reg-xlsx")).size > 3000, "export");
});
await T("Compliance map: adapts to a government entity, and manual status wins", async () => {
  await p.evaluate(() => go("T.map")); await shot("map"); const r = await p.evaluate(() => { const ids = () => mapStages().flatMap((g) => g.steps.map((s) => s.id)); S = blank(); S.profile.juris = { SA: "est" }; X = compute(); const a = ids(); S.profile.status.pub = true; X = compute(); const b = ids(); S.map.notice = "done"; S.map.dpa = "na"; const st = mapStages().flatMap((g) => g.steps); return { a, b, n: st.find((s) => s.id === "notice").done, d: st.find((s) => s.id === "dpa").na, blankDone: st.filter((s) => s.auto).map((s) => s.id) }; });
  ok(!r.a.includes("dmo") && r.b.includes("dmo") && r.b.includes("open"), "government steps"); ok(r.n && r.d, "manual status"); ok(r.blankDone.join() === "" || r.blankDone.join() === "scope", "done in an empty assessment: " + r.blankDone); for (const f of ["docx", "pdf", "xlsx"]) ok((await grab("map-" + f)).size > 3000, f); return r.a.length + " steps private, " + r.b.length + " government";
});
await T("Old saved assessments still open; new pages fit a phone and render in Arabic", async () => {
  const miss = await p.evaluate(async () => { const o = example(); for (const k of ["docs", "regs", "map", "rt"]) delete o[k]; S = migrateState(o); for (const v of ["1.2", "1.4", "1.5", "2.1", "R.lib", "T.reg", "T.map"]) go(v); return 1; }); ok(miss, "x");
  await p.setViewportSize({ width: 390, height: 844 }); const w = []; for (const v of ["1.2", "1.4", "1.5", "2.1", "R.lib", "T.reg", "T.map"]) { await p.evaluate((v) => go(v), v); await p.waitForTimeout(150); const x = await p.evaluate(() => document.documentElement.scrollWidth); if (x > 391) w.push(v + ":" + x); if (v === "T.map") await shot("map-phone"); } ok(!w.length, "too wide " + w);
  await p.setViewportSize({ width: 1280, height: 950 }); await p.evaluate(async () => { await DPW_LANG.set("ar"); go("T.map"); }); await p.waitForTimeout(300); await shot("map-ar"); await p.evaluate(() => DPW_LANG.set("en"));
});
await T("No console errors and nothing loaded from outside", async () => ok(!errs.length && !ext.length, JSON.stringify([errs.slice(0, 5), ext.slice(0, 3)])));
console.log(`${n - bad} of ${n} passed`); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
