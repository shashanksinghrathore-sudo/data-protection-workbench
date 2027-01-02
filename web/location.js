/* Step 1.1, tab "Data location and transfers": where personal data is kept, seen from and sent, and the cross-border check.
   Also holds the full country list. Uses app.js's globals when called.
   State: S.profile.q.host, .bak, .acc, .snd (countries) and S.profile.q.loc (one row for each flow). */

/* ---------- Countries ---------- */
// Countries the Digital Regulation Atlas does not hold yet: [region, "code name; code name"]. setupAlignment adds them to A.C.
const PLACES = {
  Europe: "AT Austria;BE Belgium;BG Bulgaria;HR Croatia;CY Cyprus;CZ Czechia;DK Denmark;EE Estonia;FI Finland;GR Greece;HU Hungary;LV Latvia;LT Lithuania;LU Luxembourg;MT Malta;PT Portugal;RO Romania;SK Slovakia;SI Slovenia;IS Iceland;LI Liechtenstein;AL Albania;AD Andorra;AM Armenia;BY Belarus;BA Bosnia and Herzegovina;FO Faroe Islands;GI Gibraltar;GG Guernsey;IM Isle of Man;JE Jersey;XK Kosovo;MD Moldova;MC Monaco;ME Montenegro;MK North Macedonia;RU Russia;SM San Marino;VA Vatican City",
  Americas: "AG Antigua and Barbuda;BS Bahamas;BB Barbados;BZ Belize;BM Bermuda;BO Bolivia;VG British Virgin Islands;KY Cayman Islands;CU Cuba;DM Dominica;SV El Salvador;GD Grenada;GT Guatemala;GY Guyana;HT Haiti;HN Honduras;NI Nicaragua;PY Paraguay;PR Puerto Rico;KN Saint Kitts and Nevis;LC Saint Lucia;VC Saint Vincent and the Grenadines;SR Suriname;TT Trinidad and Tobago;VE Venezuela",
  "Asia-Pacific": "AF Afghanistan;BT Bhutan;BN Brunei;FJ Fiji;KI Kiribati;KG Kyrgyzstan;LA Laos;MO Macao;MV Maldives;MH Marshall Islands;FM Micronesia;MM Myanmar;NR Nauru;KP North Korea;PW Palau;PG Papua New Guinea;WS Samoa;SB Solomon Islands;TJ Tajikistan;TL Timor-Leste;TO Tonga;TM Turkmenistan;TV Tuvalu;VU Vanuatu",
  "Middle East & Africa": "CF Central African Republic;KM Comoros;CD Democratic Republic of the Congo;DJ Djibouti;GQ Equatorial Guinea;ER Eritrea;GM Gambia;GW Guinea-Bissau;IR Iran;IQ Iraq;LR Liberia;LY Libya;ML Mali;PS Palestine;ST São Tomé and Príncipe;SO Somalia;SS South Sudan;SD Sudan;SY Syria;YE Yemen",
};
const EEA3 = ["NO", "IS", "LI"], NOATLAS = new Set();
// Other names people type in the search box.
const ALIAS = { AE: "uae emirates dubai abu dhabi", SA: "ksa kingdom", UK: "gb great britain england scotland wales", US: "usa america", KR: "korea republic", KP: "dprk", TR: "turkey", CZ: "czech republic", NL: "holland", CI: "ivory coast", CV: "cape verde", SZ: "swaziland", MM: "burma", MK: "macedonia", TL: "east timor", CD: "drc congo kinshasa", CG: "congo brazzaville", VA: "holy see", EU: "eu", HK: "hong kong sar", MO: "macau", PS: "palestinian territories", BA: "bosnia", VN: "viet nam", RU: "russian federation", ST: "sao tome", BY: "belorussia" };
function addPlaces() {
  // Not in the Atlas, and no general data protection law is known. Confirm with a local lawyer.
  AL.noLaw = Object.assign({ IQ: "We know of no general data protection law there, and the country is not in the Atlas yet; confirm with a local lawyer" }, AL.noLaw);
  Object.entries(PLACES).forEach(([reg, l]) => l.split(";").forEach((x) => { const c = x.slice(0, 2); if (A.C[c]) return; NOATLAS.add(c); A.C[c] = [x.slice(3), reg, "", ""]; }));
  AL.euMembers.concat(EEA3).forEach((c) => { if (!JP[c]) JP[c] = Object.assign({}, JP.EU, { note: (EEA3.includes(c) ? "The GDPR applies through the EEA Agreement" : "The GDPR applies") + "; the national data protection act is not in the Atlas yet, so check it" }); });
}
// Listed with the country when its own law is missing from the Atlas.
const placeNote = (c) => (!NOATLAS.has(c) ? "" : EUM.includes(c) ? "GDPR applies. National law not in the Atlas yet." : "Not in the Atlas yet.");
/* place: for questions about where data is, not about which law applies. */
const jList = (place) => Object.entries(A.C).filter(([k]) => k !== "INT").map(([k, v]) => [k, k === "EU" ? (place ? "European Union (country not known)" : "European Union (all member states)") : v[0], v[1], place ? "" : placeNote(k)]).sort((a, b) => a[2].localeCompare(b[2]) || (b[0] === "EU") - (a[0] === "EU") || a[1].localeCompare(b[1]));
const msWords = (v, l) => (l + " " + (/^[A-Z]{2}$/.test(v) ? v + " " + (ALIAS[v] || "") : "")).toLowerCase();
const msHit = (words, q) => !q || (q.length < 3 ? words.split(/[\s(),-]+/).some((w) => w.startsWith(q)) : words.includes(q));
function msFilter(box, text) {
  const q = text.trim().toLowerCase(); let n = 0, h = null, c = 0; const end = () => { if (h) h.hidden = !c; };
  [...box.querySelector(".ms-l").children].forEach((e) => { if (e.classList.contains("ms-g")) { end(); h = e; c = 0; } else if (e.tagName === "LABEL") { const on = msHit(e.dataset.l, q); e.hidden = !on; if (on) { c++; n++; } } }); end();
  box.querySelector(".ms-0").hidden = !!n;
}

