/* Phases 1 and 2 of the assessment, in the order the work is done:
   1.2 scoping questions that decide which articles apply, 1.3 the articles of each regulation and their key areas,
   1.4 a short current-state questionnaire with a place for each file, and the detailed check of those files,
   2.2 gaps by regulation and article, 2.3 gaps grouped into the key areas to resolve.
   Uses app.js's globals when called. Answers stay in S.dpq: "s.*" scoping, "q.*" short questions, the rest detailed. */

/* ---------- Article lists for laws that the library cites by area ---------- */
const CITRX = /^(.*?)\s*(\bArt\.|\bs\.|\br\.|§|\bAPP\b|\bIPP\b|\bPart\b|\bSchedule\b|\bcl\.|\bDPP\b)\s*(.+)$/;
// "LGPD Art. 7, 8, 10" becomes three articles. Text without an article number stays as it is.
function citeSplit(cite) {
  const out = [];
  String(cite || "").split(/;\s*/).map((s) => s.trim()).filter((s) => s && !/^also check\b/i.test(s)).forEach((seg) => {
    const m = CITRX.exec(seg); if (!m) { out.push(seg); return; }
    m[3].split(/,\s*(?![^(]*\))/).map((t) => t.trim()).filter(Boolean).forEach((t) => out.push(/^\d/.test(t) ? `${m[1] ? m[1] + " " : ""}${m[2]} ${t}` : t));
  });
  return [...new Set(out)];
}
/* One set per country that has article references but no written checklist. Built from the same references as the law areas. */
function citeSets(c, regs, pdpl) {
  const own = new Set(scopeJ(c).filter((j) => (AL.articles || []).some((s) => s.j === j))), M1 = new Map();
  pdpl.forEach((x) => citeLines(x.a, c, regs).forEach((l) => {
    const g = EUM.includes(l.j) ? "EU" : l.j; if (own.has(g) || (g === "EU" && own.has("EU"))) return;
    const o = M1.get(l.j) || { j: l.j, arts: new Map(), miss: [] }; M1.set(l.j, o);
    if (!l.exact) { o.miss.push(x.a.area); return; }
    citeSplit(l.cite).forEach((ref) => { const r = o.arts.get(ref) || []; r.push(x.a); o.arts.set(ref, r); });
  }));
  return [...M1.values()].filter((o) => o.arts.size).map((o) => { const law = (regs[o.j] || []).find((r) => r.tier === 1);
    const num = (s) => +(/(\d+)/.exec(s.replace(/^.*?(Art\.|s\.|cl\.|DPP|r\.|§|APP|IPP|Part)\s*/, "")) || [0, 999])[1];
    return { id: "C-" + o.j, j: o.j, cite: 1, short: jn(o.j), name: o.j === "DIFC" ? "DIFC Data Protection Law No. 5 of 2020" : o.j === "ADGM" ? "ADGM Data Protection Regulations 2021" : law ? law.name : jn(o.j), src: "the official text", url: { DIFC: "https://www.difc.com/business/laws-and-regulations/legal-database/difc-laws/data-protection-law-difc-law-no-5-2020", ADGM: "https://www.adgm.com/operating-in-adgm/office-of-data-protection/guidance" }[o.j] || (law && law.url) || "", status: "cite", note: (M.citeNote || {})[o.j] || "", miss: o.miss,
      arts: [...o.arts].sort((a, b) => a[0].replace(/\d.*/, "").localeCompare(b[0].replace(/\d.*/, "")) || num(a[0]) - num(b[0])).map(([ref, as]) => [ref, as.map((a) => a.area).join("; "), as.length === 1 ? as[0].checks.slice(0, 3).join(". ") + "." : as.map((a) => a.area + ": " + a.checks[0]).join(". ") + ".", as.map((a) => a.n)]) }; });
}
const artSets = (c, regs, pdpl) => [...artLaws(c), ...citeSets(c, regs, pdpl)];
let setMemo = { x: null, l: [] };
const pjArts = () => { if (setMemo.x !== X) setMemo = { x: X, l: artSets(X.c, X.regs, X.pdpl) }; return setMemo.l; };
// Countries in scope that have neither a checklist nor article references.
// A country with no general data protection law in force has no articles to list, and no gap against a law.
const noLaws = () => X.c.J.filter((j) => !jurOff(j, X.regs) && Object.hasOwn(AL.noLaw || {}, j));
const otherLaws = () => X.c.J.filter((j) => !jurOff(j, X.regs) && !Object.hasOwn(AL.noLaw || {}, j) && !pjArts().some((s) => s.j === j || (s.j === "EU" && (EUM.includes(j) || j === "EU")) || (j === "AE" && ["DIFC", "ADGM"].includes(s.j))));

/* The law-area requirements that an article stands behind, so its status follows the matching ratings. */
let qaInv = null;
function artChecks(s, r) {
  const all = r[3].flatMap((n) => { const x = X.pdpl.find((p) => p.a.n === n); return x ? x.a.checks.map((_, i) => n + "." + i) : []; }), q = QSETK[s.id]; if (!q) return all;
  if (!qaInv) { qaInv = {}; Object.entries(QART).forEach(([k, o]) => Object.entries(o).forEach(([p, l]) => l.split(",").forEach((a) => (qaInv[p + a] = qaInv[p + a] || []).push(k)))); }
  const l = (qaInv[q + r[0].replace("Art. ", "")] || []).filter((k) => areaOn(+k.split(".")[0])); return l.length ? l : all;
}
// A problem found in one requirement shows on the article at once, also while the others are still open.
const artDer = (s, r) => { const l = artChecks(s, r), d = sugFrom(r[3], l); if (d) return d; const z = l.map((k) => S.pdpl[k]).filter((v) => v && v !== "NA"); return z.some((v) => v === "P" || v === "N") ? (z.every((v) => v === "N") ? "N" : "P") : ""; };
// Before the areas are rated, the suggestion comes from the answers, files, RoPA and tests.
function artPre(s, r) { const d = artDer(s, r); if (d && d !== "NA" && d !== "U") return d.replace("K", "C"); const l = artChecks(s, r).map(dpqSug).filter((v) => v && v !== "NA"); return !l.length ? "" : l.every((v) => v === "C") ? "C" : l.every((v) => v === "N") ? "N" : "P"; }
const artsOf = (n) => pjArts().map((s) => ({ s, l: s.arts.filter((r) => r[3].includes(n) && artOn(s, r, X.c)) })).filter((x) => x.l.length);
const artsTxt = (n, max = 3) => artsOf(n).slice(0, max).map(({ s, l }) => (s.cite ? "" : s.short + " ") + refJoin(l.map((r) => r[0]))).join("; ") + (artsOf(n).length > max ? ` and ${artsOf(n).length - max} more law${artsOf(n).length - max > 1 ? "s" : ""}` : "");
// "Art. 5, Art. 7" is shorter as "Art. 5, 7".
function refJoin(l) { let p = ""; return l.map((t) => { const m = /^(.*?)(\d.*)$/.exec(t); if (!m) { p = ""; return t; } const same = m[1] === p; p = m[1]; return same ? m[2] : t; }).join(", "); }

