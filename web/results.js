/* Step 2.1: what passes and what fails,
   from the website and app test, the questionnaire, the files, the RoPA and the assessments. Problems found here suggest ratings in step 2.2.
   Nothing here rates a requirement as compliant: a "yes" without evidence stays "said yes, no evidence".
   State: S.logs = the client's own recordings and logs, same shape as S.utAuto (client); S.ut, S.utAuto (intellect&). */
const RST = { N: ["s", "Fail"], P: ["f", "Partly"], K: ["a", "Said yes, no evidence"], C: ["ok", "Pass"], U: ["", "Not checked"] };
const RSO = ["N", "P", "K", "U", "C"], RSRC = [["app", "Website and app test"], ["q", "Questionnaire"], ["doc", "Files and evidence"], ["ropa", "RoPA"], ["asm", "Assessments"]];

/* A client account can write S.logs, so its shape is checked each time it is read. */
const logsClean = (l) => (Array.isArray(l) ? l : []).filter((a) => a && typeof a === "object").slice(-30).map((a) => ({ id: String(a.id || ""), name: String(a.name || "File").slice(0, 160), kind: String(a.kind || "").slice(0, 60), at: String(a.at || "").slice(0, 10), own: "client", f: (Array.isArray(a.f) ? a.f : []).filter((x) => x && typeof x === "object").slice(0, 60).map((x) => ({ lv: Object.hasOwn(LVT, x.lv) ? x.lv : "info", ck: String(x.ck || ""), t: String(x.t || "").slice(0, 1500) })) }));
const autoAll = () => [...(Array.isArray(S.utAuto) ? S.utAuto : []), ...logsClean(S.logs)];

/* ---------- RoPA checks ---------- */
const RCK = [
  ["1.0", "Every activity has a legal basis", (x) => x.i.noBasis, "have no legal basis recorded", "N"],
  ["6.0", "Every activity has a retention period", (x) => x.i.noRet, "have no retention period recorded", "N"],
  ["8.0", "Every activity names its security measures", (x) => placeholder(x.r.toms), "have no security measures recorded", "N"],
  ["15.0", "Every activity says whether data goes abroad", (x) => xferOpen(x.r.transfer), "do not say whether data is transferred abroad", "N"],
  ["15.0", "Every transfer names the destination", (x) => yes(x.r.transfer) && placeholder(x.r.xdest), "are transferred abroad without a named country", "P", (x) => yes(x.r.transfer)],
  ["10.1", "High-risk activities have an impact assessment", (x) => x.i.dpiaReq && placeholder(x.r.dpiaref) && !wpOk("dpia", x.r.id), "meet a legal trigger for an impact assessment, and the record names none", "P", (x) => x.i.dpiaReq],
  ["1.2", "Legitimate interest is backed by a balancing assessment", (x) => x.i.li && !wpOk("lia", x.r.id), "rely on legitimate interest without an approved balancing assessment", "P", (x) => x.i.li],
  ["11.0", "Sensitive data is marked", (x) => x.i.unscreened, "list data that looks sensitive but are not marked", "P"],
  ["17.0", "No required field is blank", (x) => x.i.incomplete, "have blank fields in the record", "P"],
];
// Sample rows that nobody has confirmed say nothing about the organisation, so they are left out.
const ropaReal = () => ((X && X.rows) || []).filter((x) => !x.r.sug);
const smpT = (n) => `${n} sample ${n === 1 ? "activity is" : "activities are"} still to be confirmed.`;
function ropaRows() {
  const all = (X && X.rows) || [], R = ropaReal(), out = [];
  if (!R.length) return [{ src: "ropa", st: "U", n: 17, t: "Record of processing", d: all.length ? smpT(all.length) : "No activity has been recorded.", go: "1.5" }];
  RCK.forEach(([k, t, bad, txt, worst, base]) => {
    const n = +k.split(".")[0]; if (!areaOn(n)) return; const B = base ? R.filter(base) : R; if (!B.length) return;
    const b = R.filter(bad), all1 = b.length === R.length && worst === "N";
    out.push({ src: "ropa", k, n, t, st: !b.length ? "C" : all1 ? "N" : "P", d: b.length ? `${b.length} of ${R.length} activities ${b.length === 1 ? one(txt) : txt}. ${b.slice(0, 3).map((x) => x.r.activity).filter(Boolean).join("; ")}${b.length > 3 ? "; and others" : ""}` : `Recorded for ${base ? "each of the " + B.length + " activities concerned" : "all " + R.length + " activities"}.`, go: "1.5" });
  });
  if (all.length > R.length) out.push({ src: "ropa", st: "U", n: 17, t: "Sample activities", d: smpT(all.length - R.length), go: "1.5" });
  return out;
}

