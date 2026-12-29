'use strict';
let releaseTool=()=>{}, calcDraft=null,period='all';
function clearTools(){calcDraft=null;period='all';releaseTool();forgetMesh();forgetPlate();resetHost()}
function quickTools(){
 return `<div class="shortcuts">${['Vault','Viewer','Preflight','Calculator','Analytics','Calibration','Camera','ThinkCentre','Upgrades'].map((t,i)=>`<a href="#${t}">${ico(t)}${['Model vault','View STL','Plate check','Estimate cost','Analytics','Calibration','Live camera','Host plan','Upgrade library'][i]}</a>`).join('')}</div>`
}
function mountTool(tab){
 releaseTool=()=>{};
 if(tab==='ThinkCentre')releaseTool=mountHost();
 if(tab==='Vault')releaseTool=mountVault();
 if(tab==='Preflight')releaseTool=mountPlate();
 if(tab==='Viewer')releaseTool=mountViewer();
 if(tab==='Calculator')mountCalc();
 if(tab==='Camera')releaseTool=mountCam();
 if(tab==='Analytics')$('#range').onchange=e=>{period=e.target.value;$('#report').innerHTML=report()};
}
function toolAction(cmd,id){
 switch(cmd){
 case 'tryReport':reportRead++;replaceHostReport({sample:true,measured:'Illustrative values only',arch:'x86_64',linux:true,cpus:4,ramGiB:16,availableGiB:6,freeGiB:80,engine:null,compose:null,portBusy:false});break;
 case 'clearReport':reportRead++;replaceHostReport(null);break;
 case 'more':modal('Workshop tools',`<div class="toolMenu">${tabs.slice(4).map((t,i)=>`<a href="#${t}" data-do="close">${ico(t)} ${titles[i+4]}</a>`).join('')}</div>`);break;
 case 'profile':editProfile(id);break;
 case 'saveMesh':saveCurrent();break;
 case 'fromMesh':editJob(null,{name:meshName()});break;
 case 'rates':{
  const form=$('#estimate');if(!form.reportValidity())break;
  const {watts,rate}=readCalc(form);
  work(()=>commit({...data,power:{watts,rate}}),'Power settings saved');break
 }
 case 'queueEstimate':{
  const form=$('#estimate');if(!form.reportValidity())break;
  const v=readCalc(form),r=estimate(v);
  if(!r.grams||!v.minutes){toast('Enter weight and time first.');break}
  const mats=[...new Set(v.parts.filter(x=>x.part+x.waste).map(x=>x.mat))];
  editJob(null,{name:v.title,g:Math.ceil(r.grams),mins:v.minutes,mat:mats[0],notes:'Estimated '+money(r.total)+' for '+v.count+' pieces including '+money(r.energy)+' power. '+mats.join(' / ')});break
 }
 }
}
const powerCost=(mins,{watts,rate})=>watts*mins/60000*rate;
const rates=()=>data.power&&[data.power.watts,data.power.rate].every(n=>Number.isFinite(n)&&n>=0)?data.power:{watts:100,rate:.17};
function estimate(v){
 const grams=v.parts.reduce((a,p)=>a+p.part+p.waste,0);
 const plastic=k=>v.parts.reduce((a,p)=>a+p[k]*p.kilo/1000,0);
 const material=plastic('part'),waste=plastic('waste'),energy=powerCost(v.minutes,v);
 const total=material+waste+energy+v.extra;
 return {grams,material,waste,energy,total,unit:total/v.count};
}
function calculator(){
 const v=calcDraft||{...rates(),count:1,minutes:150,title:'',extra:0};
 return `<div class="grid"><form id="estimate" class="card">
 ${heading('One build plate')}${select('source','Start from',['Custom estimate',...(v.source==='Plate import'?['Plate import']:[]),...data.jobs.map(j=>[j.id,j.name])],v.source)}
 ${pair(num('minutes','Print time (min)',v.minutes,0),num('count','Pieces on plate',v.count))}
 ${v.source==='Plate import'?'<small>Imported from '+esc(v.title)+'. Model grams include total sliced usage.</small>':''}
 <p class="desc">Use grams for the whole plate. If your slicer total already includes purge and supports, enter it under model and leave waste at zero.</p>
 <div id="ingredients">${[0,1,2,3].map(i=>{
 const p=v.parts?.[i],s=data.spools.find(x=>x.slot===i+1);
 return `<div class="ingredient" ${i&&!p?.part&&!p?.waste?'hidden':''}>
 ${select('spool'+i,'Material '+(i+1),[['','Custom price'],...data.spools.map(x=>[x.id,(x.slot?'A'+x.slot:'Shelf')+' · '+x.name+' '+x.mat])],p?.spool??s?.id)}
 <div class="trio">${num('part'+i,'Model (g)',p?.part??(i?0:80),0,99999,.01)}${num('waste'+i,'Waste (g)',p?.waste??0,0,99999,.01)}${num('kilo'+i,'$ / kg',p?.kilo??(s?+(1000*s.price/s.capacity).toFixed(2):20),0,99999,.01)}</div></div>`}).join('')}</div>
 ${action('addLine','Add material','plus','secondary')}
 ${heading('Power & extras') }${pair(num('watts','Average watts',v.watts,0,9999,.1),num('rate','Electricity ($ / kWh)',v.rate,0,99,.0001))}
 ${num('extra','Other costs per plate ($)',v.extra,0,99999,.01)}
 <small>Starting values are examples. Use measured average power and your local electricity rate. Saved power settings also apply to future print logs.</small>
 ${action('rates','Save power settings','check')}
 </form><section class="card estimateCard"><div id="totals" aria-live="polite"></div>${action('queueEstimate','Add to queue','plus','primary')}<p class="desc">Estimates leave spool balances unchanged.</p></section></div>`;
}
function readCalc(form){
 const v=Object.fromEntries(new FormData(form));
 return {title:find('jobs',v.source)?.name||(v.source==='Plate import'?calcDraft?.title:'')||'',source:v.source,count:+v.count,minutes:+v.minutes,watts:+v.watts,rate:+v.rate,extra:+v.extra,
 parts:[0,1,2,3].map(i=>({spool:v['spool'+i],part:+v['part'+i],waste:+v['waste'+i],kilo:+v['kilo'+i],mat:find('spools',v['spool'+i])?.mat||find('jobs',v.source)?.mat||(v.source==='Plate import'?calcDraft?.parts?.[i]?.mat:null)||'PLA'}))}
}
function mountCalc(){
 const form=$('#estimate'),el=k=>form.elements.namedItem(k),rows=[...form.querySelectorAll('.ingredient')];
 const add=$('[data-do="addLine"]');
 function draw(){
  add.hidden=!rows.some(r=>r.hidden);
  const out=$('#totals');
  if(!form.checkValidity()){out.innerHTML='<p class="desc">Check your entries to see a total.</p>';return}
  const v=calcDraft=readCalc(form),r=estimate(v);
  const totals=new Map();
  for(const p of v.parts)if(p.spool)totals.set(p.spool,(totals.get(p.spool)||0)+p.part+p.waste);
  const low=[...totals].map(([id,g])=>{const s=find('spools',id);return s&&g>s.left?`<p class="desc red">${esc(s.name)} is ${+(g-s.left).toFixed(2)} g short.</p>`:''}).join('');
  out.innerHTML=`<span class="eyebrow">Estimated plate cost</span><div class="big green">${money(r.total)}</div>
  <p class="desc">${money(r.unit)} per piece · ${+r.grams.toFixed(2)} g · ${duration(v.minutes)}</p>
  <div class="split">${[r.material,r.waste,r.energy,v.extra].map(n=>`<i style="flex:${n}"></i>`).join('')}</div>
  ${[['Model',r.material],['Waste',r.waste],['Electricity',r.energy],['Extras',v.extra]].map(([k,n])=>`<div class="row"><span class="grow">${k}</span>${money(n)}</div>`).join('')}${low}`;
 }
 add.onclick=()=>{const row=rows.find(r=>r.hidden);if(row){row.hidden=false;row.querySelector('select').focus()}draw()};
 form.onsubmit=e=>e.preventDefault();
 form.oninput=e=>{
  const k=e.target.name;
  if(k==='source'){
   const j=find('jobs',e.target.value);
   if(j){el('minutes').value=j.mins;rows.forEach((row,i)=>{el('part'+i).value=i?0:j.g;el('waste'+i).value=0});el('count').value=1;
   const match=data.spools.find(s=>s.mat===j.mat);el('spool0').value=match?.id||'';el('kilo0').value=match?(match.price*1000/match.capacity).toFixed(2):20}
  }
  if(k.startsWith('spool')){
   const s=find('spools',e.target.value);
   if(s)el('kilo'+k.slice(-1)).value=(s.price*1000/s.capacity).toFixed(2);
  }
  draw()
 };
 draw();
}
function analytics(){
 return `<div class="bar filter"><p class="desc">Based on logged prints, including failed and stopped jobs.</p>
 <label>Period<select id="range">${[['all','All time'],['month','This month'],['30','Last 30 days'],['7','Last 7 days']].map(([k,v])=>`<option value="${k}" ${period===k?'selected':''}>${v}</option>`).join('')}</select></label></div><div id="report">${report()}</div>`;
}
function summarize(list){
 const sum=(arr,key)=>arr.reduce((n,x)=>n+(Number.isFinite(x[key])?x[key]:0),0);
 const lost=list.filter(l=>l.outcome!=='Completed');
 return {n:list.length,completed:list.length-lost.length,mins:sum(list,'mins'),grams:sum(list,'g'),cost:sum(list,'cost'),energy:sum(list,'energy'),waste:sum(lost,'cost'),lost:sum(lost,'g')};
}
function report(){
 const now=today(),cut=new Date(now+'T12:00Z');
 if(['30','7'].includes(period))cut.setUTCDate(cut.getUTCDate()-Number(period)+1);
 const first=period==='all'?'':period==='month'?now.slice(0,7)+'-01':cut.toISOString().slice(0,10);
 const list=data.logs.filter(l=>l.date>=first&&l.date<=now);
 if(!list.length)return `<section class="card">${blank('No prints in this period. Choose another period or record a print.',action('log','Log print','plus'))}</section>`;
 const r=summarize(list),byMonth=new Map(),byMat=new Map();
 const add=(m,k,n)=>m.set(k,(m.get(k)||0)+n);
 for(const l of list){
  add(byMonth,l.date.slice(0,7),l.cost);
  let remainder=l.g;
  for(const u of l.used||[]){add(byMat,u.mat,u.g);remainder-=u.g}
  if(remainder>0)add(byMat,l.used?.length?l.otherMat||'Untracked':l.mat,remainder)
 }
 function bars(entries,format){
  const max=Math.max(...entries.map(x=>x[1]),.001);
  return entries.map(([k,v])=>`<div class="bar"><span>${esc(k)}</span><b>${format(v)}</b></div>${progress(v*100/max)}`).join('');
 }
 return `<div class="stats">${stat(r.completed+' / '+r.n+' completed',Math.round(100*r.completed/r.n)+'%')}${stat('Print time',duration(r.mins))}${stat('Material spend',money(r.cost))}</div>
 <div class="grid"><section class="card">${heading('Material cost by month')}${bars([...byMonth].sort((a,b)=>b[0].localeCompare(a[0])),money)}</section>
 <section class="card">${heading('Filament used',`<small>${r.grams} g</small>`)}${bars([...byMat].sort((a,b)=>b[1]-a[1]),x=>x+' g')}</section>
 <section class="card">${heading('Outcomes',to('History','History'))} ${bars(['Completed','Failed','Stopped'].map(k=>[k,list.filter(l=>l.outcome===k).length]),String)}
 <p class="desc">Failed and stopped prints used ${r.lost} g of filament costing ${money(r.waste)}.</p></section>
 <section class="card">${heading('Estimated electricity')}<div class="big">${money(r.energy)}</div><p class="desc">Power recorded on ${list.filter(l=>Number.isFinite(l.energy)).length} of ${r.n} prints. Older logs without an estimate are excluded.</p>${to('Calculator','Power settings')}</section></div>`;
}