/* ---------- 1.2 Scoping questions ---------- */
const scopeItems = () => dpqItems().filter((x) => x.dec), scopeDone = () => { const l = scopeItems(); return [l.filter((x) => dpqA(x.k) && dpqA(x.k) !== "ns").length, l.length]; };
const artGated = (k) => Object.entries(QGATE).filter(([id, l]) => l.includes(k) && decNo(id)).map(([id]) => id);
/* What an answer changes: articles a "yes" brings in, or articles a "no" takes out. */
function scopeFx(flag, id) {
  const J = scopeJ(X.c), sets = (AL.articles || []).filter((s) => J.includes(s.j) && !DPW_lawOff(s)), pick = (f) => sets.map((s) => { const l = s.arts.filter((r) => f(s, r)); return l.length ? s.short + " " + refJoin(l.map((r) => r[0])) : ""; }).filter(Boolean);
  const inn = flag ? pick((s, r) => r[4] === flag || s.when === flag) : [], out = pick((s, r) => (QGATE[id] || []).includes(artKey(s, r)));
  const ar = flag ? M.areas.filter((a) => a.cond === flag).flatMap((a) => X.c.J.filter((j) => !["SA", "UK", "EU"].includes(j) && !EUM.includes(j) && (a.cite || {})[j]).map((j) => a.cite[j])) : [];
  return { inn: [...inn, ...ar], out };
}
const fxText = (fx) => [fx.inn.length ? "Yes adds: " + fx.inn.join("; ") : "", fx.out.length ? "No removes: " + fx.out.join("; ") : ""].filter(Boolean).join(". ");
// What the record of processing already says about an open question.
function scopeHint(x) { const R = ropaReal(), f = { li: (y) => y.i.li, sens: (y) => y.i.sens || y.i.unscreened, kids: (y) => y.i.kids, mkt: (y) => y.i.marketing, ai: (y) => y.i.ai, abroad: (y) => y.i.transfer, vend: (y) => y.i.share }[x.k.slice(2)], n = f ? R.filter(f).length : 0; return n ? `<span><b>RoPA:</b> ${n} ${n === 1 ? "activity points" : "activities point"} to yes.</span>` : ""; }
function scopeRow(x, isNew) {
  const v = (S.dpq || {})[x.k] || {}, fx = fxText(scopeFx(x.flag, x.k.slice(2)));
  return `<div class="dq"><div><div>${esc(x.t)}${isNew ? ' <span class="tag info">New</span>' : ""}</div><div class="qm"><span class="mono">${esc(x.ref)}</span><span>${esc(x.why)}.</span>${scopeHint(x)}</div>${fx ? `<div class="qm"><span><b>Articles:</b> ${esc(fx)}</span></div>` : ""}</div><select data-dq="${esc(x.k)}" aria-label="Answer: ${esc(x.t)}">${opts(QYN, v.a)}</select><input type="text" data-dqn="${esc(x.k)}" value="${esc(v.n || "")}" placeholder="Note" aria-label="Note: ${esc(x.t)}"></div>`;
}
function scopeKnown() { const F = qFlags(), c = X.c; return FLAGS.filter(([k]) => c.flags[k]).map(([k, l]) => ({ k, l: k === "sensitive" ? sensTerm() : l, why: F[k] || (c.det[k] ? "the RoPA" : S.profile.flags[k] ? "added by hand" : ""), fx: scopeFx(k, "").inn })); }
const editBar = (sc) => `<div class="hint">Change the wording, leave a question out, or add your own. The client sees the result. <button class="btn sm" type="button" id="b-qadd">Add a question</button></div>${((S.qcfg || {}).add || []).filter((x) => !x.t && !!x.sc === !!sc).map((x) => `<div class="dq qe"><textarea rows="2" data-qown="${esc(x.id)}" data-k="t" placeholder="Write the question" aria-label="New question">${esc(x.d || "")}</textarea>${sc ? "<span></span>" : `<select data-qown="${esc(x.id)}" data-k="n" aria-label="Topic">${opts([["0", "Other questions"], ...X.pdpl.map((y) => [String(y.a.n), y.a.area])], String(x.n || 0))}</select>`}<div class="acts"><button class="btn sm primary" type="button" data-qownok="${esc(x.id)}">Add</button><button class="btn sm" type="button" data-qrm="${esc(x.id)}">Cancel</button></div></div>`).join("")}`;
const editBtn = () => (isClient() ? "" : `<button class="btn sm" type="button" id="b-qe" aria-pressed="${!!ui.qe}">${ui.qe ? "Finish customising" : "Customise questions"}</button>`);
const upInput = () => (UP.files.length || UP.done ? upPanel() : `<input type="file" id="f-up" multiple accept="${UPACC}" hidden>`);
function view12() {
  const edit = ui.qe && !isClient(), all = qAll().filter((x) => x.dec), l = edit ? all : scopeItems(), d = scopeDone(), nw = new Set(qDiff().add.map((x) => x.k)), K = scopeKnown(), A0 = pjArts(), on = A0.reduce((n, s) => n + s.arts.filter((r) => artOn(s, r, X.c)).length, 0), tot = A0.reduce((n, s) => n + s.arts.length, 0);
  if (!X.c.J.length) return head("1.2") + '<div class="panel"><div class="empty">Choose a country in step 1.1 first. The questions are built from those answers.</div></div>' + nav("1.2");
  return head("1.2") + `<div class="panel"><div class="ph2"><div><h3>Answer here, or in Excel</h3><p class="sub">The file holds these questions, the regulations and their articles, and the list of data types. Fill it in and upload it here.</p></div><div class="acts"><button class="btn primary" data-export="scope-xlsx" type="button">Download questionnaire (Excel)</button><label class="btn" for="f-up">Upload completed questionnaire</label></div></div></div>${upInput()}
  <div class="panel"><div class="ph2"><div><h3>Questions that decide which articles apply <span class="tag">${d[0]} of ${d[1]}</span></h3><p class="sub">They follow the answers in step 1.1. Anything step 1.1 already settles is not asked again. While a question is open, an article that a "no" would remove stays in, and one that a "yes" would add stays out.</p></div><div class="acts">${editBtn()}</div></div>${edit ? editBar(1) : ""}${l.map((x) => (edit ? qRow(x, true) : scopeRow(x, nw.has(x.k)))).join("") || '<div class="empty">Step 1.1 settles every question.</div>'}</div>
  ${K.length ? `<div class="panel"><h3>Already settled by step 1.1</h3><div class="tbl-scroll"><table><thead><tr><th>Applies to this organisation</th><th>Because of</th><th>Articles it brings in</th></tr></thead><tbody>${K.map((x) => `<tr><td><b>${esc(x.l)}</b></td><td>${esc(x.why)}</td><td>${esc(x.fx.join("; ") || "No extra article in this scope")}</td></tr>`).join("")}</tbody></table></div><div><button class="lnk" type="button" data-step="1.1">Change answers in step 1.1</button></div></div>` : ""}
  ${isClient() ? "" : `<div class="confirm ${d[0] === d[1] ? "ok" : ""}"><div><b>${on} of ${tot} articles apply so far</b><span class="sub">${d[0] === d[1] ? "Every scoping question is answered." : `${d[1] - d[0]} question${d[1] - d[0] === 1 ? " is" : "s are"} still open.`}</span></div><button class="btn primary" type="button" data-step="1.3">See the articles</button></div>`}` + nav("1.2");
}

