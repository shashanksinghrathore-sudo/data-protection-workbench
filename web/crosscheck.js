/* Answers that do not agree. Each source is checked on its own elsewhere; this compares them with each other:
   questionnaire, RoPA, documents, website recordings and step 1.1. It never decides which one is right. */
const xcNotice = () => { const l = filesOf("notice"); return l.length ? fileCheck(l[l.length - 1]) : []; };
const xcText = () => { const l = filesOf("notice"); return l.length ? String(l[l.length - 1].text || "") : ""; };
const xcAuto = (ck, lv) => (S.utAuto || []).some((a) => (a.f || []).some((x) => x.ck === ck && lv.includes(x.lv)));
function xChecks() {
  const o = [], add = (id, t, d, go, tab) => o.push({ g: "xc", id: "xc:" + id, t, d, go, tab }), R = S.ropa || [], n = R.length, q = asQ();
  const dq = (k) => ((S.dpq || {})[k] || {}).a, sv = (k) => (S.survey[k] || {}).r || "", no = (k, s) => dq(k) === "n" || /^no\b/i.test(sv(s));
  const nt = xcNotice(), has = (k) => nt.some((c) => c.k === k && c.st === "ok"), pt = xcText();
  const dpoI = M.rfi.findIndex((t) => /data protection officer|\bDPO\b/i.test(t)), dpoF = dpoI >= 0 && (S.rfi[dpoI] || {}).avail === "Yes";
  if (no("16.0", "PDP.1") && (has("dpo") || dpoF)) add("dpo", "Is a Data Protection Officer appointed?", `The questionnaire says no, but ${has("dpo") ? "the privacy policy names one" : "a document on the officer's duties was listed"}. Ask for the appointment letter and its date.`, "1.2");
  const ab = xcAuto("t2", ["warn", "bad"]) || locRows().some((r) => r.to && !(S.profile.juris || {})[r.to]), stated = R.filter((r) => !placeholder(r.transfer));
  if (ab && (q.xb === "n" || (stated.length && !R.some((r) => ropaInfo(r).transfer)))) add("xfer", "Does personal data leave the country?", `${q.xb === "n" ? "Step 1.1 says no" : "No RoPA activity says yes"}, but the data flows or the website recording point to a provider abroad. Ask each provider where it stores and opens the data.`, "1.1", "loc");
  if (xcAuto("c4", ["bad"]) && /cookie/i.test(pt) && /consent/i.test(pt)) add("cookie", "Do cookies wait for consent?", "The privacy policy speaks of consent for cookies, but the website check found analytics or advertising tools. Record a first visit and compare.", "1.5");
  (M.rfi || []).forEach((t, i) => { const r = S.rfi[i] || {}; if (r.avail === "No" && String(r.doc || "").trim()) add("rfi" + i, t, "Marked as not available, but a file name was given: " + String(r.doc).split(/\n|;/)[0].trim().slice(0, 90) + ".", "1.2"); });
  const late = survItems().filter((x) => /^(yes|in place|implemented)\b/i.test(sv(x.k)) && LATER.test((S.survey[x.k] || {}).e || "")); if (late.length) add("later", "Answers that say yes to something still to come", `${late.length} questionnaire answer${late.length > 1 ? "s say" : " says"} yes with a note that the work is not finished (${listed(late.map((x) => x.ref), 6)}). They are suggested as partial.`, "1.2");
  const sens = R.filter((r) => { const i = ropaInfo(r); return (i.sens || i.unscreened) && i.li && !i.consent; }); if (sens.length) add("lisens", "Legitimate interest used for sensitive data", `${sens.length} RoPA activit${sens.length > 1 ? "ies use" : "y uses"} legitimate interest and hold${sens.length > 1 ? "" : "s"} sensitive or special category data, for example "${String(sens[0].activity).slice(0, 80)}". Laws such as the PDPL (Art. 6) and the GDPR (Art. 9) need another ground for such data.`, "1.4");
  if (n >= 20) { const same = ropaVis().filter((c) => ["volume", ...SCR_KEYS].includes(c[0])).filter((c) => { const v = String(R[0][c[0]] || "").trim(); return !placeholder(v) && R.filter((r) => String(r[c[0]] || "").trim() === v).length >= n * 0.95; }); if (same.length) add("same", "The same answer on almost every RoPA row", `Nearly all of the ${n} activities give the same answer for: ${listed(same.map((c) => `${String(c[1]).toLowerCase()} (${String(R[0][c[0]]).trim()})`), 4)}. Confirm that each row was looked at.`, "1.4"); }
  return o;
}
