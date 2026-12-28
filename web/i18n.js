/* Arabic interface. English stays the source: text on the page is translated after it is drawn, so the assessment
   data, the exports that come back in (questionnaire and RoPA workbooks) and the codes are the same in both languages.
   Wording without a translation stays in English. */
(function () {
  "use strict";
  const KEY = "dpw.lang", L = (globalThis.DPW_LANG = { lang: "en", D: null });
  const orig = new WeakMap(); // text node -> {en, ar}
  const pats = [
    [/^(\d+) of (\d+)$/, "$1 من $2"], [/^(\d+) of (\d+) answered$/, "أُجيب عن $1 من $2"], [/^(\d+) of (\d+) transfers$/, "$1 من $2 عمليات نقل"],
    [/^(\d+) selected$/, "$1 محدد"], [/^(\d+) compliant$/, "$1 ممتثل"], [/^(\d+) claimed$/, "$1 مُعلن"], [/^(\d+) partial$/, "$1 جزئي"], [/^(\d+) non-compliant$/, "$1 غير ممتثل"],
    [/^(\d+) (?:gaps?)$/, "$1 فجوة"], [/^(\d+) recommendations?$/, "$1 توصية"], [/^(\d+) initiatives?$/, "$1 مبادرة"], [/^(\d+) applicable instruments$/, "$1 أداة تنظيمية منطبقة"],
    [/^(\d+) activities$/, "$1 نشاط"], [/^(\d+) months?$/, "$1 شهر"], [/^(\d+) requirements?$/, "$1 متطلب"], [/^Area (\d+)$/, "المجال $1"], [/^Month (\d+)$/, "الشهر $1"],
    [/^The entity is established in (.+)\.$/, (m, a) => "الجهة مؤسَّسة في " + tr(a) + "."], [/^Sector rule for (.+)\.$/, (m, a) => "قاعدة قطاعية لقطاع " + tr(a.replace(/^./, (c) => c.toUpperCase())) + "."],
    [/^Across (.+)$/, (m, a) => "في " + tr(a)], [/^Phase (\d)$/, "المرحلة $1"], [/^Step (\d\.\d)$/, "الخطوة $1"],
  ];
  const has = (t) => (L.D ? (Object.hasOwn(L.D.s, t) ? L.D.s[t] : Object.hasOwn(L.D.atlas, t) ? L.D.atlas[t] : null) : null);
  function tr(t, depth) {
    if (L.lang !== "ar" || typeof t !== "string") return t;
    const k = t.replace(/\s+/g, " ").trim(); if (!/[A-Za-z]{2}/.test(k)) return t;
    const hit = has(k); if (hit) return hit;
    // A sentence shortened for a list: translate the whole sentence, then shorten that.
    if (k.length > 40 && k.endsWith("…")) { const full = Object.keys(L.D.s).find((x) => x.startsWith(k.slice(0, -1).trimEnd())); if (full) { const a = L.D.s[full]; return a.length > k.length ? a.slice(0, k.length - 1).trimEnd() + "…" : a; } }
    for (const [re, to] of pats) if (re.test(k)) return k.replace(re, to);
    if ((depth || 0) > 4) return t;
    const go = (x) => tr(x, (depth || 0) + 1);
    let m;
    if ((m = k.match(/^(.+?) ([★◐○–])(?: · (.+))?$/)) && go(m[1]) !== m[1]) return go(m[1]) + " " + m[2] + (m[3] ? " · " + go(m[3]) : "");
    if ((m = k.match(/^← ?(.*\S)$/)) && go(m[1]) !== m[1]) return "→ " + go(m[1]);
    if ((m = k.match(/^(.*\S) ?→$/)) && go(m[1]) !== m[1]) return go(m[1]) + " ←";
    if ((m = k.match(/^([•*]|[A-Z]?\d+(?:\.\d+)*\.?|[A-D]\.|D[123]:) (.+)$/)) && go(m[2]) !== m[2]) return m[1] + " " + go(m[2]);
    if ((m = k.match(/^([^:]{2,60}): ?(.*)$/)) && go(m[1]) !== m[1]) return go(m[1]) + ":" + (m[2] ? " " + go(m[2]) : "");
    if ((m = k.match(/^(.+) \(([^()]+)\)$/)) && go(m[1]) !== m[1]) return go(m[1]) + " (" + go(m[2]) + ")";
    for (const sep of [" · ", ", "]) if (k.includes(sep)) {
      const p = k.split(sep), q = p.map(go);
      // A comma list is translated only when every part is known, so sentences are never half translated.
      if (sep === " · " ? q.some((x, i) => x !== p[i]) : q.every((x, i) => x !== p[i])) return q.join(sep === ", " ? "، " : sep);
    }
    return t;
  }
  L.tr = tr;
  const SKIP = "script,style,textarea,[contenteditable],[data-notr],code,pre";
  function node(n) {
    const o = orig.get(n);
    if (o && n.nodeValue === (L.lang === "ar" ? o.ar : o.en)) return;
    const en = o && (n.nodeValue === o.ar) ? o.en : n.nodeValue;
    if (L.lang !== "ar") { if (o && n.nodeValue === o.ar) n.nodeValue = o.en; return; }
    const p = n.parentElement; if (!p || p.closest(SKIP)) return;
    const a = tr(en); if (a === en) return;
    // An option without a value attribute uses its text as its value: pin the English value first.
    if (p.tagName === "OPTION" && !p.hasAttribute("value")) p.setAttribute("value", en.trim());
    const ar = (/^\s/.test(en) ? " " : "") + a + (/\s$/.test(en) ? " " : "");
    orig.set(n, { en, ar }); n.nodeValue = ar;
  }
  function walk(root) {
    if (root.nodeType === 3) return node(root);
    if (root.nodeType !== 1) return;
    const w = document.createTreeWalker(root, 4); while (w.nextNode()) node(w.currentNode);
    for (const at of ["placeholder", "title", "aria-label"]) for (const e of [root, ...root.querySelectorAll("[" + at + "]")]) {
      if (!e.hasAttribute(at)) continue;
      const k = "data-en-" + at, en = e.getAttribute(k) ?? e.getAttribute(at);
      if (L.lang === "ar") { const a = tr(en); if (a !== en) { e.setAttribute(k, en); e.setAttribute(at, a); } }
      else if (e.hasAttribute(k)) { e.setAttribute(at, en); e.removeAttribute(k); }
    }
  }
  const mo = new MutationObserver((ms) => { if (L.lang !== "ar") return; for (const m of ms) if (m.type === "characterData") node(m.target); else m.addedNodes.forEach(walk); });
  async function set(lang, quiet) {
    if (lang === "ar" && !L.D) {
      try { const r = await fetch("i18n-ar.json"); if (!r.ok) throw 0; L.D = await r.json(); }
      catch (_) { if (!quiet && globalThis.toast) toast("The Arabic wording did not load. Try again."); return; }
    }
    L.lang = lang; try { localStorage.setItem(KEY, lang); } catch (_) { /* private window */ }
    document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    mo.disconnect(); walk(document.body);
    if (lang === "ar") mo.observe(document.body, { childList: true, characterData: true, subtree: true });
    const b = document.getElementById("b-lang"); if (b) { b.textContent = lang === "ar" ? "English" : "العربية"; b.lang = lang === "ar" ? "en" : "ar"; }
    const n = document.getElementById("ar-note"); if (n) n.hidden = lang !== "ar";
  }
  L.set = set;
  // Arabic copy of a report (Word) or of workbook sheets.
  const deep = (x) => (typeof x === "string" ? tr(x) : Array.isArray(x) ? x.map(deep) : x);
  L.doc = (d) => (L.lang !== "ar" || !d ? d : { ...d, title: tr(d.title), sub: tr(d.sub), meta: deep(d.meta), rtl: true, blocks: d.blocks.map((b) => ({ ...b, h: deep(b.h), p: deep(b.p), list: deep(b.list), kv: deep(b.kv), table: b.table && { head: deep(b.table.head), rows: deep(b.table.rows) } })) });
  L.sheets = (s) => (L.lang !== "ar" ? s : s.map(deep));
  document.addEventListener("click", (e) => { if (e.target.id === "b-lang") set(L.lang === "ar" ? "en" : "ar"); });
  let want = "en"; try { want = localStorage.getItem(KEY) || "en"; } catch (_) { /* private window */ }
  if (want === "ar") set("ar", true); else if (!document.documentElement.lang) document.documentElement.lang = "en";
})();
