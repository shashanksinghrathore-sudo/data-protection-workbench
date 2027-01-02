/* Step 2.1, Assessments: DPIA, transfers, legitimate interest, vendors and AI, as things stand today.
   Why here: a missing or failed assessment is a finding, so it has to come before the gaps in step 2.2. What can only be done after
   the fixes (measures, the risk that remains, the officer's advice, legal approval) stays in step 4.2.
   A high risk is not a breach in itself, so it never suggests more than "partly compliant".
   State (intellect& only): S.dpia[activity].risks, S.xfer[activity], S.lia[activity] = {int, pur, nec, bal, saf}, S.vn["v:" + vendor] = {con, dd}, S.ai. */
const ASMT = [["dp", "DPIA"], ["xf", "Transfers abroad"], ["li", "Legitimate interest"], ["vn", "Vendors"], ["ai", "AI systems"]];
const asObj = (o, k) => { const v = o && typeof o === "object" && Object.hasOwn(o, k) ? o[k] : null; return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
const wpOk = (kind, tpl) => wpFor(kind, tpl).some(ACC.approved);

/* ---------- Results of each assessment ---------- */
// The requirement that each kind of risk points to. Used only where its area is in scope; otherwise security (8.1).
const RISKK = { vuln: "12.0", monitor: "5.1", innov: "14.1", special: "11.1", match: "5.1", adm: "14.0", harm: "8.1", large: "8.1", prevent: "3.0", invis: "2.1", xfer: "15.1", base: "6.1" };
const riskK = (k) => { const c = Object.hasOwn(RISKK, k) ? RISKK[k] : "8.1"; return areaOn(+c.split(".")[0]) ? c : "8.1"; };
const riskLv = (l, i) => { const s = +l * +i; return !s ? 0 : s >= 6 ? 3 : s >= 3 ? 2 : 1; }; // 3 x 3 scale: 6 and 9 are high, 3 and 4 medium
function dpNow(r) { const st = asObj(S.dpia, r.id), L = riskKeys(r).map((k) => { const v = asObj(st.risks, k); return { k, t: riskText(k)[0], lv: riskLv(v.l, v.i), res: +v.res || 0 }; }); return { L, done: L.length > 0 && L.every((x) => x.lv), some: L.some((x) => x.lv), lv: Math.max(0, ...L.map((x) => x.lv)), res: L.every((x) => x.res) ? Math.max(0, ...L.map((x) => x.res)) : 0 }; }
const liaOf = (id) => asObj(S.lia, id);
const liaRes = (id) => { const v = liaOf(id), a = [v.pur, v.nec, v.bal]; return a.includes("n") ? "n" : a.every((x) => x === "y") ? "y" : ""; };
// Where a law rules legitimate interest out for sensitive data, the basis is wrong whatever the test says.
function liaBar(r) { const i = ropaInfo(r); if (!(i.sens || i.unscreened)) return ""; const J = regimes(), sure = i.sens; if (!sure && (J.includes("SA") || J.some((x) => ["GDPR", "UKGDPR"].includes(x)))) return "The wording suggests sensitive data, but the RoPA does not say so. If it is sensitive, legitimate interest alone is not enough."; return J.includes("SA") ? "The Saudi PDPL does not allow legitimate interest for sensitive data (Art. 6(4))." : J.some((x) => ["GDPR", "UKGDPR"].includes(x)) ? "The activity uses special category data, so it also needs a condition under Art. 9(2)." : ""; }
const vnKey = (v) => "v:" + String(v).toLowerCase().slice(0, 120), vnOf = (v) => asObj(S.vn, vnKey(v));
const names = (l, n = 3) => l.slice(0, n).join("; ") + (l.length > n ? `; and ${l.length - n} more` : "");
const LVN = ["Not rated", "Low risk", "Medium risk", "High risk"], LVS = ["U", "C", "P", "P"];

let asmMemo = { x: null, l: [] };
function asmRows() {
  if (!X) return []; if (asmMemo.x === X) return asmMemo.l;
  const out = [], put = (o) => out.push({ src: "asm", go: "2.1", tab: "asm", ...o }), open = (n, t, l, tail) => l.length && put({ n, t, st: "U", d: `${l.length} ${tail}: ${names(l)}.` });
  // DPIA
  const need = X.rows.filter((x) => x.i.dpia && !x.r.sug).map((x) => x.r), D = need.map((r) => [r, dpNow(r)]);
  D.filter(([, d]) => d.done).forEach(([r, d]) => { const top = d.L.filter((x) => x.lv === d.lv), k = d.lv === 3 ? riskK(top[0].k) : undefined; put({ a: "dp", ks: d.lv === 3 ? [...new Set(top.map((x) => riskK(x.k)))] : [], k, n: k ? +k.split(".")[0] : 10, t: "DPIA: " + r.activity, act: r.activity, st: LVS[d.lv], lab: LVN[d.lv], d: `${LVN[d.lv]} today: ${top.map((x) => x.t).join("; ")}.${d.lv === 3 ? " Measures are needed before the activity starts or continues." : ""}`, row: r.id }); });
  open(10, "DPIAs still to assess", D.filter(([, d]) => !d.done).map(([r]) => r.activity), "high-risk activities are not assessed yet");
  // Transfers
  if (areaOn(15)) { const tr = S.ropa.filter((r) => yes(r.transfer) && !r.sug), no = []; tr.forEach((r) => { const [s] = xStatus(r), to = placeholder(r.xdest) ? "" : " to " + r.xdest; if (s === "Not assessed") { no.push(r.activity); return; } const bad = s === "No mechanism" || s === "Not covered", part = !bad && s !== "Covered", k = bad ? "15.1" : part ? "15.2" : undefined; put({ a: "xf", k, ks: k ? [k] : [], n: 15, t: "Transfer: " + r.activity, act: r.activity, st: bad ? "N" : part ? "P" : "C", lab: s, d: bad ? `Data goes${to} without a mechanism that the law accepts.` : part ? `A mechanism is chosen for the data sent${to}. Some of its checks are not done.` : `The mechanism and its checks are recorded for the data sent${to}. Keep the signed document as proof.` }); }); open(15, "Transfers still to assess", no, "transfers have no mechanism chosen yet"); }
  // Legitimate interest
  const LI = liaRows().filter((r) => !r.sug), lo = []; LI.forEach((r) => { const s = liaRes(r.id), bar = liaBar(r), v = liaOf(r.id), f = [["pur", "purpose"], ["nec", "necessity"], ["bal", "balancing"]].filter(([k]) => v[k] === "n").map((x) => x[1]); if (bar) put({ a: "li", ...(ropaInfo(r).sens ? { k: areaOn(11) ? "11.0" : "1.0", ks: [areaOn(11) ? "11.0" : "1.0"], st: "P" } : { ks: [], st: "U" }), n: areaOn(11) ? 11 : 1, t: "Legal basis: " + r.activity, act: r.activity, d: bar + (ropaInfo(r).sens ? " Check the basis." : " Mark it in the RoPA, or confirm that it is not.") }); if (s === "n") put({ a: "li", k: "1.0", ks: ["1.0"], n: 1, t: "Legitimate interest: " + r.activity, act: r.activity, st: "N", d: `The ${f.join(" and ")} test failed, so legitimate interest is not a valid basis here. Use another basis, or stop.` }); else if (s === "y") put({ a: "li", n: 1, ks: [], t: "Legitimate interest: " + r.activity, act: r.activity, st: "C", d: "All three tests are met. The assessment still needs approval in step 4.2." }); else lo.push(r.activity); });
  open(1, "Balancing tests still to do", lo, "activities rely on legitimate interest without a finished test");
  // Vendors
  const V = S.ropa.some((r) => !r.sug) ? vendRows(true) : [], vo = []; V.forEach((o) => { const v = vnOf(o.v), hi = vendTier(o); if (!v.con && !v.dd) { vo.push(o.v); return; } const ks = [v.con === "n" || v.con === "p" ? "4.0" : "", v.dd === "n" && v.con !== "na" ? "4.2" : ""].filter(Boolean); put({ a: "vn", k: ks[0], ks, n: 4, t: "Vendor: " + o.v, act: o.v, st: v.con === "n" ? "N" : ks.length ? "P" : v.con === "na" || (v.con && v.dd) ? "C" : "U", d: [`${hi} risk level.`, v.con === "n" ? "No data processing agreement." : v.con === "p" ? "The agreement misses required terms." : v.con === "y" ? "Agreement in place." : v.con === "na" ? "Not a processor: it uses the data for its own purposes or is an authority." : "Agreement not checked.", v.con === "na" ? "" : v.dd === "n" ? "No check was done before signing." : v.dd === "y" ? "Checked before signing." : "Checks before signing not recorded."].filter(Boolean).join(" ") }); });
  open(4, "Vendors still to assess", vo, "vendors or recipients have no answer yet");
  // AI: these become gaps of their own in step 2.3, so they suggest no rating here.
  S.ai.systems.forEach((s) => { const c = aiClass(s); put({ a: "ai", ks: [], n: areaOn(14) ? 14 : 8, t: "AI system: " + (s.name || "Unnamed"), act: s.name, st: c.k === "prohibited" ? "N" : "U", lab: AIL[c.k], d: (c.why || []).join("; ") || "No risk flag is ticked." }); });
  if (S.ai.systems.length) aiReqs().forEach((r) => { const a = S.ai.req[r[0]]; if (["P", "N", "C"].includes(a)) put({ a: "ai", ks: [], n: areaOn(14) ? 14 : 8, t: "AI requirement: " + r[1], st: a === "C" ? "K" : a, d: (S.ai.ev[r[0]] || r[2]) + (a === "C" ? "" : " Listed as a gap of its own.") }); });
  else if (X.c.flags.ai) put({ a: "ai", ks: [], n: areaOn(14) ? 14 : 8, t: "AI systems", st: "U", d: "AI is in scope and no system is listed yet." });
  asmMemo = { x: X, l: out }; return out;
}
// What goes into step 2.2: one line for each requirement, not one for each activity.
function asmFeed() {
  const m = new Map(); asmRows().forEach((r) => (r.ks || []).forEach((k) => { const o = m.get(k + r.a) || { k, a: r.a, l: [] }; o.l.push(r); m.set(k + r.a, o); }));
  const H = { dp: "High risk in the impact assessment", xf: "Transfers that are not covered or not fully checked", li: "Legitimate interest not valid, or the basis needs a check", vn: "Vendors without a full agreement or a check before signing" };
  const all = { xf: () => S.ropa.filter((r) => yes(r.transfer) && !r.sug).length, vn: () => vendRows(true).length };
  return [...m.values()].map((o) => ({ k: o.k, st: all[o.a] && o.l.every((r) => r.st === "N") && o.l.length === all[o.a]() ? "N" : "P", t: `${H[o.a]}: ${names([...new Set(o.l.map((r) => r.act))])}.` }));
}

/* ---------- Screens ---------- */
const ynSel = (at, v, l, o = [["y", "Yes"], ["n", "No"]]) => `<select ${at} aria-label="${esc(l)}"><option value=""></option>${o.map(([k, t]) => `<option value="${k}" ${v === k ? "selected" : ""}>${t}</option>`).join("")}</select>`;
const asmWhy = () => { const n = X.rows.filter((x) => x.i.dpia).length, tr = S.ropa.filter((r) => yes(r.transfer)).length, LR = liaRows().length, V = vendRows().length; return [["dp", "DPIA", n, `${n} high-risk activit${n === 1 ? "y" : "ies"} in the RoPA`], ["xf", "Transfers abroad", tr, `${tr} activit${tr === 1 ? "y sends" : "ies send"} data abroad`], ["li", "Legitimate interest", LR, `${LR} activit${LR === 1 ? "y relies" : "ies rely"} on it`], ["vn", "Vendors", V, `${V} vendor${V === 1 ? "" : "s"} or recipient${V === 1 ? "" : "s"}`], ["ai", "AI systems", S.ai.systems.length, X.c.flags.ai ? "AI is in scope" : "AI is not in scope"]]; };
const asmTab = (st) => (ASMT.some((x) => x[0] === ui.sub[st]) ? ui.sub[st] : "dp");
const asmNeed = (w) => w[2] || (w[0] === "ai" && X.c.flags.ai);
function liaForm() {
  const L = liaRows(), q = [["pur", "The interest is real, lawful and specific"], ["nec", "The use is needed, and nothing less intrusive works"], ["bal", "People's rights do not outweigh it"]];
  return `<div class="panel"><h3>Legitimate interest</h3><p class="sub">Three tests for each activity that relies on it. One "No" means another legal basis is needed.</p>${L.map((r) => { const v = liaOf(r.id), s = liaRes(r.id), bar = liaBar(r); return `<details class="acc" data-keep="li-${r.id}"><summary><span class="t"><b>${esc(r.activity)}</b><span>${esc(r.dept || "")}</span></span><span class="r"><span class="tag ${s === "n" || bar ? "s" : s === "y" ? "ok" : ""}">${s === "n" ? "Not valid" : bar ? "Check the basis" : s === "y" ? "Tests met" : "To do"}</span></span></summary><div class="accb">${bar ? `<div class="watch">${esc(bar)}</div>` : ""}<div class="f"><label for="li-int-${r.id}">Whose interest is it, and what is it?</label><textarea id="li-int-${r.id}" rows="2" data-lia="${r.id}" data-k="int">${esc(v.int || "")}</textarea></div>${q.map(([k, l]) => `<div class="yn"><span>${l}</span>${ynSel(`data-lia="${r.id}" data-k="${k}" style="width:110px"`, v[k], l)}</div>`).join("")}<div class="f"><label for="li-saf-${r.id}">Possible harm, safeguards and the way to object</label><textarea id="li-saf-${r.id}" rows="2" data-lia="${r.id}" data-k="saf">${esc(v.saf || "")}</textarea></div></div></details>`; }).join("") || '<div class="empty">No activity relies on legitimate interest.</div>'}</div>`;
}
function vendForm() {
  const V = vendRows();
  return `<div class="panel"><h3>Vendors and recipients</h3><p class="sub">They come from the RoPA. The risk level follows the data they get and whether it goes abroad.</p>${V.length ? `<div class="tbl-scroll"><table style="min-width:680px"><thead><tr><th>Vendor or recipient</th><th>Activities</th><th>Risk level</th><th>Data processing agreement</th><th>Checked before signing</th></tr></thead><tbody>${V.map((o) => { const v = vnOf(o.v), t = vendTier(o), at = (k) => `data-vn="${esc(vnKey(o.v))}" data-k="${k}"`; return `<tr><td><b>${esc(o.v)}</b></td><td>${new Set(o.acts).size}</td><td><span class="tag ${{ High: "s", Medium: "f", Low: "" }[t]}">${t}</span></td><td>${ynSel(at("con"), v.con, "Agreement with " + o.v, [["y", "Yes, complete"], ["p", "Yes, terms missing"], ["n", "No"], ["na", "Not a processor"]])}</td><td>${ynSel(at("dd"), v.dd, "Checked before signing: " + o.v)}</td></tr>`; }).join("")}</tbody></table></div>` : '<div class="empty">The RoPA lists no recipients yet.</div>'}</div>`;
}
function viewAsm() {
  const s = asmTab("2.1a"), W = asmWhy(), need = W.filter(asmNeed), bad = asmRows().filter((r) => "PN".includes(r.st) && r.ks.length).length;
  return `<div class="hint"><b>Needed for this organisation:</b> ${need.length ? need.map((w) => `${w[1]} (${w[3]})`).join("; ") : "none so far"}. Rate things as they are today. The results suggest ratings in step 2.2; the remaining risk and the sign-off come in step 4.2, after the fixes.</div>` + subnav("2.1a", W.map((w) => [w[0], w[1], w[2]]), s) + (s === "dp" ? dpiaBody("now") : s === "xf" ? viewFlow() + toolXfer() : s === "li" ? liaForm() : s === "vn" ? vendForm() : toolAI()) + `<div class="confirm"><div><b>${bad} assessment result${bad === 1 ? "" : "s"} point${bad === 1 ? "s" : ""} to a gap</b><span class="sub">Check the suggested ratings in step 2.2.</span></div><button class="btn primary" type="button" data-step="2.2">Identify the gaps</button></div>`;
}
/* Step 4.2: finish what step 2.1 started. */
function asmFinish(s) {
  const R = asmRows().filter((r) => r.a === s), back = `<button class="btn sm" type="button" data-asmgo="${s}">Change the answers in step 2.1</button>`, sum = R.length ? R.slice(0, 40).map((r) => `<div class="qrow"><div class="q"><b>${esc(r.t)}</b>${esc(r.d)}</div><div class="acts"><span class="tag ${RST[r.st][0]}">${esc(r.lab || RST[r.st][1])}</span></div></div>`).join("") : '<div class="empty">Nothing was assessed in step 2.1 yet.</div>';
  const row = s === "li" ? liaRows().map((r) => wpRow("lia", r.id, r.activity, { y: "All three tests are met", n: "A test failed: change the legal basis first" }[liaRes(r.id)] || "The tests in step 2.1 are not finished")).join("") || '<div class="empty">No activity relies on legitimate interest.</div>' : s === "vn" ? (vendRows().length ? wpRow("vendor", "all", "Vendor risk assessment", "Covers every vendor in the RoPA") : '<div class="empty">The RoPA lists no recipients yet.</div>') : s === "ai" ? (S.ai.systems.length ? wpRow("airisk", "all", "AI risk assessment", "Uses the systems and ratings from step 2.1") : '<div class="empty">Add an AI system in step 2.1 first.</div>') : S.ropa.some((r) => yes(r.transfer)) || S.flows.length ? wpRow("tra", "all", "Transfer risk assessment", "Uses the flows and the checklist from step 2.1") : '<div class="empty">The RoPA has no transfers abroad.</div>';
  return `<div class="panel"><div class="ph2"><div><h3>Create the document for review</h3><p class="sub">Update the answers first if a fix has changed them.</p></div><div class="acts">${back}</div></div>${row}</div><div class="panel"><h3>Results so far</h3>${sum}</div>`;
}
function wireAsm() {
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-asmgo]"); if (b) { ui.sub["2.1"] = "asm"; ui.sub["2.1a"] = b.dataset.asmgo; go("2.1"); } });
  document.addEventListener("change", (e) => { const t = e.target, d = t.dataset || {}; if (t.tagName !== "SELECT") return; const o = d.lia ? (S.lia[d.lia] = asObj(S.lia, d.lia)) : d.vn ? (S.vn[d.vn] = asObj(S.vn, d.vn)) : null; if (o) { o[d.k] = t.value; changed(); } });
  document.addEventListener("input", (e) => { const t = e.target, d = t.dataset || {}; if (d.lia && t.tagName === "TEXTAREA") { (S.lia[d.lia] = asObj(S.lia, d.lia))[d.k] = t.value; soft(); } });
}
