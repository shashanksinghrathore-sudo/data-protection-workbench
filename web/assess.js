/* Phase 1 and 2 screens: organisation and regulations (1.1), questionnaire and files (1.2), articles that apply (1.3),
   sample RoPA (1.4), open questions (2.1) and the gaps by regulation (2.3). Uses app.js's globals when called.
   State: S.profile.q, S.regDec, S.regOk, S.dpq, S.files, S.artOn, S.qa (questions), S.qaA (the client's answers). */
const IN = globalThis.DPW_IN, ACC = globalThis.DPW_ACCESS;
// The client version: a client account in the hosted app, or the separate client page on claude.ai.
const isClient = () => !!(window.DPW_CLIENT || (window.DPW && DPW.me && !["platform_admin", "consultant"].includes(DPW.me.role)));
const CLIENT_STEPS = ["0", "1.1", "1.2", "1.4", "2.1", "C.docs"], CLIENT_VIEWS = [...CLIENT_STEPS, "R.lib"];
const asQ = () => (S.profile.q = S.profile.q || {});
const today = () => new Date().toISOString().slice(0, 10);
const nm = (l, v) => (l.find((x) => x[0] === v) || [, ""])[1];

/* ---------- Dropdowns ---------- */
const MSQ = {};
/* A dropdown that takes several answers. list: [value, label, group]. */
function ms(id, label, list, cur, hint) {
  const on = list.filter(([v]) => cur.includes(v)), q = (MSQ[id] || "").toLowerCase(); let g = "";
  return `<div class="f"><span class="lab">${esc(label)}</span><details class="ms" data-keep="ms-${id}"><summary aria-label="${esc(label)}"><span>${on.length ? esc(on.map((x) => x[1]).join(", ")) : "Choose"}</span>${on.length ? `<b>${on.length}</b>` : ""}</summary><div class="ms-b">${list.length > 11 ? `<input type="search" data-msq="${id}" value="${esc(MSQ[id] || "")}" placeholder="Type to search" aria-label="Search ${esc(label)}">` : ""}<div class="ms-l">${list.map(([v, l, grp]) => { const h = grp && grp !== g ? `<div class="ms-g">${esc(grp)}</div>` : ""; g = grp || g; return `${h}<label data-l="${esc(l.toLowerCase())}" ${q && !l.toLowerCase().includes(q) ? "hidden" : ""}><input type="checkbox" data-ms="${id}" value="${esc(v)}" ${cur.includes(v) ? "checked" : ""}><span>${esc(l)}</span></label>`; }).join("")}</div></div></details>${hint ? `<span class="sub">${esc(hint)}</span>` : ""}</div>`;
}
const sel1 = (id, label, list, cur, attr, hint) => `<div class="f"><label for="${id}">${esc(label)}</label><select id="${id}" ${attr}>${opts(list, cur)}</select>${hint ? `<span class="sub">${esc(hint)}</span>` : ""}</div>`;
const jList = () => Object.entries(A.C).filter(([k]) => k !== "INT").map(([k, v]) => [k, v[0], v[1]]).sort((a, b) => a[2].localeCompare(b[2]) || a[1].localeCompare(b[1]));
const actList = () => { const s = S.profile.sector, own = IN.ACTS.filter((a) => a[2].split(" ").includes(s)), any = IN.ACTS.filter((a) => !a[2]), rest = IN.ACTS.filter((a) => a[2] && !a[2].split(" ").includes(s)); return [...own.map((a) => [a[0], a[1], "Usual in this sector"]), ...any.map((a) => [a[0], a[1], "Any sector"]), ...rest.map((a) => [a[0], a[1], "Other sectors"])]; };
function msSet(id, v, on) {
  const p = S.profile;
  if (id === "est" || id === "res") { if (on) { p.juris[v] = id; S.basis[v] = S.basis[v] || A.iso; } else if (p.juris[v] === id) delete p.juris[v]; return; }
  if (id === "aez") { p.aez = Object.assign({ ON: true }, p.aez || {}, { [v]: on }); return; }
  if (id === "also") { p.flags[v] = on; return; }
  if (id === "smd") { const l = smDepts().slice(); ui.smd = on ? [...new Set([...l, v])] : l.filter((x) => x !== v); return; }
  const q = asQ(), l = (q[id] || []).filter((x) => x !== v); if (on) l.push(v);
  q[id] = id === "vend" && on ? (v === "none" ? ["none"] : l.filter((x) => x !== "none")) : l;
}

/* ---------- What the answers switch on ---------- */
/* {flag: reason}. Read by ctx() in app.js. */
function qFlags() { const q = asQ(), F = IN.flags(q); const out = (q.host || []).filter((j) => S.profile.juris[j] !== "est"); if (out.length && !F.transfers && Object.values(S.profile.juris).includes("est")) F.transfers = "systems hosted in " + out.map((j) => (A.C[j] || [j])[0]).join(", "); return F; }
const qStatus = () => { const q = asQ(); return { pub: q.legal === "gov", gov: q.legal === "gov" || q.govd === "y", cii: q.cii === "y" }; };
// Words in an instrument's name that tie it to an answer. Used to explain the match and to suggest, never to decide.
const WHYRX = [[/cloud|hosting|outsourc/i, (q, f) => ((q.vend || []).some((v) => ["cloud", "saas"].includes(v)) ? "uses cloud services" : f.processors ? "uses outside vendors" : "")], [/e-?commerce|consumer/i, (q, f) => (f.ecom ? "sells online to consumers" : "")], [/\bAI\b|artificial|algorithm/i, (q, f) => (f.ai ? "uses AI, profiling or scoring" : "")], [/health|medical|patient|clinical|tele-?medicine/i, (q, f) => ((q.data || []).includes("hlt") || f.wellness ? "handles health data" : "")], [/child|minor|age.appropriate|student|education/i, (q, f) => (f.children ? "handles children's data" : "")], [/marketing|spam|electronic communication|e-?privacy|cookie/i, (q, f) => (f.marketing ? "sends marketing" : (q.data || []).includes("dev") ? "uses cookies or device data" : "")], [/biometric/i, (q) => ((q.data || []).includes("bio") ? "handles biometric data" : "")], [/cctv|surveillance|camera/i, (q) => ((q.acts || []).includes("cctv") || (q.sys || []).includes("cam") ? "runs CCTV" : "")], [/transfer|binding common|contractual clauses|adequacy/i, (q, f) => (f.transfers ? "sends data abroad" : "")], [/credit/i, (q) => ((q.data || []).includes("credit") || (q.acts || []).includes("lend") ? "uses credit data" : "")], [/payment|wallet|card/i, (q) => ((q.acts || []).includes("pay") ? "offers payments" : "")], [/employ|labou?r/i, (q) => ((q.subj || []).includes("emp") ? "employs staff" : "")], [/critical|essential|cyber/i, (q) => (q.cii === "y" ? "is critical infrastructure" : "")], [/government|public|freedom of information|open data/i, (q) => (q.legal === "gov" || q.govd === "y" ? "is or serves a public body" : "")]];
const whyMore = (x) => { const q = asQ(), f = X.c.flags; return [...new Set(WHYRX.filter(([r]) => r.test(x.name)).map(([, t]) => t(q, f)).filter(Boolean))]; };

