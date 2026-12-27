// Disposable test deployment only: the passwords below are set by this script on throwaway accounts it creates.
const {chromium}=require('playwright');const fs=require('fs');const B='http://localhost:8091';const OUT=process.argv[2];
(async()=>{const b=await chromium.launch();const c=await b.newContext({acceptDownloads:true});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(B+'/login.html');await p.fill('#email','dpo@meridian.test');await p.fill('#password','Meridian-dpo-pass-2027');await p.click('#f-login button');await p.waitForURL(B+'/');await p.waitForTimeout(1500);
const cases={"UK only":{UK:'est'},"Germany + US residents":{DE:'est',US:'res'},"Kuwait + Oman":{KW:'est',OM:'est'},"Saudi + UAE (DIFC) + Japan residents":{SA:'est',AE:'est',JP:'res'}};
const res={};
for(const [name,j] of Object.entries(cases)){
 await p.evaluate(j=>{S.profile.juris=j;if(j.AE)S.profile.fw=Object.assign(S.profile.fw||{},{});S.breach={aware:'2026-12-26T09:00',desc:'Misdirected email with a customer list',cats:'Names, emails',subjects:'Customers, about 1,200'};changed();go('T.breach')},j);
 if(j.AE){const dz=await p.$('[data-aez="DIFC"], input[value="DIFC"]');}
 await p.waitForTimeout(700);
 const rows=await p.$$eval('#main table tbody tr',r=>r.map(x=>[...x.querySelectorAll('td')].map(t=>t.innerText.replace(/\s+/g,' ').trim())));
 const opts=await p.$$eval('#bt-sel option',o=>o.map(x=>x.textContent));
 const clock=(await p.textContent('.clock').catch(()=>''))||'';
 const forms={};
 for(const o of await p.$$eval('#bt-sel option',o=>o.map(x=>x.value))){await p.selectOption('#bt-sel',o);await p.waitForTimeout(400);forms[o]={labels:await p.$$eval('#main .split label',l=>l.map(x=>x.textContent)),basis:(await p.textContent('#main')).match(/Legal basis:[^·]*/)[0]};
   const [d]=await Promise.all([p.waitForEvent('download'),p.click('[data-export="breach-docx"]')]);const f=OUT+'/'+d.suggestedFilename();await d.saveAs(f);forms[o].file=d.suggestedFilename()+' '+fs.statSync(f).size+'B'}
 const [d2]=await Promise.all([p.waitForEvent('download'),p.click('[data-export="breach-pdf"]')]);await d2.saveAs(OUT+'/'+d2.suggestedFilename());
 res[name]={deadlines:rows,first:clock.replace(/\s+/g,' '),forms,sdaiaShown:/SDAIA/.test(await p.textContent('#main'))};
}
fs.writeFileSync(OUT+'/breach-results.json',JSON.stringify(res,null,1));
for(const [n,r] of Object.entries(res)){console.log('\n=====',n,'| SDAIA on page:',r.sdaiaShown);console.log('First:',r.first);r.deadlines.forEach(x=>console.log('  ',x.join(' | ')));for(const [k,f] of Object.entries(r.forms))console.log('  FORM',k,'|',f.basis,'|',f.file,'|',f.labels.length,'fields:',f.labels.slice(0,4).join(' / '))}
console.log('errors',errs);await b.close()})();
