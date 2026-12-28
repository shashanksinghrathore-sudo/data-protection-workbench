// Builds web/i18n-ar.json: our interface translations (tools/i18n-ar.txt) plus the Atlas's own Arabic for
// jurisdiction and instrument names and summaries. Usage: node tools/build-i18n.mjs [path to the Atlas ar.js]
// Without the Atlas file, the Atlas part of the current web/i18n-ar.json is kept.
import fs from "node:fs";
import vm from "node:vm";

const root = new URL("..", import.meta.url).pathname, out = root + "web/i18n-ar.json";
const s = {}, dup = [];
for (const l of fs.readFileSync(root + "tools/i18n-ar.txt", "utf8").split("\n").filter(Boolean)) {
  const i = l.indexOf("|"), k = l.slice(0, i);
  if (i < 1 || !/[\u0600-\u06ff]/.test(l.slice(i))) throw new Error("Bad line: " + l);
  if (s[k]) dup.push(k); s[k] = l.slice(i + 1);
}
if (dup.length) console.log("duplicates:", dup.join("; "));
const A = JSON.parse(fs.readFileSync(root + "web/regs.json", "utf8"));
let atlas = {};
if (process.argv[2]) {
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(process.argv[2], "utf8"), box, { timeout: 5000 });
  const D = box.window.AR_DATA, put = (k, v) => { if (typeof v === "string" && v && !s[k]) atlas[k] = v; };
  for (const r of A.R) { put(r[5], D.c[r[5]]); put(r[6], D.c[r[6]]); }
  for (const j in A.C) { const n = Array.isArray(A.C[j]) ? A.C[j][0] : A.C[j]; put(n, D.cn[j] || D.cn[n]); }
  for (const v of Object.values(A.SECTORS)) put(v, D.t[v]);
} else if (fs.existsSync(out)) atlas = JSON.parse(fs.readFileSync(out, "utf8")).atlas;
fs.writeFileSync(out, JSON.stringify({ note: "Interface wording is machine-drafted and needs review by a legal translator. Law names and summaries come from the Digital Regulation Atlas.", s, atlas }));
console.log(Object.keys(s).length, "interface strings,", Object.keys(atlas).length, "Atlas strings");