/* ---------- Answers ---------- */
const LOCQ = [["host", "cloud", "Countries where systems or data are hosted", "Where the main systems and databases are."], ["bak", "bak", "Countries where backups or copies are kept", "Include disaster recovery sites."], ["acc", "remote", "Countries from which data can be seen", "Include remote staff, group companies and vendor support teams."], ["snd", "send", "Countries to which data is sent", "Include files, reports, emails and automatic feeds."]];
const LOCX = [["none", "None", "No country"], ["ns", "Not sure", "No country"]];
const LOC_HOW = [["", "Choose"], ["cloud", "Stored there"], ["bak", "Backup or copy kept there"], ["remote", "Seen from there (remote access or support)"], ["send", "Sent there (file, report or feed)"]];
const LOC_YN = [["", "Choose"], ["Yes", "Regular or continuous"], ["No", "Once or from time to time"]];
const cName = (c) => (A.C[c] || [c || ""])[0];
const locRows = () => (asQ().loc = asQ().loc || []);
const locC = (k) => (asQ()[k] || []).filter((c) => A.C[c]);
const estJ = () => Object.keys(S.profile.juris).filter((j) => S.profile.juris[j] === "est");
const locOrigin = () => { const o = origins().filter((x) => S.profile.juris[x.split(":")[0]] === "est"); return o.length === 1 ? o[0] : ""; };
const locSame = (r) => !!r.from && r.from === r.to;
const inEEA = (c) => EUM.includes(c) || c === "EU";
const locCross = (r) => !!(r.from && r.to && !locSame(r));
// A country chosen in a list needs a flow unless data there is at home: the only country where the entity is established.
const locNeeds = (c) => { const e = estJ(); return e.length ? !e.includes(c) : true; };
const locMissing = () => LOCQ.flatMap(([k, how]) => locC(k).filter((c) => locNeeds(c) && !locRows().some((r) => r.to === c && r.how === how)).map((c) => [c, how]));
const locNew = (o) => ({ id: uid(), from: locOrigin(), to: "", how: "", sys: "", who: "", data: [], reg: "", mech: "", ...o });
const locTouched = (r) => !!(r.sys || r.who || (r.data || []).length || r.reg || r.mech);
/* Called when a country is ticked or unticked in one of the four lists. */
function locSet(k, v, on) {
  const q = asQ(), how = (LOCQ.find((x) => x[0] === k) || [])[1], special = v === "none" || v === "ns"; let l = (q[k] || []).filter((x) => x !== v);
  if (on) l = special ? [v] : [...l.filter((x) => x !== "none" && x !== "ns"), v];
  q[k] = l; if (special && !on) return;
  q.loc = locRows().filter((r) => !(r.auto && r.how === how && !l.includes(r.to) && !locTouched(r)));
  if (on && !special && locNeeds(v) && !q.loc.some((r) => r.to === v && r.how === how)) q.loc.push(locNew({ to: v, how, auto: 1 }));
}
const locAbroad = () => { const e = estJ(); return e.length ? [...new Set([...LOCQ.flatMap(([k]) => locC(k)).filter((c) => !e.includes(c)), ...locRows().filter((r) => locCross(r) && !(inEEA(r.from) && inEEA(r.to))).map((r) => r.to)])] : []; };
const locGaps = (r) => [!r.from && "whose data it is", !r.to && "destination", !r.how && "how", !r.sys && "system", !r.who && "recipient", !(r.data || []).length && "types of data", !r.reg && "how often"].filter(Boolean);