/* Incident notices that sector and security rules add to the data protection deadlines. */
const sectorNotices = () => X.insts.filter((x) => x.on && x.items).flatMap((x) => x.items.filter((i) => (i.r[3] || []).includes(9) && /(report|notif)/i.test(i.r[2]) && /(SAMA|CBUAE|CBB|NCA|NCSC|CMA|FTC|regulator|authority|HHS|competent)/.test(i.r[2])).map((i) => [x.name, i.r[0], i.r[2]]));

/* ---------- 1.3 Summary by key area ---------- */
const areaReqs = (n) => X.insts.filter((x) => x.on && x.items).map((x) => ({ x, l: x.items.filter((i) => (i.r[3] || []).includes(n)) })).filter((y) => y.l.length);
function keyAreas() { return X.pdpl.map((x) => ({ n: x.a.n, a: x.a, arts: artsOf(x.a.n), req: areaReqs(x.a.n), head: citeLines(x.a, X.c, X.regs).filter((l) => l.head).map((l) => jn(l.j) + ": " + l.head), loose: citeLines(x.a, X.c, X.regs).filter((l) => !l.exact).map((l) => jn(l.j) + ": " + l.cite) })); }
function areaSummary() {
  return `<div class="panel"><h3>Key areas</h3><p class="sub">The articles that apply, grouped by what the organisation has to do. Steps 1.4, 2.2 and 2.3 use the same areas.</p><div class="tbl-scroll"><table style="min-width:880px"><thead><tr><th style="width:210px">Key area</th><th>Articles that apply</th><th style="width:30%">Main rule</th><th style="width:170px">Sector rules</th></tr></thead><tbody>${keyAreas().map((k) => `<tr><td><b>${k.n}. ${esc(k.a.area)}</b></td><td>${k.arts.map(({ s, l }) => `<div><b>${esc(s.short)}:</b> ${esc(refJoin(l.map((r) => r[0])))}</div>`).join("")}${k.loose.length ? `<div class="sub">No article reference yet. ${esc(k.loose.join("; "))}</div>` : k.arts.length ? "" : '<div class="sub">No article named. The registration steps are in step 4.3.</div>'}</td><td>${k.head.map(esc).join("<br>") || `<span class="sub">${esc(k.a.checks[0])}</span>`}</td><td>${k.req.map((r) => `${esc(r.x.set ? r.x.set.id : r.x.name)}: ${r.l.length}`).join("<br>") || "–"}</td></tr>`).join("")}</tbody></table></div></div>`;
}
const areaTable = () => ({ table: { head: ["Key area", "Articles that apply", "Main rule", "Sector requirements"], rows: keyAreas().map((k) => [k.n + ". " + k.a.area, [...k.arts.map(({ s, l }) => s.short + ": " + refJoin(l.map((r) => r[0]))), ...k.loose].join("; "), k.head.join("; ") || k.a.checks[0], k.req.map((r) => (r.x.set ? r.x.set.id : r.x.name) + ": " + r.l.length).join("; ")]) }, wide: true });

/* ---------- 1.4 Short questions ----------
   [id, key area, detailed requirements it answers, question, country rule shown with it, asked when] */
const SUMQ = [
  ["basis", 1, ["1.0", "1.3"], "Is there a written legal reason for each use of personal data, and for each time it is shared?"],
  ["consent", 1, ["1.1"], "Where you rely on consent, is it separate, recorded and as easy to withdraw as to give?"],
  ["li", 1, ["1.2"], "Where you rely on legitimate interest, is there a written balancing assessment?"],
  ["notice", 2, ["2.0", "2.1"], "Do customers, staff and others get a privacy notice that says what you collect, why, who receives it, how long you keep it and what their rights are?"],
  ["rights", 3, ["3.0", "3.1", "3.2", "3.3", "2.2"], "Can people ask for, correct or delete their data, and do you log each request and answer it on time?", "rights"],
  ["vendor", 4, ["4.0", "4.1", "4.2"], "Does every vendor that handles personal data have a signed data processing agreement, and do you check vendors before signing?"],
  ["min", 5, ["5.0", "5.1"], "Do you collect only the data you need, and use it only for the purpose you gave?"],
  ["ret", 6, ["6.1", "6.0", "6.2"], "Is there a set time for keeping each type of data, and is the data deleted or made anonymous after it?"],
  ["acc", 7, ["7.0"], "Is there a way to keep personal data correct, and to pass corrections on?"],
  ["sec", 8, ["8.1", "8.0", "8.5"], "Are the main security controls working: encryption, limited access, access logs, and removal of leavers' accounts?"],
  ["gov", 8, ["8.2", "8.3", "8.4"], "Are policies approved, responsibilities clear, and staff trained every year?"],
  ["breach", 9, ["9.0", "9.1", "9.2"], "Is there a tested plan that reports a data breach to the regulator and to people in time?", "breach"],
  ["dpia", 10, ["10.0", "10.1", "10.2"], "Do you carry out an impact assessment before a high-risk use of data?", "dpia"],
  ["sens", 11, ["11.0", "11.1"], "Is sensitive data used only with the right permission, and can only a few people see it?"],
  ["kids", 12, ["12.0", "12.1"], "Do you check age, get a parent's or guardian's consent, and give children's accounts private settings?"],
  ["mkt", 13, ["13.0", "13.1"], "Do you send marketing only to people who agreed, with an easy way to stop?"],
  ["ai", 14, ["14.0", "14.1"], "Can people get an explanation and a human review of automated decisions, and do you keep a list of AI systems?"],
  ["xfer", 15, ["15.0", "15.1", "15.2", "15.3"], "Is every transfer of data abroad listed, allowed by the law and covered by a safeguard?", "xfer"],
  ["dpo", 16, ["16.0", "16.1"], "Is someone formally appointed for data protection, with time, authority and a direct line to management?", "dpo"],
  ["ropa", 17, ["17.0"], "Is there an up-to-date record of processing, with a named owner?"],
  ["reg", 18, ["18.0"], "Are the registrations, fees and permits with data protection regulators done?", "reg"],
  ["ids", 19, ["19.0", "19.1"], "Do you copy official identity documents only when a law or authority requires it?"],
];
// Short answers that stand in for detailed questions nobody has answered one by one.
const sumFor = {}; SUMQ.forEach((q) => q[2].forEach((k) => (sumFor[k] = "q." + q[0])));
function sumBuild(m, add, lawsFor) {
  SUMQ.forEach(([id, n, cov, t, f, on], i) => { const a = (m.pdpl.find((x) => x.a.n === n) || {}).a; if (!a || (on && !on())) return; if ((id === "li" || id === "ids") && decNo(id)) return;
    const rule = f ? [...new Set(m.c.J.filter((j) => !jurOff(j, m.regs) && qHas(f, JP[j] || {})).map((j) => `${jn(j)}: ${jpv(j, f)}`))].slice(0, 4).join(" · ") : "";
    add({ k: "q." + id, ref: "Q" + String(i + 1).padStart(2, "0"), part: "sum", n, area: a.area, t, why: rule || "", rule: 0, hint: rule, cov, pri: "H", ...lawsFor(cov[0], a) }); });
  const by = new Map(); m.insts.filter((x) => x.on && !x.derived).forEach((x) => by.set(x.j, [...(by.get(x.j) || []), x]));
  // With many countries, those where the organisation only serves people share one question, so that the client's list stays short.
  const far = by.size > 6 ? [...by.keys()].filter((j) => S.profile.juris[j] === "res" && !dpqRaw("q.i." + j)) : [];
  if (far.length > 1) { const l = far.flatMap((j) => by.get(j)); add({ k: "q.i.far", ref: "QS-FAR", part: "sum", n: 99, area: "Sector rules and standards", t: `Has the organisation been checked in the last year against the sector rules of the countries where it only serves people: ${far.map(jn).join(", ")}?`, why: "", hint: l.slice(0, 8).map((x) => x.name).join("; ") + (l.length > 8 ? `; and ${l.length - 8} more` : ""), cov: [], pri: "M", lk: far, laws: l.map((x) => x.name), inst: far[0] }); far.forEach((j) => by.delete(j)); }
  by.forEach((l, j) => add({ k: "q.i." + j, ref: "QS-" + j, part: "sum", n: 99, area: "Sector rules and standards", t: `Has the organisation been checked in the last year against the sector rules and standards that apply in ${jn(j)}?`, why: "", hint: l.slice(0, 8).map((x) => x.name).join("; ") + (l.length > 8 ? `; and ${l.length - 8} more` : ""), cov: [], pri: "H", lk: [j], laws: l.map((x) => x.name), inst: j }));
}
const sumItems = () => dpqItems().filter((x) => x.part === "sum" || (x.own && !x.dec)), detItems = () => dpqItems().filter((x) => !x.dec && x.part !== "sum" && !x.own), fullQ = () => !isClient() || !!((S.qcfg || {}).full);

