'use strict';
// Use the original normalization radius to recover millimeters. Center X/Y and place the bottom on Z=0.
function scaledSTL(m,scale=1){
 const p=m.points,buffer=new ArrayBuffer(84+50*p.length/9),d=new DataView(buffer);
 if(!Number.isFinite(scale)||scale<=0)throw Error('Enter a positive size.');
 d.setUint32(80,p.length/9,true);
 for(let i=0,o=84;i<p.length;i+=9,o+=50){
  const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2],bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2];
  const normal=[ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx],len=Math.hypot(...normal)||1;
  for(let k=0;k<3;k++)d.setFloat32(o+k*4,normal[k]/len,true);
  for(let k=0;k<9;k++)d.setFloat32(o+12+k*4,(p[i+k]*m.radius+(k%3===2?m.size[2]/2:0))*scale,true);
 }
 return new Blob([buffer],{type:'model/stl'});
}
function saveFile(blob,name){
 const link=document.createElement('a'),url=URL.createObjectURL(blob);
 link.download=name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');link.href=url;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const dimensions=(size,scale=1)=>size.map(x=>+(x*scale).toFixed(2)).join(' × ')+' mm';
// Scan edge incidence in bounded memory. Quantize normalized vertices for tiny STL rounding discrepancies.
function inspectEdges(p){
 const count=p.length/3;
 if(count>2100000)throw Error('Use your slicer for larger meshes.');
 const slots=2**Math.ceil(Math.log2(count*1.65)),table=new Uint32Array(slots);
 const edges=new Float64Array(count),mask=slots-1;
 const coord=i=>Math.round(p[i]*1e6);
 function vertex(i){
  const x=coord(i),y=coord(i+1),z=coord(i+2);
  let h=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))&mask;
  while(table[h]){
   const j=(table[h]-1)*3;
   if(coord(j)===x&&coord(j+1)===y&&coord(j+2)===z)return j/3;
   h=(h+1)&mask;
  }
  table[h]=1+i/3;return i/3
 }
 let bad=0,n=0,open=0,shared=0;
 function edge(a,b){edges[n++]=Math.min(a,b)*count+Math.max(a,b)}
 for(let i=0;i<p.length;i+=9){
  const a=vertex(i),b=vertex(i+3),c=vertex(i+6);
  const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2],bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2];
  if(a===b||a===c||b===c||!(ax*by-ay*bx||ay*bz-az*by||az*bx-ax*bz)){bad++;continue}
  edge(a,b);edge(b,c);edge(c,a);
 }
 edges.subarray(0,n).sort();
 for(let i=0;i<n;){
  let j=i+1;while(j<n&&edges[j]===edges[i])j++;
  if(j-i===1)open++;if(j-i>2)shared++;i=j
 }
 return {open,shared,bad};
}
function meshTools(m){
 const longest=Math.max(...m.size);
 $('#meshTools').innerHTML=`<h3>Resize a copy</h3>
 <label>Longest side (mm)<input id="targetMm" type="number" min="0.01" max="10000" step="any" required value="${+longest.toFixed(4)}"></label>
 <p id="scaleInfo" class="desc" role="status"></p><button id="resizeFile" class="secondary">Download scaled STL</button>
 <hr><h3>Mesh check</h3><p class="desc" id="edgeReport" role="status">Check for open edges, edges shared by more than two triangles and collapsed faces.</p>
 <button class="secondary" id="scan">Check edges</button>
 <p class="desc">An edge check can miss thin walls, intersecting surfaces and loose parts. Check the sliced layers before printing.</p>${to('Preflight','Check a sliced plate')}`;
 const size=$('#targetMm'),download=$('#resizeFile'),info=$('#scaleInfo');
 size.oninput=()=>{
  download.disabled=!size.validity.valid;
  const s=+size.value/longest;
  info.textContent=download.disabled?'Choose a size between 0.01 and 10,000 mm.':dimensions(m.size,s)+(+size.value>256?' · Exceeds P1S nominal size in this orientation.':' · Uniform scale');
 };
 size.oninput();
 download.onclick=()=>{if(size.reportValidity())saveFile(scaledSTL(m,+size.value/longest),(meshName()||'Spiral vase')+'-'+size.value+'mm.stl')};
 $('#scan').onclick=async e=>{
  const button=e.currentTarget,out=$('#edgeReport');button.disabled=true;out.textContent='Checking triangle edges…';
  await new Promise(r=>setTimeout(r,35));
  if(!out.isConnected)return;
  try{
   const {open,shared,bad}=inspectEdges(m.points);
   out.textContent=`${open.toLocaleString()} open edges · ${shared.toLocaleString()} overused edges · ${bad.toLocaleString()} collapsed faces. ${open+shared+bad?'Inspect and repair in your slicer.':'No edge issues found in this scan.'}`;
  }catch{out.textContent='Check this mesh in the slicer. The browser could not finish the scan.'}
  button.disabled=false;
 }
}
function thumbnail(m){
 const canvas=document.createElement('canvas');canvas.width=340;canvas.height=210;
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(340,210);
 try{rasterize(m.points,340,210,.55,.4,1.16,'#bcf38d',img.data)}catch{return ''}
 ctx.putImageData(img,0,0);return canvas.toDataURL()
}
// Keep binaries and their thumbnails separate from synced workshop JSON.
const vaultOwner=()=>session?.user?.id||'guest';
function modelStore(owner,storeName,mode,fn){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('printos.files.v1.'+owner,1);
  req.onupgradeneeded=()=>{for(const name of ['files','catalog'])req.result.createObjectStore(name)};
  req.onerror=()=>reject(Error('Local file storage unavailable. Check browser privacy settings.'));
  req.onsuccess=()=>{
   const db=req.result;
   try{
    const tx=db.transaction(storeName,mode),request=fn(k=>tx.objectStore(k));
    tx.oncomplete=()=>resolve(request?.result);
    tx.onabort=()=>reject(Error('Could not access the model vault. Check available browser storage.'));
   }catch(e){reject(e)}finally{db.close()}
  };
 });
}
const catalog=owner=>modelStore(owner,'catalog','readonly',s=>s('catalog').getAll());
const fileFor=(owner,id)=>modelStore(owner,'files','readonly',s=>s('files').get(id));
const storeModel=(owner,record,file)=>modelStore(owner,['files','catalog'],'readwrite',s=>{
 if(file)s('files').put(file,record.id);
 return s('catalog').put(record,record.id);
});
const sources=['Meshy','ChatGPT','MakerWorld','Printables','Personal design','Photo relief','Other'];
function modelForm(m,r){
 const owner=vaultOwner(),existing=!!r;
 const name=r?.name||(m.sample?'Spiral vase':meshName());
 modal(existing?'Edit model':'Save original to vault',
 field('name','Model name',name)+select('origin','Source',sources,r?.origin||(m?.sample?'ChatGPT':m?.relief?'Photo relief':'Other'))+
 field('collection','Collection (optional)',r?.collection,'text','')+
 field('url','Source link (optional, HTTPS)',r?.url,'url','')+notes(r?.notes||'')+
 `<label class="check"><input type="checkbox" name="favorite" ${r?.favorite?'checked':''}>Favorite</label>
 <small>Stored in this browser only${owner==='guest'?' in the shared guest vault':''}. Keep your original file. Clearing site storage erases local models.</small>`,existing?'Save changes':'Save locally',async v=>{
  mustName(v);if(v.url&&!safeLink(v.url))throw Error('Use an HTTPS link without credentials.');
  const entry=r||{id:uid(),size:m.size,triangles:m.points.length/9,thumb:thumbnail(m),date:today(),fileName:m.original?.name||(m.relief?m.name:'Spiral vase.stl')};
  await storeModel(owner,{...entry,...v,favorite:!!v.favorite},existing?null:m.original||scaledSTL(m));
  location.hash='#Vault';
 });
}
function saveCurrent(){if(currentMesh)modelForm(currentMesh,null)}
function vault(){
 return `<section class="card vaultIntro"><div><span class="eyebrow">Local STL library</span><h2>From Meshy to the build plate</h2>
 <p class="desc">Export an STL from Meshy, check the size and edges here, then slice it in Bambu Studio. Use Plate check for the sliced 3MF.</p></div>
 <div class="actions"><button class="primary" id="vaultOpen">${ico('plus')} Open STL</button><input type="file" id="vaultInput" hidden accept=".stl">
 ${external('https://www.meshy.ai/','Meshy')}${to('Preflight','Plate check')}</div></section>
 <p class="error" role="alert" id="vaultError"></p>
 <div class="vaultFilters"><label>Search models<input type="search" id="modelQuery" placeholder="Name, collection or notes"></label>
 ${select('modelSource','Source',['All sources',...sources])}<label class="check"><input id="onlyFav" type="checkbox">Favorites</label></div>
 <div id="modelGrid" aria-live="polite"></div>
 <p class="desc">${session?'Your local vault':'Shared guest vault'} · Files and notes stay in this browser across reloads. Sign-in switches vaults. Keep backups outside PrintOS.</p>`
}
function mountVault(){
 const owner=vaultOwner(),input=$('#vaultInput'),error=$('#vaultError'),grid=$('#modelGrid'),source=$('[name=modelSource]'),query=$('#modelQuery'),fav=$('#onlyFav');
 let entries=[],closed=false,loading=false;
 const show=m=>{if(!closed){currentMesh=m;location.hash='#Viewer'}};
 async function read(file){
  if(!file||loading||closed)return;
  loading=true;error.textContent='';const open=$('#vaultOpen');open.disabled=true;
  try{
   if(!/\.stl$/i.test(file.name)||file.size>33554432)throw Error('Open a binary or ASCII STL up to 32 MB.');
   const m=prepareMesh(parseSTL(await file.arrayBuffer()),file.name);m.original=file;show(m)
  }catch(e){error.textContent=e.message}finally{loading=false;open.disabled=false}
 }
 $('#vaultOpen').onclick=()=>input.click();
 input.onchange=()=>{read(input.files[0]);input.value=''};
 const zone=$('.vaultIntro');zone.ondragover=e=>e.preventDefault();zone.ondrop=e=>{e.preventDefault();read(e.dataTransfer.files[0])};
 function draw(){
  const q=query.value.trim().toLowerCase();
  const shown=entries.filter(r=>(!fav.checked||r.favorite)&&(!source.selectedIndex||r.origin===source.value)&&[r.name,r.collection,r.notes,r.fileName].join(' ').toLowerCase().includes(q));
  grid.innerHTML=shown.map(r=>`<article class="card modelCard">
   <button data-v="open" data-key="${esc(r.id)}" class="modelPic" aria-label="View ${esc(r.name)}">${r.thumb?`<img alt="" src="${esc(r.thumb)}">`:ico('Viewer')}</button>
   <div class="bar"><h3>${r.favorite?'★ ':''}${esc(r.name)}</h3><button data-v="edit" aria-label="Edit ${esc(r.name)}" data-key="${esc(r.id)}">${ico('edit')}</button></div>
   <small>${esc([r.origin,r.collection].filter(Boolean).join(' · '))}</small>
   <p class="desc">${dimensions(r.size)} · ${r.triangles.toLocaleString()} triangles</p>
   <p class="notes">${esc(r.notes)}</p>
   <div class="camButtons"><button class="secondary" data-v="download" data-key="${esc(r.id)}">STL ↓</button>${safeLink(r.url)?external(safeLink(r.url),'Source'):''}
   <button data-v="remove" class="red" data-key="${esc(r.id)}">Remove</button></div></article>`).join('')||
   `<section class="card vaultBlank">${entries.length?'No matches. Try another filter.':`<h3>Your first model</h3><p class="desc">Open an STL, then select Save to vault in the viewer. Or try a 102 mm spiral vase generated in PrintOS.</p><button class="secondary" data-v="sample">View sample vase</button>`}</section>`;
 }
 grid.onclick=async e=>{
  const b=e.target.closest('[data-v]');if(!b||busy||closed)return;
  const r=entries.find(x=>x.id===b.dataset.key),cmd=b.dataset.v;
  if(cmd==='sample')return show(sampleMesh());
  if(!r)return;
  if(cmd==='edit')return modelForm(null,r);
  if(cmd==='remove')return modal('Remove local model?',`<p>Remove ${esc(r.name)} and its stored STL from this browser? This cannot be undone.</p>`,'Remove',()=>modelStore(owner,['files','catalog'],'readwrite',s=>{s('files').delete(r.id);s('catalog').delete(r.id)}));
  try{
   const blob=await fileFor(owner,r.id);if(closed)return;
   if(!blob)throw Error('The local file is missing. Reopen your original STL.');
   if(cmd==='download')saveFile(blob,r.fileName);else await read(new File([blob],r.fileName));
  }catch(e){error.textContent=e.message}
 };
 query.oninput=source.onchange=fav.onchange=draw;
 catalog(owner).then(rows=>{if(closed)return;entries=rows.sort((a,b)=>b.favorite-a.favorite||b.date.localeCompare(a.date)||a.name.localeCompare(b.name));draw()}).catch(e=>{error.textContent=e.message;draw()});
 return ()=>{closed=true}
}

