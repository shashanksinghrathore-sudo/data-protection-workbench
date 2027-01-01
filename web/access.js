/* Who sees and changes what. Shared by the browser and the server.
   The client version holds what the client gives and what has been released to it. The intellect& version holds the analysis.
   The server applies clientView to everything it sends to a client account and mergeClient to everything it receives from one. */
globalThis.DPW_ACCESS = (() => {
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}), arr = (v) => (Array.isArray(v) ? v : []);
  // What a client account writes. Everything else in the assessment is intellect&'s.
  const WRITE = ["profile", "dpq", "rfi", "survey", "ropa", "rt", "collect", "qaA", "cdocs", "visited", "applinks", "logs", "sysA", "qbaseC"];
  const copy = (v) => JSON.parse(JSON.stringify(v));
  // Key order must not matter: the database reorders the keys of stored objects.
  const canon = (v) => (Array.isArray(v) ? "[" + v.map(canon).join(",") + "]" : v && typeof v === "object" ? "{" + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}" : JSON.stringify(v ?? null));
  // A quick fingerprint that shows whether a document changed. The server also stores a SHA-256.
  const mark = (v) => { const s = canon(v); let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  const approved = (w) => !!w && obj(w.legal).dec === "ok" && !!w.legal.h && w.legal.h === mark(w.doc);
  const released = (w) => approved(w) && !!obj(w.rel).at;
  const stage = (w) => (released(w) ? "released" : approved(w) ? "approved" : obj(w.legal).dec === "back" ? "back" : w.asked ? "legal" : w.self ? "self" : "draft");

  function clientView(s) {
    s = obj(s); const o = {};
    for (const k of [...WRITE, "v", "example", "basis"]) if (s[k] !== undefined) o[k] = copy(s[k]);
    o.files = copy(arr(s.files).filter((f) => obj(f).own !== "staff"));
    o.qa = copy(arr(s.qa).filter((q) => obj(q).sent)).map((q) => ({ id: q.id, q: q.q, kind: q.kind, due: q.due, sent: q.sent, ok: !!q.ok, back: q.back || "" }));
    o.sysReq = {}; for (const [k, r] of Object.entries(obj(s.sysReq))) { const d = obj(obj(r).dec); o.sysReq[k] = { scr: r.scr, t: r.t, test: r.test, ask: r.ask || "", at: r.at, ...(d.at ? { dec: { ok: !!d.ok, at: d.at, note: d.note || "" } } : {}) }; }
    { const c = obj(s.qcfg); if (s.qcfg) o.qcfg = copy({ full: !!c.full, off: obj(c.off), t: obj(c.t), p: obj(c.p), add: arr(c.add).filter((x) => obj(x).t).map((x) => ({ id: x.id, n: x.n, t: x.t, why: x.why || "", p: x.p, ...(x.sc ? { sc: 1 } : {}) })) }); }
    if (s.regOk) o.regOk = { by: s.regOk.by, at: s.regOk.at, sig: s.regOk.sig };
    o.wp = arr(s.wp).filter(released).map((w) => ({ id: w.id, kind: w.kind, tpl: w.tpl, title: w.title, doc: copy(w.doc), legal: { dec: "ok", h: w.legal.h, at: w.legal.at }, rel: { at: w.rel.at, by: w.rel.by, note: w.rel.note || "" } }));
    return o;
  }
  /* Takes a client's save and returns the full state to store. prev is what is stored now. */
  function mergeClient(next, prev) {
    next = obj(next); prev = obj(prev); const o = { ...prev };
    for (const k of WRITE) if (next[k] !== undefined) o[k] = next[k];
    o.profile = { ...obj(next.profile || prev.profile), fw: obj(prev.profile).fw || { obs: true, dm: false, int: false } };
    o.files = next.files === undefined ? arr(prev.files) : [...arr(prev.files).filter((f) => obj(f).own === "staff"), ...arr(next.files).filter((f) => f && typeof f === "object").slice(0, 200).map((f) => ({ ...f, own: "client" }))];
    o.v = prev.v || next.v; o.example = false;
    const wasReleased = new Set(arr(prev.wp).filter(released).map((w) => w.id)), cd = {};
    for (const [k, v] of Object.entries(obj(o.cdocs))) if (wasReleased.has(k)) cd[k] = v;
    o.cdocs = cd;
    const sa = {}; for (const [k, v] of Object.entries(obj(o.sysA))) if (Object.hasOwn(obj(prev.sysReq), k)) sa[k] = obj(v);
    o.sysA = sa;
    return o;
  }
  /* Work products. Only an approver can record a legal approval, and only an approved, unchanged document can be released.
     who: { name, canApprove, today, sha(text) }. Returns the sealed list and what was newly approved or released. */
  function sealWork(next, prev, who) {
    const old = new Map(arr(prev).map((w) => [w.id, w])), log = [];
    const list = arr(next).filter((w) => w && typeof w === "object" && typeof w.id === "string").slice(0, 400).map((w0) => {
      const w = { ...w0 }, p = old.get(w.id), h = mark(w.doc), had = p && approved(p) && p.legal.h === h;
      const lg = obj(w.legal);
      if (lg.dec === "ok") {
        if (had) w.legal = p.legal;
        else if (who.canApprove && lg.key && lg.key !== obj(obj(p).legal).key) { w.legal = { dec: "ok", key: String(lg.key).slice(0, 40), qual: String(lg.qual || "").slice(0, 200), note: String(lg.note || "").slice(0, 2000), by: who.name, at: who.today, h, sha: who.sha(canon(w.doc)) }; log.push(["work_approved", w.id]); }
        else delete w.legal;
      } else if (lg.dec === "back") w.legal = p && obj(p.legal).key === lg.key ? p.legal : { dec: "back", key: String(lg.key || "").slice(0, 40), qual: String(lg.qual || "").slice(0, 200), note: String(lg.note || "").slice(0, 2000), by: who.name, at: who.today };
      if (!approved(w)) delete w.rel;
      else if (w.rel) { if (p && released(p) && p.legal.h === h) w.rel = p.rel; else { w.rel = { by: who.name, at: who.today, note: String(obj(w.rel).note || "").slice(0, 1000) }; log.push(["work_released", w.id]); } }
      return w;
    });
    return { list, log };
  }
  return { WRITE, clientView, mergeClient, sealWork, approved, released, stage, mark, canon };
})();