/* ---------- Files each key area needs ---------- */
const NEEDF = { 1: ["consent"], 2: ["notice", "hrnotice"], 3: ["dsr"], 4: ["dpa", "vendor"], 6: ["retention"], 8: ["policy", "sec", "cert", "train"], 9: ["brp"], 10: ["dpia"], 14: ["aipol"], 15: ["scc"], 16: ["org"], 18: ["reg"] };
const needTypes = (n) => (NEEDF[n] || []).filter((t) => t !== "dpia" || X.rows.some((x) => x.i.dpia) || !S.ropa.length);
const allNeed = () => !X.c.J.length ? [] : [...new Set(X.pdpl.flatMap((x) => needTypes(x.a.n)))];
// Two types can share one document request (customer and staff notices). Then each type keeps its own answer.
const rfiSib = (t) => Object.keys(RFIT).filter((x) => x !== t && RFIT[x] === RFIT[t]);
const noFile = (t) => { const i = RFIT[t], r = S.rfi[i] || {}; if (i == null || filesOf(t).length) return false; if (rfiSib(t).length && r.no && typeof r.no === "object") return !!r.no[t]; return r.avail === "No" || r.status === "Not available"; };
// What the request says about this type. A file or an answer for the other type says nothing about this one.
const rfiFor = (t) => { const r = S.rfi[RFIT[t]] || {}, no = noFile(t); return rfiSib(t).some((x) => filesOf(x).length || noFile(x)) && !filesOf(t).length ? { avail: no ? "No" : "", status: "", doc: "", comment: r.comment } : r; };
function setNoFile(t, on) { const i = RFIT[t]; if (i == null) return; const o = (S.rfi[i] = S.rfi[i] || {}), sib = rfiSib(t); if (sib.length) { const was = sib.filter(noFile); o.no = Object.fromEntries([...was, ...(on ? [t] : [])].map((x) => [x, 1])); on = sib.every((x) => o.no[x]) && !!o.no[t]; } if (on) { o.avail = "No"; if (o.status !== "Received") o.status = ""; } else { if (o.avail === "No") o.avail = ""; if (o.status === "Not available") o.status = ""; } }
const FOPT = new Set(["cert", "hrnotice", "vendor", "consent"]); // useful, and not a gap when absent
function slot(t) {
  const l = filesOf(t), R = l.map(fileReport), no = noFile(t), cl = isClient();
  return `<div class="slot ${l.length ? "got" : ""}"><div><b>${esc(nm(IN.FT, t))}</b><span>${l.length ? l.map((f, i) => esc(f.name) + (cl ? "" : " · " + esc(R[i].head))).join("<br>") : no ? "The organisation does not have it" : FOPT.has(t) ? "If you have one" : "Not received"}</span></div><div class="acts"><label class="btn sm">${l.length ? "Add another" : "Add file"}<input type="file" data-csf="${t}" multiple accept="${UPACC}" hidden></label>${l.length || t === "find" ? "" : `<button class="btn sm" type="button" data-csno="${t}" aria-pressed="${no}">${no ? "We have it after all" : "We don't have it"}</button>`}</div></div>`;
}
function sumRow(x) { const v = (S.dpq || {})[x.k] || {}; return `<div class="dq"><div><div>${esc(x.t)}</div>${x.hint ? `<div class="qm"><span>${esc(cutAt(x.hint, 420))}</span></div>` : ""}</div><select data-dq="${esc(x.k)}" aria-label="Answer: ${esc(x.t)}">${opts(QA, v.a)}</select><input type="text" data-dqn="${esc(x.k)}" value="${esc(v.n || "")}" placeholder="Note, or a link to the evidence" aria-label="Note: ${esc(x.t)}"></div>`; }
function statePanel() {
  const l = sumItems(), edit = ui.qe && !isClient(), src = edit ? qAll().filter((x) => x.part === "sum" || (x.own && !x.dec)) : l, G = new Map(); src.forEach((x) => { const g = x.n === 99 ? 99 : areaOn(x.n) ? x.n : 0; if (!G.has(g)) G.set(g, []); G.get(g).push(x); });
  const nA = l.filter((x) => dpqA(x.k)).length, need = allNeed(), got = need.filter((t) => filesOf(t).length).length;
  if (!l.length && !edit) return '<div class="panel"><div class="empty">Choose a country in step 1.1 first.</div></div>';
  return `${upPanel()}<div class="panel"><div class="ph2"><div><h3>Questions and files <span class="tag">${nA} of ${l.length} answered</span> <span class="tag">${got} of ${need.length} files</span></h3><p class="sub">One or two questions for each key area in step 1.3. Answer with Yes, Partly or No, then add the file that shows it.${window.DPW && DPW.evidenceOn ? " The original of each file is also kept as evidence, encrypted on the server. Removing it from the list here does not delete that copy." : ""}</p></div><div class="acts"><button class="btn primary" type="button" data-export="state-xlsx">Download questionnaire (Excel)</button>${editBtn()}</div></div>${edit ? editBar() : ""}
  ${[...G].sort((a, b) => (a[0] || 98) - (b[0] || 98)).map(([n, q], ix, all) => { const a = (X.pdpl.find((x) => x.a.n === n) || {}).a, T = a ? needTypes(n) : [], open = q.some((x) => !x.off && !dpqA(x.k)) , done = q.filter((x) => dpqA(x.k)).length; return `<details class="acc" data-keep="cs-${n}" ${edit || open ? "open" : ""}><summary><span class="n">${n === 99 ? "S" : n || "+"}</span><span class="t"><b>${esc(n === 99 ? "Sector rules and standards" : a ? a.area : "Other questions")}</b><span>${a ? esc(artsTxt(n)) : ""}</span></span><span class="r">${done === q.length ? '<span class="tag ok">Answered</span>' : ""}</span></summary><div class="accb">${q.map((x) => (edit ? qRow(x, true) : sumRow(x))).join("")}${T.length ? `<div class="slots">${T.map(slot).join("")}</div>` : n === 99 ? `<div class="slots">${slot("cert")}${slot("find")}</div>` : ""}</div></details>`; }).join("")}</div>`;
}