/* ---------- Decisions on each instrument ---------- */
const RD = [["apply", "Applies"], ["ref", "Reference only"], ["na", "Does not apply"]];
const rdOf = (k) => ((S.regDec || {})[k] || {}).v || "";
function regDecided(regs) { Object.values(regs).forEach((l) => l.forEach((x) => { if (x.tier === 1 && rdOf(x.key) === "na") { x.tier = 5; x.was = 1; } })); DPW_LAWS = regs; return regs; }
let DPW_LAWS = {};
// An article list is out when its law was set aside in step 1.1.
function DPW_lawOff(s) { const l = (DPW_LAWS[s.j] || []).filter((x) => x.tier === 1 || x.was === 1); if (!l.length) return false; const n = s.name.toLowerCase(), m = l.filter((x) => { const y = x.name.toLowerCase(); return y === n || (s.j !== "SA" && /gdpr/.test(y)) || (s.id === "SA-PDPL" && /^personal data protection law/.test(y)) || (s.id === "SA-IR" && /implementing regulation/.test(y)) || (s.id === "SA-TR" && /transfer outside/.test(y)); }); return (m.length ? m : l).every((x) => x.was === 1); }
const jurOff = (j, regs) => { const l = (regs[j] || []); return l.some((x) => x.was === 1) && !l.some((x) => x.tier === 1); };
const instOn = (k) => { const x = X.insts.find((z) => z.key === k); return !!(x && x.on); };
const rdNow = (x) => rdOf(x.key) || (x.tier === 1 ? "apply" : x.tier === 5 ? "na" : instOn(x.key) ? "apply" : "ref");
const regSig = () => ACC.mark([Object.entries(S.profile.juris).sort(), Object.values(X.regs).flat().filter((x) => x.tier !== 4).map((x) => x.key + rdNow(x)).sort()]);
function rdSet(key, v) { const d = (S.regDec = S.regDec || {}); d[key] = { ...(d[key] || {}), v }; if (!Object.values(X.regs).flat().some((x) => x.key === key && (x.tier === 1 || x.was === 1))) S.inst[key] = v === "apply"; }

/* ---------- 1.1 Organisation and applicable regulations ---------- */
const LIC = [["", "None or not listed"], ["BANK", "Bank licence"], ["PSP", "Payment services or fintech licence"], ["OB", "Open banking"], ["FINCO", "Finance company"], ["INS", "Insurance"]];
function view11() {
  const p = S.profile, q = asQ(), c = X.c, cl = isClient(), F = qFlags(), all = Object.values(X.regs).flat(), fw = p.fw || {}, J = jList();
  const est = Object.keys(p.juris).filter((j) => p.juris[j] === "est"), res = Object.keys(p.juris).filter((j) => p.juris[j] === "res"), L = (k) => q[k] || [];
  const ynn = (k, l, h) => sel1("q-" + k, l, IN.YNN, q[k], `data-q="${k}"`, h);
  const why = (k) => [F[k], c.det[k] && "the RoPA", p.flags[k] && "added by hand"].filter(Boolean).join(", "), on = FLAGS.filter(([k]) => c.flags[k]);
  const sug = all.filter((x) => (x.tier === 2 || x.tier === 3) && !rdOf(x.key) && !instOn(x.key) && whyMore(x).length), stale = S.regOk && S.regOk.sig !== regSig();
  return head("1.1", EXP("regs", ["docx", "xlsx"])) + `<div class="panel"><div class="ph2"><div><h3>1. The organisation</h3><p class="sub">Choose an answer from each list. The regulations further down update as you answer.</p></div></div><div class="fields">
   <div class="f"><label for="p-name">Organisation name</label><input type="text" id="p-name" value="${esc(p.name)}" placeholder="Example: Acme Holdings"></div>
   ${sel1("q-legal", "Type of organisation", [["", "Choose"], ...IN.LEGAL], q.legal, 'data-q="legal"')}
   ${sel1("p-sector", "Sector", Object.entries(A.SECTORS).map(([k, v]) => [k, k === "ALL" ? "General (no specific sector)" : v]), p.sector, 'data-pf="sector"')}
   ${p.sector === "FIN" || p.licence ? sel1("p-licence", "Financial licence", LIC, p.licence, 'data-pf="licence"') : ""}
   ${sel1("p-size", "Number of staff", [["S", "Under 250"], ["M", "250 to 5,000"], ["L", "Over 5,000"]], p.size, 'data-pf="size"')}
   ${sel1("p-role", "Role when using personal data", [["C", "Controller: decides why and how data is used"], ["P", "Processor: uses data for other organisations"], ["B", "Both"]], p.role || "C", 'data-pf="role"')}
   ${ynn("cii", "Is it critical national infrastructure?")}${ynn("govd", "Does it handle government data?")}${ynn("dpo", "Is a Data Protection Officer appointed?")}</div></div>
  <div class="panel"><h3>2. Where it operates</h3><div class="fields">${ms("est", "Countries where it is established", J, est)}${ms("res", "Countries where it only serves or monitors residents", J.filter(([k]) => p.juris[k] !== "est"), res, "Some laws apply to organisations abroad that serve their residents.")}
   ${p.juris.AE === "est" ? ms("aez", "United Arab Emirates: locations", [["ON", "Onshore (federal law)"], ["DIFC", "Dubai International Financial Centre"], ["ADGM", "Abu Dhabi Global Market"]], aezList(), "The two financial free zones have their own laws.") : ""}</div></div>
  <div class="panel"><h3>3. Activities, people and data</h3><div class="fields">${ms("acts", "Activities", actList(), L("acts"))}${ms("subj", "People whose data it uses", IN.SUBJ, L("subj"))}${ms("data", "Types of personal data", IN.DATA, L("data"))}${sel1("q-vol", "Number of people whose data it holds", IN.VOL, q.vol, 'data-q="vol"')}</div></div>
  <div class="panel"><h3>4. Systems and vendors</h3><div class="fields">${ms("sys", "Systems that hold personal data", IN.SYS, L("sys"))}${ms("host", "Countries where systems or data are hosted", J, L("host"))}${ynn("xb", "Is data stored in, or seen from, another country?", "Count remote support and group companies.")}${ms("vend", "Outside parties that receive or process data", IN.VEND, L("vend"))}</div></div>
  ${cl ? "" : `<div class="panel"><h3>5. Scope of the assessment</h3><p class="sub">Data protection law is always assessed. Tick the other modules you need.</p><div class="toggles">
   ${[["obs", "Regulator and audit observations", "Findings from a regulator review or an audit", fw.obs !== false], ["dm", "Data management standards", "NDMO standards in Saudi Arabia, DAMA-DMBOK domains elsewhere", fw.dm], ["int", "International benchmarks", "ISO/IEC 27001 and 27701, OECD and Convention 108+", fw.int]].map(([k, t, d, v]) => `<label class="tg" for="fw-${k}"><input type="checkbox" id="fw-${k}" data-fw="${k}" ${v ? "checked" : ""}><div><b>${t}</b><span>${d}</span></div></label>`).join("")}</div>
   <div class="fields">${ms("also", "Also apply the rules for", FLAGS.map(([k, t]) => [k, k === "sensitive" ? sensTerm() : t]), FLAGS.filter(([k]) => p.flags[k]).map((x) => x[0]), "Use this when something applies that the answers above do not show.")}</div>
   <div class="hint"><b>Special rules switched on:</b> ${on.length ? on.map(([k, t]) => `${esc(k === "sensitive" ? sensTerm() : t)} <span class="sub">(because of ${esc(why(k))})</span>`).join("; ") : "none yet"}.</div></div>`}
  <div class="panel" id="regs-panel"><div class="ph2"><div><h3>${cl ? "5" : "6"}. Regulations that apply</h3><p class="sub">${all.filter((x) => x.tier === 1).length} data protection laws, ${all.filter((x) => x.tier === 2).length} sector rules and ${all.filter((x) => x.tier === 3).length} standards and guides found in the <a href="${ATLAS_URL}" target="_blank" rel="noopener">Digital Regulation Atlas</a> (${esc(A.asOf)}) and the obligations library.${cl ? " intellect& confirms this list." : " Check the reason for each one and decide whether it applies."}</p></div>${!cl && sug.length ? `<button class="btn sm" type="button" id="b-rd-sug">Set ${sug.length} suggested to Applies</button>` : ""}</div>
   ${Object.keys(X.regs).map((j) => { const l = X.regs[j], w = L_watch(j), C = A.C[j] || []; return `<h3>${esc(jn(j))}${C[2] ? ` <span class="tag">${esc(C[2])}</span>` : ""}</h3>${w}${[1, 2, 3, 5, 4].map((t) => { const ll = l.filter((x) => x.tier === t); if (!ll.length) return ""; const body = ll.map((x) => { const m = whyMore(x); return `<div class="inst"><div class="top"><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>${x.status && A.STATUS[x.status] ? `<span class="tag">${esc(A.STATUS[x.status])}</span>` : ""}${t === 4 ? "" : cl ? `<span class="tag ${rdNow(x) === "apply" ? "a" : ""}">${nm(RD, rdNow(x))}</span>` : `<select class="rd ${rdNow(x)}" data-rd="${esc(x.key)}" aria-label="Decision for ${esc(x.name)}">${opts(RD, rdNow(x))}</select>`}</div><div class="why">${esc(x.why)}${m.length ? ` <b>Matches the answers:</b> ${esc(m.join("; "))}.` : ""}${!cl && m.length && t > 1 && t < 4 && !rdOf(x.key) && rdNow(x) === "ref" ? ' <span class="tag f">Suggested: applies</span>' : ""}</div></div>`; }).join("");
      const T = { 1: ["Law", "Data protection law"], 2: ["Sector", "Sector rules"], 3: ["Standards", "Standards, controls and guidance"], 4: ["Drafts", "Not in force yet"], 5: ["Set aside", "Does not apply"] }[t]; return t >= 3 && ll.length > 3 ? `<details class="acc" data-keep="rg-${j}-${t}"><summary><span class="n">${ll.length}</span><span class="t"><b>${T[1]}</b><span>${ll.filter((x) => rdNow(x) === "apply" && t === 3).length ? ll.filter((x) => rdNow(x) === "apply").length + " apply" : "For reference"}</span></span><span class="r"></span></summary><div class="accb">${body}</div></details>` : `<div class="tier"><b>${T[0]}<small>${T[1]}</small></b><div>${body}</div></div>`; }).join("")}`; }).join("") || '<div class="empty">Choose at least one country in part 2.</div>'}
   ${c.J.length ? cl ? `<div class="hint">${S.regOk ? `<b>Confirmed by intellect&amp;</b> on ${esc(S.regOk.at)}.` : "Not confirmed yet."}</div>` : `<div class="confirm ${S.regOk && !stale ? "ok" : ""}"><div><b>${S.regOk ? (stale ? "The list changed after it was confirmed. Confirm it again." : `Confirmed by ${esc(S.regOk.by)} on ${esc(S.regOk.at)}`) : "Confirm this list before you continue"}</b><span class="sub">${all.filter((x) => x.tier < 4 && rdNow(x) === "apply").length} instruments will be assessed.</span></div>${S.regOk && !stale ? "" : `<input type="text" id="ro-by" placeholder="Your name" aria-label="Confirmed by" value="${esc(window.DPW && DPW.me ? DPW.me.name || "" : "")}"><button class="btn primary" type="button" id="b-ro">Confirm regulations</button>`}</div>` : ""}</div>` + nav("1.1");
}
const L_watch = (j) => L.watch.filter((x) => x.j === j).map((x) => `<div class="watch"><b>Change pending: ${esc(x.title)}.</b> ${esc(x.date)}. ${esc(x.note)}</div>`).join("");

