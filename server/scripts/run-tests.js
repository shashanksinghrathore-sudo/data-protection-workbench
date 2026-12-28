// Runs the test files at the same time, each against its own throwaway database next to TEST_DATABASE_URL.
import { spawn } from "node:child_process";
import fs from "node:fs";
import pg from "pg";

const url = process.env.TEST_DATABASE_URL;
if (!url) { console.error("Set TEST_DATABASE_URL to a disposable PostgreSQL database"); process.exit(1); }
const files = fs.readdirSync("test").filter((f) => f.endsWith(".test.js"));
const admin = new pg.Client({ connectionString: url });
await admin.connect();
const dbFor = (f) => `${new URL(url).pathname.slice(1)}_${f.replace(/\W/g, "_")}`;
const drop = (f) => admin.query(`DROP DATABASE IF EXISTS "${dbFor(f)}" WITH (FORCE)`);
for (const f of files) { await drop(f); await admin.query(`CREATE DATABASE "${dbFor(f)}"`); }
const run = async (f) => {
  const u = new URL(url), db = dbFor(f);
  u.pathname = "/" + db;
  let out = "";
  const code = await new Promise((r) => {
    const p = spawn(process.execPath, ["--test", "--test-force-exit", "--test-reporter=spec", "test/" + f], { env: { ...process.env, TEST_DATABASE_URL: u.toString(), DATABASE_URL: u.toString() } });
    const t = setTimeout(() => { out += "\nTIMED OUT\n"; p.kill("SIGKILL"); }, 120000);
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d)); p.on("close", (c) => { clearTimeout(t); r(c); });
  });
  const n = (k) => Number((out.match(new RegExp(`ℹ ${k} (\\d+)`)) || [])[1] || 0);
  console.log(`${code === 0 ? "ok  " : "FAIL"} ${f}: ${n("pass")} passed, ${n("fail")} failed`);
  if (code !== 0) console.log(out);
  return { code, pass: n("pass"), fail: n("fail") };
};
const res = [];
for (const f of files) res.push(run(f));
const all = await Promise.all(res);
for (const f of files) await drop(f);
await admin.end();
console.log(`Total: ${all.reduce((s, r) => s + r.pass, 0)} passed, ${all.reduce((s, r) => s + r.fail, 0)} failed`);
process.exit(all.every((r) => r.code === 0) ? 0 : 1);
