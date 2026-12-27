// Acceptance test of the release's new features, on a fresh deployment with two-step sign-in required for staff.
// Disposable test deployment only. Usage: node qa/uat/uat-new.js <out dir> <base url> <file with the temporary admin password>
const { chromium } = require('playwright'); const fs = require('fs'); const crypto = require('crypto');
const [, , OUT, B, PWF] = process.argv; const TEMP = fs.readFileSync(PWF, 'utf8').match(/: (\S+)\s*$/)[1];
const R = []; let cur;
const ok = (c, m) => { if (!c) throw new Error(m); }, note = (m) => cur.push(m);
async function T(id, name, fn) { cur = []; let r = 'PASS'; try { await fn(); } catch (e) { r = 'FAIL'; cur.push('Error: ' + String(e.message).split('\n')[0].slice(0, 220)); } R.push({ id, name, result: r, notes: cur }); console.log(r, id, name, cur.join(' | ').slice(0, 260)); }
function totp(key, t = Date.now()) { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of key.replace(/\s/g, '')) bits += A.indexOf(c).toString(2).padStart(5, '0'); const k = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2))); const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(Math.floor(t / 30000))); const h = crypto.createHmac('sha1', k).update(m).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); }
(async () => {
  const b = await chromium.launch(), errs = [], ext = [];
  const ctx = async (w = 1300) => { const c = await b.newContext({ viewport: { width: w, height: 900 }, acceptDownloads: true }); await c.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.hostname !== 'localhost') { ext.push(u.href); return r.abort(); } return r.continue(); }); return c; };
  const page = async (c, tag) => { const p = await c.newPage(); p.on('pageerror', (e) => errs.push(tag + ' ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/status of 4\d\d|ERR_FAILED/.test(m.text())) errs.push(tag + ' ' + m.text()); }); p.on('dialog', (d) => d.accept('Legal team')); return p; };
  const dl = async (p, sel) => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click(sel)]); const f = OUT + '/' + d.suggestedFilename(); await d.saveAs(f); return { name: d.suggestedFilename(), size: fs.statSync(f).size }; };
  const go = async (p, v) => { await p.evaluate((v) => go(v), v); await p.waitForTimeout(400); };
  const tmp = {};
  // A new account's whole journey: temporary password, own password, (two-step), terms, workbench.
  async function firstSignIn(p, email, temp, pw, staff) {
    await p.goto(B + '/login.html'); await p.fill('#email', email); await p.fill('#password', temp); await p.click('#f-login button');
    await p.waitForSelector('#f-change:not([hidden])'); await p.fill('#new1', pw); await p.fill('#new2', pw); await p.click('#f-change button');
    let codes = '';
    if (staff) {
      await p.waitForSelector('#f-mfa:not([hidden])'); await p.fill('#mfa-pw', pw); await p.click('#f-mfa1 button'); await p.waitForSelector('#f-mfa2:not([hidden])');
      ok(await p.locator('#qr svg').count() === 1, 'no QR code'); const key = await p.textContent('#mfa-key'); await p.fill('#mfa-code', totp(key)); await p.click('#f-mfa2 button');
      await p.waitForSelector('#mfa-done:not([hidden])'); codes = await p.textContent('#mfa-codes'); await p.click('#mfa-next'); tmp.key = key;
    }
    await p.waitForSelector('#f-terms:not([hidden])'); await p.check('#t-ok'); await p.click('#f-terms button'); await p.waitForURL((u) => u.pathname === '/'); await p.waitForTimeout(900);
    return codes.trim().split('\n');
  }
  const cA = await ctx(), admin = await page(cA, 'admin');
  await T('N1', 'A brand-new platform admin gets in: password, two-step set-up, terms, workbench', async () => { tmp.codes = await firstSignIn(admin, 'uat-admin@intellect.test', TEMP, 'New-admin-pass-2027', true); note(tmp.codes.length + ' recovery codes'); ok(tmp.codes.length >= 8, 'recovery codes missing'); });
  await T('N2', 'The next sign-in asks for a code; a wrong code is refused; a recovery code works once', async () => {
    const c = await ctx(), p = await page(c, 'mfa'); const start = async () => { await p.goto(B + '/login.html'); await p.fill('#email', 'uat-admin@intellect.test'); await p.fill('#password', 'New-admin-pass-2027'); await p.click('#f-login button'); await p.waitForSelector('#f-code:not([hidden])'); };
    await start(); await p.fill('#code', '000000'); await p.click('#f-code button'); await p.waitForTimeout(500); ok(await p.isVisible('#f-code'), 'wrong code accepted'); note((await p.textContent('#msg')).trim());
    await p.fill('#code', tmp.codes[0]); await p.click('#f-code button'); await p.waitForURL((u) => u.pathname === '/'); await cookieless(c); await start(); await p.fill('#code', tmp.codes[0]); await p.click('#f-code button'); await p.waitForTimeout(500); ok(await p.isVisible('#f-code'), 'recovery code worked twice'); await c.close(); });
  async function cookieless(c) { await c.clearCookies(); }
  const mk = async (email, name, role, org) => { await admin.selectOption('#u-role', role); await admin.fill('#u-email', email); await admin.fill('#u-name', name); if (org && await admin.isVisible('#u-org')) await admin.selectOption('#u-org', { label: org }); await admin.click('#f-user button'); await admin.waitForTimeout(600); return ((await admin.textContent('#user-msg')).match(/: (\S+)$/) || [])[1]; };
  const ORG = 'Dune Pay (UAT)';
  await T('N3', 'Admin sets up a client, a client admin and a consultant, and names the consultant a library reviewer', async () => {
    await admin.goto(B + '/admin.html'); await admin.waitForTimeout(600); await admin.fill('#org-name', ORG); await admin.click('#f-org button'); await admin.waitForTimeout(600);
    tmp.cons = await mk('counsel@intellect.test', 'Test Counsel', 'consultant'); tmp.cadm = await mk('dpo@dune.test', 'Dune DPO', 'client_admin', ORG); ok(tmp.cons && tmp.cadm, 'no temporary passwords');
    await admin.reload(); await admin.waitForTimeout(600); const row = admin.locator('tr', { hasText: 'counsel@intellect.test' }); await row.locator('[data-reviewer]').click(); await admin.waitForTimeout(600);
    ok(/Library reviewer/.test(await admin.locator('tr', { hasText: 'counsel@intellect.test' }).textContent()), 'reviewer tag missing'); ok(await admin.locator('tr', { hasText: 'dpo@dune.test' }).locator('[data-reviewer]').count() === 0, 'client users can be made reviewers'); });
  const cD = await ctx(), dpo = await page(cD, 'dpo');
  await T('N4', 'A client admin gets in without two-step sign-in', async () => { await firstSignIn(dpo, 'dpo@dune.test', tmp.cadm, 'Dune-dpo-pass-2027', false); });
  await T('N5', 'Sector rules sit in the same chain: SAMA and NCA requirements are rated in step 2.1 and become gaps and actions', async () => {
    await dpo.evaluate(() => { S.profile.name = 'Dune Pay'; S.profile.sector = 'FIN'; S.profile.licence = 'PSP'; S.profile.juris = { SA: 'est', EU: 'res' }; S.profile.flags = { ai: true }; changed(); }); await go(dpo, '1.1');
    await dpo.evaluate(() => { X.insts.filter((i) => i.set && /SAMA Cyber|Essential Cyber/.test(i.name)).forEach((i) => (S.inst[i.key] = true)); changed(); }); await go(dpo, '2.1'); const tab = dpo.locator('#main .subnav button', { hasText: 'ector' }); note('Tab: ' + (await tab.first().textContent()).trim()); await tab.first().click(); await dpo.waitForTimeout(300);
    const t = await dpo.textContent('#main'); ok(/SAMA Cyber Security Framework/.test(t) && /Essential Cybersecurity Controls/.test(t), 'sector sets not shown');
    await dpo.evaluate(() => { S.req['SAMA-CSF|3.4.1'] = 'N'; S.req['NCA-ECC|1-5'] = 'P'; S.pdpl['1.0'] = 'N'; S.pdpl['9.0'] = 'C'; S.pdpl['9.1'] = 'C'; changed(); }); await dpo.waitForTimeout(300);
    const r = await dpo.evaluate(() => ({ g: X.gaps.map((g) => g.ref), i: X.inits.length })); note(r.g.join(', ')); ok(r.g.includes('SAMA-CSF 3.4.1') && r.g.includes('NCA-ECC 1-5') && r.g.includes('Area 1'), 'gaps missing'); ok(r.i > 0, 'no initiatives'); });
  await T('N6', 'SDAIA self-assessment is filled from the ratings, takes pasted portal questions and exports', async () => {
    await go(dpo, 'T.self'); const t = await dpo.textContent('#main'); ok(/PDPL Art\. 5/.test(t), 'crosswalk missing'); const n = await dpo.evaluate(() => saRows(saList().find((s) => s.id === 'SDAIA')).filter((r) => r.st).length); note(n + ' answers pre-filled'); ok(n > 0, 'nothing pre-filled');
    await dpo.locator('details', { hasText: "Use the regulator's real questions" }).first().evaluate((d) => (d.open = true)); await dpo.fill('#sa-paste', 'Do you have a legal basis for each processing activity?\nهل يتم إشعار الهيئة عند حدوث تسرب للبيانات؟'); await dpo.click('#b-sa-add'); await dpo.waitForTimeout(500);
    const m = await dpo.evaluate(() => S.sa.SDAIA.custom.map((c) => c.areas)); note('Pasted questions mapped to areas ' + JSON.stringify(m)); ok(m[0].includes(1) && m[1].includes(9), 'questions mapped wrongly'); const x = await dl(dpo, '[data-export="self-xlsx"]'); note(x.name + ' ' + x.size + 'B'); });
  await T('N7', 'The list of regulator self-assessments follows the jurisdictions', async () => { const l = await dpo.$$eval('#sa-sel option', (o) => o.map((x) => x.value)); note(l.join(', ')); ok(['SDAIA', 'SAMA-SA', 'NCA-SA', 'DPC'].every((k) => l.includes(k)) && !l.includes('ICO'), 'wrong list'); });
  await T('N8', 'AI assessment classifies a credit-scoring system as high risk and exports', async () => {
    await go(dpo, 'T.ai'); await dpo.click('#b-ai-sys'); await dpo.waitForTimeout(300); const id = await dpo.evaluate(() => S.ai.systems[0].id); await dpo.evaluate((id) => { const s = S.ai.systems.find((x) => x.id === id); s.name = 'Credit scoring'; s.flags = { h_credit: true }; changed(); }, id); await dpo.waitForTimeout(300);
    ok(/High risk/.test(await dpo.textContent('#main')), 'not high risk'); const x = await dl(dpo, '[data-export="ai-docx"]'); note(x.name + ' ' + x.size + 'B'); });
  await T('N9', 'Actions reach the tracker', async () => { await go(dpo, '3.2'); await dpo.waitForTimeout(800); await dpo.click('#dpw-sync'); await dpo.waitForTimeout(1000); note(await dpo.textContent('#toast')); ok(/new/.test(await dpo.textContent('#toast')), 'sync failed'); });
  await T('N10', 'Law changes are listed, flag tracker actions, and are not marked reviewed when flagging fails', async () => {
    await dpo.evaluate(() => { S.basis = { SA: '2026-11-28', EU: '2026-11-28' }; changed(); }); await go(dpo, 'T.watch'); const n = await dpo.evaluate(() => lawChanges().length); note(n + ' changes'); ok(n > 0, 'no changes listed');
    await dpo.route('**/api/actions/law-flags', (r) => r.abort()); await dpo.click('#b-law-ok'); await dpo.waitForTimeout(600); ok(await dpo.evaluate(() => lawChanges().length) === n, 'marked reviewed although flagging failed'); note((await dpo.textContent('#toast')).slice(0, 80));
    await dpo.unroute('**/api/actions/law-flags'); await dpo.click('#b-law-ok'); await dpo.waitForTimeout(800); ok(await dpo.evaluate(() => lawChanges().length) === 0, 'still listed after review');
    const f = await dpo.evaluate(async () => (await DPW.api('GET', '/api/actions?org=' + DPW.orgId)).actions.filter((a) => a.lawFlag).length); note(f + ' actions flagged'); ok(f > 0, 'no action flagged');
    await dpo.goto(B + '/tracker.html'); await dpo.waitForTimeout(800); ok(/law/i.test(await dpo.textContent('body')), 'flag not visible in the tracker'); });
  await T('N11', 'Malware scanning refuses an infected upload and accepts a clean one', async () => {
    await dpo.goto(B + '/'); await dpo.waitForTimeout(900); const r = await dpo.evaluate(async () => { const f = async (name, text) => { try { await DPWEvidence.upload(new File([text], name, { type: 'text/plain' }), { org: DPW.orgId, assessment: DPW.id, links: [] }); return 'ok'; } catch (e) { return e.message; } }; return [await f('clean.txt', 'policy text'), await f('bad.txt', 'TEST-VIRUS')]; }); note(r.join(' | ')); ok(r[0] === 'ok' && r[1] !== 'ok', 'scanner not applied'); });
  const cC = await ctx(), cons = await page(cC, 'counsel');
  await T('N12', 'A named reviewer approves an entry; name, qualification and date show; stale wording is refused', async () => {
    await admin.goto(B + '/admin.html'); await admin.waitForTimeout(500); await admin.evaluate(async (o) => { const h = { 'X-DPW': '1', 'Content-Type': 'application/json' }; const orgs = (await (await fetch('/api/orgs')).json()).orgs, us = (await (await fetch('/api/users')).json()).users; const u = us.find((x) => x.email === 'counsel@intellect.test'); const r = await fetch(`/api/users/${u.id}/orgs/${orgs.find((x) => x.name === o).id}`, { method: 'PUT', headers: h, body: '{}' }); return r.status; }, ORG);
    await firstSignIn(cons, 'counsel@intellect.test', tmp.cons, 'Counsel-pass-2027', true); await go(cons, 'T.lib'); if (await cons.locator('#lib-all').count() && !(await cons.isChecked('#lib-all'))) { await cons.check('#lib-all'); await cons.waitForTimeout(400); }
    await cons.fill('#ap-q', 'Senior counsel, KSA'); const k = await cons.locator('[data-appr]').first().getAttribute('data-appr'); await cons.locator('[data-appr]').first().click(); await cons.waitForTimeout(900); const t = await cons.textContent('#main'); ok(/Approved by Test Counsel, Senior counsel, KSA/.test(t), 'approval not shown'); note('Approved ' + k);
    const s = await cons.evaluate(async () => { const i = libItems()[5]; return DPW.approve({ ...i, text: i.text + ' (older)' }, 'approve', 'Counsel', '').then(() => 'accepted', (e) => e.message); }); note(s); ok(/wording has changed/.test(s), 'stale wording accepted'); });
  await T('N13', 'The client sees the approval but cannot approve', async () => { await dpo.reload(); await dpo.waitForTimeout(900); await go(dpo, 'T.lib'); if (!(await dpo.isChecked('#lib-all'))) { await dpo.check('#lib-all'); await dpo.waitForTimeout(400); } const t = await dpo.textContent('#main'); ok(/Approved by Test Counsel/.test(t), 'not visible'); ok(await dpo.locator('[data-appr]').count() === 0, 'client can approve'); });
  await T('N14', 'Arabic: right-to-left on every step, no page overflow on a phone', async () => { const c = await b.newContext({ viewport: { width: 400, height: 850 }, storageState: await cD.storageState() }), p = await page(c, 'ar'); await p.goto(B + '/'); await p.waitForTimeout(900); await p.click('#b-lang'); await p.waitForTimeout(500); ok(await p.evaluate(() => document.documentElement.dir) === 'rtl', 'not right-to-left'); const bad = []; for (const v of ['0', '1.1', '1.2', '1.3', '2.1', '2.2', '2.3', '3.1', '3.2', '3.3', 'T.dpia', 'T.breach', 'T.xfer', 'T.self', 'T.ai', 'T.watch', 'T.lib']) { await p.evaluate((v) => go(v), v); await p.waitForTimeout(150); const w = await p.evaluate(() => document.documentElement.scrollWidth); if (w > 402) bad.push(v + ':' + w); } note(bad.join(', ') || '17 pages fit 400px'); ok(!bad.length, 'overflow'); await c.close(); });
  await T('N15', 'No request leaves the deployment and no browser errors', async () => { note(ext.length + ' outside requests, ' + errs.length + ' errors'); ok(!ext.length && !errs.length, [...ext, ...errs].slice(0, 3).join('; ')); });
  await b.close(); fs.writeFileSync(OUT + '/results-new.json', JSON.stringify(R, null, 1)); console.log(R.filter((r) => r.result === 'PASS').length + ' of ' + R.length + ' passed'); process.exit(R.every((r) => r.result === 'PASS') ? 0 : 1);
})();