/* ---------- Files and documents ---------- */
// The requirement that the wording of each type of document supports.
const FCK = { policy: "8.2", notice: "2.0", hrnotice: "2.1", consent: "1.1", dsr: "3.0", retention: "6.1", brp: "9.0", dpa: "4.0", vendor: "4.1", aipol: "14.1", dpia: "10.1", sec: "8.1", org: "16.0", reg: "18.0", cert: "8.5", train: "8.4", scc: "15.1" };
function docRows() {
  const out = [], low = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  (S.files || []).forEach((f) => { const r = fileReport(f), k = FCK[f.type], must = r.facts.filter((x) => x.lv === "must"); if (!r.n && !r.facts.length) return; const miss = r.ck.filter((c) => c.st !== "ok"), rest = r.facts.filter((x) => x.lv !== "must");
    out.push({ src: "doc", k: areaOn(+String(k).split(".")[0]) ? k : undefined, n: k ? +k.split(".")[0] : 8, t: `${nm(IN.FT, f.type) || "File"}: ${f.name}`, st: r.st, d: [miss.length ? `Does not fully cover: ${listed(miss.map((c) => low(c.t)), 10)}.` : r.n ? `Has wording for all ${r.n} required points. Read it to confirm.` : "", ...must.map((x) => x.m + "."), rest.length ? "To check: " + rest.map((x) => low(x.m)).join("; ") + "." : ""].filter(Boolean).join(" "), go: "1.4", tab: "chk" }); });
  const want = new Map(); allNeed().filter((t) => !filesOf(t).length).forEach((t) => { if (!want.has(RFIT[t])) want.set(RFIT[t], t); });
  rfiIdx().forEach((i) => { const ty = want.get(i), r = ty ? rfiFor(ty) : S.rfi[i] || {}; if (!ty && !r.avail && !r.status && !r.doc) return; const no = r.avail === "No" || r.status === "Not available", rec = r.status === "Received", sup = evSup("rfi:" + (i + 1)), k = no && ty && !FOPT.has(ty) && areaOn(+FCK[ty].split(".")[0]) ? FCK[ty] : undefined;
    if (ty && FOPT.has(ty) && !r.avail && !r.status) return;
    out.push({ src: "doc", k, n: k ? +k.split(".")[0] : 0, t: ty ? nm(IN.FT, ty) : M.rfi[i], st: no ? "N" : r.avail === "Partial" ? "P" : rec || sup || r.avail === "Yes" ? "K" : "U", d: no ? "The organisation does not have it." : r.avail === "Partial" ? "Exists only in part." : rec || sup ? "Received. Nobody has recorded yet that it meets the requirement." : r.avail === "Yes" ? "Said to exist, file not received." : "Not received.", x: [r.doc, r.comment].filter(Boolean).join(". "), go: "1.4", tab: ty ? "qf" : "rfi", lab: !no && (rec || sup) ? "Received, to read" : "" }); });
  return out;
}

/* ---------- Questionnaire ---------- */
const survBad = () => { const o = {}; survLaw().forEach(([i, k]) => { const v = S.survey[i] || {}, st = suggestNdmo(v.r, v.e); if (st === "P" || st === "N") (o[k] = o[k] || []).push({ st, i, v }); }); return o; };
function qRows() {
  const ok = {}, sup = (n) => (ok[n] = ok[n] ?? !!(evSup("area:" + n) || artFiles([n]).some((x) => x.st === "ok"))), law = Object.fromEntries(survLaw());
  const A = dpqItems().filter((x) => !x.dec && dpqRaw(x.k) !== "na" && ((x.part === "sum" && (dpqRaw(x.k) || !x.cov.some(dpqRaw))) || x.own || (x.part !== "sum" && dpqRaw(x.k)))).map((x) => { const a = dpqRaw(x.k), st = x.inst && a === "n" ? "U" : { y: "K", p: "P", n: "N" }[a] || "U"; return { src: "q", k: x.part === "core" ? x.k : x.part === "sum" ? x.cov[0] : x.link, n: x.n, t: x.t, st: st === "K" && x.n && sup(x.n) ? "C" : st, d: [x.ref, a ? "Answered: " + nm(QA, a).toLowerCase() : "Not answered", ((S.dpq || {})[x.k] || {}).n].filter(Boolean).join(" · "), go: "1.4", tab: x.part === "sum" || x.own ? "qf" : "dp" }; });
  const B = survDoms().flatMap(([c, name, qs]) => qs.map((q, i) => { if (!String((S.survey[c + "." + i] || {}).r || "").trim()) return null; const key = c + "." + i, v = S.survey[key] || {}, s = suggestNdmo(v.r, v.e), k = law[key]; return { src: "q", k, n: k ? +k.split(".")[0] : 0, t: q, st: s === "C" ? "K" : s || (String(v.r || "").trim() ? "P" : "U"), lab: !s && String(v.r || "").trim() ? "Answer to read" : "", d: [name, v.r || "Not answered", v.e].filter(Boolean).join(" · "), go: "1.4", tab: "survey" }; })).filter(Boolean);
  return [...A, ...B];
}

