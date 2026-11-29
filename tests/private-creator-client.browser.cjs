// Synthetic data only. All origins are intercepted; no real login or data access.
const {chromium}=require('playwright');const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage();let authorized=false,configured=false,requests=0,logouts=0;
 const sample={stale:false,incomplete:true,last_successful_sync:1795000000,source_generated_at:null,payments_enabled:false,
 rows:[{code:'SYNTHETIC',creator:'<img src=x onerror=alert(1)>',kind:'creator',deal_type:null,activated_at:null,redemptions:null,purchasing_players:4,spending_robux:10000,earnings_robux:3500,held_robux:null,available_robux:1500,next_payout_date:null,source_month:'2026-11',payout_review:true}],limits:['Synthetic fixture. Cumulative; not actual earnings.'],audit:[]};
 await page.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.hostname==='ledger.mindlessobsessions.com'){
   const headers={'Access-Control-Allow-Origin':'https://mindlessobsessions.com','Access-Control-Allow-Credentials':'true','Cache-Control':'no-store'};
   if(u.pathname==='/auth/logout'){logouts++;authorized=false;return r.fulfill({contentType:'application/json',headers,body:'{}'});}
   requests++;return r.fulfill({status:authorized?200:401,contentType:'application/json',headers,body:JSON.stringify(authorized?sample:{error:'authentication_required'})});
  }
  if(u.pathname==='/studio/')return r.fulfill({contentType:'text/html',body:fs.readFileSync('studio/index.html','utf8')});
  if(u.pathname==='/studio/private-ledger-config.json')return r.fulfill({contentType:'application/json',body:JSON.stringify({service_origin:configured?'https://ledger.mindlessobsessions.com':null})});
  if(['/studio/creator-ledger.js','/studio/private-creator-client.js'].includes(u.pathname))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync('.'+u.pathname,'utf8')});
  return r.fulfill({status:404,body:''});
 });
 await page.goto('https://mindlessobsessions.com/studio/');assert.equal(requests,0);assert.equal(await page.locator('#private-creator-sync').count(),0);
 const unlock=()=>page.evaluate(()=>{document.getElementById('content').innerHTML='<main><nav></nav></main>';document.getElementById('content').hidden=false;document.getElementById('gate').hidden=true;});
 const lock=()=>page.evaluate(()=>{document.getElementById('content').replaceChildren();document.getElementById('content').hidden=true;document.getElementById('gate').hidden=false;});
 await unlock();await page.getByText(/BLOCKED: the private authenticated ledger service/).waitFor();assert.equal(requests,0);
 await lock();configured=true;await unlock();await page.getByText('Private totals require an approved owner login.').waitFor();assert.equal(await page.getByText('SYNTHETIC',{exact:true}).count(),0);
 authorized=true;await page.getByRole('button',{name:'Refresh private totals'}).click();await page.getByText(/1 code rows meet/).waitFor();assert.equal(await page.locator('#private-creator-sync img').count(),0);assert.ok((await page.locator('#private-creator-sync').textContent()).includes('UNKNOWN'));
 await page.getByRole('button',{name:'Sign out of private totals'}).click();await page.getByText(/Signed out locally/).waitFor();assert.equal(await page.locator('#private-creator-sync table').count(),0);assert.equal(await page.locator('#private-creator-sync').count(),1);
 await lock();assert.equal(await page.locator('#private-creator-sync').count(),0);await page.waitForTimeout(50);assert.ok(logouts>=1);
 assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
 console.log('PASS: locked/no fetch; unconfigured/no fetch; unauthenticated denial; all-field private rendering/XSS; logout/relock clearing; no browser persistence.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