/* ---------- 1.2 Questionnaire and files ---------- */
const QA = [["", "Choose"], ["y", "Yes"], ["p", "Partly"], ["n", "No"], ["ns", "Not sure"], ["na", "Does not apply"]], QST = { y: "C", p: "P", n: "N", na: "NA" };
const qaNorm = (v) => { const t = String(v || "").trim().toLowerCase(); return !t ? "" : /^not sure|don.?t know|unsure/.test(t) ? "ns" : /^(n\/?a\b|does not apply|not applicable)/.test(t) ? "na" : /^(partl|partial|in progress)/.test(t) ? "p" : /^(y(es)?\b|compliant|in place)/.test(t) ? "y" : /^(no\b|n$|non)/.test(t) ? "n" : ""; };
const dpqItems = () => X.pdpl.flatMap((x) => x.a.checks.map((t, i) => ({ k: x.a.n + "." + i, ref: x.a.n + "." + (i + 1), n: x.a.n, area: x.a.area, t })));
const dpqSug = (k) => QST[((S.dpq || {})[k] || {}).a] || "";
const dpqDone = () => { const l = dpqItems(); return [l.filter((x) => ((S.dpq || {})[x.k] || {}).a).length, l.length]; };
function dpqPanel() {
  return `<div class="panel"><div class="ph2"><div><h3>Data protection questionnaire</h3><p class="sub">For each statement, choose whether it is true today. Choose "Not sure" rather than guess. Add a note with the document or person that can confirm it.</p></div></div>
  ${X.pdpl.map((x, ix) => { const a = x.a, n = a.checks.filter((_, i) => ((S.dpq || {})[a.n + "." + i] || {}).a).length; return `<details class="acc" data-keep="dq-${a.n}" ${ix === 0 ? "open" : ""}><summary><span class="n">${a.n}</span><span class="t"><b>${esc(a.area)}</b><span>${n} of ${a.checks.length} answered</span></span><span class="r">${n === a.checks.length ? '<span class="tag ok">Done</span>' : ""}</span></summary><div class="accb">${a.checks.map((t, i) => { const k = a.n + "." + i, v = (S.dpq || {})[k] || {}; return `<div class="dq"><div>${esc(t)}</div><select data-dq="${k}" aria-label="Answer: ${esc(t)}">${opts(QA, v.a)}</select><input type="text" data-dqn="${k}" value="${esc(v.n || "")}" placeholder="Note or document name" aria-label="Note: ${esc(t)}"></div>`; }).join("")}</div></details>`; }).join("") || '<div class="empty">Choose a country in step 1.1 first.</div>'}</div>`;
}
const QHEAD = ["Ref", "Area", "Statement", "Answer (Yes / Partly / No / Not sure / Does not apply)", "Note or document"];
const dpqSheet = () => ["Questionnaire", QHEAD, dpqItems().map((x) => { const v = (S.dpq || {})[x.k] || {}; return [x.ref, x.area, x.t, v.a ? nm(QA, v.a) : "", v.n || ""]; })];
/* Files: what was uploaded, its type, and its text (kept so that documents can be checked and updated in Phase 4). */
const FMAX = 60000, FSUM = 2.5e6;
const RFIT = { policy: 18, notice: 19, hrnotice: 19, dsr: 22, retention: 25, brp: 24, consent: 21, dpa: 33, vendor: 34, aipol: 49, dpia: 23, ropa: 17, sec: 36, cert: 41, org: 20, reg: 30 };
function fileAdd(name, text, type) {
  const t = String(text || ""), L0 = (S.files = S.files || []), room = FSUM - L0.reduce((s, f) => s + (f.text || "").length, 0), cut = t.slice(0, Math.max(0, Math.min(FMAX, room)));
  const ex = L0.find((f) => f.name === name && (f.own === "staff") === !isClient()), f = ex || { id: uid() };
  Object.assign(f, { name: String(name).slice(0, 200), type: type || IN.fileType(name, t), text: cut, cut: cut.length < t.length || undefined, own: isClient() ? "client" : "staff", at: today() });
  if (!ex) L0.push(f);
  const r = RFIT[f.type]; if (r != null && rfiOn(r)) { const o = (S.rfi[r] = S.rfi[r] || {}); if (!o.avail) o.avail = "Yes"; if (o.status !== "Received") o.status = "Received"; if (!String(o.doc || "").includes(f.name)) o.doc = [o.doc, f.name].filter(Boolean).join("; "); }
  return f;
}
const filesOf = (type) => (S.files || []).filter((f) => f.type === type);
const areaOn = (n) => X.pdpl.some((x) => x.a.n === n);
const fileCheck = (f) => (IN.CLAUSES[f.type] ? IN.check(f.type, f.text || "", areaOn) : []);
function filesPanel() {
  const l = S.files || [], need = [...new Set(Object.entries(IN.AREAF).filter(([n]) => areaOn(+n)).flatMap(([, t]) => t))].filter((t) => !l.some((f) => f.type === t) && !["cert"].includes(t));
  return `<div class="panel"><h3>Files received <span class="tag">${l.length}</span></h3><p class="sub">The type decides which articles a file supports and which checks it gets in step 4.1. Correct it if it is wrong.</p>${l.length ? `<div class="tbl-scroll"><table style="min-width:640px"><thead><tr><th>File</th><th>Type</th><th>Added</th><th></th></tr></thead><tbody>${l.map((f) => `<tr><td><b>${esc(f.name)}</b>${f.cut ? '<br><span class="sub">Only the first part was kept: the file is long.</span>' : ""}</td><td><select data-ftype="${f.id}" aria-label="Type of ${esc(f.name)}">${opts(IN.FT, f.type)}</select></td><td>${esc(f.at)}<br><span class="sub">${f.own === "client" ? "by the client" : "by intellect&"}</span></td><td>${f.own === "staff" && isClient() ? "" : `<button class="btn sm" type="button" data-fdel="${f.id}">Remove</button>`}</td></tr>`).join("")}</tbody></table></div>` : ""}
  ${need.length ? `<div class="hint"><b>Not received yet:</b> ${need.map((t) => esc(nm(IN.FT, t))).join(", ")}.</div>` : ""}</div>`;
}
function view12() {
  const sub = ui.sub["1.2"] || "dp", D = dpqDone(), rf = rfiIdx(), sv = survDoms(), svN = sv.reduce((s, [k, , l]) => s + l.filter((_, i) => (S.survey[k + "." + i] || {}).r).length, 0), svA = sv.reduce((s, d) => s + d[2].length, 0);
  const tab = (v, l, n) => `<button type="button" data-sub="1.2" data-v="${v}" aria-pressed="${sub === v}">${l}<small>${n}</small></button>`;
  return head("1.2") + `<div class="panel"><div class="ph2"><div><h3>Answer here, or in Excel</h3><p class="sub">The workbook holds every question and the list of documents for this organisation's scope. Fill it in, then upload it below with the documents.</p></div><div class="acts"><button class="btn primary" data-export="survey-xlsx" type="button">Download questionnaire (Excel)</button><label class="btn" for="f-up">Upload questionnaire or files</label></div></div></div>
  <div class="subnav">${tab("dp", "Data protection questions", D.join("/"))}${tab("rfi", "Documents to provide", rf.filter((i) => (S.rfi[i] || {}).avail).length + "/" + rf.length)}${tab("survey", X.c.fw.dm ? "Security, vendors and data management" : "Security and vendors", svN + "/" + svA)}${tab("up", "Files", (S.files || []).length)}</div>${sub === "up" ? "" : '<input type="file" id="f-up" multiple accept=".xlsx,.xls,.csv,.docx,.pdf,.txt,.md" hidden>'}
  ${sub === "rfi" ? rfiPanel() : sub === "survey" ? survPanel() : sub === "up" ? upPanel() + filesPanel() : dpqPanel()}` + nav("1.2");
}
function survPanel() {
  return `<div class="panel"><div class="ph2"><div><h3>${X.c.fw.dm ? "Security, vendors and data management" : "Security and vendors"}</h3><p class="sub">Short written answers. Start with Yes, No or Partly where you can.</p></div></div>${survDoms().map(([code, name, qs]) => { const n = qs.filter((_, i) => (S.survey[code + "." + i] || {}).r).length; return `<details class="acc" data-keep="sv-${code}"><summary><span class="n">${code}</span><span class="t"><b>${esc(name)}</b><span>${n} of ${qs.length} answered</span></span><span class="r"></span></summary><div class="accb">${qs.map((q, i) => { const k = code + "." + i, v = S.survey[k] || {}; return `<div class="dq t"><div>${esc(q)}</div><input type="text" data-sv="${k}" data-k="r" value="${esc(v.r || "")}" placeholder="Answer" aria-label="Answer: ${esc(q)}"><input type="text" data-sv="${k}" data-k="e" value="${esc(v.e || "")}" placeholder="Document" aria-label="Document: ${esc(q)}"></div>`; }).join("")}</div></details>`; }).join("")}</div>`;
}