/* ---------- Website and app ---------- */
function appRows() {
  const on = utOn(), ids = new Set(on.map((u) => u.id)), A = autoAll();
  const out = on.filter((u) => utRes(u.id) !== "NA").map((u) => { const r = utRes(u.id), s = r ? "" : utAutoSug(u.id), o = utS(u.id), re = o.re || {}, f = [...new Set(A.flatMap((a) => a.f.filter((x) => x.ck === u.id && x.lv !== "ok").map((x) => x.t)))]; return { src: "app", k: u.r[0], n: +u.r[0].split(".")[0], t: u.t, st: r || s || "U", lab: s ? RST[s][1] + ", to confirm" : "", d: [utRef(u), (re.r ? re.obs : "") || o.obs || f.join(" ") || (r ? "Tested by a person" : "Not tested yet")].filter(Boolean).join(" · "), go: "2.1", tab: "test" }; });
  A.forEach((a) => a.f.filter((x) => !ids.has(x.ck) && (x.lv === "bad" || x.lv === "warn")).forEach((x) => { const u = utGet(x.ck); out.push({ src: "app", k: u && u.r[0], n: u ? +u.r[0].split(".")[0] : 8, t: u ? u.t : a.kind, st: x.lv === "bad" ? "N" : "P", lab: RST[x.lv === "bad" ? "N" : "P"][1] + ", to confirm", d: a.name + " · " + x.t, go: "1.4", tab: "log" }); }));
  return out;
}
const resRows = () => [...appRows(), ...qRows(), ...docRows(), ...ropaRows(), ...asmRows()];
const resCnt = (l) => { const o = { C: 0, K: 0, P: 0, N: 0, U: 0 }; l.forEach((x) => o[x.st]++); return o; };

/* ---------- Into step 2.2 ---------- */
// Worked out once for each time the assessment is calculated. Only problems are passed on: a clean record is not proof of compliance.
/* The requirement behind each common regulator observation, by its place in the list. N where the observation says that nothing exists. */
const OBSK = [["8.3"], ["16.0"], ["16.1"], ["3.0"], ["9.1", "N"], ["8.5", "N"], ["9.2"], ["3.0"], ["7.0"], ["10.0"], ["2.0"], ["8.2"], ["1.1"], ["6.1"], ["8.1"], ["17.0"], ["10.1", "N"], ["17.0"], ["4.2", "N"], ["8.1"], ["8.1"], ["8.1"], ["8.1"], ["8.1"], ["8.1"], ["2.2"], ["3.3", "N"], ["1.1"], ["6.2", "N"], ["8.2"], ["3.1"], ["8.4"], ["3.2", "N"], ["3.1"]];
let resMemo = { x: null, m: {} };
function resBad(k) {
  if (!X) return []; if (resMemo.x !== X) { const m = {}, put = (k, s, st, t) => { if (k) (m[k] = m[k] || []).push({ s, st, t }); };
    ropaRows().filter((r) => r.k && "PN".includes(r.st)).forEach((r) => put(r.k, "RoPA", r.st, r.d)); docRows().filter((r) => r.k && "PN".includes(r.st)).forEach((r) => put(r.k, "File", r.st, r.t + ". " + r.d));
    Object.entries(survBad()).forEach(([k, l]) => l.forEach((x) => put(k, "Questionnaire", x.st, String(x.v.r).trim() + (x.v.e ? " · " + x.v.e : "")))); if (X.c.fw.obs) (S.sama || []).forEach((o, i) => { const z = OBSK[o.lib]; if (z) put(z[0], "Observation", z[1] || "P", `OBS ${i + 1}, ${M.sama[o.lib][1]}`); }); asmFeed().forEach((r) => put(r.k, "Assessment", r.st, r.t)); resMemo = { x: X, m }; }
  return resMemo.m[k] || [];
}
const resHint = (k) => resBad(k).map((x) => `<span class="resp">${x.s}: ${esc(cutAt(x.t, 320))}</span>`).join("");
// Combines the questionnaire's suggestion with what the record and the files show. A "yes" that they contradict becomes "partly".
const resSug = (k, s) => { const b = resBad(k); if (!b.length || s === "N" || s === "NA") return s; return !s && b.some((x) => x.st === "N") ? "N" : "P"; };
// When a suggested rating is accepted, the finding behind it goes into the observation, so the gap report can show it.
function resObs(k) { const n = k.split(".")[0], b = [...resBad(k), ...utLinked(k).filter((u) => ["P", "N"].includes(utRes(u.id))).map((u) => ({ s: "Website and app test", t: `${utRef(u)}, ${utRes(u.id) === "N" ? "not met" : "partly met"}: ${u.t}` }))]; if (!b.length) return; const l = b.map((x) => `${n}.${+k.split(".")[1] + 1}: ${x.t} (${x.s})`).filter((t) => !(S.pdplObs[n] || "").includes(t)); if (l.length) S.pdplObs[n] = [S.pdplObs[n], ...l].filter(Boolean).join("\n"); }

