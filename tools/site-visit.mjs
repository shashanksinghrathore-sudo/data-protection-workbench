// Visits public pages like a new customer, in a fresh browser, and saves what a person would see and what the page loads.
// Use it only with the owner's agreement (step 1.1). It opens the home page, touches nothing, then opens the privacy, sign-up, cookie and
// account deletion pages it links to. It sends no form and signs in nowhere. Upload the files it makes in step 2.1.
//   node tools/site-visit.mjs https://example.com out-folder
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const [, , arg, out = "site-visit"] = process.argv; let start; try { start = new URL(arg); if (!/^https?:$/.test(start.protocol)) throw 0; } catch { console.error("Give a complete web address: node tools/site-visit.mjs https://example.com out-folder"); process.exit(2); }
let pw; for (const at of [import.meta.url, path.join(process.execPath, "../../lib/node_modules/")]) try { pw = createRequire(at)("playwright"); break; } catch { /* next place */ }
if (!pw) { console.error("Playwright is not installed: npm install playwright"); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy, b = await pw.chromium.launch(proxy ? { proxy: { server: proxy } } : {});
let p; const host = start.hostname.replace(/^www\./, ""), har = path.join(out, `${host}-first-visit.har`), ctx = await b.newContext({ recordHar: { path: har, content: "omit" } }), done = [];
// robots.txt: a page the owner closes to every robot is skipped.
let rules = [];
function robots(text) { const out = []; let on = false, heads = false; for (const l of text.split(/\r?\n/)) { const m = /^\s*(user-agent|disallow|allow)\s*:\s*([^\s#]*)/i.exec(l); if (!m) continue; const k = m[1].toLowerCase(); if (k === "user-agent") { on = (heads && on) || m[2] === "*"; heads = true; } else { heads = false; if (on && m[2]) out.push([k === "allow", m[2]]); } } return out; }
try { const r = await ctx.request.get(new URL("/robots.txt", start).href, { timeout: 15000 }); if (r.ok() && !/html/i.test(r.headers()["content-type"] || "")) rules = robots(await r.text()); } catch { /* none */ }
// The longest rule that fits decides; "allow" wins a tie.
const closed = (u) => { const x = new URL(u), at = x.pathname + x.search, hit = rules.filter(([, r]) => { const end = r.endsWith("$"), b = (end ? r.slice(0, -1) : r).split("*").map((t) => t.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*"); return new RegExp("^" + b + (end ? "$" : "")).test(at); }).sort((a, b) => b[1].length - a[1].length || b[0] - a[0])[0]; return !!hit && !hit[0]; };
async function visit(name, url) { if (closed(url)) { console.log(`${name}: closed by robots.txt`); return false; } try { const r = await p.goto(url, { waitUntil: "load", timeout: 30000 }); await p.waitForTimeout(4000); if (r && r.status() >= 400) { console.log(`${name}: status ${r.status()}`); return false; } fs.writeFileSync(path.join(out, `${host}-${name}.html`), await p.content()); await p.screenshot({ path: path.join(out, `${host}-${name}.png`) }); done.push(name); return true; } catch (e) { console.log(`${name}: ${String(e.message).split("\n")[0]}`); return false; } }
p = await ctx.newPage(); const ok = await visit("home", start.href);
if (ok) { const own = (h) => { const x = h.replace(/^www\./, ""); return x === host || x.endsWith("." + host) || host.endsWith("." + x); }, L = (await p.$$eval("a[href]", (a) => a.map((x) => [x.href, x.textContent]))).filter(([u]) => /^https?:/.test(u) && own(new URL(u).hostname)), seen = new Set([start.href]);
  await ctx.close(); // ends the recording: it holds the first visit only
  p = await (await b.newContext()).newPage();
  for (const [n, r] of [["privacy", /privacy|datenschutz|confidentialit|privacidad|الخصوصية/i], ["sign-up", /sign[-_ ]?up|register|create[-_ ]?(an[-_ ]?)?account|التسجيل|إنشاء حساب/i], ["cookies", /cookie|ملفات تعريف/i], ["delete-account", /delete[-_ ]?(my[-_ ]?|your[-_ ]?)?(account|data)|حذف (الحساب|البيانات)/i]]) { const x = L.find(([u, t]) => r.test(new URL(u).pathname + " " + t) && !seen.has(u) && !/\.(pdf|zip)$/i.test(u)); if (x) { seen.add(x[0]); await visit(n, x[0]); } } }
await b.close(); console.log(`Saved in ${out}: ${done.join(", ") || "nothing"}`); process.exit(ok ? 0 : 1);
