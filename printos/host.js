'use strict';
// Only these task IDs belong in the synced workshop. Machine reports live in memory.
const hostGuide='https://github.com/LeviMunk/levimunk.github.io/tree/main/printos/thinkcentre';
const hostSteps=[
 ['Before arrival','Check the ThinkCentre',[
  ['download','Extract the Linux kit','Use a new folder on the ThinkCentre. Review the Python helper and open a terminal in that folder. It runs without installing a service.'],
  ['baseline','Measure available resources','Run the check while idle, then during a TableOS rehearsal. Load the busier report here. No Docker or printer is needed for the archive.','python3 printos_host.py check --report'],
  ['table','Confirm a TableOS baseline','Play a familiar scene and check input, sound and animation. Note sleep behavior. Background tasks pause while the host sleeps.']
 ]],
 ['Before arrival','Test a local archive',[
  ['inbox','Prepare the Inbox','Create the two local folders. Copy a finished STL or 3MF directly into ~/PrintOS/Inbox and wait 30 seconds. The browser vault stays separate.','python3 printos_host.py init'],
  ['preview','Review the copy list','Confirm only your intended model files appear. This is a preview.','python3 printos_host.py archive'],
  ['verify','Copy, verify and reopen a model','Run only after reviewing the list. Check the file in ~/PrintOS/Archive, then run the preview again. It should find no new copies.','python3 printos_host.py archive --apply\npython3 printos_host.py verify'],
  ['backup','Test a second copy','Back up the Archive folder and exported workshop JSON on a separate device. Restore one file and reopen it. A local archive alone cannot cover a failed disk.']
 ]],
 ['Printer required','Prove the stock setup',[
  ['handover','Complete the used P1S checks','Confirm the previous owner unbound it. Record firmware and hours privately. Check calibration and all four AMS slots using Printer setup.'],
  ['handy','Test Handy away from Wi-Fi','Keep Bambu Cloud and Handy for remote access. Check status over mobile data. Leave LAN Only and Developer Mode off for this plan.'],
  ['compare','Compare a real sliced job','Check the .gcode.3mf in Plate check. Compare time, colors and estimated grams against Bambu Studio. Log the outcome once.'],
  ['decision','Decide whether extra monitoring helps','After roughly ten successful prints, identify one issue Handy does not solve. The archive works on its own if you stop here.']
 ]],
 ['Optional · after arrival','Trial monitoring',[
  ['budget','Confirm the host has room','Reuse an existing Home Assistant if available. Otherwise load the host report, confirm Docker storage, and check for an existing printos-monitor project or volume. Use the guide before launching anything.'],
  ['trial','Start the local trial','Follow section 5 of the guide. Open the local console on the ThinkCentre at 127.0.0.1:18123. The template limits CPU and memory and leaves automatic restart off.'],
  ['sensor','Compare live readings','Add the community ha-bambulab integration using the cloud option inside Home Assistant. Compare state, temperatures and active tray against a supervised print. Check Handy still works.'],
  ['event','Verify one finish notification','Use a Print finished trigger and a persistent notification inside Home Assistant. Confirm one alert per job. Keep the stock phone alerts and manual spool deductions.'],
  ['rehearse','Test rollback before game night','Run the same TableOS scene again with monitoring active. Pause the services below and confirm TableOS and Handy still work. Back up Home Assistant before considering unattended use.']
 ]]
];
const hostTasks=hostSteps.flatMap(s=>s[2].map(t=>t[0]));
const validHostPlan=v=>v===undefined||(Array.isArray(v)&&new Set(v).size===v.length&&v.every(x=>hostTasks.includes(x)));
let localReport=null,openHostStep=null,reportRead=0;
function resetHost(){localReport=null;openHostStep=null;reportRead++}
function readHost(text){
 const raw=JSON.parse(text);
 const version=v=>v===null||typeof v==='string'&&/^\d{1,4}\.\d{1,4}(?:\.\d{1,5})?$/.test(v);
 const metric=v=>v===null||Number.isFinite(v)&&v>=0&&v<=1e9;
 if(!raw||raw.schema!=='printos.host.v1'||typeof raw.linux!=='boolean'||
  !['x86_64','aarch64','other'].includes(raw.arch)||
  ![true,false,null].includes(raw.portBusy)||!version(raw.engine)||!version(raw.compose)||
  ![raw.cpus,raw.ramGiB,raw.availableGiB,raw.freeGiB].every(metric)||
  typeof raw.measured!=='string'||!Number.isFinite(Date.parse(raw.measured)))throw Error('Invalid report');
 const {arch,linux,portBusy,engine,compose,cpus,ramGiB,availableGiB,freeGiB}=raw;
 return {arch,linux,portBusy,engine,compose,cpus,ramGiB,availableGiB,freeGiB,measured:new Date(raw.measured).toLocaleString()};
}
function reportFlags(r){
 const warnings=[];
 if(!r.linux||r.arch!=='x86_64')warnings.push('Check the operating system and CPU architecture. This trial targets 64-bit Intel or AMD Linux.');
 if(!(r.availableGiB>=3)||!(r.cpus>=2))warnings.push('Check memory and CPU headroom during a TableOS rehearsal.');
 if(!(r.freeGiB>=15))warnings.push('Check workspace space before adding monitoring. The archive reserves 5 GiB.');
 if(!(parseInt(r.engine,10)>=28))warnings.push('Confirm local Docker Engine 28+ for this loopback-only template.');
 if(!(parseInt(r.compose,10)>=2))warnings.push('Confirm Docker Compose v2 or newer.');
 if(r.portBusy!==false)warnings.push(r.portBusy?'Port 18123 is occupied. Leave the existing service alone.':'Confirm port 18123 is free.');
 return warnings;
}
function hostReport(){
 if(!localReport)return `<div class="reportBlank">${ico('ThinkCentre')}<h3>No report loaded</h3><p class="desc">Use the JSON from the Linux check to review capacity and Docker availability.</p></div>`;
 const r=localReport,warnings=reportFlags(r);
 const row=(name,value)=>`<div class="bar hostMetric"><span>${name}</span><b>${esc(value??'Unknown')}</b></div>`;
 return `<div class="hostReading"><span class="tag ${r.sample?'amber':''}">${r.sample?'Sample only':'Imported snapshot'}</span>
 <p class="desc">${esc(r.measured)}</p>
 ${row('Platform',(r.linux?'Linux · ':'')+r.arch)}${row('Logical CPUs',r.cpus)}
 ${row('Available RAM',r.availableGiB==null?null:r.availableGiB+' GiB') }
 ${row('Workspace free',r.freeGiB==null?null:r.freeGiB+' GiB') }
 ${row('Docker Engine',r.engine||'Unconfirmed')}${row('Compose',r.compose||'Unconfirmed')}
 ${row('Port 18123',r.portBusy===null?null:r.portBusy?'In use':'Free at check')}
 <h3>${warnings.length?'Before monitoring':'Trial checks passed'}</h3>
 ${warnings.length?`<ul>${warnings.map(w=>`<li>${w}</li>`).join('')}</ul>`:'<p class="desc">Verify Docker disk space and performance during a rehearsal before using this in the background.</p>'}
 <button class="ghost" data-do="clearReport">Clear report</button></div>`;
}
const hostCommand=c=>`<pre class="hostCmd"><code>${esc(c)}</code></pre>`;
function hostPage(){
 const done=new Set(data.hostPlan||[]),pending=hostSteps.findIndex(s=>s[2].some(t=>!done.has(t[0]))),core=hostSteps.slice(0,3).flatMap(x=>x[2]),n=core.filter(t=>done.has(t[0])).length;
 const intro=pending<0?'Checklist complete':pending===3?'Core plan complete':hostSteps[pending][1];
 const next=pending<0?'Review your setup after firmware changes.':pending===3?'Monitoring is optional. Keep the archive alone if Handy covers your needs.':hostSteps[pending][2].find(t=>!done.has(t[0]))[1];
 const stages=hostSteps.map(([when,title,items],index)=>{
  const count=items.filter(t=>done.has(t[0])).length;
  return `<details class="hostPhase" data-phase="${index}" ${(openHostStep??pending)===index?'open':''}>
   <summary><span class="hostNumber ${count===items.length?'finished':''}">${count===items.length?ico('check'):'0'+(index+1)}</span>
   <span class="grow"><small>${when}</small><strong>${title}</strong></span><span class="phaseCount">${count} / ${items.length}</span></summary>
   <div class="hostBody">${items.map(([id,name,hint,cmd])=>`<div class="hostTask"><label><input type="checkbox" data-task="${id}" ${done.has(id)?'checked':''}> <span>${name}</span></label><p>${hint}</p>${cmd?hostCommand(cmd):''}</div>`).join('')}
   ${index===1?to('Viewer','Use a sample STL'):index===2?to('Setup','Printer setup')+to('Preflight','Plate check'):index===3?external(hostGuide,'Open monitoring guide'):''}</div>
  </details>`
 }).join('');
 return `<section class="card hostHero"><div class="hostIcon">${ico('ThinkCentre')}</div><div class="grow"><div class="eyebrow">Linux · P1S + AMS</div>
 <h2>${intro}</h2><p class="desc">${next}</p>
 <div class="hostMeter">${progress(n*100/core.length)}<small>${n} / ${core.length} core steps</small></div></div>
 <div class="hostLinks"><a href="./thinkcentre-kit.zip" class="primary" download="thinkcentre-kit.zip">${ico('box')} Download Linux kit</a>
 ${external(hostGuide,'Read setup guide')}</div></section>
 <div class="grid"><div class="stack"><section class="card hostList">
 ${heading('Setup plan',`<span class="tag amber">Plan only</span>`)}
 <p class="desc">${session?'Checklist progress syncs to your workshop.':'Sign in to keep progress. Demo checks reset on reload.'} Checking a box never runs commands.</p>${stages}</section>
 <section class="card">${heading('Game night')}<p class="desc">Keep TableOS responsive. Use only the commands for services you installed. Run Docker commands in the extracted kit folder.</p>
 <details class="stage"><summary>Pause or resume the archive timer</summary>
 <small>Pause and allow an active copy to finish</small>${hostCommand('systemctl --user stop printos-archive.timer\nsystemctl --user is-active printos-archive.service')}
 <small>Resume</small>${hostCommand('systemctl --user start printos-archive.timer')}</details>
 <details class="stage"><summary>Stop or resume the Home Assistant trial</summary>
 <small>Stop</small>${hostCommand('docker --host unix:///var/run/docker.sock compose stop monitor')}
 <small>Resume</small>${hostCommand('docker --host unix:///var/run/docker.sock compose start monitor')}</details></section></div>
 <div class="stack"><section class="card">${heading('Host check')}
 <p class="desc">After extracting the kit, run this inside the thinkcentre folder.</p>
 ${hostCommand('python3 printos_host.py check --report')}
 <div class="camButtons"><button class="secondary" id="readReport">Load report</button><input hidden type="file" id="reportFile" accept=".json"><button class="ghost" data-do="tryReport">Try sample</button></div>
 <p id="reportProblem" role="alert" class="error"></p><div id="hostResult" aria-live="polite">${hostReport()}</div>
 <p class="desc">Reports stay in this tab until reload or sign-out. Planning targets are 3 GiB available RAM and 15 GiB free disk for the trial. The archive works without Docker.</p></section>
 <section class="card hostLayers">${heading('What runs where')}
 <h3>ThinkCentre</h3><p class="desc">Local STL and 3MF copies. Optional monitoring while awake. The 15-minute archive timer is opt-in.</p>
 <h3>Phone</h3><p class="desc">Use Bambu Handy for printer access and Google Home for Nest. Keep camera media out of the archive.</p>
 <h3>PrintOS</h3><p class="desc">Private workshop records and checklist progress. No direct host connection. Future status sync would need a separate outbound bridge.</p>
 <details class="stage"><summary>Future automation tests</summary>
 <p class="desc">Compare ten completed jobs with Handy before trusting automatic logs. Check duplicate events and disconnections. Keep spool deductions manual until verified. Defer AI detection and timelapses until a camera source and storage limits are tested.</p></details></section></div></div>`
}
function replaceHostReport(snapshot){
 localReport=snapshot;$('#reportProblem').textContent='';$('#hostResult').innerHTML=hostReport();
}
function mountHost(){
 const file=$('#reportFile'),problem=$('#reportProblem');
 $('#readReport').onclick=()=>file.click();
 file.onchange=async()=>{
  const f=file.files[0],ticket=++reportRead;file.value='';if(!f)return;
  try{
   if(f.size>8192)throw Error('size');
   const report=readHost(await f.text());if(ticket===reportRead)replaceHostReport(report)
  }catch{if(ticket===reportRead){replaceHostReport(null);problem.textContent='Select an unedited printos-check JSON report from the kit.'}}
 };
 for(const d of document.querySelectorAll('.hostPhase')){
  d.querySelector('summary').onclick=()=>{
   openHostStep=d.open?-1:+d.dataset.phase;
   for(const other of document.querySelectorAll('.hostPhase'))if(other!==d)other.open=false;
  }
 }
 return ()=>{reportRead++}
}
function hostTask(el){
 const key=el.dataset.task;
 if(busy||!hostTasks.includes(key)){el.checked=!el.checked;return}
 const state=new Set(data.hostPlan||[]);
 openHostStep=hostSteps.findIndex(s=>s[2].some(t=>t[0]===key));
 if(el.checked)state.add(key);else state.delete(key);
 work(()=>commit({...data,hostPlan:[...state]})).then(()=>$('[data-task="'+key+'"]')?.focus({preventScroll:true}));
}
