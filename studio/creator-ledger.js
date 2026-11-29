/* No credentials or private ledger data belong in this public module. */
(function (global) {
  'use strict';
  const HEADERS = ['month','code','creator_name','platform','kind','buyers','robux_spent','net_robux','creator_cut_robux','payable_robux','paid_robux','paid_on','notes'];
  const NUMBERS = HEADERS.slice(5,11);
  const MAX_BYTES = 2 * 1024 * 1024;
  function parseCSV(text) {
    if (new TextEncoder().encode(text).length > MAX_BYTES) throw Error('File exceeds 2 MiB.');
    text = text.replace(/^\uFEFF/, '');
    let rows=[], row=[], field='', quoted=false, closed=false;
    for (let i=0;i<text.length;i++) {
      const c=text[i];
      if (quoted) {
        if (c==='"') { if (text[i+1]==='"') {field+='"'; i++;} else {quoted=false;closed=true;} }
        else field+=c;
      } else if (c==='"') {if (field||closed) throw Error('Invalid CSV quote.');quoted=true;}
      else if (c===','||c==='\n'||c==='\r') {
        if(c==='\r'&&text[i+1]==='\n')i++;
        row.push(field);field='';closed=false;
        if(c!==','){if(row.some(v=>v!==''))rows.push(row);row=[];}
      } else {if(closed)throw Error('Unexpected text after CSV quote.');field+=c;}
      if (rows.length>5000)throw Error('Too many rows.');
    }
    if(quoted)throw Error('Unclosed CSV quote.');
    if(field||closed||row.length){row.push(field);rows.push(row);}
    return rows;
  }
  function parseLedger(text,filename) {
    if(!/^\d{4}-(0[1-9]|1[0-2])\.csv$/.test(filename))throw Error('Choose a YYYY-MM.csv ledger file.');
    const table=parseCSV(text), header=table.shift();
    if(!header||header.length!==HEADERS.length||header.some((h,i)=>h.trim()!==HEADERS[i]))throw Error('Unsupported ledger columns. Use the creator-ledger monthly format.');
    const seen=new Set();
    return table.map((cells)=>{
      if(cells.length!==HEADERS.length)throw Error('A row has the wrong number of columns.');
      const r=Object.fromEntries(HEADERS.map((k,i)=>[k,cells[i].trim()]));
      if(r.month!==filename.slice(0,7))throw Error('Row month does not match filename.');
      if(!/^[A-Z0-9_]{1,32}$/.test(r.code)||seen.has(r.code))throw Error('Invalid or duplicate code.');
      seen.add(r.code);
      if(!['creator','house'].includes(r.kind)||!r.creator_name||r.creator_name.length>120||r.platform.length>60||r.notes.length>2000)throw Error('Invalid creator identity or field length.');
      for(const k of NUMBERS){if(!/^\d+$/.test(r[k])||!Number.isSafeInteger(Number(r[k])))throw Error('Missing or invalid amount: '+k);r[k]=Number(r[k]);}
      if(r.net_robux>r.robux_spent||r.creator_cut_robux>r.net_robux||r.payable_robux+r.paid_robux>r.creator_cut_robux)throw Error('Inconsistent monetary totals.');
      if(r.kind==='house'&&(r.code!=='MINDLESS'||r.creator_cut_robux||r.payable_robux||r.paid_robux))throw Error('House code must be MINDLESS and cannot receive a payout.');
      if(r.kind==='creator'&&r.code==='MINDLESS')throw Error('MINDLESS is reserved.');
      if(r.paid_on&&!/^\d{4}-\d{2}-\d{2}$/.test(r.paid_on))throw Error('Invalid paid date.');
      return r;
    });
  }
  function summarize(rows) {
    const creators=rows.filter(r=>r.kind==='creator');
    const ready=creators.filter(r=>r.payable_robux>=1000);
    const total=ready.reduce((n,r)=>n+BigInt(r.payable_robux),0n).toString();
    return {creators:creators.length,ready,readyTotal:total};
  }
  const api={parseCSV,parseLedger,summarize};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  const content=document.getElementById('content'),gate=document.getElementById('gate');
  if(!content||!gate)return;
  let version=0;
  function unlocked(){return !content.hidden&&gate.hidden;}
  function node(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
  function mount(){
    if(!unlocked()){version++;return;}
    if(document.getElementById('creator-ledger-panel'))return;
    const section=node('section');section.id='creator-ledger-panel';
    const title=node('h2','Creators · codes and payouts');section.append(title);
    section.append(node('p','Choose monthly CSV files from the private game repository’s creator-ledger folder. Files stay in this tab; nothing is uploaded or stored. Automatic private-repository refresh is not configured.'));
    const link=node('a','Open private ledger on GitHub');link.href='https://github.com/mindless-obsessions/spit-street-tycoon/tree/main/creator-ledger';link.target='_blank';link.rel='noopener noreferrer';section.append(link);
    section.append(node('p','These are cumulative snapshots, not monthly earnings. Do not add months or house/creator player totals. The ledger does not provide redemption counts, exact hold balances, export time, refunds or a confirmed next payment date. Pass prices may be estimates.'));
    const input=node('input');input.type='file';input.accept='.csv,text/csv';input.multiple=true;input.setAttribute('aria-label','Select private monthly creator ledger files');
    const status=node('p','No private ledger loaded.');status.setAttribute('role','status');
    const select=node('select');select.setAttribute('aria-label','Ledger month');select.hidden=true;
    const output=node('div');const clear=node('button','Clear ledger');clear.type='button';
    let months=new Map();
    function reset(){version++;months.clear();select.replaceChildren();select.hidden=true;output.replaceChildren();input.value='';status.textContent='No private ledger loaded.';}
    clear.addEventListener('click',reset);
    function render(){
      output.replaceChildren();const rows=months.get(select.value)||[],summary=summarize(rows);
      output.append(node('h3',select.value+' · '+summary.creators+' creators'));
      output.append(node('p',summary.ready.length+' codes have at least 1,000 Robux payable. Listed ready total: '+summary.readyTotal+' Robux. This is a review list, not payment authorization. Allan must reconcile the latest game totals and group eligibility before paying.'));
      const wrapper=node('div');wrapper.style.overflowX='auto';const table=node('table');table.style.width='100%';
      const tr=node('tr');['Code / creator','Platform','Buyers*','Spent*','Net','Earned','Payable','Paid / date','Review status'].forEach(t=>tr.append(node('th',t)));const head=node('thead');head.append(tr);table.append(head);
      const body=node('tbody');
      for(const r of [...rows].sort((a,b)=>b.payable_robux-a.payable_robux||a.code.localeCompare(b.code))){
        const line=node('tr');const values=[r.code+' · '+r.creator_name,r.platform,r.buyers,r.robux_spent,r.net_robux,r.creator_cut_robux,r.payable_robux,r.paid_robux+' / '+(r.paid_on||'not recorded'),r.kind==='house'?'House tracking — never paid':r.payable_robux>=1000?'Ready for owner review':'Below payout minimum'];
        values.forEach(t=>{const td=node('td',String(t));td.style.padding='8px';line.append(td);});body.append(line);
        if(r.notes){const n=node('tr'),td=node('td','Ledger note: '+r.notes);td.colSpan=9;n.append(td);body.append(n);}
      }
      table.append(body);wrapper.append(table);output.append(wrapper);
      output.append(node('p','* Buyers and spend are after code use, to date. They are not proof of incremental players or monthly acquisition. No payout button is provided.'));
    }
    input.addEventListener('change',async()=>{
      const ticket=++version;const files=Array.from(input.files||[]);months.clear();output.replaceChildren();select.replaceChildren();select.hidden=true;
      try{
        if(!files.length||files.length>24)throw Error('Select 1–24 monthly ledger files.');
        const next=new Map();
        for(const file of files){if(file.size>MAX_BYTES)throw Error('File exceeds 2 MiB.');if(next.has(file.name))throw Error('Duplicate month selected.');const text=await file.text();if(ticket!==version||!unlocked())return;next.set(file.name,parseLedger(text,file.name));}
        if(ticket!==version||!unlocked())return;months=next;
        for(const name of [...months.keys()].sort().reverse()){const option=node('option',name);option.value=name;select.append(option);}
        select.hidden=false;status.textContent='Loaded locally. Data freshness depends on the selected exports; not live game data.';render();
      }catch(e){if(ticket===version&&unlocked()){months.clear();status.textContent=e.message;}}
      finally{input.value='';}
    });
    select.addEventListener('change',render);section.append(input,clear,status,select,output);
    const parent=content.querySelector('main')||content;parent.prepend(section);
    const nav=content.querySelector('nav');if(nav){const a=node('a','Creators · payouts');a.href='#creator-ledger-panel';nav.append(a);}
  }
  new MutationObserver(mount).observe(content,{attributes:true,childList:true});
  new MutationObserver(mount).observe(gate,{attributes:true});
  window.addEventListener('pagehide',()=>{version++;});mount();
})(typeof globalThis!=='undefined'?globalThis:this);