/* ---------- Detailed check of a file ---------- */
const DOCCTL = ["policy", "dsr", "retention", "brp", "vendor", "aipol", "sec"];
const TMPLRX = /\[(?:insert|company|organi[sz]ation|name|date|client|your|xx|tbd|to be)[^\]]{0,60}\]|<(?:insert|company|client|date)[^>]{0,40}>|lorem ipsum|\bxx\/xx|\bTBD\b/i;
const MONTHSRX = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
/* The latest date that stands near a word such as "version", "approved" or "effective". A year on its own counts as its last day. */
function docDate(t) { const rx = new RegExp(`(?:version|revis\\w*|approv\\w*|effective|issued?|updated|review(?:ed)?|dated?)[^\\n]{0,60}?\\b(?:(\\d{1,2})(?:st|nd|rd|th)?[ ./-]+)?(?:(${MONTHSRX}|\\d{1,2})[ .,/-]+)?(20\\d\\d)\\b`, "gi"), y = []; const z = String(t), ends = z.length > 12000 ? z.slice(0, 8000) + "\n\n" + z.slice(-4000) : z; for (const m of ends.matchAll(rx)) y.push(+m[3]); const now = new Date().getFullYear(), ok = y.filter((v) => v <= now); return ok.length ? Math.max(...ok) : 0; }
// Working days in calendar days: 30 working days are about 42 days.
const calDays = (n, unit) => (/working|business/i.test(String(unit)) ? Math.ceil((n * 7) / 5) : n);
const limDays = (j) => { const t = (JP[j] || {}).rights || "", h = /(?:(\d) x )?(\d+) hours/i.exec(t); if (h) return Math.ceil(((+h[1] || 1) * +h[2]) / 24); const m = /(\d+)\s*(?:calendar |working |business )?(day|month|week)/i.exec(t) || (/\bone month\b/i.test(t) ? [0, 1, "month"] : null); return m ? calDays(+m[1] * ({ month: 31, week: 7 }[m[2].toLowerCase()] || 1), m[0]) : 0; };
function fileFacts(f) {
  const t = String(f.text || ""), o = [], add = (lv, n, m) => o.push({ lv, n, m }), C = IN.CLAUSES[f.type], known0 = C || IN.EVCK[f.type]; if (!t.trim()) return o;
  const tm = TMPLRX.exec(t); if (tm) add("must", 8, `Template text is still in the document: "${tm[0].slice(0, 60)}"`);
  if (/\bdraft\b/i.test(f.name) || /\bdraft\b/i.test(t.slice(0, 400))) add("check", 8, "It is marked as a draft, so it may not be in force");
  if (DOCCTL.includes(f.type) && !IN.isAr(t) && !IN.otherLang(t)) { const m = []; if (!/\bversion\b|\bv\d+(\.\d+)?\b|revision/i.test(t)) m.push("a version number"); if (!/approved by|approval|approver|document owner|policy owner|\bowner\b/i.test(t)) m.push("an owner or approver"); if (!docDate(t)) m.push("a date"); if (!/review(ed)? (every|each|annual|at least|date|cycle)|next review|annual(ly)? review|reviewed annually|periodic(ally)? review/i.test(t)) m.push("a review date"); if (m.length) add("check", 8, "Document control does not show " + listed(m, 4)); }
  const y = known0 ? docDate(t) : 0; if (y && y < new Date().getFullYear() - 2) add("check", 8, `The latest date found is ${y}. Check that it is the current version`);
  if (f.type === "brp") { const ok = new Set(breachClocks().map((c) => parseInt(c.period)).filter(Boolean)), has = [...new Set([...t.matchAll(/(\d{1,3})\s*(?:\)|-)?\s*hours?/gi)].map((m) => +m[1]).concat(/seventy[- ]two\s+(?:\(72\)\s*)?hours|\bthree (?:calendar )?days|\b3 (?:calendar )?days/i.test(t) ? [72] : []))], need = [...new Set(breachClocks().filter((c) => c.fixed && /hour/.test(c.period)).map((c) => parseInt(c.period)))].filter((n) => !has.includes(n)); if (need.length && !IN.otherLang(t) && !IN.isAr(t)) add("must", 9, `It does not give the regulator deadline of ${need.join(", ")} hours`); const late = [...t.matchAll(/(\d{1,3})\s*(?:\)|-)?\s*hours?/gi)].filter((m) => /notif|regulator|authorit|report|tell/i.test(t.slice(Math.max(0, m.index - 140), m.index + 90))).map((m) => +m[1]), long = [...new Set(late)].filter((n) => need.length && n > Math.max(0, ...ok)); if (long.length) add("must", 9, `It allows ${long.join(", ")} hours, which is longer than a legal deadline in scope`); }
  if (f.type === "dsr" || f.type === "notice") { const lim = X.c.J.map((j) => [j, limDays(j)]).filter((x) => x[1]), d = [...t.matchAll(/(?:within|no later than|maximum of|up to)\s+(?:[a-z][a-z-]*\s*\(\s*|[a-z][a-z-]*\s+)?(\d{1,3})\)?\s*(?:calendar |working |business )?days/gi)].filter((m) => /request|right|respon|repl|answer/i.test(t.slice(Math.max(0, m.index - 160), m.index + 120))).map((m) => ({ n: calDays(+m[1], m[0]), w: /working|business/i.test(m[0]) ? `${+m[1]} working days (about ${calDays(+m[1], m[0])} days)` : `${+m[1]} days` })); if (d.length && lim.length) { const mx = d.reduce((a, b) => (b.n < a.n ? b : a)), s = lim.filter((x) => mx.n > x[1]); if (s.length) add("must", 3, `It promises an answer within ${mx.w}, but the limit is ${s.map(([j, n]) => `${/(working|business) day/i.test((JP[j] || {}).rights || "") ? "about " : ""}${n} days in ${jn(j)}`).join(", ")}`); } }
  if (C) { const J = scopeJ(X.c); LAWRX.filter(([rx, js]) => rx.test(t) && !js.some((j) => J.includes(j))).forEach(([, , n]) => add("check", 8, `It refers to ${n}, which is not in scope`)); }
  return o;
}
/* Completeness (required points found) and compliance (articles behind each point) for one file. */
function fileReport(f) {
  const ck = fileCheck(f), facts = fileFacts(f), known = !!(IN.CLAUSES[f.type] || IN.EVCK[f.type]), ok = ck.filter((c) => c.st === "ok").length, must = facts.filter((x) => x.lv === "must").length, empty = !String(f.text || "").trim();
  const st = empty || (known && !ck.length) ? "U" : !ck.length ? (must ? "P" : "U") : ck.every((c) => c.st === "miss") ? "N" : ok === ck.length && !must ? "C" : "P";
  return { f, ck, facts, st, ok, n: ck.length, pct: ck.length ? Math.round((ck.reduce((s, c) => s + (c.st === "ok" ? 1 : c.st === "weak" ? 0.5 : 0), 0) / ck.length) * 100) : null, head: empty ? (/\.(xlsx|xls|csv)$/i.test(f.name) ? "a workbook: its rows were read into the steps" : "no text could be read") : known && !ck.length ? "a person must read it" : ck.length ? `${ok} of ${ck.length} required points${facts.length ? `, ${facts.length} remark${facts.length > 1 ? "s" : ""}` : ""}` : facts.length ? `${facts.length} remark${facts.length > 1 ? "s" : ""}` : "kept as evidence" };
}
const FRT = { C: ["ok", "Complete"], P: ["f", "Partly complete"], N: ["s", "Does not cover it"], U: ["", "To be read"] };
function evByArea() { return X.pdpl.map((x) => { const n = x.a.n, T = needTypes(n).filter((t) => !FOPT.has(t) || filesOf(t).length), R = needTypes(n).flatMap(filesOf).map(fileReport), miss = T.filter((t) => !filesOf(t).length), q = SUMQ.filter((y) => y[1] === n).map((y) => dpqA("q." + y[0])).filter(Boolean); return { n, a: x.a, T, R, miss, no: miss.filter(noFile), q, st: !T.length && !R.length ? "" : !R.length ? "U" : R.some((r) => r.st === "N") ? "N" : miss.length || R.some((r) => r.st !== "C") ? "P" : "C" }; }); }
function checkPanel() {
  const E = evByArea(), F = (S.files || []).map(fileReport);
  return `<div class="panel"><div class="ph2"><div><h3>Evidence for each key area</h3><p class="sub">Which files the articles call for, what arrived, and whether it is complete.</p></div><div class="acts">${EXP("chk", ["docx", "pdf", "xlsx"])}</div></div><div class="tbl-scroll"><table style="min-width:820px"><thead><tr><th>Key area</th><th>Articles</th><th>Answer</th><th>Files received</th><th>Still missing</th><th>Evidence</th></tr></thead><tbody>${E.map((e) => `<tr><td><b>${e.n}. ${esc(e.a.area)}</b></td><td class="sub">${esc(artsTxt(e.n, 2))}</td><td>${e.q.map((v) => esc(nm(QA, v))).join(", ") || "–"}</td><td>${e.R.map((r) => `${esc(r.f.name)} <span class="tag ${FRT[r.st][0]}">${r.pct == null ? FRT[r.st][1] : r.pct + "%"}</span>`).join("<br>") || "–"}</td><td>${e.miss.map((t) => esc(nm(IN.FT, t)) + (e.no.includes(t) ? " (does not exist)" : "")).join("<br>") || "–"}</td><td>${e.st ? `<span class="tag ${e.st === "U" ? "" : FRT[e.st][0]}">${e.st === "U" ? "None yet" : FRT[e.st][1]}</span>` : '<span class="sub">Shown by the RoPA and answers</span>'}</td></tr>`).join("")}</tbody></table></div></div>
  <div class="panel"><h3>File by file <span class="tag">${F.length}</span></h3><p class="sub">The check looks for wording in English, and in Arabic for privacy notices. It shows where to look. A person decides whether the wording is enough and whether it is followed.</p>${F.map((r) => `<details class="acc" data-keep="fr-${r.f.id}"><summary><span class="n">${r.pct == null ? "–" : r.pct + "%"}</span><span class="t"><b>${esc(r.f.name)}</b><span>${esc(nm(IN.FT, r.f.type) || "Not identified")} · ${esc(r.head)}</span></span><span class="r"><span class="tag ${FRT[r.st][0]}">${FRT[r.st][1]}</span></span></summary><div class="accb">${r.facts.length ? `<ul class="find">${r.facts.map((x) => `<li class="${x.lv}"><b>${esc(x.m)}</b></li>`).join("")}</ul>` : ""}${r.ck.length ? `<div class="tbl-scroll"><table style="min-width:640px"><thead><tr><th>Required point</th><th>Result</th><th>Wording found</th><th>Articles</th></tr></thead><tbody>${r.ck.map((c) => `<tr><td><b>${esc(c.t)}</b></td><td><span class="tag ${CKT[c.st][0]}">${CKT[c.st][1]}</span></td><td class="sub">${c.q ? `"${esc(c.q)}"` : c.need ? "Expected: " + esc(c.need) : "–"}</td><td class="sub">${esc(artsTxt(c.n, 2))}</td></tr>`).join("")}</tbody></table></div>` : `<p class="sub">${!String(r.f.text || "").trim() ? "No text could be read, for example because it is a scan, an image or a workbook that was read into the steps." : IN.CLAUSES[r.f.type] || IN.EVCK[r.f.type] ? "The automatic check cannot read this language." : "No list of required points exists for this type."} A person must read it.</p>`}</div></details>`).join("") || '<div class="empty">No files yet.</div>'}</div>${filesPanel()}`;
}
const chkDoc = () => ({ file: "File_check", title: "Check of files and evidence", sub: S.profile.name, meta: [["Prepared", nowStr()], ["Files", String((S.files || []).length)]], blocks: [{ h: "Evidence for each key area" }, { table: { head: ["Key area", "Articles", "Files received", "Still missing", "Evidence"], rows: evByArea().map((e) => [e.n + ". " + e.a.area, artsTxt(e.n, 4), e.R.map((r) => r.f.name + (r.pct == null ? "" : ` (${r.pct}%)`)).join("; "), e.miss.map((t) => nm(IN.FT, t) + (e.no.includes(t) ? " (does not exist)" : "")).join("; "), !e.st ? "Shown by the RoPA and answers" : e.st === "U" ? "None yet" : FRT[e.st][1]]) }, wide: true }, ...(S.files || []).map(fileReport).flatMap((r) => [{ h: r.f.name }, { p: `${nm(IN.FT, r.f.type) || "Not identified"}. ${FRT[r.st][1]}: ${r.head}.` }, ...(r.facts.length ? [{ list: r.facts.map((x) => x.m + ".") }] : []), ...(r.ck.length ? [{ table: { head: ["Required point", "Result", "Wording found", "Articles"], rows: r.ck.map((c) => [c.t, CKT[c.st][1], c.q || "", artsTxt(c.n, 4)]) }, wide: true }] : [])]), { p: "The check looks for wording. A person must read each file before relying on the result." }] });

