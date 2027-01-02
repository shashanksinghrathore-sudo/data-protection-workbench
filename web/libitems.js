/* The library entries a qualified reviewer approves one by one: law citations, article-level obligations,
   sector requirements and AI requirements. Shared by the browser and the server (which hashes the text, so
   an approval lapses when the wording changes). */
globalThis.DPW_LIB = {
  items(M, L, AL) {
    const out = [];
    M.areas.forEach((a) => Object.entries(a.cite || {}).forEach(([law, cite]) => out.push({ key: `CITE|${a.n}|${law}`, group: law, kind: "Citation", ref: cite, text: `Area ${a.n} ${a.area}: ${cite}` })));
    L.obligations.forEach((o) => { const i = L.instruments.find((x) => x.id === o.inst); out.push({ key: `OBL|${o.id}`, group: i ? i.j : "SA", kind: "Obligation", ref: `${i ? i.name : o.inst}, ${o.art}`, text: String(o.req) }); });
    AL.sets.forEach((s) => s.reqs.forEach((r) => out.push({ key: `REQ|${s.id}|${r[0]}`, group: s.key.split("|")[0], kind: "Sector requirement", ref: `${s.src} ${r[0]}`, text: `${r[1]}: ${r[2]}` })));
    (AL.articles || []).forEach((s) => s.arts.forEach((r) => out.push({ key: `ART|${s.id}|${r[0]}`, group: s.j, kind: "Article", ref: `${s.short} ${r[0]}`, text: `${r[1]}: ${r[2]}` })));
    AL.ai.reqs.forEach((r) => out.push({ key: `AI|${r[0]}`, group: "INT", kind: "AI requirement", ref: Object.values(r[4]).join("; "), text: `${r[1]}: ${r[2]}` }));
    return out;
  },
  // Jurisdictions whose law is in scope: EU members, Norway, Iceland and Liechtenstein (EEA) bring in EU law.
  scope(profile, euMembers) {
    const J = Object.keys((profile || {}).juris || {});
    if (!J.includes("EU") && J.some((j) => ["NO", "IS", "LI"].includes(j) || euMembers.includes(j))) J.push("EU");
    if (((profile || {}).fw || {}).int && !J.includes("INT")) J.push("INT");
    return J;
  },
  // Atlas changes since the version this assessment was last reviewed against, for its jurisdictions and sector.
  changes(state, A, log, AL) {
    const p = state.profile || {}, basis = state.basis || {}, sec = [p.sector || "ALL", ...(Array.isArray(p.also) ? p.also : [])];
    const J = this.scope(p, AL.euMembers), rows = new Map(A.R.map((r) => [r[0] + "|" + r[5], r]));
    const ai = (p.flags || {}).ai || ((state.ai || {}).systems || []).length > 0 || (state.ropa || []).some((r) => /\bAI\b|artificial|machine learning|automated/i.test([r.activity, r.purpose].join(" ")));
    const fallback = Object.values(basis).sort()[0] || (Object.keys(basis).length ? A.iso : "2026-11-28");
    return J.flatMap((j) => log.filter((v) => v.to > (basis[j] || fallback)).flatMap((v) => v.items.filter((i) => i.j === j).map((i) => {
      const r = rows.get(j + "|" + i.name) || null, s = r ? r[9] : i.sector;
      if (s && s !== "ALL" && !sec.includes(s)) return null;
      if (i.p === "A" && !ai) return null;
      return { ...i, to: v.to, row: r };
    }).filter(Boolean)));
  },
};