/* ---------- Cross-border check ---------- */
/* Countries recognised as adequate. EU: European Commission list, read 1 January 2027. UK: gov.uk list of existing UK adequate countries, read on the same day.
   A value of 1 means no limit was stated on that page; text is the limit to check. */
const ADQ = {
  EU: { AD: 1, AR: 1, BR: 1, CA: "commercial organisations only", FO: 1, GG: 1, IL: 1, IM: 1, JP: 1, JE: 1, NZ: 1, KR: 1, CH: 1, UK: 1, US: "only organisations in the EU-US Data Privacy Framework", UY: 1 },
  UK: { AD: 1, AR: 1, CA: "partial: check that the recipient is covered", FO: 1, GI: 1, GG: 1, IM: 1, IL: 1, JP: "partial: check that the recipient is covered", JE: 1, NZ: 1, KR: 1, CH: 1, US: "only organisations in the UK Extension to the Data Privacy Framework", UY: 1 },
};
const ADQ_SRC = { EU: ["European Commission", "https://commission.europa.eu/law/law-topic/data-protection/international-dimension-data-protection/adequacy-decisions_en"], UK: ["gov.uk", "https://www.gov.uk/government/publications/uk-approach-to-international-data-transfers/international-data-transfers-building-trust-delivering-growth-and-firing-up-innovation"] };
const locMech = (r) => XM[oReg(r.from)] || XM.OTHER;
/* Returns [tag class, headline, explanation]. A screen for the consultant, not a legal opinion. */
function locCheck(r) {
  const o = r.from ? oReg(r.from) : "", names = r.from && r.to ? `${ojn(r.from)} to ${cName(r.to)}` : "";
  if (!r.from || !r.to) return ["f", "Facts missing", "Choose whose data it is and where it goes."];
  if (locSame(r)) return ["ok", "Stays in the country", "No transfer abroad. Check the local storage rule below."];
  if (r.from.split(":")[0] === r.to) return ["f", "Check the free zone rule", "The free zone has its own data protection law, so data that leaves the zone can be a transfer even inside the United Arab Emirates."];
  if (inEEA(r.from) && inEEA(r.to)) return ["ok", "Inside the EEA", "The GDPR has no transfer restriction between EEA countries."];
  if (o === "UK" && inEEA(r.to)) return ["ok", "Covered by UK adequacy", "The UK treats EEA countries as adequate."];
  const m = r.mech && r.mech !== "none" && locMech(r).some((x) => x[0] === r.mech) ? r.mech : "", lab = m ? nm(locMech(r), m) : "", a = (ADQ[o] || {})[r.to];
  if (a === 1) return ["ok", "Adequate country", `${names}: on the ${ADQ_SRC[o][0]} list. No other transfer safeguard is needed.`];
  if (m === "adequacy" && ADQ[o] && !a) return ["s", "Not on the adequacy list", `${cName(r.to)} is not on the ${ADQ_SRC[o][0]} list. Choose another safeguard.`];
  if (a && (!m || m === "adequacy")) return ["f", "Adequate for some recipients", `${cName(r.to)}: ${a}. If the recipient is not covered, choose another safeguard.`];
  if (!m && XFREE[o]) return ["f", "Limits to check", `${names}: ${XFREE[o]} Record the check.`];
  if (!m) return [r.mech === "none" ? "s" : "f", r.mech === "none" ? "No safeguard in place" : "Safeguard not recorded", `${names}: the law asks for a ground or safeguard before the transfer.`];
  if (["derog", "limited", "exempt"].includes(m) && r.reg === "Yes") return ["s", "Exception used for a regular transfer", `${lab}. Exceptions are for occasional transfers. Look for a standing safeguard.`];
  if (m === "adequacy") return ["f", "Adequacy to confirm", "The workbench has no list for this law. Check the regulator's current list."];
  return ["a", "Safeguard recorded", `${lab}. Check the signed document and complete the transfer risk assessment in step 2.1.`];
}
const locSens = (r) => (r.data || []).some((d) => IN.SENS.includes(d));
/* What does not fit together. */
function locNotes() {
  const q = asQ(), R = locRows(), out = [], ab = locAbroad(), e = estJ();
  if (q.xb === "n" && ab.length) out.push(`The answer says that no data is stored in, or seen from, another country, but the lists name ${ab.map(cName).join(", ")}. Correct one of them.`);
  if (q.xb === "y" && !ab.length) out.push("The answer says that data is stored in, or seen from, another country. Name the country in the lists.");
  const both = e.length > 1 ? e.filter((c) => LOCQ.some(([k]) => locC(k).includes(c)) && !R.some((r) => r.to === c)) : [];
  if (both.length) out.push(`The organisation is established in ${e.map(cName).join(" and ")}. If data about people in one of these countries is kept in, or seen from, another, add a flow for it. Places used: ${both.map(cName).join(", ")}.`);
  if (q.stay === "y" && ab.length) out.push("Some data must stay in the country. Check that none of the flows below carries it.");
  const known = new Set([...ab, ...R.map((r) => r.to), ...e, ...LOCQ.flatMap(([k]) => locC(k))]), txt = S.ropa.filter((r) => yes(r.transfer)).map((r) => String(r.xdest || "")).join(" ; ");
  const extra = Object.keys(A.C).filter((c) => c !== "INT" && !known.has(c) && !(c === "EU" && [...known].some(inEEA)) && new RegExp("(^|[^\\p{L}])" + cName(c).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}])", "u").test(txt));
  if (extra.length) out.push(`The RoPA names transfers to countries that are not listed here: ${extra.map(cName).join(", ")}.`);
  return out;
}
const locTbl = () => locRows().map((r) => { const c = locCheck(r); return [r.from ? ojn(r.from) : "To confirm", r.to ? cName(r.to) : "To confirm", r.how ? nm(LOC_HOW, r.how) : "To confirm", nm(IN.SYS, r.sys) || "To confirm", nm(IN.VEND, r.who) || "To confirm", (r.data || []).map((d) => nm(IN.DATA, d)).join(", ") || "To confirm", r.reg ? nm(LOC_YN, r.reg) : "To confirm", r.mech ? nm(locMech(r), r.mech) : "Not recorded", c[1]]; });
const LOCHEAD = ["People are in", "Data goes to", "How", "System", "Who receives it", "Types of data", "How often", "Safeguard", "Result"];
const locRules = () => origins().map((o) => { const p = JP[o.split(":")[0]] || {}, z = o.includes(":"), n = locRows().filter((r) => r.from === o && locCross(r)); return [ojn(o), z ? "Free zone law: use the safeguards listed for the zone" : p.xfer || "Not in the library: check local law", z ? "Check the free zone law and the federal sector rules" : p.local || "Not in the library: check local law", [...new Set(n.map((r) => cName(r.to)))].join(", ") || "None recorded"]; });
const RULEHEAD = ["Law of", "Rule for transfers abroad", "Data that must stay in the country", "Data goes to"];
const locBlocks = () => { const q = asQ(), list = (k) => (q[k] || []).map((c) => (c === "none" ? "None" : c === "ns" ? "Not sure" : cName(c))).join(", ") || "Not answered"; return [{ kv: [...LOCQ.map(([k, , l]) => [l, list(k)]), ["Is data stored in, or seen from, another country?", nm(IN.YNN, q.xb) === "Choose" ? "Not answered" : nm(IN.YNN, q.xb)], ["Must any data stay in one country?", q.stay ? nm(IN.YNN, q.stay) : "Not answered"]] }, ...(locRows().length ? [{ table: { head: isClient() ? LOCHEAD.slice(0, -1) : LOCHEAD, rows: isClient() ? locTbl().map((r) => r.slice(0, -1)) : locTbl() }, wide: true }] : []), ...(isClient() ? [] : [{ table: { head: RULEHEAD, rows: locRules() }, wide: true }]), ...locNotes().map((p) => ({ p }))]; };
const locDoc = () => ({ file: "Data_location_and_transfers", title: isClient() ? "Data location and transfers" : "Data location and cross-border check", sub: S.profile.name, meta: [["Prepared", nowStr()], ["Flows", String(locRows().length)]], blocks: isClient() ? locBlocks() : [...locBlocks(), { p: "This is a screen based on the answers given. Adequacy lists change, and a lawyer must confirm the safeguard for each transfer." }] });

