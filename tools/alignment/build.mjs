// Builds web/alignment.json: node tools/alignment/build.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sets } from "./sets.mjs"; import { selfAssess } from "./selfassess.mjs"; import { ai } from "./ai.mjs"; import { articles as saArticles } from "./articles.mjs"; import { eu } from "./articles-eu.mjs";
const articles = [...saArticles, ...eu];
import * as pr from "./profiles.mjs";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const M = JSON.parse(fs.readFileSync(root + "/web/methodology.json")), A = JSON.parse(fs.readFileSync(root + "/web/regs.json")), L = JSON.parse(fs.readFileSync(root + "/web/obligations.json"));
const inits = new Set(M.initiatives.map((i) => i[0])), areas = new Map(M.areas.map((a) => [a.n, a])), errs = [];
const keys = new Set([...A.R.map((r) => r[0] + "|" + r[5]), ...L.instruments.map((i) => i.j + "|" + i.name)]);
for (const s of sets) { if (!keys.has(s.key)) errs.push("unknown instrument " + s.key);
  const seen = new Set(); for (const r of s.reqs) { if (seen.has(r[0])) errs.push("duplicate " + s.id + " " + r[0]); seen.add(r[0]); if (!inits.has(r[4])) errs.push("initiative " + r[4]); r[3].forEach((n) => areas.has(n) || errs.push("area " + n)); } }
for (const s of articles) { const seen = new Set(); for (const r of s.arts) { if (seen.has(r[0])) errs.push("duplicate " + s.id + " " + r[0]); seen.add(r[0]); r[3].forEach((n) => areas.has(n) || errs.push(s.id + " area " + n)); } }
for (const s of selfAssess) for (const i of s.items) { i[2].forEach((n) => areas.has(n) || errs.push(s.id + " area " + n)); (i[4] || []).forEach((k) => { const [n, c] = k.split(".").map(Number); if (!areas.get(n)?.checks[c]) errs.push(s.id + " check " + k); }); }
for (const r of ai.reqs) if (!inits.has(r[5])) errs.push("ai initiative " + r[5]);
for (const j of [...Object.keys(pr.profiles), ...Object.keys(pr.clocks), ...Object.keys(pr.noLaw)]) if (!A.C[j]) errs.push("jurisdiction " + j);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
fs.writeFileSync(root + "/web/alignment.json", JSON.stringify({ version: "1.0", asOf: A.asOf, sets, articles, selfAssess, ai, ...pr }));
console.log("alignment.json: sets", sets.length, "requirements", sets.reduce((n, s) => n + s.reqs.length, 0), "self-assessments", selfAssess.length, "profiles", Object.keys(pr.profiles).length);
