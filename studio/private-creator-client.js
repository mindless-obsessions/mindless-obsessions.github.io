/* Public UI only. No records, API keys, decryption keys or OAuth tokens. */
(()=>{
'use strict';
const content=document.getElementById('content'),gate=document.getElementById('gate');
if(!content||!gate)return;
let active=null,origin=null,controller=null,timer=null,epoch=0,wasUnlocked=false;
const unlocked=()=>!content.hidden&&gate.hidden;
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
function stop(signout){
 epoch++;if(controller)controller.abort();controller=null;clearTimeout(timer);timer=null;active=null;
 if(signout&&origin)fetch(origin+'/auth/logout',{method:'POST',credentials:'include',keepalive:true}).catch(()=>{});
}
function time(value){return typeof value==='number'&&Number.isFinite(value)?new Date(value*1000).toLocaleString():'UNKNOWN';}
function amount(value){return Number.isSafeInteger(value)&&value>=0?value.toLocaleString():'UNKNOWN';}
function render(out,data){
 out.replaceChildren();
 const status=el('p',(data.stale?'OUTDATED — ':'')+(data.incomplete?'INCOMPLETE — ':'')+'Last successful sync: '+time(data.last_successful_sync));status.setAttribute('role','status');out.append(status);
 out.append(el('p','Game export time: '+time(data.source_generated_at)+'. Synchronization time does not prove the game totals are current.'));
 const rows=Array.isArray(data.rows)?data.rows:[],ready=rows.filter(r=>r.kind==='creator'&&r.payout_review===true);
 out.append(el('h3','Monthly payout review'));
 out.append(el('p',ready.length+' code rows meet the reported 1,000 Robux threshold. Owner reconciliation required. No automatic payouts.'));
 const mode=el('select');mode.setAttribute('aria-label','Creator ledger view');for(const [v,t] of [['ready','Payout review'],['all','All creator codes']]){const o=el('option',t);o.value=v;mode.append(o);}out.append(mode);
 const area=el('div');area.style.overflowX='auto';out.append(area);let offset=0;
 function table(){
  area.replaceChildren();const selected=mode.value==='ready'?ready:rows;
  const t=el('table'),head=el('tr');['Code / creator','Deal','Activation','Redemptions','Purchasing players','Spending','Earnings','Held','Available','Next payout','Source month'].forEach(x=>head.append(el('th',x)));
  const h=el('thead');h.append(head);t.append(h);const body=el('tbody');
  for(const r of selected.slice(offset,offset+100)){
   const tr=el('tr');[String(r.code||'UNKNOWN')+' / '+String(r.creator||'UNKNOWN'),r.deal_type||'UNKNOWN',r.activated_at||'UNKNOWN',amount(r.redemptions),amount(r.purchasing_players),amount(r.spending_robux),amount(r.earnings_robux),amount(r.held_robux),amount(r.available_robux),r.next_payout_date||'UNKNOWN',r.source_month||'UNKNOWN'].forEach(v=>{const cell=el('td',String(v));cell.style.padding='8px';tr.append(cell);});body.append(tr);
  }
  t.append(body);area.append(t,el('p',selected.length?`${offset+1}–${Math.min(offset+100,selected.length)} of ${selected.length} code rows`:'No code rows in this view.'));
  for(const [label,delta,disabled] of [['Previous',-100,offset===0],['Next',100,offset+100>=selected.length]]){const b=el('button',label);b.type='button';b.disabled=disabled;b.onclick=()=>{offset+=delta;table();};area.append(b);}
 }
 mode.onchange=()=>{offset=0;table();};table();
 for(const limitation of Array.isArray(data.limits)?data.limits:[])out.append(el('p',String(limitation)));
 const detail=el('details'),summary=el('summary','Synchronization and correction audit');detail.append(summary);
 for(const event of (Array.isArray(data.audit)?data.audit:[]).slice(0,50))detail.append(el('p',time(event.at)+' · '+String(event.event)+' · '+String(event.reference)));
 out.append(detail);
}
async function mount(){
 if(!unlocked()){if(wasUnlocked)stop(true);wasUnlocked=false;return;}
 wasUnlocked=true;if(active&&active.isConnected)return;
 const panel=document.getElementById('creator-ledger-panel');if(!panel)return;
 const section=el('section');section.id='private-creator-sync';active=section;const version=++epoch;
 section.append(el('h3','Automatic private synchronization'));
 const status=el('p','Checking private-service configuration…');status.setAttribute('role','status');section.append(status);panel.prepend(section);
 const valid=()=>version===epoch&&unlocked()&&section.isConnected;
 try{
  const config=await fetch('/studio/private-ledger-config.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json();});
  if(!valid())return;
  if(!config.service_origin){status.textContent='BLOCKED: the private authenticated ledger service is not provisioned. Local file review below remains available.';return;}
  const u=new URL(config.service_origin);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash||!u.hostname.endsWith('.mindlessobsessions.com'))throw Error();
  origin=u.origin;
  const signin=el('a','Sign in with your approved GitHub account');signin.href=origin+'/auth/login';signin.rel='noreferrer';section.append(signin);
  const refresh=el('button','Refresh private totals');refresh.type='button';section.append(refresh);
  const signout=el('button','Sign out of private totals');signout.type='button';section.append(signout);
  const out=el('div');section.append(out);
  async function load(){
   clearTimeout(timer);if(controller)controller.abort();controller=new AbortController();refresh.disabled=true;
   try{
    const response=await fetch(origin+'/api/creators',{credentials:'include',cache:'no-store',signal:controller.signal});
    if(!valid())return;
    if(response.status===401||response.status===403){out.replaceChildren();status.textContent='Private totals require an approved owner login.';return;}
    if(!response.ok)throw Error();
    const reader=response.body.getReader();let size=0,chunks=[];
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8*1024*1024){await reader.cancel();throw Error();}chunks.push(value);}
    const data=JSON.parse(await new Blob(chunks).text());if(!valid())return;
    render(out,data);status.textContent='Authenticated private feed. Nothing is saved in this browser or the public repository.';
    timer=setTimeout(load,60000);
   }catch(error){if(valid()&&error.name!=='AbortError'){out.replaceChildren();status.textContent='Private sync unavailable. No current totals can be verified.';}}
   finally{refresh.disabled=false;}
  }
  refresh.onclick=load;
  signout.onclick=async()=>{stop(true);active=section;refresh.disabled=true;signout.disabled=true;out.replaceChildren();status.textContent='Signed out locally. If offline, the server session expires within eight hours.';};
  await load();
 }catch{if(valid())status.textContent='Private-service configuration unavailable; no private data loaded.';}
}
new MutationObserver(mount).observe(content,{attributes:true,childList:true,subtree:true});
new MutationObserver(mount).observe(gate,{attributes:true});
window.addEventListener('pagehide',()=>stop(true));mount();
})();
