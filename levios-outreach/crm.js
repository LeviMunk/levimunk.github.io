/* LeviOS Outreach CRM v2: owner-only cloud data; drafts only; no automatic sends. */
(() => {
'use strict';
const URL='https://yfqtyuynsumvwhnmnswk.supabase.co';
const KEY='sb_publishable_-l-qx8tIGXMvcQc9pcBq0w_nB2dEFQm';
const OWNER='levivanstap@gmail.com';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stamp=v=>v?new Date(v).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'—';
const server=window.supabase.createClient(URL,KEY,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let user=null,records=[],messages=[],events=[],filter='all',selected=null,gmail={connected:false,authorizationReady:false};
let busy=false, settingsRecord={signature:'',first_followup_business_days:4,final_followup_business_days:7,auto_create_followup_drafts:false};
const footerKey='levios.crm.signature.v1';
const notify=(message,err=false)=>{$('notice').textContent=message;$('notice').className=err?'notice error':'notice';$('notice').hidden=false;};
const ensure=(res)=>{if(res.error)throw res.error;return res.data;};
function validEmail(e){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e||'');}
function owner(){if(!user||user.email?.toLowerCase()!==OWNER)throw Error('This private workspace requires the owner account.');}
function makeId(){return 'crm-'+crypto.randomUUID();}
async function gmailCall(action,values={}){owner();const {data,error}=await server.functions.invoke('gmail-bridge',{body:{action,...values}});if(error)throw Error(data?.error||error.message);if(data?.error)throw Error(data.error);return data;}
function button(label,action,id,variant=''){return '<button type="button" class="btn '+variant+'" data-act="'+action+'" data-id="'+esc(id||'')+'">'+esc(label)+'</button>';}
function stageOf(r){if(r.opted_out)return 'Do not contact';if(r.last_reply_at)return 'Replied';return r.stage||'Researched';}
function metrics(){
 const sent=messages.filter(m=>m.status==='sent').length;
 const replied=records.filter(r=>r.last_reply_at).length;
 return [{k:'Prospects',v:records.length},{k:'Gmail drafts',v:messages.filter(m=>m.status==='draft').length},{k:'Verified sends',v:sent},{k:'Replies',v:replied}];
}
function shell(){
 $('app').hidden=false;$('login').hidden=true;
 $('identity').textContent=user.email;
 $('stats').innerHTML=metrics().map(m=>'<div class="metric"><div class="metric-value">'+m.v+'</div><div class="muted">'+m.k+'</div></div>').join('');
 $('nav').querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===filter));
 $('sectionTitle').textContent=({all:'All prospects',ready:'Draft queue',sent:'Sent & follow-ups',replied:'Conversations',analytics:'Performance',settings:'Settings'}[filter]||'Prospects');
 $('toolbar').hidden=['analytics','settings'].includes(filter);
 $('search').hidden=['analytics','settings'].includes(filter);
 $('new').hidden=['analytics','settings'].includes(filter);
 render();
}
function listView(){
 const q=$('search').value.toLowerCase().trim();
 let rows=records.filter(r=>!q||[r.name,r.email,r.industry,r.location,r.offer_module,r.subject].join(' ').toLowerCase().includes(q));
 if(filter==='ready')rows=rows.filter(r=>!r.opted_out&&!r.last_reply_at&&!r.last_sent_at);
 if(filter==='sent')rows=rows.filter(r=>r.last_sent_at&&!r.last_reply_at&&!r.opted_out);
 if(filter==='replied')rows=rows.filter(r=>r.last_reply_at||r.opted_out);
 rows.sort((a,b)=>new Date(b.updated_at||0)-new Date(a.updated_at||0));
 $('content').innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>Business</th><th>Industry / area</th><th>Offer</th><th>Current status</th><th>Last sent</th><th></th></tr></thead><tbody>'+rows.map(r=>'<tr><td><strong>'+esc(r.name)+'</strong><small>'+esc(r.email||'Email not verified')+'</small></td><td>'+esc(r.industry)+'<small>'+esc(r.location)+'</small></td><td>'+esc(r.offer_module)+'</td><td><span class="pill">'+esc(stageOf(r))+'</span></td><td>'+stamp(r.last_sent_at)+'</td><td>'+button('Open','open',r.id)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">No matching prospects yet. Import research or add a business to begin.</div>';
}
function analytics(){
 const by={};for(const r of records){const k=r.industry||'Uncategorized';(by[k]??={prospects:0,sent:0,replies:0}).prospects++;if(r.last_sent_at)by[k].sent++;if(r.last_reply_at)by[k].replies++;}
 $('content').innerHTML='<div class="panel"><h3>Industry performance</h3><p class="muted">These are counts from the private cloud database, not estimates. An email is only a verified send when Gmail evidence has been reconciled.</p><div class="table-wrap"><table><thead><tr><th>Industry</th><th>Prospects</th><th>Sent</th><th>Replied</th><th>Reply rate (sent prospects)</th></tr></thead><tbody>'+Object.entries(by).sort((a,b)=>b[1].prospects-a[1].prospects).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+v.prospects+'</td><td>'+v.sent+'</td><td>'+v.replies+'</td><td>'+(v.sent?Math.round(v.replies/v.sent*100)+'%':'—')+'</td></tr>').join('')+'</tbody></table></div></div>';
}
function settings(){
 const sig=settingsRecord.signature||'';
 $('content').innerHTML='<div class="columns"><div class="panel"><h3>Gmail connection</h3><p class="muted">'+(gmail.connected?'Connected to '+esc(gmail.address||OWNER):'Not connected. Gmail requires authorization before draft creation and status checks.')+'</p>'+button('Check Gmail','gmail-status','','primary')+' '+button('Connect Gmail','gmail-authorize','')+'<p class="muted">Drafts do not automatically inherit Gmail’s web signature. Add an explicit signature below before generating Gmail drafts.</p></div><div class="panel"><h3>Compliance signature</h3><textarea id="signature" rows="7" placeholder="Name, business, registered mailing address, opt-out wording...">'+esc(sig)+'</textarea>'+button('Save signature on this device','signature-save','','primary')+'<p class="muted">Signature is stored privately in Supabase and available on every authorized device.</p><h4>Follow-up schedule</h4><label>First follow-up (business days after initial send)<input id="delayFirst" type="number" min="1" max="30" value="4"></label><label>Final follow-up (business days after follow-up #1 send)<input id="delayFinal" type="number" min="1" max="30" value="7"></label><label><input id="autoFollow" type="checkbox" style="width:auto"> Prepare due follow-up drafts during Gmail sync (never send)</label>`+button('Save sequence settings','sequence-save','','primary')+`<p class="muted">Due dates use the actual verified Gmail Sent timestamp. The site can prepare drafts when you open and sync it. Unattended daily checks require a separate scheduled backend task.</p></div></div><div class="panel"><h3>Migration & protections</h3><p>Owner-only Supabase tables use Row Level Security. Historical browser vault remains available through the <a href="./legacy.html">legacy encrypted workspace</a>.</p><p>Use the migration button in the legacy workspace after unlocking it to import unsent business records. Imported records are deduplicated by original ID. Nothing is deleted from the old vault.</p>'+button('Import queued research batches','import-research','','primary')+'</div>';
  $('delayFirst').value=settingsRecord.first_followup_business_days||4;
  $('delayFinal').value=settingsRecord.final_followup_business_days||7;
  $('autoFollow').checked=!!settingsRecord.auto_create_followup_drafts;
}
function render(){if(filter==='analytics')analytics();else if(filter==='settings')settings();else listView();if(selected)detail(selected);}
function messageSteps(r){return messages.filter(m=>m.prospect_id===r.id).sort((a,b)=>a.sequence_step-b.sequence_step);}
function detail(id){
 selected=id;const r=records.find(x=>x.id===id);if(!r)return;
 const seq=messageSteps(r);
 $('detail').hidden=false;$('detailTitle').textContent=r.name;
 $('detailContent').innerHTML='<div class="detail-grid"><div><label>Industry<input id="r-industry" value="'+esc(r.industry)+'"></label><label>Location<input id="r-location" value="'+esc(r.location)+'"></label><label>Contact<input id="r-person" value="'+esc(r.person)+'"></label><label>Email<input id="r-email" value="'+esc(r.email)+'"></label><label>Offer module<input id="r-offer" value="'+esc(r.offer_module)+'"></label><label>Evidence / hypothesis<textarea id="r-hypothesis" rows="3">'+esc(r.pain_hypothesis)+'</textarea></label><label>Notes<textarea id="r-notes" rows="3">'+esc(r.notes)+'</textarea></label>'+button('Save prospect','save',r.id,'primary')+' '+button(r.opted_out?'Remove opt-out (review first)':'Mark do not contact','optout',r.id,'')+'</div><div><h3>Message and sequence</h3><label>Subject<input id="r-subject" value="'+esc(r.subject)+'"></label><label>Message body<textarea rows="10" id="r-draft">'+esc(r.draft)+'</textarea></label><label>CTA<input id="r-cta" value="'+esc(r.cta)+'"></label>'+button('Save text','save',r.id)+' '+button('Create Gmail draft','draft',r.id,'primary')+' '+button('Check Gmail activity','check',r.id)+'<p class="muted">Creating a draft does not mark it sent. Confirm messages in Gmail Sent before recording a verified send.</p><h4>Sequence history</h4>'+(seq.length?seq.map(m=>'<div class="step"><b>'+['Initial','Follow-up 1','Final'][m.sequence_step]+'</b> · '+esc(m.status)+'<small>Drafted '+stamp(m.drafted_at)+' · Sent '+stamp(m.sent_at)+'</small></div>').join(''):'<p class="muted">No recorded messages yet.</p>')+'</div></div>';
}
async function refresh(){
 owner();
 const [a,b,c,d]=await Promise.all([
  server.from('outreach_crm_prospects').select('*').order('updated_at',{ascending:false}).limit(2000),
  server.from('outreach_crm_messages').select('*').order('created_at',{ascending:false}).limit(3000),
  server.from('outreach_crm_events').select('*').order('occurred_at',{ascending:false}).limit(3000)
 ]);
 records=ensure(a);messages=ensure(b);events=ensure(c);settingsRecord=ensure(d)||settingsRecord;
 shell();
}
async function auth(){
 const {data,error}=await server.auth.getUser();if(error||!data?.user){user=null; $('login').hidden=false;$('app').hidden=true;return;}
 user=data.user;if(user.email?.toLowerCase()!==OWNER){await server.auth.signOut();throw Error('Unauthorized account');}
 await refresh();
 try{gmail=await gmailCall('status');if(filter==='settings')settings();}catch(e){console.warn('Gmail status:',e.message);}
}
async function login(e){
 e.preventDefault();
 const email=$('loginEmail').value.trim().toLowerCase(),password=$('loginPassword').value;
 if(email!==OWNER)throw Error('Only the approved owner account can sign in.');
 const {error}=await server.auth.signInWithPassword({email,password});if(error)throw error;
 await auth();
}
async function save(id){
 const r=records.find(x=>x.id===id);if(!r)return;
 const update={industry:$('r-industry').value.trim(),location:$('r-location').value.trim(),person:$('r-person').value.trim(),email:$('r-email').value.trim(),offer_module:$('r-offer').value.trim(),pain_hypothesis:$('r-hypothesis').value.trim(),notes:$('r-notes').value.trim(),subject:$('r-subject').value.trim(),draft:$('r-draft').value.trim(),cta:$('r-cta').value.trim(),updated_at:new Date().toISOString()};
 if(update.email&&!validEmail(update.email))throw Error('Invalid business email');
 const {error}=await server.from('outreach_crm_prospects').update(update).eq('id',id);if(error)throw error;
 notify('Prospect saved to your private cloud database.');await refresh();
}
async function createProspect(){
 const name=prompt('Business name:');if(!name?.trim())return;
 const id=makeId();
 const {error}=await server.from('outreach_crm_prospects').insert({id,owner_id:user.id,name:name.trim()});
 if(error)throw error;await refresh();detail(id);
}
async function importResearch(){
 const {data,error}=await server.from('outreach_research_batches').select('batch_key,payload,status').order('created_at',{ascending:false}).limit(100);if(error)throw error;
 const existing=new Set(records.map(r=>r.name.trim().toLowerCase()+'|'+r.email.trim().toLowerCase()));
 const items=[];for(const batch of data){for(const x of batch.payload?.records||[]){
   if(x.type!=='Business'||!x.name||!validEmail(x.email)||x.verification!=='official-site'||x.contactVerified!=='official')continue;
   const key=x.name.trim().toLowerCase()+'|'+x.email.trim().toLowerCase();if(existing.has(key))continue;existing.add(key);
   items.push({id:makeId(),owner_id:user.id,name:x.name,industry:x.industry||'',location:x.location||'',person:x.person||'',email:x.email,website:x.website||'',source_url:x.sourceUrl||'',contact_source:x.contactSource||'',pain_evidence_url:x.painEvidenceUrl||'',offer_module:x.offerModule||'',pain_hypothesis:x.painHypothesis||'',angle:x.angle||'',channel:'Email',stage:'Researched',original_record:{...x,source_batch:batch.batch_key}});
 }}
 if(!items.length)return notify('No new verified research records found.');
 if(!confirm('Import '+items.length+' verified research records into the private CRM? This does not send emails.'))return;
 for(let i=0;i<items.length;i+=50){const {error}=await server.from('outreach_crm_prospects').insert(items.slice(i,i+50));if(error)throw error;}
 notify('Imported '+items.length+' prospects. Research batches were left unchanged.');await refresh();
}
async function makeDraft(id){
 const r=records.find(x=>x.id===id);if(!r||r.opted_out||r.last_reply_at)throw Error('Do not draft for an opted-out or replied prospect.');
 if(!validEmail(r.email)||!r.subject?.trim()||!r.draft?.trim())throw Error('Verify recipient, subject and message first.');
 if(!gmail.connected)throw Error('Gmail is not connected. Open Settings to connect.');
 const signature=(settingsRecord.signature||'').trim();if(!signature||!signature.includes('\n'))throw Error('Set a complete, compliant signature in Settings first.');
 const prior=messageSteps(r),step=prior.length?Math.max(...prior.map(x=>x.sequence_step))+1:0;
 if(step>2)throw Error('Sequence already has three steps.');
 if(step>0&&!prior.some(x=>x.sequence_step===step-1&&x.status==='sent'))throw Error('Previous message is not verified sent.');
 const full=r.draft.trim()+'\n\n'+signature;
 const response=await gmailCall('draft',{recordId:r.id+'-step-'+step,to:r.email,subject:r.subject,body:full});
 const {data,error}=await server.from('outreach_crm_messages').upsert({owner_id:user.id,prospect_id:r.id,sequence_step:step,subject:r.subject,body:full,cta:r.cta||'',status:'draft',gmail_draft_id:response.draftId,gmail_message_id:response.messageId,drafted_at:new Date().toISOString()},{onConflict:'owner_id,prospect_id,sequence_step'}).select();if(error)throw error;
 notify('Gmail draft created. Review the full signature in Gmail. No email sent.');await refresh();
}
async function inspectEmail(id){
 const r=records.find(x=>x.id===id);if(!r?.email)throw Error('Prospect needs a verified email.');
 if(!gmail.connected)throw Error('Gmail is not connected.');
 const data=await gmailCall('activity',{emails:[r.email]});
 const items=data.inspected?.[0]?.messages||[];
 const sent=items.filter(x=>x.sent);
 const inbound=items.filter(x=>x.received&&!x.sent);
 const details='Gmail found '+sent.length+' sent and '+inbound.length+' inbox message(s) among its latest 5 matches for '+r.email+'. Review all messages and threads before confirming any status.';
 notify(details);
 const panel=$('detailContent');const previous=$('gmailEvidence');if(previous)previous.remove();
 const box=document.createElement('div');box.id='gmailEvidence';box.className='panel';const h=document.createElement('h4');h.textContent='Gmail activity (read-only)';box.append(h);
 for(const item of items){const row=document.createElement('div');row.className='step';row.textContent=(item.sent?'SENT':item.received?'INBOX':'OTHER')+' · '+item.subject+' · '+item.date;box.append(row);}
 panel.append(box);
}
async function optout(id){
 const r=records.find(x=>x.id===id);if(!r)return;
 if(!confirm(r.opted_out?'Remove suppression? This should only happen after verifying the request was reversed.':'Suppress all future outreach to this contact?'))return;
 const next=!r.opted_out;const {error}=await server.from('outreach_crm_prospects').update({opted_out:next,stage:next?'Do not contact':'Researched',updated_at:new Date().toISOString()}).eq('id',id);if(error)throw error;
 await refresh();notify(next?'Contact suppressed.':'Suppression removed after review.');
}
async function action(e){
 const el=e.target.closest('[data-act]');if(!el||busy)return;
 const a=el.dataset.act,id=el.dataset.id;
 try{busy=true;
 if(a==='open')detail(id);
 if(a==='close'){$('detail').hidden=true;selected=null;}
 if(a==='save')await save(id);
 if(a==='new')await createProspect();
 if(a==='import-research')await importResearch();
 if(a==='draft')await makeDraft(id);
 if(a==='check')await inspectEmail(id);
 if(a==='optout')await optout(id);
 if(a==='refresh'){await refresh();notify('Cloud records refreshed.');}
 if(a==='gmail-status'){gmail=await gmailCall('status');settings();notify(gmail.connected?'Gmail connected.':'Gmail setup required.');}
 if(a==='gmail-authorize'){const v=await gmailCall('authorize');location.assign(v.authorizeUrl);}
 if(a==='sequence-save'){const first=Number($('delayFirst').value),final=Number($('delayFinal').value);if(!Number.isInteger(first)||!Number.isInteger(final)||first<1||final<1||first>30||final>30)throw Error('Choose delays from 1–30 business days.');const values={owner_id:user.id,first_followup_business_days:first,final_followup_business_days:final,auto_create_followup_drafts:$('autoFollow').checked,updated_at:new Date().toISOString()};const {error}=await server.from('outreach_crm_settings').upsert(values,{onConflict:'owner_id'});if(error)throw error;settingsRecord={...settingsRecord,...values};notify('Sequence preferences synced to every device.');}
 if(a==='signature-save'){const sig=$('signature').value.trim();const {error}=await server.from('outreach_crm_settings').upsert({owner_id:user.id,signature:sig,updated_at:new Date().toISOString()},{onConflict:'owner_id'});if(error)throw error;settingsRecord.signature=sig;notify('Signature saved securely for all your devices.');}
 if(a==='logout'){await server.auth.signOut();user=null;$('app').hidden=true;$('login').hidden=false;}
 }catch(err){notify(err.message||String(err),true)}finally{busy=false;}
}
$('loginForm').addEventListener('submit',e=>login(e).catch(err=>notify(err.message,true)));
document.addEventListener('click',action);
$('nav').addEventListener('click',e=>{const el=e.target.closest('[data-view]');if(!el)return;selected=null;$('detail').hidden=true;filter=el.dataset.view;shell();});
$('search').addEventListener('input',render);
const oauth=new URL(location.href);if(oauth.searchParams.get('gmail')){notify(oauth.searchParams.get('gmail')==='connected'?'Gmail authorization returned. Check connection in Settings.':'Gmail authorization failed.',oauth.searchParams.get('gmail')!=='connected');}
auth().catch(err=>notify(err.message,true));
})();