/* ---------- Screen ---------- */
function locPanel() {
  const q = asQ(), cl = isClient(), R = locRows(), P = jList(1), O = [["", "Choose"], ...origins().map((o) => [o, ojn(o)])], mis = locMissing(), notes = locNotes();
  const D = [["", "Choose"], ...P.slice().sort((a, b) => a[1].localeCompare(b[1])).map((x) => [x[0], x[1]])];
  const s = (r, k, l, L1) => `<div class="f"><label for="loc-${r.id}-${k}">${l}</label><select id="loc-${r.id}-${k}" data-loc="${r.id}" data-k="${k}">${opts(L1, r[k])}</select></div>`;
  const yn = (k, l, h) => sel1("q-" + k, l, IN.YNN, q[k], `data-q="${k}"`, h);
  const card = (r) => { const c = locCheck(r), g = locGaps(r), cr = locCross(r), t = cl ? (g.length ? ["f", "Details missing"] : ["ok", "Complete"]) : c; return `<details class="acc loc" data-keep="loc-${r.id}"><summary><span class="n">${esc(r.to ? r.to : "?")}</span><span class="t"><b>${esc(r.from ? ojn(r.from) : "Whose data?")} → ${esc(r.to ? cName(r.to) : "Where?")}</b><span>${esc(r.how ? nm(LOC_HOW, r.how) : "How is not recorded")}${r.sys ? " · " + esc(nm(IN.SYS, r.sys)) : ""}${locSens(r) ? " · " + esc(sensTerm()) : ""}</span></span><span class="r"><span class="tag ${t[0]}">${esc(t[1])}</span></span></summary><div class="accb">
   ${cl ? "" : `<div class="hint"><b>${esc(c[1])}.</b> ${esc(c[2])}${cr && oReg(r.from) === "SA" && locSens(r) ? " Saudi law adds a risk assessment for sensitive data. Step 4.2 tests the flow in detail." : ""}</div>`}
   <div class="fields">${s(r, "from", "Whose data: people in", O)}${s(r, "to", "Country the data goes to", D)}${s(r, "how", "How", LOC_HOW)}${s(r, "sys", "System", [["", "Choose"], ...IN.SYS])}${s(r, "who", "Who keeps, sees or receives it", [["", "Choose"], ["own", "The organisation itself"], ...IN.VEND.slice(1)])}${ms("ld:" + r.id, "Types of data", IN.DATA, r.data || [])}${s(r, "reg", "How often", LOC_YN)}${cr && !(inEEA(r.from) && inEEA(r.to)) ? s(r, "mech", "Legal safeguard in place", locMech(r)) : ""}</div>
   <div class="acts">${g.length ? `<span class="sub">Still to add: ${esc(g.join(", "))}.</span>` : ""}<button class="btn sm" type="button" data-ldel="${r.id}">Remove</button></div></div></details>`; };
  return `<div class="panel"><div class="ph2"><div><h3>1. Where personal data is</h3><p class="sub">Choose every country, also when a vendor or group company holds the data. Each country abroad gets its own row in part 2.</p></div>${EXP("loc", ["docx", "xlsx"])}</div><div class="fields">
   ${LOCQ.map(([k, , l, h]) => ms(k, l, k === "host" ? [LOCX[1], ...P] : [...LOCX, ...P], q[k] || [], h)).join("")}${yn("xb", "Is data stored in, or seen from, another country?", "Count remote support and group companies.")}${yn("stay", "Must any data stay in one country?", "By law, licence or contract.")}</div>
   ${notes.map((n) => `<div class="watch">${esc(n)}</div>`).join("")}</div>
  <div class="panel"><div class="ph2"><div><h3>2. Data that crosses a border <span class="tag">${R.length}</span></h3><p class="sub">One row for each country and use. Complete the details: who receives the data, which data, and the safeguard.</p></div><div class="acts">${mis.length ? `<button class="btn sm primary" type="button" id="b-loc-sync">Add ${mis.length} missing</button>` : ""}<button class="btn sm" type="button" id="b-loc-add">Add a row</button></div></div>
   ${R.map(card).join("") || '<div class="empty">No data goes abroad according to the answers so far.</div>'}</div>
  ${cl ? "" : `<div class="panel"><div class="ph2"><div><h3>3. Cross-border check by country</h3><p class="sub">The rule of each country whose people's data is used. Adequacy is checked against the lists of the <a href="${ADQ_SRC.EU[1]}" target="_blank" rel="noopener">European Commission</a> and <a href="${ADQ_SRC.UK[1]}" target="_blank" rel="noopener">gov.uk</a> only. Confirm every result with a lawyer.</p></div>${R.some(locCross) ? '<button class="btn sm primary" type="button" id="b-loc-43">Assess these flows in step 2.1</button>' : ""}</div>
   ${O.length > 1 ? `<div class="tbl-scroll"><table style="min-width:760px"><thead><tr>${RULEHEAD.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${locRules().map((r) => `<tr><td><b>${esc(r[0])}</b></td>${r.slice(1).map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : '<div class="empty">Choose a country in the first tab.</div>'}</div>`}` + nav("1.1");
}
/* Copies flows that cross a border into the transfer risk assessment (step 2.1). */
function flowsFromLoc() {
  const F = pj("flows"); let n = 0;
  locRows().filter((r) => locCross(r) && !(inEEA(r.from) && inEEA(r.to)) && !F.some((f) => f.loc === r.id)).forEach((r) => {
    const sc = { scc: "scc", bcr: "bcr", cert: "cert" }[r.mech] || "", sys = nm(IN.SYS, r.sys);
    F.push(flowNew({ loc: r.id, origin: r.from.split(":")[0], name: `${sys || "Data"} to ${cName(r.to)}`, to: cName(r.to), recipient: r.who === "own" ? "The organisation itself" : nm(IN.VEND, r.who), how: r.how === "bak" ? "cloud" : r.how, data: (r.data || []).map((d) => nm(IN.DATA, d)).join(", "), sens: (r.data || []).length ? (locSens(r) ? "Yes" : "No") : "", ident: "Yes", cont: r.reg, safe: sc, group: r.who === "grp" ? "Yes" : "" })); n++;
  });
  return n;
}

/* ---------- Questionnaire workbook ---------- */
const LSHEET = ["Row", "People are in (country)", "Data goes to (country)", "How (stored / backup / seen / sent)", "System", "Who receives it", "Types of data (separate with ;)", "How often (regular / occasional)"];
const locSheet = () => ["Data location", LSHEET, [...locRows().map((r, i) => [i + 1, r.from ? ojn(r.from) : "", cName(r.to), { cloud: "Stored", bak: "Backup", remote: "Seen", send: "Sent" }[r.how] || "", nm(IN.SYS, r.sys), r.who === "own" ? "The organisation itself" : nm(IN.VEND, r.who), (r.data || []).map((d) => nm(IN.DATA, d)).join("; "), { Yes: "Regular", No: "Occasional" }[r.reg] || ""]), ...Array.from({ length: 8 }, (_, i) => [locRows().length + i + 1, "", "", "", "", "", "", ""])]];
function parseLoc(wb) {
  const out = [], low = (v) => String(v ?? "").trim().toLowerCase(), by = (L1, v) => (L1.find((x) => x[1].toLowerCase() === v) || L1.find((x) => v.length > 3 && x[1].toLowerCase().includes(v)) || [""])[0];
  const country = (v) => { if (!v) return ""; const l = Object.keys(A.C).filter((c) => c !== "INT"); return l.find((c) => cName(c).toLowerCase() === v || c.toLowerCase() === v) || l.find((c) => (" " + (ALIAS[c] || "") + " ").includes(" " + v + " ")) || ""; };
  wb.SheetNames.forEach((n) => { const a = window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }); if (!/^people are in/.test(low((a[0] || [])[1])) || !/^data goes to/.test(low((a[0] || [])[2]))) return;
    a.slice(1).forEach((r) => { if (!low(r[1]) && !low(r[2])) return; const h = low(r[3]), f = low(r[1]), to = country(low(r[2])); if (!to) { if (low(r[2])) out.bad = [...(out.bad || []), String(r[2]).slice(0, 60)]; return; }
      const fr = origins().find((o) => ojn(o).toLowerCase() === f) || origins().find((o) => o === country(f)) || "";
      out.push({ from: fr, to, how: /^stor|^host/.test(h) ? "cloud" : /^back|^copy/.test(h) ? "bak" : /^seen|^remote|^access/.test(h) ? "remote" : /^sen[td]/.test(h) ? "send" : "", sys: low(r[4]) ? by(IN.SYS, low(r[4])) : "", who: /^the organisation|^own|^internal/.test(low(r[5])) ? "own" : low(r[5]) ? by(IN.VEND, low(r[5])) : "", data: String(r[6]).split(/[;\n]/).map(low).filter(Boolean).map((v) => by(IN.DATA, v)).filter(Boolean), reg: /^(reg|cont|yes)/.test(low(r[7])) ? "Yes" : /^(occ|once|no)/.test(low(r[7])) ? "No" : "" }); }); });
  return out;
}
const locKey = (r) => [r.from, r.to, r.how, r.sys, r.who].join("|");
// True when a recorded flow already holds everything in the uploaded row.
const locHas = (d) => locRows().some((r) => Object.keys(d).every((k) => (Array.isArray(d[k]) ? d[k].every((x) => (r[k] || []).includes(x)) : !d[k] || r[k] === d[k])));
// An uploaded row completes the matching row, or becomes a new one.
function locApply(d) {
  const q = asQ(), R = locRows(), ex = R.find((r) => locKey(r) === locKey(d)) || R.find((r) => r.to === d.to && r.how === d.how && (!r.from || !d.from || r.from === d.from) && !locTouched(r));
  if (ex) Object.keys(d).forEach((k) => { if (Array.isArray(d[k]) ? d[k].length : d[k]) ex[k] = d[k]; }); else R.push(locNew(d));
  const k = (LOCQ.find((x) => x[1] === d.how) || [])[0]; if (k && !(q[k] || []).includes(d.to)) q[k] = [...(q[k] || []).filter((x) => x !== "none" && x !== "ns"), d.to];
}

