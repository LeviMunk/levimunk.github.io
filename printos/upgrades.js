'use strict';
const upgradeCatalog=[
 ['chute','Purge bin','Handling','High','Catches filament expelled at the rear. Check rear clearance and empty it regularly.','purge bucket P1S'],
 ['plate','Build plate rack','Storage','High','Keeps spare plates upright with protected surfaces.','Bambu P1S build plate holder'],
 ['drawer','Tool drawer','Storage','High','Stores cutters and spare parts. Check clearance around the feet and vents.','Bambu P1S tool drawer'],
 ['dry','AMS desiccant holders','Filament','High','Holds suitable desiccant in the original AMS. Keep beads contained and follow the material instructions.','Bambu original AMS desiccant pods'],
 ['guide','PTFE tube guide','Filament','Conditional','Consider if the existing tube bends sharply. Preserve the tube’s free movement.','Bambu P1S PTFE guide'],
 ['spool','Spool clips','Filament','High','Secures loose filament ends during storage. Check fit for each spool brand.','filament spool clips'],
 ['tool','Nozzle storage','Storage','Useful','Organizes spare hotends. Store only when fully cool.','Bambu P1S hotend storage'],
 ['scraper','Plate cleaning station','Handling','Useful','Organizes cleaning tools away from the print bed. Use plate-safe cleaning methods.','Bambu build plate cleaning station'],
 ['camera','External camera mount','Monitoring','Optional','Useful for a better viewing angle. Mount outside the enclosure and keep doors and vents clear.','Bambu P1S external camera mount'],
 ['light','External light mount','Monitoring','Optional','A removable mount for a separate light. Avoid modifying printer wiring.','Bambu P1S external light mount'],
 ['feet','Vibration feet','Hardware','Conditional','Only consider if vibration is a problem. Check stability after fitting.','Bambu P1S anti vibration feet'],
 ['riser','AMS riser','Hardware','Conditional','May add clearance or storage. Check lid travel, stability and ventilation before installing.','Bambu P1S AMS riser']
].map(([id,name,category,priority,description,search])=>({id,name,category,priority,description,search}));
// Model pages allow the creator to maintain profiles and license terms.
const upgradeModels={
 chute:{id:649768,title:'Poop bucket for X1/P1 with spool',note:'Check rear clearance and the selected profile.'},
 plate:{id:21500,title:'Bambu Lab Build Plate Holder',note:'Upright holder for standard Bambu plates.'},
 drawer:{id:1100368,title:'Storage drawer for P1P/P1S/X1C',note:'Check foot dimensions and hardware requirements.'},
 dry:{id:99320,title:'AMS Desiccant Box',note:'For the original AMS. Check the model instructions before filling.'},
 spool:{id:679722,title:'Universal Filament Clip',note:'Check the spool rim fit. Multiple plate options are described.'}
};
function upgradeModelLinks(id){
 const m=upgradeModels[id];
 if(!m)return '<p class="desc">No specific model selected yet.</p>';
 return `<div class="upgradeModel"><strong>${esc(m.title)}</strong>
 <p class="desc">${esc(m.note)}</p>
 ${external('https://makerworld.com/en/models/'+m.id,'Open model on MakerWorld')}</div>`;
}
const upgradeStages=['Not started','Planned','Printed','Installed','Skipped'];
function upgradePage(){
 const records=data.upgrades||[], installed=records.filter(r=>r.stage==='Installed').length;
 const category=upgradeFilter;
 const cards=upgradeCatalog.filter(x=>category==='All'||x.category===category);
 return `<section class="card upgradeIntro">${heading('P1S upgrade library',`<small>${installed} installed · ${upgradeCatalog.length} ideas</small>`)}
 <p class="desc">Open a selected model on MakerWorld, choose a P1S-compatible print profile, then use Open in Bambu Studio if available. Review the plate and printer settings before sending a print. Search links remain available for alternatives.</p>
 <label>Category <select id="upgradeFilter">${['All',...new Set(upgradeCatalog.map(x=>x.category))].map(c=>`<option ${c===category?'selected':''}>${esc(c)}</option>`).join('')}</select></label></section>
 <div class="upgradeGrid">${cards.map(x=>{
 const r=records.find(y=>y.id===x.id)||{stage:'Not started',notes:''};
 return `<section class="card upgradeCard"><div class="bar"><small>${esc(x.category)}</small><span class="tag">${esc(x.priority)}</span></div>
 <h3>${esc(x.name)}</h3><p class="desc">${esc(x.description)}</p>
 ${upgradeModelLinks(x.id)}
 <div class="upgradeLinks">${external('https://makerworld.com/en/search/models?keyword='+encodeURIComponent(x.search),'Search MakerWorld')}${external('https://www.printables.com/search/models?q='+encodeURIComponent(x.search),'Search Printables')}</div>
 <label>Progress <select data-upgrade-stage="${x.id}">${upgradeStages.map(s=>`<option ${s===r.stage?'selected':''}>${s}</option>`).join('')}</select></label>
 <button class="secondary" data-upgrade-note="${x.id}">Edit notes</button>${r.notes?`<p class="notes">${esc(r.notes)}</p>`:''}</section>`;
 }).join('')}</div>
 <section class="card">${heading('Community research')}<p class="desc">These projects show how other owners organize telemetry, AMS data and archives. Their integrations depend on firmware and may require private credentials. Review their setup instructions before connecting.</p>
 <div class="upgradeLinks">${external('https://github.com/greghesp/ha-bambulab','Home Assistant Bambu integration')}${external('https://github.com/Freaky-Jay-22/3d-printdash','3D PrintDash')}${external('https://github.com/ichwars/PrintOps','PrintOps archive')}${external('https://github.com/mqtt-home/mqtt-bambu','MQTT bridge')}</div>
 <p class="desc">PrintOS stores your progress with your workshop records. Catalog links open searches so you can check the exact model, license and fit. No models are downloaded automatically.</p>
 </section>`;
}
let upgradeFilter='All';
function validUpgrades(v){return v===undefined||(Array.isArray(v)&&v.length<=upgradeCatalog.length&&new Set(v.map(r=>r?.id)).size===v.length&&v.every(r=>r&&upgradeCatalog.some(x=>x.id===r.id)&&upgradeStages.includes(r.stage)&&typeof r.notes==='string'&&r.notes.length<=2000))}
async function saveUpgrade(id,patch){
 if(!upgradeCatalog.some(x=>x.id===id))return;
 const list=[...(data.upgrades||[])],i=list.findIndex(r=>r.id===id);
 const item={...(list[i]||{id,stage:'Not started',notes:''}),...patch};
 if(i<0)list.push(item);else list[i]=item;
 await commit({...data,upgrades:list});
}
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='upgradeFilter'){upgradeFilter=el.value;render();return}
 if(el.dataset.upgradeStage){
  if(busy){render();return}
  const id=el.dataset.upgradeStage,stage=el.value;
  work(()=>saveUpgrade(id,{stage}),'Upgrade progress saved');
 }
});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-upgrade-note]');if(!el||busy)return;
 const id=el.dataset.upgradeNote,x=upgradeCatalog.find(r=>r.id===id);
 if(!x)return;
 const notes=(data.upgrades||[]).find(r=>r.id===id)?.notes||'';
 modal(x.name+' notes',`<label>Model link, settings or fit notes<textarea name="notes" maxlength="2000" rows="5">${esc(notes)}</textarea></label>`,'Save',async form=>{await saveUpgrade(id,{notes:form.notes||''})});
});