/* ---------- 1.3 Articles that apply ---------- */
// Wording in a file that suggests a special rule applies. It is shown for a person to decide.
const FTRIG = [["sensitive", /\b(health|medical|biometric|fingerprint|facial recognition|genetic)\b[^.]{0,60}\b(data|record|information)/i], ["children", /\b(children|minors|under (the age of )?(13|16|18)|guardian)\b/i], ["transfers", /\b(transfer\w*|stor(ed|age)|host(ed|ing))\b[^.]{0,60}\b(abroad|outside (the )?(kingdom|country|eu|eea|uk|uae|state)|another country|overseas)/i], ["marketing", /\b(direct marketing|promotional (messages|emails)|newsletter)\b/i], ["ai", /\b(artificial intelligence|machine learning|automated decision|profiling|credit scor)/i], ["processors", /\b(processor|third[- ]party (provider|vendor)|service provider)\b/i]];
const fileHits = (flag) => { const r = (FTRIG.find((x) => x[0] === flag) || [])[1]; return r ? (S.files || []).map((f) => { const m = r.exec(f.text || ""); return m ? { f, q: (f.text.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40)).replace(/\s+/g, " ").trim() } : null; }).filter(Boolean) : []; };
const rowsFor = { 1: (x) => 1, 4: (x) => x.i.share, 11: (x) => x.i.sens || x.i.unscreened, 12: (x) => x.i.kids, 13: (x) => x.i.marketing, 15: (x) => x.i.transfer, 10: (x) => x.i.dpia, 14: (x) => x.i.ai };
function artWhy(s, r) {
  const o = [], fl = r[4], F = qFlags();
  if (fl === "abroad") o.push(artAuto(s, r, X.c) ? "The organisation is not established in this territory" : "The organisation is established in this territory");
  else if (fl) o.push(X.c.flags[fl] ? "Step 1.1: " + (F[fl] || (S.profile.flags[fl] ? "added by hand" : "detected in the RoPA")) : "No answer or activity shows this");
  else o.push("Applies to every organisation under this law");
  const t = r[3].map((n) => rowsFor[n] && n !== 1 ? [n, X.rows.filter(rowsFor[n]).length] : null).filter((x) => x && x[1]); if (t.length) o.push(`RoPA: ${Math.max(...t.map((x) => x[1]))} activities`);
  if (fl && !X.c.flags[fl]) { const h = fileHits(fl); if (h.length) o.push(`${h[0].f.name} mentions it: "${h[0].q}"`); }
  return o;
}
const artFiles = (areas) => { const t = new Set(areas.flatMap((n) => IN.AREAF[n] || [])); return (S.files || []).filter((f) => t.has(f.type)).map((f) => { const ck = fileCheck(f).filter((c) => areas.includes(c.n)); return { f, st: ck.length ? (ck.every((c) => c.st === "ok") ? "ok" : ck.every((c) => c.st === "miss") ? "miss" : "weak") : "" }; }); };
const otherLaws = () => X.c.J.filter((j) => !(AL.articles || []).some((s) => s.j === j || (s.j === "EU" && (EUM.includes(j) || j === "EU"))));
function viewArts13() {
  const L0 = pjArts(), oth = otherLaws(), sec = X.insts.filter((x) => x.on), k = ui.a13 || (L0[0] ? L0[0].id : oth.length ? "oth" : "sec"), cur = L0.find((s) => s.id === k);
  const tab = (v, l, n) => `<button type="button" data-a13="${esc(v)}" aria-pressed="${(cur ? cur.id : k) === v}">${esc(l)}<small>${n}</small></button>`;
  const sugg = FTRIG.filter(([f]) => !X.c.flags[f]).map(([f]) => [f, fileHits(f)]).filter((x) => x[1].length);
  let body = "";
  if (cur) body = `<div class="panel"><div class="ph2"><div><h3>${esc(cur.name)}</h3><p class="sub">${cur.arts.filter((r) => artOn(cur, r, X.c)).length} of ${cur.arts.length} articles apply. ${cur.status === "verified" ? "Written from the official English text." : "Our own summary. Check the official text before you rely on it."} <a href="${esc(cur.url)}" target="_blank" rel="noopener">${esc(cur.src)}</a></p></div></div>
   <div class="tbl-scroll"><table style="min-width:900px"><thead><tr><th style="width:110px">Article</th><th>What it asks</th><th style="width:250px">Why it applies</th><th style="width:190px">Files that relate to it</th><th style="width:170px">Decision</th></tr></thead><tbody>${cur.arts.map((r) => { const ky = artKey(cur, r), o = (S.artOn || {})[ky] || {}, on = artOn(cur, r, X.c), fs = artFiles(r[3]); return `<tr class="${on ? "" : "off"}"><td><b>${esc(r[0])}</b></td><td><b>${esc(r[1])}</b><br>${esc(r[2])}</td><td>${artWhy(cur, r).map(esc).join("<br>")}</td><td>${fs.map((x) => `${esc(x.f.name)}${x.st ? ` <span class="tag ${{ ok: "ok", weak: "f", miss: "s" }[x.st]}">${{ ok: "covers it", weak: "covers part", miss: "silent" }[x.st]}</span>` : ""}`).join("<br>") || '<span class="sub">None yet</span>'}</td><td><select data-ao="${esc(ky)}" aria-label="Decision for ${esc(r[0])}">${opts([["", on && !o.v ? "Applies" : !o.v ? "Does not apply" : "Use the automatic result"], ["y", "Applies (set by hand)"], ["n", "Does not apply (set by hand)"]], o.v)}</select>${o.v ? `<input type="text" data-aow="${esc(ky)}" value="${esc(o.why || "")}" placeholder="Reason" aria-label="Reason for ${esc(r[0])}" style="margin-top:6px">` : ""}</td></tr>`; }).join("")}</tbody></table></div></div>`;
  else if (k === "oth" && oth.length) body = oth.map((j) => { const P = X.pdpl.map((x) => ({ a: x.a, l: citeLines(x.a, X.c, X.regs).filter((l) => l.j === j || (j === "AE" && ["DIFC", "ADGM"].includes(l.j))) })), ex = P.some((x) => x.l.some((l) => l.exact)); return `<div class="panel"><h3>${esc(jn(j))}</h3>${ex ? "" : '<div class="watch"><b>No article references yet.</b> The library names the law but not its articles. A legal expert must identify the articles before the report is issued.</div>'}<div class="tbl-scroll"><table><thead><tr><th style="width:220px">Topic</th><th>Provision</th><th>Main rule</th></tr></thead><tbody>${P.map((x) => `<tr><td><b>${esc(x.a.area)}</b></td><td>${x.l.map((l) => (x.l.length > 1 ? esc(jn(l.j)) + ": " : "") + esc(l.cite)).join("<br>")}</td><td>${x.l.map((l) => esc(l.head || "")).filter(Boolean).join("<br>")}</td></tr>`).join("")}</tbody></table></div></div>`; }).join("");
  else body = `<div class="panel"><h3>Sector rules and standards</h3><p class="sub">Requirements of each instrument marked "Applies" in step 1.1.</p>${sec.length ? sec.map((x) => `<details class="acc" data-keep="a13-${esc(x.key)}"><summary><span class="n">${(x.items || []).length || "–"}</span><span class="t"><b>${esc(x.name)}</b><span>${esc(jn(x.j))} · ${esc(x.why)}</span></span><span class="r"></span></summary><div class="accb">${(x.items || []).length ? `<div class="tbl-scroll"><table><tbody>${x.items.map((i) => `<tr><td class="mono" style="width:90px">${esc(i.r[0])}</td><td><b>${esc(i.r[1])}</b><br>${esc(i.r[2])}</td></tr>`).join("")}</tbody></table></div>` : `<p class="sub">The library has no list of requirements for this instrument. Read it at <a href="${esc(x.url)}" target="_blank" rel="noopener">the source</a> and rate it as a whole in step 2.2.</p>`}</div></details>`).join("") : '<div class="empty">None is marked "Applies" in step 1.1.</div>'}</div>`;
  return head("1.3", EXP("pj_articles", ["docx", "pdf", "xlsx"])) + (X.c.J.length ? `${!S.regOk ? '<div class="watch"><b>The regulations are not confirmed yet.</b> <button class="lnk" type="button" data-step="1.1">Confirm them in step 1.1</button></div>' : ""}${sugg.length ? `<div class="panel"><h3>The files suggest these rules also apply</h3>${sugg.map(([f, h]) => `<div class="qrow"><div class="q"><b>${esc(f === "sensitive" ? sensTerm() : nm(FLAGS, f))}</b>${esc(h[0].f.name)}: "${esc(h[0].q)}"</div><button class="btn sm" type="button" data-flon="${f}">Apply these rules</button></div>`).join("")}</div>` : ""}<div class="subnav">${L0.map((s) => tab(s.id, s.short, s.arts.filter((r) => artOn(s, r, X.c)).length + "/" + s.arts.length)).join("")}${oth.length ? tab("oth", L0.length ? "Other countries" : "Laws by topic", oth.length) : ""}${tab("sec", "Sector rules and standards", sec.length)}</div>${body}` : '<div class="empty">Choose a country in step 1.1 first.</div>') + nav("1.3");
}
const artsDoc = () => ({ file: "Articles_that_apply", title: "Articles that apply", sub: S.profile.name, meta: [["Prepared", nowStr()], ["Regulations", S.regOk ? `Confirmed by ${S.regOk.by} on ${S.regOk.at}` : "Not confirmed yet"]], blocks: [...pjArts().flatMap((s) => [{ h: s.name }, { table: { head: ["Article", "Topic", "What it asks", "Applies", "Why", "Related files"], rows: s.arts.map((r) => { const o = (S.artOn || {})[artKey(s, r)] || {}; return [r[0], r[1], r[2], artOn(s, r, X.c) ? "Yes" : "No", [...artWhy(s, r), o.v && "Set by hand: " + (o.why || "no reason given")].filter(Boolean).join(". "), artFiles(r[3]).map((x) => x.f.name).join("; ")]; }) }, wide: true }]), ...otherLaws().flatMap((j) => [{ h: jn(j) }, { table: { head: ["Topic", "Provision", "Main rule"], rows: X.pdpl.map((x) => { const l = citeLines(x.a, X.c, X.regs).filter((y) => y.j === j); return [x.a.area, l.map((y) => y.cite).join("; "), l.map((y) => y.head || "").join("; ")]; }) }, wide: true }])] });

