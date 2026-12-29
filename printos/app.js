'use strict';
const $=s=>document.querySelector(s);
const host='https://yfqtyuynsumvwhnmnswk.supabase.co', key='sb_publishable_-l-qx8tIGXMvcQc9pcBq0w_nB2dEFQm';
const paths={
Upgrades:'M4 7h16v13H4zM8 7V4h8v3M8 12h8M12 9v6',
ThinkCentre:'M3 4h18v12H3zM8 20h8M12 16v4M6 8h4M6 11h8M18 12h.2',
Vault:'M3 5h6l2 2h10v13H3zM3 10h18M9 14h6',
Preflight:'M3 4h18v16H3zM7 12l3 3 7-7',
Calculator:'M5 2h14v20H5zM8 6h8M9 11h.1M15 11h.1M9 16h.1M15 16h.1',
Viewer:'M3 7 12 2 21 7 12 12ZM3 7v10l9 5 9-5V7M12 12v10M8 5l9 5',
Analytics:'M4 3v18h17M9 16v-5M14 16V5M19 16V9',
Calibration:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4h4v4H7zM13 10h4v4h-4zM7 16h4v4H7z',
Camera:'M2 6h13v12H2zM15 10l7-4v12l-7-4Z',
Workshop:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
Queue:'M3 5h18M3 12h12M3 19h9M18 10l4 4-4 4z',
Filament:'M12 3a9 9 0 1 0 9 9V3M12 3a9 9 0 0 1 9 9M12 9a3 3 0 1 0 .01 0',
History:'M3 11a9 9 0 1 1 2 7M3 4v7h6M12 7v6l4 2',
Service:'M14 5a6 6 0 0 0-6 8l-5 5a2 2 0 0 0 3 3l5-5a6 6 0 0 0 8-8l-4 4-3-3 4-4Z',
Setup:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6',
plus:'M12 4v16M4 12h16',arrow:'M5 12h14m-6-6 6 6-6 6',out:'M6 18 18 6M7 6h11v11',close:'M5 5l14 14M19 5 5 19',
user:'M12 3a4 4 0 1 0 .01 0M4 21v-2a8 6 0 0 1 16 0v2',cloud:'M7 18a5 5 0 0 1 0-10 6 6 0 0 1 11 2 4 4 0 0 1 0 8Z',
edit:'M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4',clock:'M12 3a9 9 0 1 0 .01 0M12 7v6l3 2',
bed:'M3 17h18M4 20h16M7 4q-3 3 0 5t0 5m5-10q-3 3 0 5t0 5m5-10q-3 3 0 5t0 5',
tip:'M7 3h10v6H7zM5 10h14v5l-5 4h-4l-5-4ZM12 19v3',
box:'m3 7 9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10',
check:'m4 12 5 5L20 6',up:'M12 20V4M5 11l7-7 7 7',more:'M5 12h.1M12 12h.1M19 12h.1'};
const tabs=['Workshop','Queue','Filament','History','Service','Setup','Calculator','Viewer','Analytics','Calibration','Camera','Vault','Preflight','ThinkCentre','Upgrades'];
const titles=['Workshop','Print queue','Filament','Print history','Maintenance','Printer setup','Cost calculator','3D model viewer','Print analytics','Calibration','Live camera','Model vault','Plate check','ThinkCentre plan','P1S upgrade library'];
const ico=k=>`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const action=(id,label,icon='',cls='secondary')=>`<button type="button" data-do="${esc(id)}" class="${cls}">${icon?ico(icon):''}${esc(label)}</button>`;
const iconBtn=(id,label,icon)=>`<button type="button" title="${esc(label)}" aria-label="${esc(label)}" class="ghost" data-do="${esc(id)}">${ico(icon)}</button>`;
const to=(tab,label)=>`<a class="link" href="#${tab}">${esc(label)} ${ico('arrow')}</a>`;
const external=(url,label)=>`<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(label)} ${ico('out')}</a>`;
const money=n=>'$'+n.toFixed(2),duration=m=>m>=60?Math.floor(m/60)+'h '+m%60+'m':m+'m';
const today=()=>{let d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const uid=()=>crypto.randomUUID();
const color=c=>/^#[a-f0-9]{6}$/i.test(c)?c:'#8d969f';
const progress=(n,c)=>`<div class="track"><i style="width:${Math.max(0,Math.min(100,n))}%;background:${color(c||'#b7f577')}"></i></div>`;
const heading=(title,ctl='')=>`<div class="bar"><h2>${title}</h2>${ctl}</div>`;
const stat=(a,b)=>`<div class="stat"><small>${a}</small><b>${b}</b></div>`;
const blank=(text,button='')=>`<div class="empty"><p>${text}</p>${button}</div>`;
const checks=[
['Before power','Inspect the frame, glass, cables and build plate with power disconnected.','Check the rear purge path, AMS rollers, tubes and connectors.','Confirm the seller unbound the printer. Record its hours and firmware privately.'],
['First start','Pair with Bambu Handy on trusted 2.4 GHz Wi-Fi.','Check the screen, camera and light. Run built-in calibration.','Watch a small PLA print. Inspect the first layer and check for feed errors.'],
['Original AMS',...['A1','A2','A3','A4'].map(s=>s+' · Verify a full load and unload.'),'Run a small two-color print. Check purge, reload and final quality.']];
const total=checks.flat().length-checks.length;
const empty=()=>({version:1,hostPlan:[],upgrades:[],calibrations:[],checks:[],spools:[],jobs:[],logs:[],service:[]});
const materials=['PLA','PLA Matte','PLA+','PETG','PETG HF','ABS','ASA','TPU','Other'];
function samples(){
 const d=empty();
 d.spools=['Lime','Ivory','Ocean','Clay'].map((name,i)=>({id:uid(),name,brand:'Bambu Lab',mat:['PLA','PLA','PETG','PLA'][i],color:['#b7ef76','#f4e8cf','#74a1df','#f38a62'][i],left:[720,465,880,95][i],capacity:1000,price:20,slot:i+1}));
 d.jobs=['Modular storage bin','Dice tower','Cable clips'].map((name,i)=>({id:uid(),name,mat:i===2?'PETG':'PLA',g:[86,132,18][i],mins:[142,235,35][i],url:'',notes:''}));
 d.logs=['Filament swatches','Desk organizer','First layer test'].map((name,i)=>({id:uid(),name,mat:'PLA',spool:d.spools[i?1:3].name,color:d.spools[i?1:3].color,g:[24,106,8][i],mins:[46,197,14][i],cost:[.48,2.12,.16][i],date:today(),outcome:i===2?'Failed':'Completed',notes:''}));
 return d;
}
let demo=samples(),data=demo,session=null,revision=null,busy=false,screen=0,query='',timer;
const dialog=$('dialog');
const toast=msg=>{clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',4200)};
const sessionKey='printos.session.v1';
function saveSession(s){
 session=s;
 try{if(s)sessionStorage.setItem(sessionKey,JSON.stringify(s));else sessionStorage.removeItem(sessionKey)}catch{}
}
const table='/rest/v1/printos_workshops';
async function api(path,method='GET',body,token){
 const auth=token?{Authorization:'Bearer '+token}:{};
 const res=await fetch(host+path,{method,cache:'no-store',headers:{apikey:key,...auth,'Content-Type':'application/json',Prefer:'return=representation'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(14000)});
 if(res.status===409)throw Error('Another device saved changes. Close this form and refresh before retrying.');
 if(!res.ok)throw Error(path.includes('grant_type=password')?'Check your Planner email and password.':res.status===401?'Session expired. Sign out and sign in again.':'Sync failed ('+res.status+'). Check your Planner account or connection.');
 return res.status===204?null:res.json();
}
async function request(path,method,body){
 if(session.expires_at<Date.now()/1000+60){
   const next=await api('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token});
   if(next.user.id!==session.user.id)throw Error('Account changed. Sign in again.');
   saveSession(next);
 }
 return api(table+path,method,body,session.access_token);
}
function valid(d){
 if(d?.version!==1||!validUpgrades(d.upgrades)||!validHostPlan(d.hostPlan)||(d.calibrations!==undefined&&(!Array.isArray(d.calibrations)||!d.calibrations.every(r=>typeof r?.name==='string'&&typeof r.id==='string')))||!Array.isArray(d.checks)||!d.checks.every(n=>Number.isInteger(n)&&n>=0&&n<total))return false;
 const fields={jobs:['mins','g'],logs:['mins','g','cost'],spools:['left','capacity','price','slot'],service:[]};
 return Object.entries(fields).every(([list,nums])=>Array.isArray(d[list])&&d[list].every(r=>
   typeof r?.name==='string'&&typeof r.id==='string'&&nums.every(k=>Number.isFinite(r[k])&&r[k]>=0)&&
   (!r.date||typeof r.date==='string')&&(!r.next||typeof r.next==='string')));
}
function useRow(row){
 if(row&&(!valid(row.payload)||typeof row.revision!=='string'))throw Error('Unknown workshop format. Reload PrintOS.');
 revision=row?.revision??null;data={...empty(),...row?.payload};
}
async function loadCloud(){
 const rows=await request('?select=payload,revision');
 if(rows.length>1||!Array.isArray(rows))throw Error('Unexpected response. Sync stopped.');
 useRow(rows[0]);
}
async function commit(next){
 if(!valid(next))throw Error('Invalid record. Check the numbers and try again.');
 if(!session){data=demo=next;return}
 const rows=revision?await request('?revision=eq.'+encodeURIComponent(revision),'PATCH',{payload:next,revision:uid()}):await request('','POST',{payload:next});
 if(!rows[0])throw Error('Newer changes exist. Close this form and refresh before retrying.');
 useRow(rows[0]);
}
function reset(){clearTools();saveSession(null);revision=null;data=demo;query=''}
async function login(email,password){
 const s=await api('/auth/v1/token?grant_type=password','POST',{email,password});
 saveSession(s);
 try{await loadCloud();clearTools()}catch(e){reset();throw e}
}
async function work(fn,msg='',silent=false){
 if(busy)return;
 busy=true;document.body.setAttribute('aria-busy','true');
 const old=dialog.open?dialog.querySelector('form'):null;
 if(old)old.inert=true;
 const root=$('#wrap'); if(!silent){root.inert=true;$('aside').inert=true;}
 try{
  await fn();
  if(old)dialog.close();
  if(!silent||revision!==beforeSync)render();
  if(msg)toast(msg);
 }catch(e){
  const issue=e.name==='TypeError'||e.name==='TimeoutError'?'Connection failed. Refresh to verify the latest save.':e.message;
  if(old&&dialog.open)dialog.querySelector('.error').textContent=issue;
  else{toast(issue);render()}
 }finally{busy=false;root.inert=false;$('aside').inert=false;if(old)old.inert=false;document.body.removeAttribute('aria-busy')}
}
let beforeSync;
function refresh(automatic=false){
 if(!session||busy||dialog.open||document.hidden||document.activeElement?.matches('input,textarea,select'))return;
 if(automatic&&['Camera','Viewer','Calculator','Vault','Preflight','ThinkCentre'].includes(tabs[screen]))return;
 beforeSync=revision;
 work(loadCloud,automatic?'':'Workshop refreshed',automatic);
}
function spool(s){
 const c=color(s?.color);
 return `<svg viewBox="0 0 90 88" aria-hidden="true" ${s?'':'opacity=".35"'}><g transform="rotate(-23 45 44)">
 <ellipse cx="59" cy="43" rx="24" ry="35" fill="#111516" stroke="#60676b" stroke-width="2"/>
 <path d="M28 13H58a20 30 0 1 1 0 60H28Z" fill="${c}"/>
 ${Array.from({length:15},(_,i)=>`<path d="M${29+i*2} 13q40 30 0 60" fill="none" stroke="#101518" opacity=".28" stroke-width=".8"/>`).join('')}
 <ellipse cx="31" cy="43" rx="24" ry="35" fill="#181b1e" stroke="#64686a" stroke-width="2"/>
 <ellipse cx="31" cy="43" rx="19" ry="29" fill="${c}" stroke="#101414" stroke-width="3"/>
 <path d="M31 12v61M10 43h42M16 22l30 42M16 64l30-42" stroke="#22272a" stroke-width="4.5"/>
 <ellipse cx="31" cy="43" rx="11" ry="15" fill="#282c30" stroke="#141619" stroke-width="2"/>
 <ellipse cx="31" cy="43" rx="6" ry="9" fill="#090c0e" stroke="#686c70"/></g></svg>`;
}
function thumb(c,i){
 const shape=['M4 16 24 6l20 10v20L24 46 4 36Z','M9 9l6-3 5 3v6l7-3V6l6-3 6 4v13l-4 4 4 15-15 7-15-7 4-15-4-4Z','M4 24 21 14l6 3 1 7 6-3 1-8 6-3 4 4-1 15-19 11-21-9Z'][i%3];
 return `<span class="thumb"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="${color(c)}" d="${shape}"/><path fill="#0e12153d" d="M24 26 44 16v20L24 46Z" opacity="${i%3===0?1:0}"/><path fill="#13192166" d="M9 16 24 9l15 7-15 7Z" opacity="${i%3===0?1:0}"/><path d="M12 24l13 6 12-6m-25 5 13 6 12-6m-25 5 13 6 12-6" fill="none" stroke="#08090924"/></svg></span>`;
}

function slots(){
 return `<section class="card ams">${heading('AMS slots',to('Filament','Inventory'))}
 <div class="slots">${[1,2,3,4].map(i=>{
  const s=data.spools.find(x=>x.slot===i);
  return `<button class="slot" data-do="${s?'spool:'+esc(s.id):'slot:'+i}">
  <span class="eyebrow">A${i}</span>${spool(s)}<span class="swatch">${s?esc(s.name):"Available"}</span><strong>${s?esc(s.mat):'Empty'}</strong>
  <small ${s&&s.left<=100?'style="color:var(--amber)"':''}>${s?s.left+' g':'+ Assign'}</small>${progress(s?100*s.left/s.capacity:0,s?.color)}</button>`
 }).join('')}</div><div class="bar"><small>${session?'Manually assigned':'Sample inventory'}</small><small>${data.spools.filter(s=>s.slot).length} / 4 loaded</small></div></section>`;
}
function machine(){
 const n=data.checks.length,done=n===total;
 return `<section class="card hero">${heading('Bambu Lab P1S',session?'<span class="tag amber">Manual</span>':'<span class="tag">Demo print</span>')}
 <div class="machine"><div class="scene"><img src="p1s.svg" alt="Illustration of an enclosed P1S with a four-spool AMS"></div>
 <div class="readout">${session?`<span class="eyebrow">P1S + Original AMS</span><h2>${done?'Setup complete':'Arrival checklist'}</h2>
 <p class="desc">${done?'Use Bambu Handy for live status.':'Check your printer and all four feeders before your first project.'}</p>
 <small>${n} of ${total} checks</small>${progress(n/total*100)}<a class="primary" href="#Setup">${done?'Review setup':n?'Continue setup':'Start setup'} ${ico('arrow')}</a>`:
 `<span class="eyebrow">Simulated job</span><h2>Spiral vase</h2><div class="bar"><div class="big">68%</div><small>1h 24m left</small></div>
 ${progress(68)}<div class="bar"><small>Layer 324 / 476</small><small>PLA</small></div>
 <div class="temps"><div><small>Nozzle</small><div class="line">${ico('tip')}220°C</div></div><div><small>Bed</small><div class="line">${ico('bed')}55°C</div></div></div>`}</div></div></section>`;
}
const safeLink=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
function queue(full=false){
 return `<section class="card">${heading('Print queue',full?action('job','Add project','plus','primary'):to('Queue','View all'))}
 ${full?'<p class="desc">Plan prints in order. Logging a completed project removes it from the queue. Start prints in your slicer.</p>':''}
 ${data.jobs.slice(0,full?undefined:3).map((j,i)=>`<div class="row">${thumb(['#91bde3','#c6b3ec','#f8b180'][i%3],i)}<div class="grow"><h3>${esc(j.name)}</h3>
 <small>${esc(j.mat)} · ${j.g} g · ${duration(j.mins)}</small>${full&&j.notes?`<p class="notes">${esc(j.notes)}</p>`:''}
 ${full&&safeLink(j.url)?external(safeLink(j.url),'Model'):''}</div>
 ${full&&i?iconBtn('up:'+j.id,'Move up','up'):''}
 ${full?action('log:'+j.id,'Log'):''}${iconBtn('job:'+j.id,'Edit '+j.name,'edit')}</div>`).join('')||blank('Save a model and its slicer estimates here.',full?'':action('job','Add project','plus'))}</section>`;
}
function logs(full=false){
 const list=data.logs.filter(l=>!full||[l.name,l.spool,l.mat,l.outcome,l.notes].join(' ').toLowerCase().includes(query.toLowerCase()));
 return list.slice(0,full?undefined:3).map(l=>`<div class="row">
 <span class="symbol ${l.outcome==='Completed'?'':'amber'}">${ico(l.outcome==='Completed'?'check':'close')}</span>
 <div class="grow"><h3>${esc(l.name)}</h3><small>${esc(l.outcome)} · ${duration(l.mins)}${full?' · '+esc(l.date):''}</small>
 ${full?`<small>${esc(l.mat)} · ${esc(l.spool)}</small><p class="notes">${esc(l.notes)}</p>`:''}</div>
 <div class="amount">${l.g} g<small>${money(l.cost)}</small></div>
 ${full?iconBtn('delLog:'+l.id,'Remove log','close'):''}</div>`).join('')||blank(query&&full?'No matching prints.':'Your finished and failed prints will appear here.',query&&full?'':action('log','Log print','plus'));
}
function history(){
 const sum=k=>data.logs.reduce((a,l)=>a+l[k],0);
 return `<div class="stats">${stat('Print time',duration(sum('mins')))}${stat('Filament used',sum('g')+' g') }${stat('Material cost',money(sum('cost')))}</div>
 <section class="card">${heading(data.logs.length+' prints',action('export','Export JSON'))}<label>Search history<input id="search" type="search" placeholder="Model, spool, outcome or notes" value="${esc(query)}"></label><div id="results">${logs(true)}</div></section>`;
}
function inventory(){
 return `<div class="grid"><section class="card">${heading('All spools',action('spool','Add spool','plus','primary'))}
 <p class="desc">Assign a slot or keep a spool on the shelf. Low stock starts at 100 g.</p>
 ${data.spools.map(s=>`<div class="row"><div class="thumb">${spool(s)}</div><div class="grow"><h3>${esc(s.name)} · ${esc(s.mat)}</h3><small>${esc(s.brand)} · ${s.slot?'A'+s.slot:'Shelf'} · ${money(s.price)} / spool</small>${progress(s.left/s.capacity*100,s.color)}</div>
 <div class="amount">${s.left} g<small>${s.left<=100?'Low stock':'of '+s.capacity+' g'}</small></div>${iconBtn('spool:'+s.id,'Edit '+s.name,'edit')}</div>`).join('')||blank('Add the first spool with its net filament weight.')}</section>${slots()}</div>`;
}
function service(){
 return `<section class="card">${heading('Service records',action('service','Add record','plus','primary'))}<p class="desc">Set an optional next check date. Due dates appear here and on the workshop page.</p>
 ${data.service.map(r=>`<div class="row"><span class="symbol">${ico('Service')}</span><div class="grow"><h3>${esc(r.name)}</h3><small>${esc(r.date)} ${r.next?' · Check '+esc(r.next):''}</small><p class="notes">${esc(r.notes)}</p></div>${r.next&&r.next<=today()?'<span class="tag amber">Due</span>':''}${iconBtn('service:'+r.id,'Edit record','edit')}</div>`).join('')||blank('Record your first inspection, cleaning or part replacement.')}</section>`;
}
function tools(){
 return `<section class="card tools">${heading('Workshop links') }${[
 ['https://bambulab.com/en/download/studio','Bambu Studio'],
 ['https://play.google.com/store/apps/details?id=bbl.intl.bambulab.com','Bambu Handy · Android'],
 ['https://makerworld.com/en','MakerWorld'],['https://github.com/OrcaSlicer/OrcaSlicer','OrcaSlicer'],['https://wiki.bambulab.com/en/p1','P1 support']
 ].map(([u,l])=>external(u,l)).join('')}</section>`;
}
function setup(){
 let i=0;
 return `<div class="grid"><section class="card">${heading('Arrival checklist',`<small>${data.checks.length} / ${total}</small>`)}${progress(100*data.checks.length/total)}
 ${checks.map(([label,...items])=>`<h3 style="margin:24px 0 12px">${label}</h3>${items.map(item=>`<label class="check"><input type="checkbox" data-index="${i}" ${data.checks.includes(i++)?'checked':''}>${esc(item)}</label>`).join('')}`).join('')}</section>
 <div class="stack"><section class="card">${heading('Remote access')}<p class="desc">Use normal Wi-Fi with Bambu Handy to check the camera and live print status away from home. Leave LAN Only off for this workflow. No Raspberry Pi is needed.</p><p class="desc">PrintOS syncs workshop records separately. It never contacts your P1S or starts a print. Keep your printer access code and passwords out of notes.</p>${external('https://cdn1.bambulab.com/trust-center/file/Security-White-Paper%28en%29.pdf','Bambu network guide')}</section><section class="card tools">${heading('Optional ThinkCentre host')}<p class="desc">Start with Wi-Fi and Bambu Handy. To collect status when PrintOS is closed, you could later run Home Assistant on your ThinkCentre while it’s awake. Check the P1S firmware and connection options before choosing a mode.</p><p class="desc">No host is connected. Keep printer credentials on the home computer. Never put them in GitHub or a project note.</p>${to('ThinkCentre','Open ThinkCentre plan')}</section>${tools()}</div></div>`;
}
function dashboard(){
 const due=data.service.filter(r=>r.next&&r.next<=today()).length;
 return `${due?`<div class="bar card" style="margin-bottom:16px">${due} maintenance checks due ${to('Service','Review')}</div>`:''}
 ${quickTools()}<div class="grid">${machine()}${slots()}${queue()}<section class="card">${heading('Recent prints',to('History','History'))} ${logs()}</section></div>`;
}
function render(){
 releaseTool();
 
 screen=Math.max(0,tabs.indexOf(location.hash.slice(1)));
 document.title='PrintOS · '+titles[screen];
 $('nav').innerHTML=tabs.map((t,i)=>`<a href="#${t}" title="${titles[i]}" aria-label="${titles[i]}" ${screen===i?'aria-current="page"':''}>${ico(t)}${t}</a>`).join('')+action('more','More','more','more-nav'+(screen>=4?' selected':''));
 $('#side').innerHTML=`<button data-do="account" aria-label="Account"><span class="symbol">${ico(session?'cloud':'user')}</span><div class="grow">${session?'My workshop':'Demo mode'}<small>${session?'Planner account':'Sign in to sync'}</small></div></button>`;
 $('header').innerHTML=`<div><h1>${titles[screen]}</h1><small>${tabs[screen]==='ThinkCentre'?'Host planning · No live connection':['Vault','Preflight'].includes(tabs[screen])?'Files stay in this browser':tabs[screen]==='Camera'?'Local video preview':tabs[screen]==='Viewer'?'Local STL preview':session?'Private records · Manual entry':'PrintOS demo · Sample data only'}</small></div>
 <div class="actions">${session?iconBtn('account','My account','user'):action('account','Sign in','','secondary')}${action('log','Log print','plus','primary')}</div>`;
 $('main').innerHTML=[dashboard,()=>queue(true),inventory,history,service,setup,calculator,viewer,analytics,calibration,camera,vault,preflight,hostPage,upgradePage][screen]();
 mountTool(tabs[screen]);
 $('footer').innerHTML=`<span>${session?'Synced records · No live printer connection':'Demo workshop resets on reload. Local vault stays on this device. Sign in for your own records.'}</span><div class="actions">${session?action('sync','Refresh','cloud','ghost'):''} ${to('Setup','Setup & links')}</div>`;
}

function modal(title,contents,submit,fn,remove=''){
 dialog.innerHTML=`<form><div class="bar"><h2 id="title">${esc(title)}</h2>${iconBtn('close','Close','close')}</div>
 ${contents}<div class="error" role="alert"></div>${submit?`<div class="bar">${remove?action('delete:'+remove,'Delete','','red'):action('close','Cancel','','ghost')}<button type="submit" class="primary">${esc(submit)}</button></div>`:''}</form>`;
 const form=dialog.querySelector('form');
 form.onsubmit=e=>{
  e.preventDefault();
  if(!fn)return;
  const v=Object.fromEntries(new FormData(form));
  for(const k of Object.keys(v))if(k!=='password')v[k]=v[k].trim();
  work(()=>fn(v),['Save original to vault','Edit model','Remove local model?'].includes(title)?'Local vault updated':!session&&title!=='Sign in'?'Demo updated for this visit':'');
 };
 if(!dialog.open)dialog.showModal();
}
const field=(name,label,value='',type='text',opts='required')=>`<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${opts} maxlength="140"></label>`;
const num=(name,label,value='',min=1,max=99999,step=1)=>field(name,label,value,'number',`required min="${min}" max="${max}" step="${step}"`);
const select=(name,label,items,val)=>`<label>${esc(label)}<select name="${name}">${items.map(x=>{const [k,l]=Array.isArray(x)?x:[x,x];return `<option value="${esc(k)}" ${String(k)===String(val)?'selected':''}>${esc(l)}</option>`}).join('')}</select></label>`;
const notes=v=>`<label>Notes (optional)<textarea name="notes" maxlength="2000" rows="2">${esc(v)}</textarea></label>`;
const pair=(a,b)=>`<div class="pair">${a}${b}</div>`;
const mat=v=>select('mat','Material',materials,v);
const mustName=v=>{if(!v.name)throw Error('Enter a name.')};
const find=(list,id)=>data[list].find(x=>x.id===id);
async function put(list,id,record){
 const next=structuredClone(data);
 if(id)Object.assign(next[list].find(x=>x.id===id),record);
 else next[list].push({...record,id:uid()});
 if(list==='service')next.service.sort((a,b)=>b.date.localeCompare(a.date));
 await commit(next);
}
function account(){
 if(session)return modal('My workshop',`<p>${esc(session.user.email)}</p><p class="desc">Your Planner sign-in protects these separate PrintOS records. Auto-refresh pauses while you use local tools. Workshop JSON excludes local STL files. Download those separately before clearing browser storage.</p>${action('sync','Refresh records','cloud')} ${action('export','Export workshop JSON')} ${action('logout','Sign out of PrintOS','','red')}`);
 modal('Sign in',`<p class="desc">Use your existing LeviOS Planner account. Demo changes stay separate. Your PrintOS records sync across signed-in devices.</p>${field('email','Planner email','','email','required autocomplete="username"')}${field('password','Planner password','','password','required autocomplete="current-password"')}<small>Use your account password here. Never enter your printer access code. Close the tab or sign out when finished.</small>`,'Sign in',v=>login(v.email,v.password));
}
function editJob(id,defaults={}){
 const j=find('jobs',id)||defaults;
 modal(id?'Edit project':'Add project',field('name','Project name',j.name)+mat(j.mat)+pair(num('g','Estimated grams',j.g),num('mins','Estimated minutes',j.mins))+field('url','Model link (optional, HTTPS)',j.url,'url','')+notes(j.notes),id?'Save project':'Add to queue',v=>{
  mustName(v);if(v.url&&!safeLink(v.url))throw Error('Use an HTTPS link without credentials.');
  return put('jobs',id,{...v,g:+v.g,mins:+v.mins});
 },id?'jobs:'+id:'');
}
function editSpool(id,slot){
 const s=find('spools',id)||{};
 modal(id?'Edit spool':'Add spool',pair(field('name','Color name',s.name),field('color','Swatch',s.color||'#b7f577','color'))+
 pair(field('brand','Brand',s.brand||'Bambu Lab'),mat(s.mat))+
 pair(num('capacity','Full weight (g)',s.capacity??1000),num('left','Remaining (g)',s.left??1000,0))+
 pair(num('price','Full price ($)',s.price,0,99999,.01),select('slot','Location',[[0,'Shelf'],...[1,2,3,4].map(n=>[n,'A'+n])],slot||s.slot))+
 '<small>Use net filament weight. Assigning an occupied slot moves its previous spool to the shelf.</small>',id?'Save spool':'Add spool',v=>{
 mustName(v);if(!v.brand)throw Error('Enter a brand.');
 if(+v.left>+v.capacity)throw Error('Remaining weight exceeds the full spool.');
 const next=structuredClone(data);
 const record={...v,capacity:+v.capacity,left:+v.left,price:+v.price,slot:+v.slot,id:id||uid()};
 for(const x of next.spools)if(x.slot===record.slot)x.slot=0;
 if(id)Object.assign(next.spools.find(x=>x.id===id),record);else next.spools.push(record);
 return commit(next);
 },id?'spools:'+id:'');
}
function assign(slot){
 const choices=data.spools.map(s=>[s.id,`${s.slot?'A'+s.slot:'Shelf'} · ${s.name} ${s.mat} · ${s.left} g`]);
 if(!choices.length)return editSpool(null,slot);
 modal('Load A'+slot,select('spool','Move existing spool',choices)+action('newAt:'+slot,'Add a new spool','plus'),'Assign slot',v=>put('spools',v.spool,{slot}));
}
function logPrint(id){
 const j=find('jobs',id)||{};
 const stock=data.spools.filter(x=>x.left).sort((a,b)=>(a.slot||5)-(b.slot||5));
 const inputs=stock.map((s,i)=>num('used'+i,`${s.slot?'A'+s.slot:'Shelf'} · ${s.name} ${s.mat} (${s.left} g left)`,0,0,s.left)).join('');
 modal('Log print',field('name','Project name',j.name)+pair(field('date','Print date',today(),'date','required max="'+today()+'"'),num('mins','Minutes',j.mins,0))+
 select('outcome','Result',['Completed','Failed','Stopped'])+
 (stock.length?`<div><h3>Filament used (g)</h3><p class="desc">Include supports and purge. ${id?'Estimate was '+j.g+' g. ':''}Enter grams per spool to deduct stock.</p>${inputs}</div>`:'')+
 `<details ${stock.length?'':'open'}><summary>Untracked material</summary>${pair(num('other','Grams',stock.length?0:(j.g||0),0),num('rate','Price / kg ($)',20,0,9999,.01))} ${mat(j.mat)}</details>
 <div class="bar"><small>Material cost</small><strong id="cost"></strong></div><small id="energy"></small>`+notes(''),'Save print',v=>{
  mustName(v);
  const next=structuredClone(data),usage=compute(v);
  usage.energy=powerCost(+v.mins, rates());
  if(!usage.g)throw Error('Enter grams for a spool or untracked material.');
  for(const u of usage.used)next.spools.find(x=>x.id===u.id).left-=u.g;
  next.logs.unshift({id:uid(),name:v.name,date:v.date,mins:+v.mins,outcome:v.outcome,notes:v.notes,...usage});
  next.logs.sort((a,b)=>b.date.localeCompare(a.date));
  if(id&&v.outcome==='Completed')next.jobs=next.jobs.filter(x=>x.id!==id);
  return commit(next);
 });
 function compute(v){
  const used=stock.map((s,i)=>({id:s.id,name:s.name,mat:s.mat,g:+v['used'+i],price:s.price/s.capacity})).filter(u=>u.g);
  const extra=+v.other;
  return {used,otherMat:v.mat,g:extra+used.reduce((n,u)=>n+u.g,0),cost:used.reduce((n,u)=>n+u.price*u.g,extra*v.rate/1000),
   mat:[...new Set([...used.map(u=>u.mat),...(extra?[v.mat]:[])])].join(', '),
   spool:[...used.map(u=>u.name+' '+u.g+' g'),...(extra?['Untracked '+extra+' g']:[])].join(' / ')};
 }
 const form=dialog.querySelector('form');
 form.oninput=()=>{
  const v=Object.fromEntries(new FormData(form)),price=compute(v).cost,energy=powerCost(+v.mins||0,rates());
  $('#cost').textContent=money(price);
  $('#energy').textContent='With estimated power '+money(price+energy)+' · Change power assumptions in Calculator.';
 };
 form.oninput();
}
function editService(id){
 const r=find('service',id)||{};
 modal(id?'Edit service':'Add service',field('name','Service or inspection',r.name)+pair(field('date','Performed',r.date||today(),'date','required max="'+today()+'"'),field('next','Next check',r.next,'date',''))+notes(r.notes),'Save record',v=>{
 mustName(v);if(v.next&&v.next<v.date)throw Error('Next check must follow the service date.');
 return put('service',id,v);
 },id?'service:'+id:'');
}
function remove(list,id){
 const r=find(list,id);
 modal('Delete record?',`<p>Remove <strong>${esc(r.name)}</strong> from this workshop?</p>${list==='logs'?'<small>Filament use stays deducted. Adjust the remaining weight in Filament if needed.</small>':''}`,'Delete',()=>commit({...data,[list]:data[list].filter(x=>x.id!==id)}));
}
function download(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='printos-'+(session?'':'demo-')+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-do]');
 if(!btn||(busy&&btn.dataset.do!=='stopCam'))return;
 const [cmd,id,key]=btn.dataset.do.split(':');
 switch(cmd){
 default:toolAction(cmd,id);break;
 case 'account':account();break;
 case 'close':dialog.close();break;
 case 'job':editJob(id);break;
 case 'log':logPrint(id);break;
 case 'service':editService(id);break;
 case 'spool':editSpool(id);break;
 case 'slot':assign(+id);break;
 case 'newAt':editSpool(null,+id);break;
 case 'delete':remove(id,key);break;
 case 'delLog':remove('logs',id);break;
 case 'up':{
  const jobs=[...data.jobs],i=jobs.findIndex(x=>x.id===id);
  if(i>0){[jobs[i-1],jobs[i]]=[jobs[i],jobs[i-1]];work(()=>commit({...data,jobs}))}break;
 }
 case 'export':download();break;
 case 'sync':dialog.close();refresh();break;
 case 'logout':work(async()=>{
  const token=session.access_token;
  reset();demo=samples();data=demo;
  try{await api('/auth/v1/logout?scope=local','POST',undefined,token)}catch{toast('Signed out locally. Remote session revocation could not be verified.')}
 });break;
 }
});
document.addEventListener('input',e=>{
 if(e.target.id==='search'){query=e.target.value;$('#results').innerHTML=logs(true)}
});
document.addEventListener('change',e=>{
 const el=e.target;if(el.dataset.task)return hostTask(el);if(el.dataset.index===undefined)return;
 if(busy){el.checked=!el.checked;return}
 const i=+el.dataset.index,checks=new Set(data.checks);
 if(el.checked)checks.add(i);else checks.delete(i);
 work(()=>commit({...data,checks:[...checks]})).then(()=>document.querySelector('[data-index="'+i+'"]')?.focus({preventScroll:true}));
});
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.replaceChildren()});
window.addEventListener('hashchange',()=>{if(dialog.open&&!busy)dialog.close();query='';render();window.scrollTo(0,0)});
window.addEventListener('focus',()=>refresh(true));
document.addEventListener('visibilitychange',()=>refresh(true));
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
setInterval(()=>refresh(true),30000);
async function init(){
 try{session=JSON.parse(sessionStorage.getItem(sessionKey))}catch{}
 if(session){
  busy=true;$('main').innerHTML='<p class="empty">Opening your workshop…</p>';
  try{await loadCloud()}catch{reset();toast('Sync unavailable. Sign in again to open your workshop.')}
  busy=false;
 }
 render();
}
init();