/* ---------- 2.1 Current-state results ---------- */
function view21() {
  const sub = ui.sub["2.1"] === "asm" ? "asm" : ui.sub["2.1"] === "test" && !alGet().none ? "test" : "res", on = utOn(), tb = (v, l, n) => `<button type="button" data-sub="2.1" data-v="${v}" aria-pressed="${sub === v}">${l}<small>${n}</small></button>`;
  const bar = `<div class="subnav">${tb("res", "All results", "")}${alGet().none ? "" : tb("test", "Website and app test", on.filter((u) => utRes(u.id)).length + "/" + on.length)}${tb("asm", "Assessments", asmWhy().filter(asmNeed).length)}</div>`;
  if (sub === "asm") return head("2.1", "") + bar + viewAsm() + nav("2.1");
  if (sub === "test") return head("2.1", EXP("ut", ["docx", "pdf", "xlsx"])) + bar + viewTest() + nav("2.1");
  const R = resRows(), f = RST[ui.resF] ? ui.resF : "", xc = xChecks().length, c = resCnt(R), areas = new Set(R.filter((r) => r.k && "PN".includes(r.st)).map((r) => r.n)).size;
  const chip = (v, l, n) => `<button type="button" class="chip" data-resf="${v}" aria-pressed="${f === v}">${l} (${n})</button>`;
  const note = { asm: "", app: alGet().none ? "The organisation has no website or app." : alGet().ok ? "" : "The organisation has not agreed to the test yet.", q: "", doc: "", ropa: "" };
  return head("2.1", EXP("res", ["docx", "pdf", "xlsx"])) + bar + `<div class="kpis">${RSRC.map(([k, l]) => { const s = resCnt(R.filter((r) => r.src === k)), t = s.C + s.K + s.P + s.N; return `<div class="kpi"><b>${l}</b>${sbar(s)}<span class="sub">${s.N} fail, ${s.P} partly, ${s.K} without evidence, ${s.C} pass${s.U ? `, ${s.U} not checked` : ""}</span>${note[k] ? `<span class="sub"><b>${note[k]}</b></span>` : ""}${k === "app" && !alGet().none ? `<button class="lnk" type="button" data-sub="2.1" data-v="test">${t ? "Open the test" : "Start the test"}</button>` : ""}${k === "asm" ? `<button class="lnk" type="button" data-sub="2.1" data-v="asm">Open the assessments</button>` : ""}</div>`; }).join("")}</div>
  ${xc ? `<div class="watch"><b>${xc} answer${xc > 1 ? "s do" : " does"} not agree with another source.</b> Settle ${xc > 1 ? "them" : "it"} before you rate. <button class="lnk" type="button" data-step="1.4" data-tab14="ask">Open step 1.4</button></div>` : ""}
  <div class="panel"><div class="ph2"><div><h3>What passes and what fails</h3><p class="sub">"Said yes, no evidence" means that the client answered yes and no file or link proves it yet. A result marked "to confirm" comes from an automatic check.</p></div></div>
  <div class="chips">${chip("", "All", R.length)}${RSO.map((s) => chip(s, RST[s][1], c[s])).join("")}</div>
  ${RSRC.map(([k, l]) => { const r = R.filter((x) => x.src === k && (!f || x.st === f)).sort((a, b) => RSO.indexOf(a.st) - RSO.indexOf(b.st)), s = resCnt(r); return r.length ? `<details class="acc" data-keep="res-${k}" ${f ? "open" : ""}><summary><span class="n">${r.length}</span><span class="t"><b>${l}</b><span>${s.N + s.P ? `${s.N} fail, ${s.P} partly` : "No problem found so far"}</span></span><span class="r"></span></summary><div class="accb">${r.slice(0, 120).map(resRow).join("")}${r.length > 120 ? `<p class="sub">${r.length - 120} more in the Excel file.</p>` : ""}</div></details>` : ""; }).join("") || '<div class="empty">Nothing here.</div>'}</div>
  <div class="confirm"><div><b>${c.N + c.P} results fail or pass only in part</b><span class="sub">They suggest ratings in ${areas} law area${areas === 1 ? "" : "s"}. Check each suggestion in step 2.2 and decide.</span></div><button class="btn primary" type="button" data-step="2.2">Identify the gaps</button></div>` + nav("2.1");
}
const resArea = (r) => { const a = r.n && M.areas.find((x) => x.n === r.n); return a ? `Area ${a.n}: ${a.area}` : ""; };
function resRow(r) { const v = RST[r.st], t = r.src === "asm" ? `data-tab21="asm" data-tab21a="${r.a || { 10: "dp", 15: "xf", 1: "li", 4: "vn" }[r.n] || "dp"}"${r.row ? ` data-tabrow="${r.row}"` : ""}` : r.tab ? (r.go === "1.4" ? "data-tab14" : "data-tab21") + `="${r.tab}"` : ""; return `<div class="qrow"><div class="q"><small>${esc(resArea(r))}</small><b>${esc(r.t)}</b>${esc(r.d)}${r.x ? `<span class="resp">${esc(r.x)}</span>` : ""}</div><div class="acts"><span class="tag ${v[0]}">${esc(r.lab || v[1])}</span><button class="btn sm" type="button" data-step="${r.go}" ${t}>Open</button></div></div>`; }