// A single-valued height field on a flat base. No extrapolated back or hidden geometry.
function reliefMesh(rgba,w,h,name,{length,base,rise,invert}){
 const dx=length/Math.max(w-1,h-1),height=new Float32Array(w*h);
 for(let j=0;j<height.length;j++){
  const k=j*4,light=(.2126*rgba[k]+.7152*rgba[k+1]+.0722*rgba[k+2])/255;
  height[j]=base+rise*rgba[k+3]/255*(invert?1-light:light);
 }
 const points=new Float32Array(9*(2*(w-1)*(h-1)+6*(w+h-2)));
 let j=0;
 function vertex(i,flat=false){
  points[j++]=((i%w)-(w-1)/2)*dx;points[j++]=((h-1)/2-Math.floor(i/w))*dx;points[j++]=flat?0:height[i];
 }
 function wall(a,b){
  vertex(a,true);vertex(b,true);vertex(b);
  vertex(a,true);vertex(b);vertex(a);
  j+=3;vertex(b,true);vertex(a,true)
 }
 for(let y=0;y<h-1;y++){
  for(let x=0;x<w-1;x++){
   const i=y*w+x;
   vertex(i);vertex(i+w);vertex(i+1);
   vertex(i+1);vertex(i+w);vertex(i+w+1)
  }
  wall(y*w,(y+1)*w);wall((y+2)*w-1,(y+1)*w-1)
 }
 for(let x=0;x<w-1;x++){
  wall(x+1,x);wall((h-1)*w+x,(h-1)*w+x+1)
 }
 const mesh=prepareMesh(points,name);
 mesh.relief=true;return mesh
}
function reliefForm(){
 return `<details class="relief"><summary>Image to STL · raised relief</summary>
 <p class="desc">Create a flat-backed plaque from a PNG or JPEG. Brightness controls height. Transparent pixels stay flat. Bold graphics work best. For a sculpture with a back, use Meshy.</p>
 <form id="relief"><label>Local image<input type="file" name="image" accept="image/png,image/jpeg" required></label>
 ${num('length','Longest edge (mm)',100,10,250,.1)}
 ${pair(num('base','Base (mm)',2,1,20,.1),num('rise','Max relief (mm)',2,.2,15,.1))}
 ${select('direction','Raised areas',['Dark pixels','Light pixels'])}
 <button class="secondary">Create relief</button>
 <p role="alert" class="error" id="reliefProblem"></p></form></details>`
}
async function buildRelief(form){
 const fields=new FormData(form),file=fields.get('image');
 if(!file||!['image/jpeg','image/png'].includes(file.type)||file.size>16*1024*1024)throw Error('Choose a PNG or JPEG up to 16 MB.');
 const image=await createImageBitmap(file);
 try{
  const factor=Math.min(1,360/Math.max(image.width,image.height));
  const w=Math.round(image.width*factor),h=Math.round(image.height*factor);
  if(Math.min(w,h)<2)throw Error('Use a larger or less narrow image.');
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,w,h);
  const name=file.name.replace(/\.[^.]*$/,'').slice(0,115)+' relief.stl';
  return reliefMesh(ctx.getImageData(0,0,w,h).data,w,h,name,{length:+fields.get('length'),base:+fields.get('base'),rise:+fields.get('rise'),invert:fields.get('direction')==='Dark pixels'});
 }finally{image.close()}
}