/* ---------- Events ---------- */
function wireLocation() {
  // Runs before the step buttons, so that they can open a tab.
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-tab11]"); if (b) ui.sub["1.1"] = b.dataset.tab11; }, true);
  // A closed list forgets its search, so it shows every country when it opens again.
  document.addEventListener("toggle", (e) => { const d = e.target; if (!d.matches || !d.matches(".ms") || d.open) return; const i = d.querySelector("[data-msq]"); if (i && i.value) { delete MSQ[i.dataset.msq]; i.value = ""; msFilter(d, ""); } }, true);
  document.addEventListener("click", (e) => { const t = e.target; let b;
    if ((b = t.closest("[data-go11]"))) { ui.sub["1.1"] = b.dataset.go11; render(); window.scrollTo(0, 0); return; }
    if (t.id === "b-loc-sync") { locMissing().forEach(([to, how]) => locRows().push(locNew({ to, how, auto: 1 }))); changed(); return; }
    if (t.id === "b-loc-add") { locRows().push(locNew({})); changed(); return; }
    if (t.id === "b-loc-43") { const n = flowsFromLoc(); toast(n ? `${n} ${n === 1 ? "flow" : "flows"} added to step 2.1` : "These flows are already in step 2.1"); if (n) changed(); ui.sub["2.1"] = "asm"; ui.sub["2.1a"] = "xf"; go("2.1"); return; }
    if ((b = t.closest("[data-ldel]"))) { if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = "Confirm remove"; return; } asQ().loc = locRows().filter((r) => r.id !== b.dataset.ldel); changed(); return; }
  });
  document.addEventListener("change", (e) => { const t = e.target, d = t.dataset; if (!d.loc) return; const r = locRows().find((x) => x.id === d.loc); if (!r) return; if (d.k === "from" && oReg(r.from || "") !== oReg(t.value || "")) r.mech = ""; r[d.k] = t.value; changed(); });
}