/* ---------- 1.4 screen ---------- */
const OLD14 = { dp: "dp", survey: "survey", rfi: "rfi" };
function view14() {
  const cl = isClient(), s0 = ui.sub["1.4"]; if (OLD14[s0]) { ui.sub["1.4d"] = s0; ui.sub["1.4"] = "det"; }
  const T = [["qf", "Questions and files", sumItems().filter((x) => !dpqA(x.k)).length || "✓"], ...(cl ? [] : [["chk", "File check", (S.files || []).length]]), ["ask", cl ? "Questions from intellect&" : "Follow-up", (S.qa || []).filter((x) => !x.ok).length], ["log", "Logs and recordings", cl ? logsClean(S.logs).length : autoAll().length], ...(fullQ() ? [["det", "Detailed questions", detItems().filter((x) => dpqRaw(x.k)).length + "/" + detItems().length]] : [])];
  const cur = T.some((t) => t[0] === ui.sub["1.4"]) ? ui.sub["1.4"] : "qf"; let b;
  if (cur === "chk") b = checkPanel(); else if (cur === "ask") b = openPanel(); else if (cur === "log") b = autoPanel("Upload log extracts, recordings of a visit and saved pages. They show how the systems work today.");
  else if (cur === "det") { const d = ["survey", "rfi"].includes(ui.sub["1.4d"]) ? ui.sub["1.4d"] : "dp", sv = survDoms(), rf = rfiIdx(); b = `<div class="panel"><div class="ph2"><div><h3>Detailed questions</h3><p class="sub">${cl ? "intellect&amp; asked for more detail. " : "Optional. Use them when a short answer is not enough, or for an interview. A detailed answer replaces the short one for its requirement."}</p></div><div class="acts"><button class="btn sm" data-export="survey-xlsx" type="button">Download all (Excel)</button>${cl ? "" : `<label class="chk"><input type="checkbox" id="q-full" ${(S.qcfg || {}).full ? "checked" : ""}>Ask the client these too</label>`}</div></div></div><div class="subnav">${[["dp", "By requirement", detItems().length], ["survey", X.c.fw.dm ? "Security, vendors and data management" : "Security and vendors", sv.reduce((n, x) => n + x[2].length, 0)], ["rfi", "Document list", rf.length]].map(([v, l, n]) => `<button type="button" data-sub="1.4d" data-v="${v}" aria-pressed="${d === v}">${l}<small>${n}</small></button>`).join("")}</div>${d === "survey" ? survPanel() : d === "rfi" ? rfiPanel() : dpqPanel()}`; }
  else b = statePanel();
  return head("1.4", cur === "ask" ? '<button class="btn sm primary" data-export="open-xlsx" type="button">Excel</button>' : "") + `${cur === "qf" ? "" : upInput()}<div class="subnav">${T.map(([v, l, n]) => `<button type="button" data-sub="1.4" data-v="${v}" aria-pressed="${cur === v}">${l}<small>${n}</small></button>`).join("")}</div>${b}` + nav("1.4");
}