/* ---------- 1.4 Sample RoPA ---------- */
const smDepts = () => ui.smd || M.depts;
const smKey = (d, a) => (d + "|" + a).toLowerCase().trim();
const smList = (sector, q, depts) => IN.RL.filter((r) => depts.includes(r.dept) && IN.fits(r, q, sector));
function smRow(r) {
  const q = asQ(), rt = S.rt || {}, ask = "[please specify]", host = (q.host || []).length === 1 ? (A.C[q.host[0]] || [""])[0] : "", o = { id: uid(), dept: r.dept };
  ropaExportCols().forEach((c) => (o[c[0]] = ""));
  Object.assign(o, { activity: r.activity, purpose: r.purpose, basis: S.profile.status.pub || q.legal === "gov" ? r.basis.replace("Legitimate interest", "Public interest") : r.basis, cats: r.cats, subjects: r.subjects, source: r.source, systems: `${r.systems} (${host || "[please specify country]"})`, recipients: r.recipients, retention: ask, volume: ask, toms: ask, transfer: q.xb === "n" ? "No" : "", controller: [S.profile.name, rt.address].filter(Boolean).join(", ") || ask, dpo: rt.dpo || ask, comments: "Suggested by the workbench. Confirm or correct.", sug: true });
  const ok = new Set(ropaExportCols().map((c) => c[0])); r.scr.split("").forEach((l) => IN.SCRM[l].forEach((k) => { if (ok.has(k)) o[k] = "Yes"; }));
  return o;
}
const smPick = () => { const have = new Set(S.ropa.map((r) => smKey(r.dept, r.activity))), l = ui.smAll ? IN.RL.filter((r) => smDepts().includes(r.dept)) : smList(S.profile.sector, asQ(), smDepts()), off = (ui.smOff = ui.smOff || {}); return l.map((r) => ({ r, have: have.has(smKey(r.dept, r.activity)), on: off[r.i] === undefined ? IN.fits(r, asQ(), S.profile.sector) : !off[r.i] })); };
function smPanel() {
  const l = smPick(), sel = l.filter((x) => x.on && !x.have), q = asQ();
  return `<div class="panel" id="sm-panel"><div class="ph2"><div><h3>Start from a sample RoPA</h3><p class="sub">The workbench suggests activities for the sector, departments and activities below. Tick the ones the organisation has. Every suggested row must be confirmed or corrected by the department.</p></div></div>
  <div class="fields">${sel1("sm-sector", "Sector", Object.entries(A.SECTORS).map(([k, v]) => [k, k === "ALL" ? "General" : v]), S.profile.sector, 'data-pf="sector"')}${ms("smd", "Departments", M.depts.map((d) => [d, d]), smDepts())}${ms("acts", "Activities", actList(), q.acts || [])}</div>
  <label class="chk"><input type="checkbox" id="sm-all" ${ui.smAll ? "checked" : ""}>Show activities from other sectors too</label>
  ${M.depts.map((d) => { const g = l.filter((x) => x.r.dept === d); return g.length ? `<details class="acc" data-keep="sm-${esc(d)}"><summary><span class="n">${g.filter((x) => x.on && !x.have).length}</span><span class="t"><b>${esc(d)}</b><span>${g.length} suggested${g.some((x) => x.have) ? `, ${g.filter((x) => x.have).length} already in the RoPA` : ""}</span></span><span class="r"></span></summary><div class="accb">${g.map((x) => `<label class="ai-row"><input type="checkbox" data-sm="${x.r.i}" ${x.on || x.have ? "checked" : ""} ${x.have ? "disabled" : ""}><span><b>${esc(x.r.activity)}</b><span class="up-d">${esc(x.r.purpose)} · ${esc(x.r.cats)}</span></span></label>`).join("")}</div></details>` : ""; }).join("")}
  <div class="acts"><button class="btn primary" type="button" id="b-sm-add" ${sel.length ? "" : "disabled"}>Add ${sel.length} activities to the RoPA</button><button class="btn" type="button" id="b-sm-dl" ${l.some((x) => x.on) ? "" : "disabled"}>Download the sample (Excel)</button></div></div>`;
}
/* One sheet per department, filled with rows, in the same workbook format departments complete and upload. */
async function ropaBook(rows) { const d = [...new Set(rows.map((r) => r.dept || "Unassigned"))], used = new Set(); return rtWorkbook(d.map((n) => { let s = n.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 28) || "Sheet", b = s, i = 2; while (used.has(s.toLowerCase())) s = b + " " + i++; used.add(s.toLowerCase()); return { full: n, s, rows: rows.filter((r) => (r.dept || "Unassigned") === n) }; })); }