/* ---------- Report ---------- */
const resSum = (R) => ({ table: { head: ["Source", "Fail", "Partly", "Said yes, no evidence", "Pass", "Not checked"], rows: RSRC.map(([k, l]) => { const s = resCnt(R.filter((r) => r.src === k)); return [l, s.N, s.P, s.K, s.C, s.U]; }) } });
const resTab = (l) => ({ table: { head: ["Result", "What was checked", "What was found", "Law area"], rows: l.sort((a, b) => RSO.indexOf(a.st) - RSO.indexOf(b.st)).map((r) => [r.lab || RST[r.st][1], r.t, [r.d, r.x].filter(Boolean).join(". "), resArea(r)]) }, wide: true });
const RESNOTE = "A result marked \"to confirm\" comes from an automatic check. \"Said yes, no evidence\" means that no file or link proves the answer yet. These are facts for the gap analysis, not ratings of compliance.";
function resDoc() { const R = resRows(); return { file: "Current_state_results", title: "Current-state results", sub: S.profile.name, meta: [["Prepared", nowStr()], ["Agreement to test the websites and apps", alOkText()]], blocks: [{ h: "Summary" }, { p: RESNOTE }, resSum(R), ...RSRC.flatMap(([k, l]) => { const r = R.filter((x) => x.src === k); return r.length ? [{ h: l }, resTab(r)] : []; })] }; }
const resBlocks = () => { const R = resRows(), b = R.filter((r) => r.src !== "app" && "PN".includes(r.st)); return [{ h: "Current-state results" }, { p: RESNOTE }, resSum(R), ...(b.length ? [resTab(b)] : [])]; };

function wireResults() {
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-tab42],[data-tab14],[data-tab21]"); if (b) { const d = b.dataset; if (d.tab42) ui.sub["4.2"] = d.tab42; if (d.tab14) ui.sub["1.4"] = d.tab14; if (d.tab21) { ui.sub["2.1"] = d.tab21; if (d.tab21a) ui.sub["2.1a"] = d.tab21a; if (d.tabrow) ui.dpiaRow = d.tabrow; } } }, true);
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-resf]"); if (b) { ui.resF = b.dataset.resf; render(); } });
}