/* ---------- Workbooks ---------- */
const scopeBook = () => [["Questionnaire", QHEAD, scopeItems().map(qLine)], qArtSheet(), qRegSheet(), ...((asQ().data || []).length ? [qDataSheet()] : []), locSheet()];
const FHEAD = ["File ref", "File to send", "Needed for", "Available? (Yes, Partial or No)", "File name or link", "Comment"];
const fileRows = () => allNeed().map((t) => { const r = rfiFor(t); return ["F-" + t.toUpperCase(), nm(IN.FT, t), X.pdpl.filter((x) => needTypes(x.a.n).includes(t)).map((x) => x.a.area).join("; "), filesOf(t).length ? "Yes" : r.avail || "", filesOf(t).map((f) => f.name).join("; ") || r.doc || "", r.comment || ""]; });
const stateBook = () => { const q = openSheet(); q[2] = q[2].filter((r) => /^ask:/.test(r[0])); return [["Questionnaire", QHEAD, sumItems().map((x) => { const r = qLine(x); r[6] = x.n === 99 ? x.laws.join("; ") : artsTxt(x.n, 6); r[7] = x.hint || ""; return r; })], ["Files to send", FHEAD, fileRows()], ...(q[2].length ? [q] : [])]; };
function parseFiles(wb) { const out = []; wb.SheetNames.forEach((n) => { const a = window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }), h = (a[0] || []).map((x) => String(x).toLowerCase()); if (h[0] !== "file ref") return; a.slice(1).forEach((r) => { const t = String(r[0]).replace(/^F-/i, "").trim().toLowerCase(), i = RFIT[t], v = String(r[3] || "").trim(), doc = String(r[4] || "").trim(), c = String(r[5] || "").trim(); if (i == null || !(v || doc || c)) return; const s = normSt(v); const av = s === "N" ? "No" : s === "P" || /^partial/i.test(v) ? "Partial" : s === "C" || doc ? "Yes" : "";
    // Only what the client filled in, so that an upload never clears what is already recorded.
    const o = out.find((x) => x.i === i), one = { ...(av ? { avail: av } : {}), doc, ...(c ? { comment: c } : {}) };
    if (rfiSib(t).length) { const z = o || { i, v: { doc: "", no: {} } }; if (!o) out.push(z); if (av === "No") z.v.no[t] = 1; else if (av) { z.v.avail = z.v.avail === "Partial" ? "Partial" : av; } z.v.doc = [z.v.doc, doc].filter(Boolean).join("; "); if (c) z.v.comment = [z.v.comment, c].filter(Boolean).join("; "); if (!z.v.avail && [t, ...rfiSib(t)].every((x) => z.v.no[x])) z.v.avail = "No"; return; }
    out.push({ i, v: one }); }); }); return out; }

