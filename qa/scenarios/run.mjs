// 100 cross-jurisdiction tests: 5 fictional firms x 20 jurisdiction mixes, run in a real browser.
// Usage: node qa/scenarios/run.mjs [out.json]     (build the prototype first)
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { FIRMS, LAW, MIXES } from "./oracle.mjs";
import { QUESTIONS } from "./questions.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = new URL("../..", import.meta.url).pathname, TYPES = { html: "text/html", json: "application/json", js: "text/javascript", mjs: "text/javascript" };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]); const f = path.join(root, "prototype", path.normalize(u === "/" ? "index.html" : u)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[f.split(".").pop()] || "text/plain" }); r.end(fs.readFileSync(f)); }).listen(0);
const VEND = [[/docx@/, "docx-8.5.0.umd.js"], [/jspdf\.umd/, "jspdf-"], [/autotable/, "jspdf-autotable"], [/jszip/, "jszip-"]].map(([re, n]) => [re, fs.readdirSync(root + "web/vendor").find((f) => f.startsWith(n) && (n !== "jspdf-" || /umd/.test(f)))]);

// Runs inside the page. Returns a list of [class, message] failures.
async function scenario({ firm, mix, LAWS, first }) {
  const F = [], fail = (k, m) => F.push([k, m]);
  const RX = (o) => new RegExp(o.s, o.f);
  const js = Object.keys(mix).filter((j) => j[0] !== "_"), est = js.filter((j) => mix[j] === "est");
  const s = blank();
  Object.assign(s.profile, { name: firm.name + ' <img src=x onerror="window.__xss=1">', sector: firm.sector, licence: firm.licence || "", juris: Object.fromEntries(js.map((j) => [j, mix[j]])), flags: { ...firm.flags } });
  if (mix._aez) s.profile.aez = mix._aez; s.profile.fw = { obs: true, dm: js.includes("SA"), int: true };
  // Each regime has its own screening questions: answer the ones that match what the activity involves.
  const MAPK = { t_sensitive: ["g_special", "g_large", "ae_sens", "d_special", "q_special", "b_sens", "o_sens"], t_tech: ["g_innov", "ae_tech", "d_tech", "k_new"], t_auto: ["g_eval", "g_adm", "ae_profile", "d_profile", "b_auto", "o_auto", "k_new"], t_capacity: ["g_vuln", "u_child", "q_child", "o_child", "k_child", "g_monitor"], t_highrisk: ["b_large", "u_harm", "q_damage"], t_linking: ["g_match", "b_link"], t_monitor: ["g_large", "ae_profile", "b_auto"] };
  s.ropa = firm.ropa.map((r) => { const o = { id: uid(), ...r }; for (const k in MAPK) if (r[k] === "Yes") MAPK[k].forEach((m) => (o[m] = "Yes")); return o; });
  if (Object.keys(firm.ai).length) s.ai.systems = [{ id: "s1", name: "Model", flags: firm.ai }];
  S = migrateState(s); if (DPW_LANG.lang !== "en") await DPW_LANG.set("en"); go("1.1");
  const scope = scopeJ(X.c); AL.ai.reqs.forEach((r, i) => (S.ai.req[r[0]] = ["N", "P", "C"][i % 3]));
  // Rate every law area: alternate N, P, C.
  X.pdpl.forEach((x, k) => x.a.checks.forEach((_, i) => (S.pdpl[x.a.n + "." + i] = ["N", "P", "C"][(k + i) % 3])));
  X = compute(); X.insts.filter((x) => x.on && x.set).forEach((x) => x.items.forEach((i, k) => (S.req[i.k] = ["N", "C", "P"][k % 3]))); X = compute();
  // --- Evidence rule: "compliant" without evidence is a claim, everywhere it is shown
  const cRated = X.pdpl.filter((x) => x.ans.includes("C")); if (!cRated.length || cRated.some((x) => x.eff.includes("C"))) fail("bug", "a compliant rating counted without evidence");
  if (evClaims().length !== X.ev.length || X.pdplCount.C + X.instCount.C) fail("bug", "claims are missing from the evidence list");
  for (const z of saList()) if (saRows(z).some((r) => r.st === "C")) fail("legal", "self-assessment " + z.id + " answers compliant from an unsupported claim");
  if (!JSON.stringify(d2()).includes("Claimed, evidence pending")) fail("uat", "D2 does not list the claims");
  const g0 = X.gaps.length, a0 = cRated[0].a.n, k0 = "area:" + a0;
  S.pdplEv[a0] = "Privacy policy v2"; X = compute(); if (evSup(k0)) fail("bug", "a document name alone counted as evidence");
  S.pdplEv[a0] = "Privacy policy v2, https://docs.example.com/policy"; X = compute(); if (!evSup(k0) || !X.pdpl.find((x) => x.a.n === a0).eff.includes("C")) fail("bug", "a link did not confirm the rating");
  delete S.pdplEv[a0]; S.evOk[k0] = { reason: "Seen on screen during the walkthrough", by: "Tester", at: "2027-01-05", on: evRefs(k0) }; X = compute(); if (!evSup(k0)) fail("bug", "a recorded reason did not confirm the rating");
  if (!JSON.stringify(d2()).includes("Seen on screen")) fail("uat", "D2 does not disclose the consultant's reason");
  const free = M.areas.find((z) => z.n === a0).checks.map((_, i) => a0 + "." + i).find((c) => S.pdpl[c] !== "C"); const was = S.pdpl[free]; if (free) { S.pdpl[free] = "C"; if (evSup(k0)) fail("bug", "an old reason covered a new rating"); S.pdpl[free] = was; }
  X = compute(); if (X.gaps.length !== g0) fail("bug", "evidence changed the number of gaps");
  // --- Legal: the right laws, only the right laws
  const all = (j) => (X.regs[j] || []);
  for (const j of js) {
    const L0 = LAWS[j], pool = [...all(j), ...(L0.eu ? all("EU") : [])].filter((x) => x.tier === 1);
    if (!pool.some((x) => RX(L0.law).test(x.name))) fail("legal", `${j}: main data protection law not in tier 1 (${pool.map((x) => x.name).slice(0, 3).join("; ") || "none"})`);
  }
  for (const j of Object.keys(X.regs)) if (!scope.includes(j)) fail("legal", `${j}: listed but not in scope`);
  if (est.some((j) => LAWS[j].eu) && !scope.includes("EU")) fail("legal", "EU law missing for an EU or EEA entity");
  for (const j in firm.sets) if (scope.includes(j) && !X.insts.some((x) => x.key.startsWith(j + "|") && RX(firm.sets[j]).test(x.name))) fail("legal", `${j}: sector rule ${firm.sets[j].s} not offered`);
  if (firm.licence !== "INS") for (const x of X.insts) if (/insur/i.test(x.name) && !/health|portab|bank/i.test(x.name) && x.on && x.tier === 2 && firm.licence === "BANK") fail("legal", "insurance rule switched on for a bank: " + x.name);
  for (const x of X.insts.filter((x) => x.on && x.set)) if (x.set.reqs.some((r) => !r[3].length)) fail("legal", x.name + ": requirement not linked to an area");
  // Every EU or EEA member shows the GDPR article for an area, not just law names.
  for (const j of js.filter((j) => LAWS[j].eu)) { const l = citeLines(X.pdpl[0].a, X.c, X.regs).find((l) => l.j === j); if (!l || !/GDPR Art/.test(l.cite)) fail("legal", j + ": no GDPR article on law area 1"); }
  // --- Breach: every jurisdiction has a target, and known deadlines are right
  S.breach.aware = "2027-03-03T09:00"; const T = breachTargets(), CL = breachClocks();
  for (const j of js) {
    const L0 = LAWS[j], k = { UK: "UK", SA: "SA", QA: "QA", BH: "BH", OM: "OM", KW: "KW" }[j] || (L0.eu ? "GDPR" : j === "AE" ? null : "J:" + j);
    if (j === "AE") { if (!T.some((t) => /^(AE|DIFC|ADGM)$/.test(t.k))) fail("legal", "AE: no breach target"); continue; }
    const t = T.find((t) => t.k === k); if (!t) { fail("legal", j + ": no breach target"); continue; }
    const has = (u, n) => t.clk.some((c) => c[1] === u && c[2] === n);
    if (L0.h && !(has("h", L0.h) || has("d", L0.h / 24))) fail("legal", `${j}: expected a ${L0.h}-hour regulator deadline, got ${JSON.stringify(t.clk.map((c) => c.slice(0, 3)))}`);
    if (L0.wd && !has("wd", L0.wd)) fail("legal", `${j}: expected ${L0.wd} working days`);
    if (L0.d && !has("d", L0.d)) fail("legal", `${j}: expected ${L0.d} days, got ${JSON.stringify(t.clk)}`);
  }
  if (CL.some((c) => c.fixed && !(c.due instanceof Date))) fail("bug", "breach clock without a due time");
  // --- The chain: gap -> recommendation -> initiative, nothing dropped
  const rg = new Set(X.recs.flatMap((r) => r.gaps)), ini = new Set(X.inits.flatMap((i) => i.recs.map((r) => r.id)));
  X.gaps.forEach((g) => { if (!rg.has(g.ref)) fail("bug", "gap without a recommendation: " + g.ref); });
  X.recs.filter((r) => r.on).forEach((r) => { if (!ini.has(r.id)) fail("bug", "recommendation without an initiative: " + r.id); });
  const refs = X.gaps.map((g) => g.ref); if (new Set(refs).size !== refs.length) fail("bug", "duplicate gap references: " + refs.filter((r, i) => refs.indexOf(r) !== i).slice(0, 3));
  if (firm.ai && Object.keys(firm.ai).length && !X.gaps.some((g) => g.fw === "AI")) fail("bug", "high-risk AI system produced no AI gaps");
  // --- DPIA, transfers, wording
  const gdpr = js.some((j) => j === "UK" || LAWS[j].eu), sa = js.includes("SA");
  const risky = S.ropa.find((r) => ["t_sensitive", "t_auto", "t_capacity"].some((k) => r[k])) || S.ropa[0]; const plain = !["t_sensitive", "t_auto", "t_capacity"].some((k) => risky[k]); const ev = dpiaEval(risky);
  if (!plain && !ev.need) fail("legal", "high-risk activity not flagged for a DPIA: " + risky.activity);
  ui.dpiaRow = risky.id; const dd = JSON.stringify(dpiaDoc(risky.id));
  if (js.every((j) => j === "UK" || LAWS[j].eu) && /sensitive data/i.test(JSON.stringify(dpiaDoc(risky.id))) ) { const t = JSON.stringify(dpiaDoc(risky.id)), i = t.search(/sensitive data/i); fail("legal", "DPIA says 'sensitive data' under GDPR only: " + t.slice(Math.max(0, i - 80), i + 30)); };
  if (!sa && /SDAIA|Saudi/.test(dd)) fail("legal", "DPIA mentions Saudi law for an entity outside it");
  for (const o of origins()) { const m = XM[oReg(o)] || XM.OTHER; if (!m || !m.length) fail("legal", o + ": no transfer mechanisms"); }
  // --- Regulator self-assessments
  const sas = saList().map((x) => x.id); for (const [j, id] of [["SA", "SDAIA"], ["UK", "ICO"], ["SG", "SG-DPTM"], ["AU", "OAIC"], ["PH", "NPC"], ["HK", "PCPD"], ["NG", "NDPC"], ["GH", "GH-DPC"]]) if (js.includes(j) && !sas.includes(id)) fail("legal", `${j}: regulator self-assessment ${id} not offered`);
  for (const x of saList()) { ui.sa = x.id; const r = JSON.stringify(selfDoc()); if (/undefined|NaN|\[object/.test(r)) fail("bug", "self-assessment " + x.id + " has broken text"); }
  // --- Reports and screens
  const docs = { d1: d1(), d2: d2(), d3: d3(), dpia: dpiaDoc(risky.id), breach: breachDoc("reg"), notice: breachDoc("ind"), xfer: xferDoc(), ai: aiDoc(), watch: watchDoc() };
  for (const k in docs) { const t = JSON.stringify(docs[k]); const m = /undefined|NaN|\[object|null,null/.exec(t); if (m) fail("bug", `${k} report contains "${t.slice(Math.max(0, m.index - 60), m.index + 20)}"`); }
  for (const j of est) if (!JSON.stringify(docs.d1).includes(jn(j))) fail("uat", "D1 does not name " + jn(j));
  for (const v of Object.keys(VIEWS)) { try { go(v); const t = $("#main").innerText; const m = /\bundefined\b|\bNaN\b|\[object/.exec(t); if (m) fail("bug", `screen ${v} shows "${t.slice(Math.max(0, m.index - 40), m.index + 20)}"`); if (document.documentElement.scrollWidth > innerWidth + 2) fail("uat", `screen ${v} scrolls sideways`); } catch (e) { fail("bug", `screen ${v}: ${e.message}`); } }
  if (window.__xss) fail("technical", "entity name ran as code");
  // --- Files: the law register must carry the same laws as the screen
  const saved = []; const real = save; save = async (n, b) => saved.push([n, b]);
  try {
    await doExport("regs-xlsx"); await loadScript(LIB.xlsx);
    const wb = XLSX.read(await saved[0][1].arrayBuffer(), { type: "array" }); const names = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }).map((r) => r[2]);
    for (const j of scope) for (const x of all(j).filter((x) => x.tier === 1)) if (!names.includes(x.name)) { fail("integration", `law register leaves out ${j}: ${x.name}`); break; }
    // Questionnaire and RoPA workbooks must come back in unchanged.
    await doExport("ropa-xlsx"); const back = parseRopaWb(XLSX.read(await saved[1][1].arrayBuffer(), { type: "array" }));
    if (back.length !== S.ropa.length) fail("integration", `RoPA round trip: ${S.ropa.length} out, ${back.length} back`);
    else back.forEach((r, i) => ["activity", ...ropaExportCols().map((c) => c[0])].forEach((k) => { const o = S.ropa.find((z) => z.activity === r.activity) || {}; if ((o[k] || "") !== (r[k] || "")) fail("integration", `RoPA round trip changed ${k}: "${o[k]}" to "${r[k]}"`); }));
    ui.sa = saList()[0].id; ui.libAll = true;
    if (first) for (const k of ["d1-docx", "d2-docx", "d3-docx", "d2-pdf", "breach-docx", "xfer-xlsx", "self-docx", ...(saRows(saList()[0]).length ? ["self-xlsx"] : []), "ai-xlsx", "watch-xlsx", "lib-xlsx", "regs-docx", "survey-xlsx", "ai-docx", "watch-docx"]) { const n = saved.length; await doExport(k); if (saved.length === n) fail("integration", k + " export produced no file"); }
  } catch (e) { fail("integration", "export: " + e.message); }
  save = real;
  // --- Saving and reopening gives the same result; Arabic changes no data
  const before = JSON.stringify([X.gaps.map((g) => [g.ref, g.st]), X.inits.map((i) => [i.id, i.pri, i.start])]);
  const st = JSON.stringify(S); S = migrateState(JSON.parse(st)); X = compute();
  if (JSON.stringify([X.gaps.map((g) => [g.ref, g.st]), X.inits.map((i) => [i.id, i.pri, i.start])]) !== before) fail("bug", "reopening a saved assessment changes the result");
  await DPW_LANG.set("ar"); go("2.2"); await new Promise((r) => setTimeout(r)); if (!/[\u0600-\u06ff]{4}/.test($("#main").innerText)) fail("uat", "Arabic screen shows no Arabic");
  go("1.1"); await new Promise((r) => setTimeout(r)); if (document.documentElement.scrollWidth > innerWidth + 2) fail("uat", "Arabic 1.1 scrolls sideways");
  if (JSON.stringify(S) !== JSON.stringify(JSON.parse(st)) && JSON.stringify(migrateState(JSON.parse(st))) !== JSON.stringify(S)) fail("bug", "switching language changed the saved data");
  await DPW_LANG.set("en"); go("1.1"); if (/[\u0600-\u06ff]{4}/.test($("#main").innerText)) fail("uat", "English does not come back after Arabic");
  return { F, gaps: X.gaps.length, recs: X.recs.length, laws: Object.values(X.regs).flat().length };
}
const ser = (r) => ({ s: r.source, f: r.flags });
const LAWS = Object.fromEntries(Object.entries(LAW).map(([k, v]) => [k, { ...v, law: ser(v.law) }]));
const jobs = FIRMS.flatMap((f) => MIXES.map((mix, i) => ({ firm: { ...f, sets: Object.fromEntries(Object.entries(f.sets).map(([k, v]) => [k, ser(v)])) }, mix, LAWS, first: i % 4 === FIRMS.indexOf(f) % 4, id: `${f.id} / ${Object.keys(mix).filter((j) => j[0] !== "_").map((j) => j + (mix[j] === "res" ? " (residents)" : "")).join(" + ")}` })));
const br = await chromium.launch(), out = []; let next = 0;
await Promise.all([0, 1, 2, 3].map(async () => {
  const p = await (await br.newContext({ viewport: { width: 1360, height: 900 } })).newPage(); let errs = [];
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await p.route(/^https:/, (r) => { const v = VEND.find(([re]) => re.test(r.request().url())); return v ? r.fulfill({ path: root + "web/vendor/" + v[1], contentType: "text/javascript", headers: { "access-control-allow-origin": "*" } }) : r.abort(); });
  await p.goto("http://localhost:" + srv.address().port); await p.waitForFunction(() => { try { return !!X && !!AL; } catch { return false; } });
  while (next < jobs.length) {
    const j = jobs[next++]; errs = []; let r;
    try { r = await p.evaluate(scenario, j); } catch (e) { r = { F: [["bug", "stopped: " + e.message.slice(0, 300)]] }; }
    errs.forEach((e) => r.F.push(["bug", "browser error: " + e])); out.push({ id: j.id, ...r });
  }
}));
// Portal questions pasted into a self-assessment must land on the right law area.
const qp = await br.newPage(); await qp.goto("http://localhost:" + srv.address().port); await qp.waitForFunction(() => { try { return !!X && !!AL; } catch { return false; } });
const wrong = (await qp.evaluate((q) => q.map(([t, n]) => [t, n, mapQuestion(t)]), QUESTIONS)).filter(([, n, r]) => r[0] !== n);
console.log(`${QUESTIONS.length - wrong.length} of ${QUESTIONS.length} regulator questions mapped to the right area`); wrong.forEach((w) => console.log("  ", JSON.stringify(w)));
await br.close(); srv.close();
out.sort((a, b) => jobs.findIndex((j) => j.id === a.id) - jobs.findIndex((j) => j.id === b.id));
const by = {}; out.forEach((o) => o.F.forEach(([k, m]) => ((by[k + ": " + m] ||= []).push(o.id))));
console.log(`${out.filter((o) => !o.F.length).length} of ${out.length} tests passed`);
Object.entries(by).sort((a, b) => b[1].length - a[1].length).slice(0, 60).forEach(([m, l]) => console.log(String(l.length).padStart(4), m.slice(0, 260), l.length < 3 ? "[" + l.join("; ") + "]" : ""));
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
process.exit(out.every((o) => !o.F.length) && !wrong.length ? 0 : 1);