const stages=[
 ['temp','Nozzle temperature','°C','Compare tower sections within the filament maker’s range. Check bridging, layer bonding and surface quality.',1,300],
 ['speed','Maximum volumetric speed','mm³/s','Look for the first visible flow defect in a speed test. Record the working limit you chose below that point.',.01,1000],
 ['pa','Pressure advance','K','Compare the corners and line ends. Save the value with the smallest gaps and bulges.',0,10],
 ['flow','Flow ratio','ratio','Compare flat patches for gaps or ridges. Record the final slicer ratio, not the patch label.',.01,5],
 ['ret','Retraction','mm','Test stringing and inspect the restart seam. Save the shortest clean result.',0,100]];
function calibration(){
 return `<div class="grid"><section class="card">${heading('Filament profiles',action('profile','New profile','plus','primary'))}
 <p class="desc">Save your results by spool, nozzle and build plate. Apply the values in your slicer.</p>
 ${data.calibrations.slice().reverse().map(r=>{
 const filled=stages.filter(([k])=>r[k]!==''&&r[k]!=null);
 return `<article class="record"><div class="bar"><h3>${esc(r.name)}</h3>${iconBtn('profile:'+r.id,'Edit '+r.name,'edit')}</div>
 <small>${esc(r.nozzle)} mm · ${esc(r.plate)} · ${esc(r.date)}</small>${progress(100*filled.length/stages.length)}
 <small>${filled.length} / ${stages.length} tests recorded</small>
 ${filled.map(([k,t,u])=>`<div class="bar"><span>${t}</span><strong>${esc(r[k])} ${u}</strong></div>`).join('')}
 <p class="notes">${esc(r.notes)}</p></article>`
 }).join('')||blank('Start with the profile you use most. Add results as you run each test.',action('profile','Start a profile','plus'))}</section>
 <section class="card">${heading('Calibration sequence')}<p class="desc">Run the printer’s built-in calibration first. For filament tuning, change one setting at a time and compare test prints.</p>
 ${stages.map(([,t,,hint],i)=>`<details class="stage" ${i?'':'open'}><summary>0${i+1} · ${t}</summary><p class="desc">${hint}</p></details>`).join('')}
 ${external('https://github.com/OrcaSlicer/OrcaSlicer/wiki/calibration_guide','OrcaSlicer guide')}</section></div>`;
}
function editProfile(id){
 const r=find('calibrations',id)||{};
 modal(id?'Edit calibration':'New calibration',
 (data.spools.length?select('stock','Fill name from spool',[['','Custom profile'],...data.spools.map(s=>[s.id,[s.brand,s.name,s.mat].join(' ')])],r.stock):'')+
 field('name','Profile name',r.name)+pair(select('nozzle','Nozzle (mm)',['0.2','0.4','0.6','0.8'],r.nozzle||'0.4'),field('date','Test date',r.date||today(),'date','required max="'+today()+'"'))+
 field('plate','Build plate',r.plate||'Textured PEI')+
 '<small>Leave untested results blank. These records never change printer settings.</small>'+
 stages.map(([k,t,u,,lo,hi])=>field(k,t+' ('+u+')',r[k],'number',`min="${lo}" max="${hi}" step="any"`)).join('')+
 notes(r.notes),'Save profile',v=>{mustName(v);return put('calibrations',id,v)},id?'calibrations:'+id:'');
 const picker=dialog.querySelector('[name=stock]');
 if(picker)picker.onchange=()=>{if(picker.value)dialog.querySelector('[name=name]').value=picker.selectedOptions[0].text.slice(0,140)};
}
function camera(){
 return `<div class="grid"><section class="card">${heading('Camera monitor','<span class="tag amber" id="camState">Off</span>')}
 <div class="monitor"><video hidden muted playsinline id="feed"></video><div id="standby">${ico('Camera')}<h3>No video selected</h3><small>Live preview on this device</small></div></div>
 <p role="status" class="desc" id="camMsg">Only choose the tab showing your camera.</p>
 <div class="camButtons">${action('shareTab','Mirror camera tab','Camera','primary')}${action('webcam','Device camera','Camera')}${action('stopCam','Stop preview','close','red secondary')}${action('expandCam','Fullscreen','out')}</div>
 <p class="desc">PrintOS displays the selected video locally without audio. No recording, uploads or video sync. Leaving Camera stops the preview.</p></section>
 <section class="card tools">${heading('Google Nest')}<p class="desc">1. Open your camera in a separate tab. Sign in there and select the printer view.</p>
 ${external('https://home.google.com/','Open Google Home')}${external('https://home.nest.com/','Open Nest web app')}
 <p class="desc">2. On desktop, return here and choose <strong>Mirror camera tab</strong>. Select the Google tab in the browser picker. Leave that tab open.</p>
 <p class="desc">3. If tab sharing is unavailable or the picture is black, watch in Google Home or Nest directly. For older cameras, try the original Nest web app.</p>
 <small>Device camera uses a camera attached to this phone or computer. It does not connect to your Nest account.</small>
 ${external('https://support.google.com/googlehome/answer/9241220','Google camera help')}</section></div>`;
}
function mountCam(){
 const feed=$('#feed'),msg=$('#camMsg'),state=$('#camState'),standby=$('#standby');
 const button=k=>document.querySelector('[data-do="'+k+'"]');
 const tab=button('shareTab'),cam=button('webcam'),stop=button('stopCam'),expand=button('expandCam');
 let current=null,serial=0;
 const close=s=>s?.getTracks().forEach(t=>t.stop());
 function end(text){
  serial++;close(current);current=null;feed.srcObject=null;
  feed.hidden=stop.hidden=expand.hidden=true;standby.hidden=false;
  state.textContent='Off';state.className='tag amber';msg.textContent=text;
  tab.disabled=!navigator.mediaDevices?.getDisplayMedia;cam.disabled=!navigator.mediaDevices?.getUserMedia;
 }
 async function start(local){
  end('Choose the video source in your browser.');const ticket=serial;
  tab.disabled=cam.disabled=true;
  let stream;
  try{
   stream=local?await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false}):
    await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:false,monitorTypeSurfaces:'exclude',selfBrowserSurface:'exclude',surfaceSwitching:'exclude'});
   if(ticket!==serial){close(stream);return}
   const track=stream.getVideoTracks()[0];
   if(!local&&track.getSettings().displaySurface!=='browser'){
    close(stream);end('Only browser tabs are supported. Select the camera tab in Chrome or Edge.');return
   }
   current=stream;track.onended=()=>{if(ticket===serial)end('Preview stopped.')};
   feed.srcObject=stream;feed.hidden=stop.hidden=false;standby.hidden=true;
   await feed.play();if(ticket!==serial)return;
   state.className='tag';state.textContent=local?'Device camera':'Tab preview';
   msg.textContent=local?'Showing this device’s camera.':'Showing the selected tab. Check the source for camera status.';
   expand.hidden=!feed.requestFullscreen&&!feed.webkitEnterFullscreen;
  }catch(e){
   close(stream);if(ticket===serial)end(e.name==='NotAllowedError'?'Preview canceled or permission denied.':'Video unavailable. Check browser support or use Google Home directly.');
  }
 }
 tab.onclick=()=>start(false);cam.onclick=()=>start(true);stop.onclick=()=>end('Preview stopped.');
 expand.onclick=async()=>{try{if(feed.requestFullscreen)await feed.requestFullscreen();else feed.webkitEnterFullscreen()}catch{msg.textContent='Fullscreen is unavailable.'}};
 end(navigator.mediaDevices?.getDisplayMedia?'Select a camera tab or preview this device’s camera.':'Tab mirroring is unavailable here. Open Google Home directly for Nest.');
 const leave=()=>end('Preview stopped.');
 window.addEventListener('pagehide',leave);
 return ()=>{window.removeEventListener('pagehide',leave);leave()};
}
