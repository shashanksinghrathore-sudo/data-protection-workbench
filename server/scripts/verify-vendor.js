// Checks the third-party files in web/vendor against web/vendor/manifest.json, and that the
// workbench loads nothing from other origins. Exits non-zero on any problem.
// Usage: npm run verify-vendor   (from server/)
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "web");
const VENDOR = path.join(WEB, "vendor");
const sri = (buf) => "sha384-" + crypto.createHash("sha384").update(buf).digest("base64");

export function verifyVendor() {
  const problems = [];
  const manifest = JSON.parse(fs.readFileSync(path.join(VENDOR, "manifest.json"), "utf8"));

  // 1. Every listed file exists and matches its hash; licences are present.
  for (const [file, info] of Object.entries(manifest.files)) {
    const p = path.join(VENDOR, file);
    if (!fs.existsSync(p)) { problems.push(`missing: vendor/${file}`); continue; }
    if (sri(fs.readFileSync(p)) !== info.sha384) problems.push(`hash mismatch: vendor/${file}`);
    if (!manifest.packages[info.package]) problems.push(`vendor/${file} names unknown package ${info.package}`);
  }
  for (const [name, pkg] of Object.entries(manifest.packages))
    if (!fs.existsSync(path.join(VENDOR, pkg.licenseFile))) problems.push(`missing licence for ${name}: vendor/${pkg.licenseFile}`);

  // 2. Nothing unlisted sits in the folder.
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
  for (const p of walk(VENDOR)) {
    const rel = path.relative(VENDOR, p).split(path.sep).join("/");
    if (rel === "manifest.json" || rel === "README.md" || rel.startsWith("licenses/")) continue;
    if (!manifest.files[rel]) problems.push(`not in manifest: vendor/${rel}`);
  }

  // 3. The integrity values in app.js match the manifest.
  const app = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
  const m = app.match(/const SRI=(\{[^}]*\});/);
  if (!m) problems.push("app.js has no SRI table");
  else {
    const table = JSON.parse(m[1]);
    for (const [url, hash] of Object.entries(table)) {
      const f = manifest.files[url.replace(/^\/vendor\//, "")];
      if (!f) problems.push(`app.js SRI names an unlisted file: ${url}`);
      else if (f.sha384 !== hash) problems.push(`app.js SRI is out of date for ${url}`);
    }
    for (const lib of app.matchAll(/"(\/vendor\/[^"]+\.m?js)"/g)) if (!table[lib[1]]) problems.push(`app.js loads ${lib[1]} without an SRI value`);
  }

  // 4. No page or script pulls code, styles or fonts from another origin.
  for (const f of fs.readdirSync(WEB).filter((n) => /\.(html|js|css)$/.test(n))) {
    const text = fs.readFileSync(path.join(WEB, f), "utf8");
    const ext = [...text.matchAll(/<script[^>]+src="(https?:[^"]+)"|<link[^>]+href="(https?:[^"]+)"|@import\s+url\(["']?(https?:[^)"']+)|loadScript\(["'](https?:[^"']+)|url\(["']?(https?:[^)"']+)/g)];
    for (const e of ext) problems.push(`${f} loads ${e.slice(1).find(Boolean)} from another origin`);
    if (/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com|unpkg\.com/.test(text)) problems.push(`${f} still refers to a CDN`);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = verifyVendor();
  if (problems.length) { console.error(problems.map((p) => "✗ " + p).join("\n")); process.exit(1); }
  console.log("✓ web/vendor matches its manifest; no third-party origins.");
}