/* ---------- Direct upload into a slot ---------- */
const UPACC = ".xlsx,.xls,.csv,.docx,.pptx,.pdf,.txt,.md,.har,.log,.html,.htm,.json";
const isLogFile = (n) => /\.(har|log|html?|json)$/i.test(n);
// The readable text of a saved web page.
function pageText(h) { const D = new DOMParser().parseFromString(h, "text/html"); D.querySelectorAll("script,style,noscript,template,svg").forEach((e) => e.remove()); D.querySelectorAll("p,li,h1,h2,h3,h4,tr,div,br").forEach((e) => e.append("\n")); return (D.body ? D.body.textContent : "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim(); }
async function csAdd(list, type) {
  let n = 0; for (const f of list) try { if (isLogFile(f.name) && !(type && /\.html?$/i.test(f.name))) { autoSave(f.name, await autoFile(f)); n++; continue; } const nmL = f.name.toLowerCase(), t = /\.html?$/.test(nmL) ? pageText(await f.text()) : /\.(xlsx|xls|csv)$/.test(nmL) ? await readWb(f).then((wb) => wb.SheetNames.map((s) => "## " + s + "\n" + window.XLSX.utils.sheet_to_csv(wb.Sheets[s])).join("\n\n")) : nmL.endsWith(".pdf") ? await pdfText(f) : await fileText(f); const x = fileAdd(f.name, t, type); n++; if (!String(t || "").trim()) toast(`${f.name} holds no readable text. A person must read it.`, 6000); else if (!isClient()) toast(`${f.name}: ${fileReport(x).head}`, 5000); } catch (e) { console.error(e); toast(`${f.name} could not be read.`, 6000); }
  if (n) changed();
}

/* ---------- 2.2 and 2.3 ---------- */
function acceptAll() {
  let n = 0; X.pdpl.forEach((x) => x.a.checks.forEach((_, i) => { const k = x.a.n + "." + i, s = dpqSug(k); if (!S.pdpl[k] && s) { S.pdpl[k] = s; if (s === "P" || s === "N") resObs(k); n++; } }));
  pjArts().forEach((s) => s.arts.forEach((r) => { if (!artOn(s, r, X.c)) return; const k = artKey(s, r), v = qArtSug(k); if ((v === "P" || v === "N") && !pj("art")[k]) { pj("art")[k] = v; const q = qAll().find((y) => y.arts.includes(k)), o = (q && (S.dpq[q.k] || {}).n) || ""; if (o && !pj("artObs")[k]) pj("artObs")[k] = o; n++; } }));
  return n;
}
const sugLeft = () => X.pdpl.reduce((n, x) => n + x.a.checks.filter((_, i) => !x.ans[i] && dpqSug(x.a.n + "." + i)).length, 0);
// The key area behind an initiative, for gaps that carry no area of their own.
let iniA = null; const iniArea = (id) => { if (!iniA) { iniA = {}; M.areas.forEach((a) => a.recs.forEach((r) => { if (!iniA[r[3]]) iniA[r[3]] = a.n; })); } return iniA[id] || { A3: 8, A8: 0, B4: 8, C2: 8, C3: 8, C6: 8, C7: 5, C8: 8, C9: 7, C10: 7, D1: 3, D3: 6, D4: 6 }[id] || 0; };
function gapArea(g) { if (g.n) return g.n; if (g.fw === "OBS") { const o = (S.sama || []).find((x) => "S:" + x.id === g.recs[0]), z = o && OBSK[o.lib]; if (z && areaOn(+z[0].split(".")[0])) return +z[0].split(".")[0]; } if (g.fw === "DM") return "DM"; if (g.fw === "AI") return areaOn(14) ? 14 : "AI"; if (g.fw === "LAW") { const a = M.areas.find((x) => x.area === g.area); if (a) return a.n; } const m = /^Supports law areas? (\d+)/.exec(g.cite || ""); if (m && areaOn(+m[1])) return +m[1]; if (g.fw === "APP") { const u = utOn().find((x) => utRef(x) === g.ref), n = u && +u.r[0].split(".")[0]; if (n && areaOn(n)) return n; } const r = g.recs.map((id) => X.recs.find((x) => x.id === id)).find(Boolean), n = r && iniArea(r.init); return n && areaOn(n) ? n : "OT"; }
const KEYX = { DM: "Data management", AI: "AI governance", OT: "Other rules and standards" };
function gapKeyAreas() {
  const m = new Map(); X.gaps.forEach((g) => { const k = gapArea(g); if (!m.has(k)) m.set(k, []); m.get(k).push(g); });
  return [...m].map(([k, l]) => { const a = (X.pdpl.find((x) => x.a.n === k) || {}).a, ids = new Set(l.flatMap((g) => g.recs)), recs = X.recs.filter((r) => ids.has(r.id) && r.on), N = l.filter((g) => g.st === "N").length; return { k, t: a ? a.area : KEYX[k] || "Other", l: l.sort((x, y) => x.st.localeCompare(y.st)), N, P: l.length - N, recs, arts: a ? artsTxt(k, 4) : "", inits: [...new Set(recs.map((r) => r.init))] }; }).sort((x, y) => (typeof y.k === "number") - (typeof x.k === "number") || y.N - x.N || y.P - x.P || String(x.k).localeCompare(String(y.k), undefined, { numeric: true }));
}
function keyPanel() {
  const K = gapKeyAreas();
  return `<div class="panel"><div class="ph2"><div><h3>Key areas to resolve <span class="tag">${K.length}</span></h3><p class="sub">All ${X.gaps.length} gaps, grouped by what has to be fixed. The most serious come first.</p></div><button class="btn sm primary" type="button" data-step="3.1">See recommendations</button></div>${K.map((k) => `<details class="acc" data-keep="ka-${k.k}"><summary><span class="n">${k.l.length}</span><span class="t"><b>${esc(k.t)}</b><span>${k.N} non-compliant, ${k.P} partial${k.arts ? " · " + esc(k.arts) : ""}</span></span><span class="r"><span class="tag ${k.N ? "s" : "f"}">${k.N ? "Fix first" : "Improve"}</span></span></summary><div class="accb"><div class="tbl-scroll"><table><tbody>${k.l.map((g) => `<tr><td style="width:150px"><b>${esc(g.ref)}</b></td><td>${g.title !== k.t ? `<b>${esc(g.title)}</b><br>` : ""}${esc(g.obs || "")}${(g.arts || []).length ? `<br><span class="sub">Articles: ${esc(g.arts.join(", "))}</span>` : ""}</td><td>${stTag(g.st)}</td></tr>`).join("")}</tbody></table></div>${k.recs.length ? `<p class="sub"><b>To resolve it:</b> ${k.recs.map((r) => esc(r.title)).join("; ")}.</p>` : ""}</div></details>`).join("") || '<div class="empty">No gaps yet. Rate the requirements in step 2.2.</div>'}</div>`;
}
const keyBlocks = () => { const K = gapKeyAreas(); return K.length ? [{ h: "Key areas to resolve" }, { table: { head: ["Key area", "Articles", "Non-compliant", "Partial", "Main findings", "To resolve it"], rows: K.map((k) => [k.t, k.arts, k.N, k.P, k.l.slice(0, 5).map((g) => g.ref + ": " + cutAt(String(g.fw === "DM" ? g.title : g.obs || g.title), 260)).join("\n") + (k.l.length > 5 ? `\nand ${k.l.length - 5} more` : ""), k.recs.map((r) => r.title).join("; ")]) }, wide: true }] : []; };

/* ---------- Events ---------- */
function wireFlow() {
  document.addEventListener("click", (e) => { const t = e.target; let b; if (!t.closest) return;
    if ((b = t.closest("[data-csno]"))) { setNoFile(b.dataset.csno, !noFile(b.dataset.csno)); changed(); return; }
    if (t.closest("[data-accall]")) { const n = acceptAll(); toast(n ? `${n} ratings accepted. Check each one against the files.` : "No new suggestions"); if (n) changed(); }
  });
  document.addEventListener("change", (e) => { const t = e.target; if (t.dataset && t.dataset.csf) { const l = [...t.files]; t.value = ""; if (l.length) csAdd(l, t.dataset.csf); return; } if (t.id === "q-full" && !isClient()) { const c = (S.qcfg = S.qcfg || { off: {}, t: {}, p: {}, add: [] }); c.full = t.checked; changed(); } });
}