/* ---------- 2.1 Open questions and files ---------- */
const ORGQ = [["legal", "Type of organisation"], ["acts", "Activities"], ["subj", "People whose data it uses"], ["data", "Types of personal data"], ["sys", "Systems that hold personal data"], ["host", "Countries where systems or data are hosted"], ["xb", "Is data stored in, or seen from, another country?"], ["vend", "Outside parties that receive or process data"], ["dpo", "Is a Data Protection Officer appointed?"]];
function openAuto() {
  const q = asQ(), o = [];
  ORGQ.forEach(([k, l]) => { const v = q[k]; if (!v || (Array.isArray(v) && !v.length) || v === "ns") o.push({ g: "org", id: "org:" + k, t: l, d: v === "ns" ? "Answered: not sure" : "Not answered", go: "1.1" }); });
  dpqItems().forEach((x) => { const a = ((S.dpq || {})[x.k] || {}).a; if (!a || a === "ns") o.push({ g: "dpq", id: "dpq:" + x.ref, t: x.t, d: x.area + (a ? " · answered: not sure" : ""), go: "1.2" }); });
  rfiIdx().forEach((i) => { const r = S.rfi[i] || {}; if (r.status !== "Received" && r.status !== "Not available" && r.avail !== "No") o.push({ g: "rfi", id: "doc:" + (i + 1), t: M.rfi[i], d: r.avail === "Yes" ? "Said to exist, file not received" : "Not received", go: "1.2" }); });
  const vis = ropaVis().filter((c) => !["comments", "joint", "rep", "xsafe", "pctl", "pcat", "permit", "dpiaref", "notif", "breachlog"].includes(c[0]));
  S.ropa.forEach((r) => { const m = vis.filter((c) => placeholder(r[c[0]]) && !(c[0] === "xdest" && !yes(r.transfer))).map((c) => c[1]); if (m.length || r.sug) o.push({ g: "ropa", id: "ropa:" + r.id, t: r.activity || "Unnamed activity", d: `${r.dept}: ${r.sug ? "suggested row, to confirm. " : ""}${m.length ? "Missing " + m.slice(0, 5).join(", ").toLowerCase() + (m.length > 5 ? ` and ${m.length - 5} more` : "") : ""}`, go: "1.4" }); });
  return o;
}
const OG = [["org", "About the organisation"], ["dpq", "Data protection questions"], ["rfi", "Documents and files"], ["ropa", "RoPA rows to complete"]];
const qaState = (x) => (x.ok ? ["ok", "Closed"] : !x.sent ? ["", "Draft"] : x.back && !((S.qaA || {})[x.id] || {}).n ? ["s", "Sent back"] : ((S.qaA || {})[x.id] || {}).a ? ["a", "Answered"] : ["f", "Waiting for the client"]);
function view21() {
  const l = openAuto(), cl = isClient(), Q = S.qa || [];
  const qa = Q.map((x) => { const a = (S.qaA || {})[x.id] || {}, st = qaState(x); return `<div class="oq"><div class="ph2"><div>${!x.sent && !cl ? `<textarea rows="2" data-qa="${x.id}" data-k="q" aria-label="Question" placeholder="Write the question, or name the file you need">${esc(x.q || "")}</textarea>` : `<b>${esc(x.q)}</b>`}${x.due ? `<p class="sub">Answer by ${esc(pjFmt(x.due))}</p>` : ""}${x.back ? `<p class="sub"><b>intellect&amp; asked again:</b> ${esc(x.back)}</p>` : ""}</div><span class="tag ${st[0]}">${st[1]}</span></div>
   ${cl && x.sent && !x.ok ? `<textarea rows="2" data-qaa="${x.id}" aria-label="Your answer" placeholder="Your answer. Upload files in step 1.2 and write the file name here.">${esc(a.a || "")}</textarea>` : a.a ? `<p>${esc(a.a)}</p><p class="sub">Answer from the client${a.at ? ", " + esc(a.at) : ""}</p>` : ""}
   ${cl ? "" : `<div class="acts">${!x.sent ? `<input type="date" data-qa="${x.id}" data-k="due" value="${esc(x.due || "")}" aria-label="Answer by"><button class="btn sm primary" type="button" data-qasend="${x.id}">Send to client</button><button class="btn sm" type="button" data-qadel="${x.id}">Remove</button>` : x.ok ? `<button class="btn sm" type="button" data-qaok="${x.id}">Reopen</button>` : `<button class="btn sm" type="button" data-qaok="${x.id}">Close</button><input type="text" data-qaback="${x.id}" placeholder="What is still missing?" aria-label="What is still missing"><button class="btn sm" type="button" data-qaagain="${x.id}">Ask again</button>`}</div>`}</div>`; }).join("");
  return head("2.1", `<button class="btn sm primary" data-export="open-xlsx" type="button">Excel</button>`) + `<div class="panel"><div class="ph2"><div><h3>${cl ? "Questions from intellect&amp;" : "Your questions to the client"} ${Q.length ? `<span class="tag">${Q.length}</span>` : ""}</h3><p class="sub">${cl ? "Answer each question here." : "Add what the answers and files leave unclear. The client sees a question after you send it" + (window.DPW ? "." : " and give them a new client file.")}</p></div>${cl ? "" : '<button class="btn sm primary" type="button" id="b-qa-add">Add a question</button>'}</div>${qa || `<div class="empty">${cl ? "No questions yet." : "No questions added."}</div>`}</div>
  <div class="panel"><div class="ph2"><div><h3>Still open from Phase 1 <span class="tag">${l.length}</span></h3><p class="sub">This list updates as answers, files and RoPA rows come in. ${cl ? "" : "You can continue with gaps in the facts, but the gap report will list them."}</p></div></div>${OG.map(([g, t]) => { const r = l.filter((x) => x.g === g); return r.length ? `<details class="acc" data-keep="op-${g}"><summary><span class="n">${r.length}</span><span class="t"><b>${t}</b><span>${r.length === 1 ? "1 item" : r.length + " items"}</span></span><span class="r"></span></summary><div class="accb">${r.slice(0, 80).map((x) => `<div class="qrow"><div class="q"><b>${esc(x.t)}</b>${esc(x.d)}</div><div class="acts"><button class="btn sm" type="button" data-step="${x.go}">Complete</button>${cl ? "" : `<button class="btn sm" type="button" data-qafrom="${esc(x.id)}">Ask the client</button>`}</div></div>`).join("")}${r.length > 80 ? `<p class="sub">${r.length - 80} more in the Excel file.</p>` : ""}</div></details>` : `<div class="qrow is-done"><div class="q"><b>✓ ${t}</b>Complete</div></div>`; }).join("")}</div>${window.DPW ? "" : packPanel()}` + nav("2.1");
}
const openSheet = () => ["Open questions", ["ID", "Part", "Question or file", "Status", "Answer", "Note or file name"], [...(S.qa || []).filter((x) => x.sent || !isClient()).filter((x) => !x.ok && x.q).map((x) => ["ask:" + x.id, "Question from intellect&", x.q, qaState(x)[1], ((S.qaA || {})[x.id] || {}).a || "", ""]), ...openAuto().map((x) => [x.id, nm(OG, x.g), x.t, x.d, "", ""])]];
function parseOpen(wb) { const out = []; wb.SheetNames.forEach((n) => { const a = window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }), h = (a[0] || []).map((x) => String(x).toLowerCase()); if (h[0] !== "id" || !h.includes("answer")) return; const ia = h.indexOf("answer"); a.slice(1).forEach((r) => { const id = String(r[0]).trim(), v = String(r[ia] || "").trim(), note = String(r[ia + 1] || "").trim(); if (v || note) out.push({ id, v, note }); }); }); return out; }

