// Builds web/regs.json from a dump of the Digital Regulation Atlas ({R:[{r:[...]}],C,...}) and
// records renames against the previous copy, so saved assessments keep their ratings and the
// change watch does not report a rename as a repeal.
// Usage: node tools/sync-atlas.mjs <dump.json> <previous-regs.json> <asOf text>
import fs from "node:fs";
import { addToLog, changeItems, iso, key } from "./change-log.mjs";
const [, , dumpF, prevF, asOf] = process.argv;
const d = JSON.parse(fs.readFileSync(dumpF)), prev = JSON.parse(fs.readFileSync(prevF));
const keep = ["D", "A", "C"];
// The Atlas tags the Saudi Implementing Regulation as health-only; it applies to every sector.
const SECTOR_FIX = { "SA|The Implementing Regulation of the Personal Data Protection Law": "ALL" };
const R = d.R.map((x) => x.r).filter((r) => keep.includes(r[1])).map((r) => { const k = r[0] + "|" + r[5]; return SECTOR_FIX[k] ? [...r.slice(0, 9), SECTOR_FIX[k]] : r; });
const now = new Set(R.map(key)), old = new Set(prev.R.map(key));
const words = (s) => new Set(String(s).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !["the", "and", "law", "for", "act", "data"].includes(w)));
const sim = (a, b) => { const A = words(a), B = words(b); let n = 0; A.forEach((w) => B.has(w) && n++); return n / Math.max(1, Math.min(A.size, B.size)); };
const renames = Object.assign({}, prev.renames || {});
const gone = prev.R.filter((r) => !now.has(key(r))), fresh = R.filter((r) => !old.has(key(r)));
const taken = new Set();
gone.forEach((o) => {
  let best = null, bs = 0;
  fresh.forEach((n) => {
    if (n[0] !== o[0] || n[1] !== o[1] || taken.has(key(n))) return;
    const s = (n[6] === o[6] ? 1.2 : 0) + (n[7] === o[7] && new URL(n[7]).pathname.length > 12 ? 0.5 : 0) + (n[4] === o[4] ? 0.2 : -0.6) + sim(n[5], o[5]) * 0.8 + sim(n[6], o[6]) * 0.3;
    if (s > bs) { bs = s; best = n; }
  });
  if (best && bs >= 1.15) { renames[key(o)] = key(best); taken.add(key(best)); }
});
const unmatched = gone.filter((r) => !renames[key(r)]).map(key);
const used = new Set(R.map((r) => r[0]));
const C = Object.fromEntries(Object.entries(d.C).filter(([k]) => used.has(k)));
const pick = (o, ks) => Object.fromEntries(ks.map((k) => [k, Array.isArray(o[k]) ? o[k][0] : o[k]]));
const out = { asOf, iso: iso(asOf), synced: asOf, source: prev.source, PILLARS: pick(d.PILLARS, keep), TYPES: d.TYPES, STATUS: d.STATUS, SECTORS: d.SECTORS, C, renames, R };
fs.writeFileSync("web/regs.json", JSON.stringify(out));
console.log("rows", R.length, "jurisdictions", Object.keys(C).length, "renamed", Object.keys(renames).length, "added", fresh.length - taken.size, "gone", unmatched.length); console.log(unmatched.join("\n"));

// Change log: what each sync added, renamed, changed or removed. The workbench compares it with the Atlas
// version an assessment was last reviewed against.
const items = changeItems(prev.R, R, renames, d.STATUS);
const logF = "web/changes.json";
const log = addToLog(fs.existsSync(logF) ? JSON.parse(fs.readFileSync(logF, "utf8")) : [], iso(prev.asOf), iso(asOf), items);
fs.writeFileSync(logF, JSON.stringify(log, null, 0).replace(/\},\{"j"/g, '},\n{"j"'));
console.log("change log:", items.length, "items");
