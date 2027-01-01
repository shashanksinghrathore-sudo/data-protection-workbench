// Builds the single-page prototype (prototype/index.html, the version on claude.ai) from the hosted app's own
// files, so both run the same code. Only the library locations and the storage wording differ.
// Usage: node tools/build-prototype.mjs
import fs from "node:fs";
const read = (f) => fs.readFileSync("web/" + f, "utf8");
const SCRIPTS = ["libitems.js", "prompts.js", "modules.js", "registrations.js", "templates.js", "toolkit.js", "project.js", "access.js", "intake.js", "location.js", "apptest.js", "quest.js", "crosscheck.js", "assess.js", "deliver.js", "i18n.js", "app.js"].filter((f) => fs.existsSync("web/" + f));
const DATA = ["regs.json", "obligations.json", "methodology.json", "alignment.json", "changes.json", "i18n-ar.json"].filter((f) => fs.existsSync("web/" + f));
const LIBS = `const libs={};function loadScript(u,mod){return libs[u]||(libs[u]=new Promise((res,rej)=>{const s=document.createElement("script");if(mod)s.type="module";if(SRI[u]){s.integrity=SRI[u];s.crossOrigin="anonymous"}s.src=u;s.onload=res;s.onerror=()=>{delete libs[u];rej(new Error("load"))};document.head.appendChild(s)}))}
const SRI={"https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js":"sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3","https://cdn.jsdelivr.net/npm/jspdf-autotable@5.0.9/dist/jspdf.plugin.autotable.min.js":"sha384-A77YsHWitrPuAj8E0AuB033EXzymUxIajnWKPzrrzqFoYYSCEpFennDUjMG2R1L3","vendor/xlsx-0.20.3.full.min.escaped.js":"sha384-aAP/ckidyKF1aPQqQgX0vGhdMDF8Uzme+1BmrlPqwbzwGZZJGDCs6ZKAcF0ypSJK","https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs":"sha384-8Nzt4NtLKsO5Ksqwrdc+JzLh0297H8590bi0lcBPKcMRxReio/DNZsRsiBMZydqe","https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.worker.min.mjs":"sha384-h2OX4gf3I6e1sZFfB/7wpAKzqaygzUba1e7GWT5x1gZqWrNDRIrSERQHlEFPSfu+"};
const LIB={docx:"https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js",xlsx:"vendor/xlsx-0.20.3.full.min.escaped.js",jspdf:"https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js",at:"https://cdn.jsdelivr.net/npm/jspdf-autotable@5.0.9/dist/jspdf.plugin.autotable.min.js",zip:"https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"};`;
const swap = (s, re, to, what) => { if (!re.test(s)) throw new Error("build-prototype: not found: " + what); return s.replace(re, () => to); };
let js = SCRIPTS.map((f) => read(f)).join("\n");
js = swap(js, /const libs=\{\};function loadScript[\s\S]*?\nconst SRI=\{.*\};/, LIBS, "library loader");
js = swap(js, /const LIBPDF="\/vendor[^\n]*/, 'const LIBPDF="https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs",LIBPDFW="https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.worker.min.mjs";', "PDF reader");
if (/<\/script/i.test(js)) throw new Error("build-prototype: a script contains a closing script tag");
let html = read("index.html");
html = swap(html, /<link rel="stylesheet" href="\/vendor\/fonts\.css">/, '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap">', "font link");
html = swap(html, /Assessments and evidence are stored on this deployment's in-country server\./, "Client data stays in this browser.", "storage wording");
html = swap(html, /<script src="evidence\.js">[\s\S]*<script src="app\.js"><\/script>/, "<script>\n" + js + "</script>", "script tags");
fs.writeFileSync("prototype/index.html", html);
DATA.forEach((f) => fs.copyFileSync("web/" + f, "prototype/" + f));
// The client version: the same code, limited to the client's own steps, starting empty.
let ch = swap(html, /<script>\n/, '<script>\nwindow.DPW_CLIENT=true;\n', "script start");
ch = swap(ch, /<h1>Data Protection Workbench<\/h1>/, "<h1>Data Protection Workbench: client version</h1>", "title");
ch = swap(ch, /Describe the organisation, confirm the regulations that apply, find the gaps, and prepare the policies, assessments and contracts that close them\./, "Describe your organisation, answer the questionnaire, upload your documents and complete your record of processing. intellect& does the analysis and sends you the approved documents.", "client intro");
fs.mkdirSync("prototype/client", { recursive: true });
fs.writeFileSync("prototype/client/index.html", ch);
DATA.forEach((f) => fs.copyFileSync("web/" + f, "prototype/client/" + f));
fs.readdirSync("prototype/vendor").forEach((f) => { fs.mkdirSync("prototype/client/vendor", { recursive: true }); fs.copyFileSync("prototype/vendor/" + f, "prototype/client/vendor/" + f); });
console.log("prototype built:", SCRIPTS.join(", "), "+", DATA.join(", "), Math.round(html.length / 1024) + " KB");