/* ---------- Questionnaire rows found in an uploaded workbook ---------- */
function applyOpen(wb) { const l = parseOpen(wb); let n = 0; l.forEach((x) => { const [g, k] = [x.id.slice(0, x.id.indexOf(":")), x.id.slice(x.id.indexOf(":") + 1)];
  if (g === "ask" && (S.qa || []).some((z) => z.id === k)) { (S.qaA = S.qaA || {})[k] = { a: [x.v, x.note].filter(Boolean).join(" / "), at: today() }; n++; }
  else if (g === "dpq") { const it = dpqItems().find((z) => z.ref === k), a = qaNorm(x.v); if (it) { const o = (S.dpq = S.dpq || {})[it.k] || {}; S.dpq[it.k] = { a: a || o.a || "", n: x.note || (a ? o.n || "" : x.v) }; n++; } }
  else if (g === "doc") { const i = parseInt(k) - 1; if (i >= 0 && i < M.rfi.length) { const no = /^no\b/i.test(x.v); S.rfi[i] = { ...(S.rfi[i] || {}), avail: no ? "No" : "Yes", ...(no ? { comment: x.note || x.v } : { doc: x.note || x.v }) }; n++; } } });
  if (n) { S.example = false; persist(); } return n; }
function parseDpq(wb) { const L0 = dpqItems(), out = []; wb.SheetNames.forEach((n) => { const a = window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }), h = (a[0] || []).map((x) => String(x).toLowerCase()); if (h[0] !== "ref" || !h.includes("statement")) return; a.slice(1).forEach((r) => { const it = L0.find((x) => x.ref === String(r[0]).trim()), v = qaNorm(r[3]); if (it && (v || String(r[4]).trim())) out.push({ k: it.k, a: v, n: String(r[4] || "").trim() }); }); }); return out; }

