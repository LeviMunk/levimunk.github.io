'use strict';
let plateSession=null;
function forgetPlate(){plateSession=null}
const exampleSlice=`<config><plate><metadata key="index" value="1"/><metadata key="printer_model_id" value="Bambu Lab P1S"/><metadata key="nozzle_diameters" value="0.4"/><metadata key="prediction" value="9120"/><metadata key="weight" value="124.5"/><metadata key="outside" value="false"/>
 <filament id="1" type="PLA" color="#B7EF76" used_g="92.5"/><filament id="2" type="PLA" color="#F4E8CF" used_g="32"/></plate>
 <plate><metadata key="index" value="2"/><metadata key="prediction" value="17700"/><metadata key="outside" value="false"/><metadata key="weight" value="123"/><filament id="1" type="PLA" color="#F38A62" used_g="123"/></plate></config>`;
// Read only the slice summary. No model extraction or G-code execution.
async function sliceXML(file){
 const bad=()=>{throw Error('Unsupported or damaged 3MF. Export a sliced plate from Bambu Studio.')};
 const cap=2*1024*1024;
 if(file.size>512*1024*1024)throw Error('Choose a 3MF under 512 MB.');
 const section=async(pos,len)=>{
  if(pos<0||pos+len>file.size)bad();
  return new DataView(await file.slice(pos,pos+len).arrayBuffer());
 };
 const tailSize=Math.min(file.size,65557),tail=await section(file.size-tailSize,tailSize);
 let end=tailSize-22;
 while(end>=0&&(tail.getUint32(end,true)!==0x06054b50||end+22+tail.getUint16(end+20,true)!==tailSize))end--;
 if(end<0)bad();
 const size=tail.getUint32(end+12,true),pos=tail.getUint32(end+16,true);
 if(size>8*1024*1024||pos+size>file.size)bad();
 const cd=await section(pos,size),decoder=new TextDecoder();
 for(let k=0;k<size;){
  if(k+46>size||cd.getUint32(k,true)!==0x02014b50)bad();
  const len=cd.getUint16(k+28,true),next=k+46+len+cd.getUint16(k+30,true)+cd.getUint16(k+32,true);
  if(next>size)bad();
  const path=decoder.decode(new Uint8Array(cd.buffer,k+46,len)).toLowerCase();
  if(path==='metadata/slice_info.config'){
   const method=cd.getUint16(k+10,true),packed=cd.getUint32(k+20,true),unpacked=cd.getUint32(k+24,true),offset=cd.getUint32(k+42,true);
   if((cd.getUint16(k+8,true)&1)||![0,8].includes(method)||packed>cap||unpacked>cap)bad();
   const head=await section(offset,30);
   if(head.getUint32(0,true)!==0x04034b50)bad();
   const start=offset+30+head.getUint16(26,true)+head.getUint16(28,true);
   if(start+packed>pos)bad();
   let stream=file.slice(start,start+packed).stream();
   if(method===8){
    if(typeof DecompressionStream==='undefined')throw Error('Open this file in a current version of Chrome or Edge.');
    stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
   }
   const reader=stream.getReader(),bytes=new Uint8Array(unpacked);
   let used=0;
   try{
    for(;;){
     const {done,value}=await reader.read();if(done)break;
     if(used+value.length>unpacked){await reader.cancel();bad()}
     bytes.set(value,used);used+=value.length;
    }
   }catch{bad()}
   if(used!==unpacked)bad();
   let crc=-1;
   for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
   if((~crc>>>0)!==cd.getUint32(k+16,true))bad();
   return decoder.decode(bytes)
  }
  k=next;
 }
 throw Error('No slice summary found. Open the model in Bambu Studio, slice the plate and export the sliced .gcode.3mf file.');
}
function parseSlice(xml){
 if(/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(xml))throw Error('Unsupported XML in slice summary.');
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 const all=[...doc.getElementsByTagName('plate')];
 if(doc.getElementsByTagName('parsererror').length||!all.length||all.length>100)throw Error('No readable plate data. Re-export a sliced plate in Bambu Studio.');
 const positive=x=>Number.isFinite(+x)&&+x>0&&+x<=1e9?+x:0;
 return all.map((node,i)=>{
  const meta=new Map([...node.getElementsByTagName('metadata')].map(n=>[n.getAttribute('key'),n.getAttribute('value')]));
  const list=[...node.getElementsByTagName('filament')];
  if(list.length>64)throw Error('Too many material entries in this file.');
  const parts=list.map(n=>({
   mat:(n.getAttribute('type')||'Unknown').slice(0,36),
   hex:(n.getAttribute('color')||'').slice(0,7),grams:positive(n.getAttribute('used_g'))
  })).filter(p=>p.grams>0);
  const sum=parts.reduce((n,p)=>n+p.grams,0),weight=positive(meta.get('weight'));
  const outside=meta.get('outside');
  return {index:positive(meta.get('index'))||i+1,mins:Math.ceil(positive(meta.get('prediction'))/60),
   parts,grams:weight||sum,discrepancy:!!weight&&Math.abs(sum-weight)>.5,
   outside:['1','true'].includes(outside)?true:['0','false'].includes(outside)?false:null,
   printer:(meta.get('printer_model_id')||'Unspecified').slice(0,90),nozzle:(meta.get('nozzle_diameters')||'').slice(0,30)};
 });
}
function spoolMatches(s,p){return String(s.mat).trim().toUpperCase()===p.mat.trim().toUpperCase()}
function suggestedSlots(plate,stock){
 const seen=new Set();
 return plate.parts.map(p=>{
  const candidates=stock.filter(s=>s.slot&&!seen.has(s.id)&&spoolMatches(s,p));
  const match=candidates.find(s=>String(s.color).toLowerCase()===p.hex.toLowerCase())||candidates.find(s=>s.left>=p.grams)||candidates[0];
  if(match)seen.add(match.id);
  return match?.id||'';
 });
}
function checkStock(plate,stock,ids){
 const rows=plate.parts.map((p,i)=>{
  const s=stock.find(s=>s.id===ids[i]&&s.slot);
  if(!s)return {issue:'Select a loaded spool.'};
  if(ids.indexOf(s.id)!==ids.lastIndexOf(s.id))return {issue:'Each material needs a different slot.'};
  const remaining=s.left-p.grams;
  const flags=[];
  if(!spoolMatches(s,p))flags.push('Material differs.');
  if(!p.hex||p.hex.toLowerCase()!==String(s.color).toLowerCase())flags.push('Verify color.');
  if(remaining<0)flags.push(+( -remaining).toFixed(2)+' g short.');
  return {s,remaining,cost:p.grams*s.price/s.capacity,issue:flags.join(' ')}
 });
 return {rows,cost:rows.length&&rows.every(x=>x.s)?rows.reduce((n,x)=>n+x.cost,0):null};
}
function preflight(){
 return `<section class="card vaultIntro"><div><span class="eyebrow">Bambu Studio · P1S + AMS</span><h2>Can I print this?</h2>
 <p class="desc">Drop a sliced .gcode.3mf here. Compare estimated use with the four slots recorded in Filament. Unsliced Meshy models need a pass through Bambu Studio first.</p></div>
 <div class="actions"><button class="primary" id="sliceOpen">${ico('plus')} Open sliced 3MF</button>
 <input type="file" id="sliceFile" accept=".3mf" hidden><button class="secondary" id="examplePlate">Try sample</button></div></section>
 <p class="error" id="sliceError" role="alert"></p><div id="plateResults"></div>
 <p class="desc">Reads slice metadata only. Confirm printer, nozzle, actual spools, supports and bed clearance in Bambu Studio. No printer commands or inventory deductions.</p>`;
}
function mountPlate(){
 const input=$('#sliceFile'),zone=$('.vaultIntro'),results=$('#plateResults'),error=$('#sliceError');
 let closed=false,sequence=0,timer;
 function load(xml,name,sample){
  const plates=parseSlice(xml);
  plateSession={plates,name,sample,index:0};error.textContent='';layout()
 }
 async function read(f){
  if(!f)return;
  const id=++sequence;clearInterval(timer);forgetPlate();results.innerHTML='';error.textContent='Reading slice summary…';
  try{
   const xml=await sliceXML(f);if(closed||id!==sequence)return;
   load(xml,f.name,false)
  }catch(e){if(!closed&&id===sequence)error.textContent=e.message}
 }
 function layout(){
  clearInterval(timer);timer=null;
  if(!plateSession){
   results.innerHTML=`<section class="card vaultBlank"><h3>Try a two-plate job</h3><p class="desc">Check two materials on the first plate, then switch to the second to see a shortage with the demo inventory.</p>${to('Viewer','Start with an STL')}</section>`;
   return
  }
  const {plates,index,name,sample}=plateSession,p=plates[index],stock=data.spools.filter(x=>x.slot).sort((a,b)=>a.slot-b.slot);
  const suggested=suggestedSlots(p,stock),choices=[['','No slot selected'],...stock.map(s=>[s.id,`A${s.slot} · ${s.name} ${s.mat} · ${s.left} g`])];
  const fit=p.outside===true?'Outside the build area':p.outside===false?'No out-of-bounds warning reported':'Build area unknown';
  results.innerHTML=`<div class="bar platePick"><div><span class="eyebrow">${sample?'Sample job':'Sliced file'}</span><h2>${esc(name)}</h2></div>${select('platePick','Build plate',plates.map((a,i)=>[i,'Plate '+a.index]),index)}</div>
  <div class="stats">${stat('Print time',p.mins?duration(p.mins):'Unknown')}${stat('Plate weight',p.grams?+p.grams.toFixed(2)+' g':'Unknown')}${stat('Filament estimate','<span id="plateCost">—</span>')}</div>
  <div class="grid"><section class="card">${heading('AMS assignments',to('Filament','Edit slots'))}
  <p class="desc">Suggestions use your inventory. Check each slot against the real AMS. This page has no live printer connection.</p>
  ${p.parts.length>4?'<p class="error">More materials than a single four-slot AMS.</p>':''}
  ${p.discrepancy?'<p class="error">Total weight differs from the sum of material estimates. Verify values in your slicer.</p>':''}
  ${p.parts.map((part,i)=>`<div class="allocation"><div class="bar"><div class="line"><span class="chip" style="background:${color(part.hex)}"></span>${esc(part.mat)} <small>${esc(part.hex)}</small></div><b>${+part.grams.toFixed(2)} g</b></div>
  ${select('pick'+i,'Material '+(i+1),choices,suggested[i])}<p class="desc" id="assign${i}"></p></div>`).join('')||'<p class="desc">No per-material weights found in this slice.</p>'}
  <button id="toCalc" class="primary">Review in calculator</button><p id="calcHint" class="desc"></p></section>
  <div class="stack"><section class="card">${heading('Slicer checks')}<h3>${esc(p.printer)}</h3><p class="desc">${p.nozzle?esc(p.nozzle)+' mm nozzle':'No nozzle listed'} · ${fit}</p>
  <p id="stockSummary" role="status"></p></section>
  <section class="card">${heading('Print simulation','<span class="tag amber">Preview</span>')}
  ${p.mins?`<div class="big" id="simValue"></div><input id="scrub" aria-label="Simulated progress" type="range" min="0" max="100" value="0">
  <p class="desc" id="simText"></p><button id="play" class="secondary">Run 20s preview</button>
  <p class="desc">Linear time preview only. Actual material use varies by layer.</p>`:'<p class="desc">No time estimate available.</p>'}</section></div></div>`;
  $('[name=platePick]').onchange=e=>{plateSession.index=+e.target.value;layout()};
  const picks=p.parts.map((_,i)=>$('[name=pick'+i+']'));
  function update(){
   const info=checkStock(p,stock,picks.map(x=>x.value));
   $('#plateCost').textContent=info.cost===null?'—':money(info.cost);
   info.rows.forEach((x,i)=>{
    const status=$('#assign'+i);
    status.textContent=x.issue||(+x.remaining.toFixed(2)+' g left after printing');
    status.className='desc '+(x.issue?'red':'green')
   });
   const missing=!p.parts.length||p.parts.length>4||p.discrepancy||info.rows.some(x=>x.issue);
   $('#stockSummary').textContent=missing?'Check the material assignments.':'Listed materials match and estimated stock is sufficient.';
   const ready=info.cost!==null&&p.parts.length<=4&&!p.discrepancy&&p.mins>0&&p.mins<=99999&&p.parts.every(x=>x.grams<=99999)&&new Set(picks.map(t=>t.value)).size===picks.length;
   $('#toCalc').disabled=!ready;
   $('#calcHint').textContent=ready?'Uses the selected spool prices. Weight already includes sliced waste.':'Needs time, consistent weights and one loaded spool for each material.';
   $('#toCalc').onclick=()=>{
    if(!ready)return;
    const parts=p.parts.map((part,i)=>{
     const s=info.rows[i].s;
     return {spool:s.id,part:+part.grams.toFixed(2),waste:0,kilo:+(s.price*1000/s.capacity).toFixed(2),mat:s.mat}
    });
    calcDraft={source:'Plate import',title:(name.replace(/(\.gcode)?\.3mf$/i,'')+' · Plate '+p.index).slice(0,140),minutes:p.mins,count:1,parts,extra:0,...rates()};
    location.hash='#Calculator';
   };
  }
  for(const x of picks)x.onchange=update;update();
  if(p.mins){
   const scrub=$('#scrub'),play=$('#play');
   const stop=()=>{clearInterval(timer);timer=null;play.textContent='Run 20s preview'};
   const paint=()=>{
    const percent=+scrub.value;
    $('#simValue').textContent=percent+'%';
    $('#simText').textContent=duration(Math.ceil(p.mins*(100-percent)/100))+' remaining · '+duration(p.mins)+' total';
    if(percent>=100)stop()
   };
   scrub.oninput=()=>{stop();paint()};
   play.onclick=()=>{
    if(timer){stop();return}
    if(+scrub.value===100)scrub.value=0;
    play.textContent='Pause';
    timer=setInterval(()=>{scrub.value=+scrub.value+1;paint()},200);
   };paint()
  }
 }
 $('#sliceOpen').onclick=()=>input.click();input.onchange=()=>{read(input.files[0]);input.value=''};
 $('#examplePlate').onclick=()=>{sequence++;load(exampleSlice,'Two-plate sample',true)};
 zone.ondragover=e=>e.preventDefault();zone.ondrop=e=>{e.preventDefault();read(e.dataTransfer.files[0])};
 layout();return ()=>{closed=true;clearInterval(timer)}
}
