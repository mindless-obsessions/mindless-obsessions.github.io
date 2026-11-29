// Existing Playwright + Chromium only; no site login or private data.
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict'),cp=require('node:child_process');
(async()=>{
 const html=fs.readFileSync('studio/index.html','utf8'),js=fs.readFileSync('studio/creator-ledger.js','utf8');
 const before=cp.execFileSync('git',['show','73626d6e1454bc68e7afab2766c20aa0f2e174bf:studio/index.html'],{encoding:'utf8',maxBuffer:8*1024*1024});
 const packet=s=>s.match(/const packet\s*=\s*(\{.*?\});/s)[1];assert.equal(packet(html),packet(before));
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage();let leaks=[];
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.pathname==='/studio/')return route.fulfill({contentType:'text/html',body:html});if(u.pathname==='/studio/creator-ledger.js')return route.fulfill({contentType:'text/javascript',body:js});if(route.request().method()!=='GET')leaks.push(u.href);return route.fulfill({status:404,body:''});});
 await page.goto('http://127.0.0.1/studio/');assert.equal(await page.locator('#creator-ledger-panel').count(),0);
 // Simulated decrypted DOM: verifies extension behavior, not possession of live key.
 await page.evaluate(()=>{document.getElementById('content').innerHTML='<main><nav></nav></main>';document.getElementById('content').hidden=false;document.getElementById('gate').hidden=true;});
 await page.locator('#creator-ledger-panel').waitFor();
 const csv='month,code,creator_name,platform,kind,buyers,robux_spent,net_robux,creator_cut_robux,payable_robux,paid_robux,paid_on,notes\n2026-11,SAMPLE,"<img src=x onerror=alert(1)>",tiktok,creator,2,10000,7000,3500,1500,0,,test\n';
 await page.locator('#creator-ledger-panel input').setInputFiles({name:'2026-11.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await page.getByText(/Listed ready total: 1500/).waitFor();assert.equal(await page.locator('#creator-ledger-panel img').count(),0);
 await page.locator('#creator-ledger-panel input').setInputFiles({name:'2026-11.csv',mimeType:'text/csv',buffer:Buffer.from(csv.replace(',2,',',,'))});
 await page.getByText('Missing or invalid amount: buyers',{exact:true}).waitFor();assert.equal(await page.locator('#creator-ledger-panel tbody tr').count(),0);
 await page.evaluate(()=>{document.getElementById('content').replaceChildren();document.getElementById('content').hidden=true;document.getElementById('gate').hidden=false;});
 assert.equal(await page.locator('#creator-ledger-panel').count(),0);assert.deepEqual(leaks,[]);
 assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
 console.log('PASS: unchanged encrypted payload; locked view; local import/XSS; fail-closed invalid import; relock/no persistence. Live password unlock not tested.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