/* ---------- 2.3 Gaps by regulation ---------- */
function gapsByReg() {
  const cnt = (l) => { const o = { C: 0, K: 0, P: 0, N: 0, U: 0 }; l.forEach((s) => { if (o[s || "U"] != null) o[s || "U"]++; }); return o; };
  const A1 = pjArts().map((s) => { const r = artRows(s).map((x) => { const sg = x.raw ? x.st : (() => { const v = sugFrom(x.r[3]); return v === "NA" ? "U" : v || "U"; })(); return { ref: x.r[0], t: x.r[1], st: sg, obs: x.obs || x.r[2] }; }); return { name: s.name, j: s.j, unit: "articles", r, c: cnt(r.map((x) => x.st)) }; });
  const A2 = otherLaws().filter((j) => !jurOff(j, X.regs)).map((j) => { const r = X.pdpl.map((x) => ({ ref: citeLines(x.a, X.c, X.regs).filter((l) => l.j === j).map((l) => l.cite).join("; "), t: x.a.area, st: x.st, obs: S.pdplObs[x.a.n] || x.a.obs })); return { name: ((X.regs[j] || []).find((x) => x.tier === 1) || {}).name || "Data protection law", j, unit: "topics", r, c: cnt(r.map((x) => x.st)) }; });
  const A3 = X.insts.filter((x) => x.on).map((x) => { const r = (x.items || []).length ? x.items.map((i) => ({ ref: i.r[0], t: i.r[1], st: i.eff || "U", obs: S.reqEv[i.k] || i.r[2] })) : [{ ref: "", t: x.name, st: x.st || "U", obs: x.obs }]; return { name: x.name, j: x.j, unit: (x.items || []).length ? "requirements" : "instrument", r, c: cnt(r.map((y) => y.st)) }; });
  return [...A1, ...A2, ...A3];
}
function gapRegPanel() {
  const G = gapsByReg();
  return `<div class="panel"><div class="ph2"><div><h3>Gaps by regulation</h3><p class="sub">Open a regulation to see each article or requirement with a gap. An article without its own rating takes the rating of its law area.</p></div></div>${G.map((g, i) => { const bad = g.r.filter((x) => x.st === "N" || x.st === "P"); return `<details class="acc" data-keep="gr-${i}-${esc(g.j)}"><summary><span class="n">${bad.length}</span><span class="t"><b>${esc(g.name)}</b><span>${esc(jn(g.j))} · ${g.c.N} non-compliant, ${g.c.P} partial, ${g.c.K} claimed, ${g.c.C} compliant, ${g.c.U} not assessed of ${g.r.length} ${g.unit}</span></span><span class="r" style="width:110px">${sbar(g.c)}</span></summary><div class="accb">${bad.length ? `<div class="tbl-scroll"><table><tbody>${bad.sort((a, b) => a.st.localeCompare(b.st)).map((x) => `<tr><td style="width:150px"><b>${esc(x.ref)}</b></td><td><b>${esc(x.t)}</b><br><span class="sub">${esc(x.obs)}</span></td><td>${stTag(x.st)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="sub">No gaps rated.</p>'}</div></details>`; }).join("") || '<div class="empty">No regulation in scope.</div>'}</div>`;
}
const gapRegBlocks = () => { const G = gapsByReg(), open = openAuto(); return [{ h: "Gaps by regulation" }, { table: { head: ["Regulation", "Country", "Compliant", "Claimed, no evidence", "Partial", "Non-compliant", "Not assessed"], rows: G.map((g) => [g.name, jn(g.j), g.c.C, g.c.K, g.c.P, g.c.N, g.c.U]) } }, ...G.filter((g) => g.r.some((x) => "NP".includes(x.st))).flatMap((g) => [{ h: g.name + ": gaps" }, { table: { head: ["Article or requirement", "Topic", "Status", "Finding or requirement"], rows: g.r.filter((x) => "NP".includes(x.st)).map((x) => [x.ref, x.t, ST[x.st], x.obs]) }, wide: true }]), ...(open.length ? [{ h: "Facts still missing" }, { p: `${open.length} questions, files or RoPA rows are open. Findings may change when they arrive.` }, { table: { head: ["Part", "Open items"], rows: OG.map(([k, t]) => [t, String(open.filter((x) => x.g === k).length)]) } }] : [])]; };

/* ---------- Client file (the version on claude.ai has no server between the two versions) ---------- */
function packPanel() {
  const cl = isClient();
  return `<div class="panel"><h3>${cl ? "Exchange with intellect&amp;" : "Exchange with the client"}</h3><p class="sub">${cl ? "Open the file intellect& sent you, complete it, then save a file to send back. Nothing leaves this browser until you send the file." : "The client works in a separate client version. Save a client file and send it to them. It holds their own answers, your sent questions and the released documents, and none of your analysis. Load the file they return here."}</p><div class="acts"><button class="btn sm primary" type="button" id="b-pack">${cl ? "Save file for intellect&amp;" : "Save client file"}</button><label class="btn sm" for="f-pack">${cl ? "Open file from intellect&amp;" : "Load file from client"}</label><input type="file" id="f-pack" accept=".json" hidden></div></div>`;
}
const packOut = () => save(fname(isClient() ? "client_return" : "client_file", "json"), new Blob([JSON.stringify({ kind: isClient() ? "dpw-client-return" : "dpw-client-file", saved: new Date().toISOString(), state: isClient() ? S : ACC.clientView(S) })], { type: "application/json" }));
function packIn(text) {
  const j = JSON.parse(text), want = isClient() ? "dpw-client-file" : "dpw-client-return"; if (!j || j.kind !== want || !j.state) throw Error("format");
  const s = pjLoad(JSON.stringify({ kind: "dpw-project", state: { ...j.state, v: 4, ropa: j.state.ropa || [], profile: j.state.profile || {} } }), true);
  return isClient() ? s : migrateState(ACC.mergeClient(s, S));
}

/* ---------- Events ---------- */
function keepMs(fn) { const o = $$(".ms[open]").map((d) => [d.dataset.keep, (d.querySelector(".ms-l") || {}).scrollTop || 0]), a = document.activeElement, f = a && a.dataset && a.dataset.ms ? [a.dataset.ms, a.value] : null; fn(); o.forEach(([k, t]) => { const d = $$(".ms").find((x) => x.dataset.keep === k); if (d) { d.open = true; const l = d.querySelector(".ms-l"); if (l) l.scrollTop = t; } }); if (f) { const e = $$(".ms[open] [data-ms]").find((x) => x.dataset.ms === f[0] && x.value === f[1]); if (e) e.focus({ preventScroll: true }); } }
function wireAssess() {
  document.addEventListener("click", async (e) => { const t = e.target; let b;
    $$(".ms[open]").forEach((d) => { if (!d.contains(t)) d.open = false; });
    if (t.id === "b-ro") { const by = $("#ro-by").value.trim(); if (!by) { toast("Enter your name first"); return; } S.regOk = { by: by.slice(0, 120), at: today(), sig: regSig() }; toast("Regulations confirmed"); changed(); return; }
    if (t.id === "b-rd-sug") { Object.values(X.regs).flat().filter((x) => (x.tier === 2 || x.tier === 3) && !rdOf(x.key) && !instOn(x.key) && whyMore(x).length).forEach((x) => rdSet(x.key, "apply")); changed(); return; }
    if ((b = t.closest("[data-a13]"))) { ui.a13 = b.dataset.a13; render(); return; }
    if ((b = t.closest("[data-flon]"))) { S.profile.flags[b.dataset.flon] = true; changed(); return; }
    if ((b = t.closest("[data-fdel]"))) { if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = "Confirm remove"; return; } S.files = S.files.filter((f) => f.id !== b.dataset.fdel); changed(); return; }
    if (t.id === "b-sm-add") { const l = smPick().filter((x) => x.on && !x.have).map((x) => smRow(x.r)); S.ropa.push(...l); toast(`Added ${l.length} activities. Confirm each one.`); changed(); return; }
    if (t.id === "b-sm-dl") { toast("Preparing file…", 9000); try { await save(fname("RoPA_sample", "xlsx"), await ropaBook(smPick().filter((x) => x.on || x.have).map((x) => smRow(x.r)))); } catch (x) { console.error(x); toast("The file could not be prepared. Try again."); } return; }
    if (t.id === "b-qa-add") { (S.qa = S.qa || []).unshift({ id: uid(), q: "" }); changed(); return; }
    if ((b = t.closest("[data-qafrom]"))) { const x = openAuto().find((y) => y.id === b.dataset.qafrom); if (x) { (S.qa = S.qa || []).unshift({ id: uid(), q: x.g === "rfi" ? "Please send: " + x.t : x.g === "ropa" ? `Please complete the RoPA row "${x.t}". ${x.d}` : x.t }); changed(); toast("Added to your questions. Send it when it is ready."); } return; }
    if ((b = t.closest("[data-qasend]"))) { const x = S.qa.find((y) => y.id === b.dataset.qasend); if (!String(x.q || "").trim()) { toast("Write the question first"); return; } x.sent = today(); changed(); return; }
    if ((b = t.closest("[data-qadel]"))) { S.qa = S.qa.filter((y) => y.id !== b.dataset.qadel); changed(); return; }
    if ((b = t.closest("[data-qaok]"))) { const x = S.qa.find((y) => y.id === b.dataset.qaok); x.ok = !x.ok; changed(); return; }
    if ((b = t.closest("[data-qaagain]"))) { const x = S.qa.find((y) => y.id === b.dataset.qaagain), v = $(`[data-qaback="${x.id}"]`).value.trim(); if (!v) { toast("Say what is missing first"); return; } x.back = v; changed(); return; }
    if (t.id === "b-pack") { await packOut(); return; }
    if ((b = t.closest("[data-dqacc]"))) { let n = 0; X.pdpl.forEach((x) => x.a.checks.forEach((_, i) => { const k = x.a.n + "." + i, s = dpqSug(k); if (!S.pdpl[k] && s) { S.pdpl[k] = s; n++; } })); toast(n ? n + " ratings accepted. Check each one against the files." : "No new suggestions"); if (n) changed(); return; }
    if ((b = t.closest("[data-rconf]"))) { const r = S.ropa.find((x) => x.id === b.dataset.rconf); if (r) { delete r.sug; changed(); } return; }
  });
  document.addEventListener("change", async (e) => { const t = e.target, d = t.dataset;
    if (d.ms) { msSet(d.ms, t.value, t.checked); keepMs(d.ms === "smd" ? render : changed); return; }
    if (d.q) { asQ()[d.q] = t.value; changed(); return; }
    if (d.rd) { rdSet(d.rd, t.value); changed(); return; }
    if (d.dq) { const o = ((S.dpq = S.dpq || {})[d.dq] = S.dpq[d.dq] || {}); o.a = t.value; changed(); return; }
    if (d.ftype) { const f = S.files.find((x) => x.id === d.ftype); if (f) { f.type = t.value; changed(); } return; }
    if (d.ao) { const o = (S.artOn = S.artOn || {}); if (t.value) o[d.ao] = { ...(o[d.ao] || {}), v: t.value }; else delete o[d.ao]; changed(); return; }
    if (d.sm) { ui.smOff[d.sm] = !t.checked; render(); return; }
    if (t.id === "sm-all") { ui.smAll = t.checked; render(); return; }
    if (d.qa && d.k === "due") { S.qa.find((x) => x.id === d.qa).due = t.value; changed(); return; }
    if (t.id === "f-pack" && t.files[0]) { const f = t.files[0]; t.value = ""; try { if (f.size > 2e7) throw Error("size"); S = packIn(await f.text()); S.example = false; upReset(); persist(); render(); toast("File loaded"); } catch (x) { console.error(x); toast("This is not the right file. " + (isClient() ? "Open the client file intellect& sent you." : "Load the file the client saved."), 6000); } return; }
  });
  document.addEventListener("input", (e) => { const t = e.target, d = t.dataset;
    if (d.msq) { MSQ[d.msq] = t.value; const q = t.value.toLowerCase(); t.parentElement.querySelectorAll("label").forEach((l) => (l.hidden = !!q && !l.dataset.l.includes(q))); return; }
    if (d.dqn) { ((S.dpq = S.dpq || {})[d.dqn] = S.dpq[d.dqn] || {}).n = t.value; soft(); return; }
    if (d.aow) { S.artOn[d.aow].why = t.value; soft(); return; }
    if (d.qa && d.k === "q") { S.qa.find((x) => x.id === d.qa).q = t.value; soft(); return; }
    if (d.qaa) { (S.qaA = S.qaA || {})[d.qaa] = { a: t.value, at: today(), n: 1 }; soft(); return; }
  });
  document.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; const d = e.target.closest && e.target.closest(".ms[open]"); if (d) { d.open = false; d.querySelector("summary").focus(); } });
}
