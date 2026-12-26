'use strict';
// Model coordinates stay in this browsing context. STL has no declared unit.
let currentMesh=null;
function forgetMesh(){currentMesh=null}
function meshName(){return currentMesh?.sample?'':(currentMesh?.name||'').replace(/\.stl$/i,'').slice(0,140)}
function parseSTL(buffer){
 const fail=()=>{throw Error('Invalid or incomplete STL. Choose an ASCII or binary STL file.')};
 if(buffer.byteLength>32*1024*1024)throw Error('Choose an STL under 32 MB.');
 if(buffer.byteLength<32)fail();
 const dv=new DataView(buffer),n=buffer.byteLength>=84?dv.getUint32(80,true):0;
 if(n&&84+50*n===buffer.byteLength){
  const p=new Float32Array(n*9);
  for(let i=0,j=0;i<n;i++)for(let k=0;k<9;k++)p[j++]=dv.getFloat32(96+50*i+k*4,true);
  return p;
 }
 const text=new TextDecoder().decode(buffer);
 if(!/^\s*solid\b/i.test(text)||!/\bendsolid\b/i.test(text)||text.includes('\0'))fail();
 const p=new Float32Array(Math.min(630000*9,Math.ceil(text.length/4)));
 let j=0,facet=false,count=0;
 for(const line of text.matchAll(/[^\r\n]+/g)){
  const parts=line[0].trim().split(/\s+/),op=parts[0].toLowerCase();
  if(op==='facet'){if(facet)fail();facet=true;count=0}
  if(op==='vertex'){
   if(!facet||++count>3||parts.length!==4||j+3>p.length)fail();
   for(let k=1;k<=3;k++)p[j++]=Number(parts[k]);
  }
  if(op==='endfacet'){if(!facet||count!==3)fail();facet=false}
 }
 if(!j||facet)fail();
 return p.slice(0,j);
}
function prepareMesh(points,name,sample=false){
 const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
 for(let i=0;i<points.length;i++){
  const axis=i%3,x=points[i];
  if(!Number.isFinite(x)||Math.abs(x)>1e7)throw Error('Invalid vertex coordinates.');
  lo[axis]=Math.min(lo[axis],x);hi[axis]=Math.max(hi[axis],x);
 }
 const size=hi.map((x,i)=>x-lo[i]),mid=lo.map((x,i)=>x+size[i]/2);
 const radius=Math.hypot(...size)/2;
 if(!radius||size.filter(x=>x>0).length<2)throw Error('This mesh has no visible surface.');
 for(let i=0;i<points.length;i++)points[i]=(points[i]-mid[i%3])/radius;
 return {points,size,name,sample,radius};
}
function sampleMesh(){
 const p=[],rings=54,N=168;
 function at(i,j,inside){
  const f=j/rings,a=(i%N)*Math.PI*2/N,r=29+7*Math.cos(f*2*Math.PI)+2.7*Math.cos(a*14-f*9)-(inside?2.3:0);
  return [r*Math.cos(a),r*Math.sin(a),f*102+(inside?(1-f)*3:0)];
 }
 function quad(a,b,c,d){p.push(...a,...b,...c,...a,...c,...d)}
 for(let i=0;i<N;i++){
  for(let j=0;j<rings;j++){
   quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1));
   quad(at(i,j,true),at(i,j+1,true),at(i+1,j+1,true),at(i+1,j,true));
  }
  quad(at(i,rings),at(i+1,rings),at(i+1,rings,true),at(i,rings,true));
  p.push(0,0,0,...at(i+1,0),...at(i,0),0,0,3,...at(i,0,true),...at(i+1,0,true));
 }
 return prepareMesh(new Float32Array(p),'Spiral vase · sample',true);
}
// Orthographic projection with a depth buffer. No external scripts or GPU required.
function rasterize(p,w,h,yaw,pitch,zoom,tint,image){
 const zbuf=new Float32Array(w*h);zbuf.fill(-Infinity);
 const scale=Math.min(w,h)*.46*zoom;
 const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch);
 const rgb=[1,3,5].map(i=>parseInt(tint.slice(i,i+2),16));
 const xyz=new Float64Array(9);
 let budget=65000000;
 for(let i=0;i<p.length;i+=9){
  for(let k=0;k<9;k+=3){
   const a=p[i+k],b=p[i+k+1],d=p[i+k+2],f=a*s+b*c;
   xyz[k]=w/2+scale*(a*c-b*s);xyz[k+1]=h/2-scale*(d*u+f*v);xyz[k+2]=scale*(d*v-f*u);
  }
  const x=xyz[0],y=xyz[1],z=xyz[2],ax=xyz[3]-x,ay=xyz[4]-y,az=xyz[5]-z,bx=xyz[6]-x,by=xyz[7]-y,bz=xyz[8]-z;
  const det=ax*by-ay*bx;
  if(Math.abs(det)<1e-8)continue;
  const left=Math.max(0,Math.ceil(Math.min(x,xyz[3],xyz[6]))),right=Math.min(w-1,Math.floor(Math.max(x,xyz[3],xyz[6])));
  const top=Math.max(0,Math.ceil(Math.min(y,xyz[4],xyz[7]))),bottom=Math.min(h-1,Math.floor(Math.max(y,xyz[4],xyz[7])));
  if(right<left||bottom<top)continue;
  budget-=(right-left+1)*(bottom-top+1);if(budget<0)throw Error('Model too complex in this view. Zoom out or simplify the mesh.');
  const nx=ay*bz-az*by,ny=az*bx-ax*bz;
  const norm=Math.sqrt(nx*nx+ny*ny+det*det),orientation=det>0?1:-1;
  const light=.32+.74*Math.max(0,orientation*(-nx*.48-ny*.58+det*.65)/norm);
  const r=rgb[0]*light,g=rgb[1]*light,b=rgb[2]*light;
  for(let py=top;py<=bottom;py++){
   const dy=py-y;
   for(let px=left;px<=right;px++){
    const dx=px-x,alpha=(dx*by-dy*bx)/det,beta=(dy*ax-dx*ay)/det;
    if(alpha< -1e-7||beta< -1e-7||alpha+beta>1.0000001)continue;
    const depth=z+az*alpha+bz*beta,idx=py*w+px;
    if(depth<=zbuf[idx])continue;
    zbuf[idx]=depth;
    const j=idx*4;image[j]=r;image[j+1]=g;image[j+2]=b;image[j+3]=255;
   }
  }
 }
}
function viewer(){
 return `<div class="grid"><section class="card"><div class="bar"><h2>Model preview</h2><input hidden type="file" id="meshFile" accept=".stl"><button class="primary" id="choose">${ico('plus')} Open STL</button></div>
 <div class="viewport"><canvas id="model" tabindex="0" aria-label="Interactive 3D preview. Use arrow keys to rotate and plus or minus to zoom."></canvas>
 <div class="axis"><button id="topView">Top</button><button id="frontView">Front</button><button id="resetView">Reset</button></div></div>
 <div class="bar zoom"><button aria-label="Zoom out" id="minus">−</button><input type="range" min="40" max="300" value="100" id="zoom" aria-label="Zoom"><button aria-label="Zoom in" id="plus">+</button>
 <input type="color" id="paint" aria-label="Model color" value="#b7f577"></div>
 <p class="desc">Drop an STL here or open a file. Drag to rotate. Scroll or use the slider to zoom.</p>${reliefForm()}<p id="meshProblem" class="error" role="alert"></p></section>
 <div class="stack"><section class="card" id="measure"></section><section class="card">${heading('Local preview')}<p class="desc">ASCII and binary STL up to 32 MB. Model geometry stays on this device. Queue entries save only the details you submit.</p>
 <p class="desc">STL units are assumed to be millimeters. Check orientation, clearance, supports and sliced weight in Bambu Studio.</p>
 <button id="sample" class="secondary">Load sample vase</button> ${to('Vault','Model vault')}</section></div></div>`;
}
function mountViewer(){
 const canvas=$('#model'),ctx=canvas.getContext('2d'),zoom=$('#zoom'),paint=$('#paint'),issue=$('#meshProblem'),file=$('#meshFile');
 let yaw=.52,pitch=.45,drag=null,frame=0,request=0,closed=false;
 if(!currentMesh)currentMesh=sampleMesh();
 function draw(){
  frame=0;if(closed)return;
  const ratio=Math.min(drag ? .65 : 1.45,1350/canvas.clientWidth,1000/canvas.clientHeight);
  const w=Math.max(1,Math.min(1350,Math.round(canvas.clientWidth*ratio))),h=Math.max(1,Math.min(1000,Math.round(canvas.clientHeight*ratio)));
  canvas.width=w;canvas.height=h;
  const img=ctx.createImageData(w,h);
  try{rasterize(currentMesh.points,w,h,yaw,pitch,zoom.value/100,paint.value,img.data);ctx.putImageData(img,0,0);if(issue.textContent.startsWith('Model too'))issue.textContent=''}
  catch(e){issue.textContent=e.message}
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
 function reset(a=.52,b=.45){yaw=a;pitch=b;zoom.value=100;schedule()}
 function inspect(){
  const m=currentMesh,over=m.size.some(x=>x>256);
  $('#measure').innerHTML=`<span class="eyebrow">${m.sample?'Example geometry':m.relief?'Image relief':'Local file'}</span><h2>${esc(m.name)}</h2><p class="desc">${(m.points.length/9).toLocaleString()} triangles</p>
  ${m.size.map((v,i)=>`<div class="row"><span class="grow">${['Width · X','Depth · Y','Height · Z'][i]}</span><b>${v.toFixed(2)} mm</b></div>`).join('')}
  <p class="desc ${over?'red':''}">${over?'Exceeds the nominal P1S build volume in this orientation.':'Within the nominal 256 mm cube. Confirm fit in your slicer.'}</p>
  <div class="camButtons">${action('saveMesh','Save to vault','Vault','primary')}${m.sample?'':action('fromMesh','Add to queue','plus')}</div>
 <div id="meshTools"></div>`;
  meshTools(m);
  if(m.relief)reset(0,1.14);
  issue.textContent='';if(!m.relief)reset()
 }
 async function read(f){
  if(!f)return;
  const id=++request;
  try{
   if(!/\.stl$/i.test(f.name)||f.size>33554432)throw Error('Choose an STL file up to 32 MB.');
   const buffer=await f.arrayBuffer();
   if(closed||id!==request)return;
   currentMesh=prepareMesh(parseSTL(buffer),f.name);currentMesh.original=f;inspect()
  }catch(e){if(!closed&&id===request)issue.textContent=e.message}
 }
 $('#relief').onsubmit=async event=>{
  event.preventDefault();
  const id=++request,form=event.currentTarget,button=form.querySelector('button'),error=$('#reliefProblem');
  button.disabled=true;error.textContent='';
  try{
   const model=await buildRelief(form);
   if(closed||id!==request)return;
   currentMesh=model;inspect();form.parentElement.open=false;
   canvas.scrollIntoView({block:'nearest'});toast('Relief ready. Download the STL or save it to your vault.');
  }catch(e){error.textContent=e.name==='Error'?e.message:'Could not read the image. Try a smaller PNG or JPEG.'}
  finally{button.disabled=false}
 };
 $('#choose').onclick=()=>file.click();file.onchange=()=>{read(file.files[0]);file.value=''};
 $('#sample').onclick=()=>{request++;currentMesh=sampleMesh();inspect()};
 const area=$('.viewport');area.ondragover=e=>e.preventDefault();area.ondrop=e=>{e.preventDefault();read(e.dataTransfer.files[0])};
 $('#topView').onclick=()=>reset(0,Math.PI/2);$('#frontView').onclick=()=>reset(0,0);$('#resetView').onclick=()=>reset();
 const change=n=>{zoom.value=+zoom.value+n;schedule()};
 zoom.oninput=paint.oninput=schedule;$('#minus').onclick=()=>change(-15);$('#plus').onclick=()=>change(15);
 canvas.onwheel=e=>{e.preventDefault();change(e.deltaY>0?-8:8)};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId}};
 canvas.onpointermove=e=>{if(drag?.id!==e.pointerId)return;yaw+=(e.clientX-drag.x)*.011;pitch+=(e.clientY-drag.y)*.011;drag.x=e.clientX;drag.y=e.clientY;schedule()};
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null;schedule()};
 canvas.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))return;
  e.preventDefault();yaw+=e.key==='ArrowRight' ? .15:e.key==='ArrowLeft'?-.15:0;pitch+=e.key==='ArrowUp' ? .15:e.key==='ArrowDown'?-.15:0;
  change(e.key==='-'?-10:e.key.length===1?10:0)
 };
 const resize=new ResizeObserver(schedule);resize.observe(canvas);inspect();
 return ()=>{closed=true;resize.disconnect();cancelAnimationFrame(frame)};
}
