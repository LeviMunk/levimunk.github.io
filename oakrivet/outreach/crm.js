/* LeviOS Outreach CRM v2: owner-only cloud data; drafts only; no automatic sends. */
(() => {
'use strict';
const SUPABASE_URL='https://yfqtyuynsumvwhnmnswk.supabase.co';
const KEY='sb_publishable_-l-qx8tIGXMvcQc9pcBq0w_nB2dEFQm';
const OWNER='levivanstap@gmail.com';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stamp=v=>v?new Date(v).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'—';
const server=window.supabase.createClient(SUPABASE_URL,KEY,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let user=null,records=[],messages=[],events=[],suppressions=[],filter='all',selected=null,gmail={connected:false,authorizationReady:false};
let busy=false, settingsRecord={signature:'',first_followup_business_days:4,final_followup_business_days:7,auto_create_followup_drafts:false};
const footerKey='levios.crm.signature.v1';
const notify=(message,err=false)=>{$('notice').textContent=message;$('notice').className=err?'notice error':'notice';$('notice').hidden=false;};
const ensure=(res)=>{if(!res)throw Error('Missing database response. Reload and try again.');if(res.error)throw res.error;return res.data;};
function validEmail(e){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e||'');}
function protectedWisconsin(location){
 const loc=String(location||"");
 return /(?:\bWisconsin\b|,\s*WI\b|\bAppleton\b|\bKimberly\b|\bLittle Chute\b|\bCombined Locks\b|\bKaukauna\b|\bNeenah\b|\bMenasha\b|\bGreenville\b|\bOshkosh\b|\bGreen Bay\b|\bFox Valley\b|\bFox Cities\b)/i.test(loc);
}

function reacherStatus(r){const checked=(r.reacher_checked_email||'').trim().toLowerCase(),email=(r.email||'').trim().toLowerCase();const ts=Date.parse(r.reacher_checked_at||'');if(!email||checked!==email||!Number.isFinite(ts)||ts>Date.now()||Date.now()-ts>30*86400000)return 'unchecked';return ['safe','risky','invalid','unknown'].includes(r.reacher_status)?r.reacher_status:'unchecked';}
function reacherLabel(r){return ({safe:'Reacher: safe',risky:'Reacher: risky · review',invalid:'Reacher: invalid · blocked',unknown:'Reacher: unknown · review',unchecked:'Reacher: unchecked'})[reacherStatus(r)];}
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
 if(filter==='ready')rows=rows.filter(r=>!r.opted_out&&!r.last_reply_at&&!r.last_sent_at&&!r.stage.includes('unverified')&&!messageSteps(r).some(m=>m.status==='planned'));
 if(filter==='sent')rows=rows.filter(r=>r.last_sent_at&&!r.last_reply_at&&!r.opted_out);
 if(filter==='replied')rows=rows.filter(r=>r.last_reply_at||r.opted_out);
 rows.sort((a,b)=>new Date(b.updated_at||0)-new Date(a.updated_at||0));
 $('content').innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>Business</th><th>Industry / area</th><th>Offer</th><th>Current status</th><th>Last sent</th><th>Next follow-up</th><th></th></tr></thead><tbody>'+rows.map(r=>'<tr><td><strong>'+esc(r.name)+'</strong><small>'+esc(r.email||'Email not verified')+'</small><small>'+esc(reacherLabel(r))+'</small></td><td>'+esc(r.industry)+'<small>'+esc(r.location)+'</small></td><td>'+esc(r.offer_module)+'</td><td><span class="pill">'+esc(stageOf(r))+'</span></td><td>'+stamp(r.last_sent_at)+'</td><td>'+((r.opted_out||r.last_reply_at)?'Stopped':r.next_followup_at?(new Date(r.next_followup_at)<=new Date()?'Due · ':'Scheduled · ')+stamp(r.next_followup_at):'—')+'</td><td>'+button('Open','open',r.id)+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">No matching prospects yet. Import research or add a business to begin.</div>';
}
function analytics(){
 const by={},subject={},cta={};
 for(const r of records){
  const k=r.industry||'Uncategorized';
  (by[k]??={prospects:0,sent:0,replies:0}).prospects++;
  if(r.last_sent_at)by[k].sent++;if(r.last_reply_at)by[k].replies++;
  if(r.subject){const s=(subject[r.subject]??={prospects:0,sent:0,replies:0});s.prospects++;if(r.last_sent_at)s.sent++;if(r.last_reply_at)s.replies++;}
  if(r.cta){const c=(cta[r.cta]??={prospects:0,sent:0,replies:0});c.prospects++;if(r.last_sent_at)c.sent++;if(r.last_reply_at)c.replies++;}
 }
 const table=(rows,name)=>'<div class="panel"><h3>'+name+'</h3><div class="table-wrap"><table><thead><tr><th>Segment / variant</th><th>Prospects</th><th>Sent</th><th>Replied</th><th>Reply rate</th></tr></thead><tbody>'+Object.entries(rows).sort((a,b)=>b[1].prospects-a[1].prospects).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+v.prospects+'</td><td>'+v.sent+'</td><td>'+v.replies+'</td><td>'+(v.sent?Math.round(v.replies/v.sent*100)+'%':'—')+'</td></tr>').join('')+'</tbody></table></div></div>';
 $('content').innerHTML='<p class="muted">Measured from CRM records and Gmail-verified sent messages. These are observational rates, not statistically validated causal effects.</p>'+table(by,'Industry breakdown')+table(subject,'Subject line results')+table(cta,'CTA comparison');
}
function settings(){
 const sig=settingsRecord.signature||'';
 $('content').innerHTML='<div class="columns"><div class="panel"><h3>Gmail connection</h3><p class="muted">'+(gmail.connected?'Connected to '+esc(gmail.address||OWNER):'Not connected. Gmail requires authorization before draft creation and status checks.')+'</p>'+button('Check Gmail','gmail-status','','primary')+' '+button('Connect Gmail','gmail-authorize','')+'<p class="muted">Drafts do not automatically inherit Gmail’s web signature. Add an explicit signature below before generating Gmail drafts.</p></div><div class="panel"><h3>Compliance signature</h3><textarea id="signature" rows="7" placeholder="Name, business, registered mailing address, opt-out wording...">'+esc(sig)+'</textarea>'+button('Save shared outreach signature','signature-save','','primary')+'<p class="muted">The saved signature is appended once to new Gmail drafts. Verify that the mailing address is current and receives mail before sending.</p><h4>Follow-up schedule</h4><label>First follow-up (business days after initial send)<input id="delayFirst" type="number" min="1" max="30" value="4"></label><label>Final follow-up (business days after follow-up #1 send)<input id="delayFinal" type="number" min="1" max="30" value="7"></label><label><input id="autoFollow" type="checkbox" style="width:auto"> Prepare due follow-up drafts during Gmail sync (never send)</label>'+button('Save sequence settings','sequence-save','','primary')+'<p class="muted">Due dates use the actual verified Gmail Sent timestamp. The site can prepare drafts when you open and sync it. The existing Daily Acquisition Radar also checks Gmail each weekday for verified sends, replies and eligible draft-only follow-ups.</p></div></div><div class="panel"><h3>Reacher email verification</h3><p class="muted">Mailbox checks are separate from official-source checks. '+records.filter(r=>reacherStatus(r)==='safe').length+' safe · '+records.filter(r=>reacherStatus(r)==='invalid').length+' invalid · '+records.filter(r=>reacherStatus(r)==='risky'||reacherStatus(r)==='unknown').length+' review · '+records.filter(r=>reacherStatus(r)==='unchecked').length+' unchecked.</p><label><input id="requireReacher" type="checkbox" style="width:auto" '+(settingsRecord.require_reacher?'checked':'')+'> Require a fresh Reacher safe result before drafting</label>'+button('Save verification policy','reacher-save','','primary')+'<p class="muted">Enable after the private Reacher worker is running. Invalid results block drafting even when enforcement is off. Existing Gmail drafts remain unchanged; review their verification status before sending.</p></div><div class="panel"><h3>Migration & protections</h3><p>Owner-only Supabase tables use Row Level Security. Historical browser vault remains available through the <a href="/oakrivet/outreach/legacy.html">legacy encrypted workspace</a> (unlock it, then select <strong>Migrate to cloud CRM</strong>).</p><p>Use the migration button in the legacy workspace after unlocking it to import unsent business records. Imported records are deduplicated by original ID. Nothing is deleted from the old vault.</p>'+button('Import queued research batches','import-research','','primary')+'</div>'+'<div class="panel"><h3>Permanent do-not-contact list</h3><p class="muted">These addresses are suppressed across all future Oak &amp; Rivet prospect batches and drafts. Messages are never automatically sent. Opt-out requests found in verified Gmail threads are added here automatically when Gmail sync runs.</p><p><b>'+suppressions.length+'</b> suppressed address(es)</p>'+(suppressions.length?'<div class="table-wrap"><table><thead><tr><th>Email</th><th>Reason</th><th>Since</th></tr></thead><tbody>'+suppressions.map(z=>'<tr><td>'+esc(z.email)+'</td><td>'+esc(z.reason)+'</td><td>'+stamp(z.suppressed_at)+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">No permanent suppressions recorded yet.</p>')+'</div>';
  $('delayFirst').value=settingsRecord.first_followup_business_days||4;
  $('delayFinal').value=settingsRecord.final_followup_business_days||7;
  $('autoFollow').checked=!!settingsRecord.auto_create_followup_drafts;
}
function render(){if(filter==='analytics')analytics();else if(filter==='settings')settings();else listView();if(selected)detail(selected);}
function messageSteps(r){return messages.filter(m=>m.prospect_id===r.id).sort((a,b)=>a.sequence_step-b.sequence_step);}

const VIDEO_CTA="If you're interested, I'd be happy to send over a short, two-minute video showing you how it works.";
function proposal(r){
 // Problem-first outreach: ask about a relevant workflow, explain one concrete
 // improvement, and invite permission to share a short demo.
 // These are hypotheses; do not assert that the recipient has a deficiency.
 const label=(r.industry+' '+r.offer_module).toLowerCase();
 const offers=[
  [/hvac|heating|air conditioning/,['When service calls go unanswered','When someone calls for service while your crew is on another job, how do they get a response?','I help HVAC teams set up a simple missed-call acknowledgment and callback request process so inquiries are easier to recover.']],
  [/dental|dentist/,['Routine patient rebooking','How does your team handle routine rebooking when a patient leaves without scheduling the next visit?','I help practices streamline consent-based administrative reminders and rebooking requests, without changing clinical workflows.']],
  [/gym|fitness|training studio/,['Reconnecting with inactive members','How do you reconnect with members who haven’t visited in a while?','I help gyms set up simple, permission-based check-ins that make it easier for inactive members to return.']],
  [/law|attorney|legal/,['Following up on new client inquiries','How does your team acknowledge new inquiries when everyone is busy with clients?','I help firms set up an administrative acknowledgment and staff notification workflow, without handling legal advice or confidential case details.']],
  [/restaurant|cafe|dining/,['Inviting more genuine guest reviews','How do you currently invite guests to share an honest review after their visit?','I help restaurants make that invitation consistent for all guests, without burdening staff or selectively soliciting positive reviews.']],
  [/realt|real estate/,['Following up after a showing','After a showing or buyer inquiry, how do you keep the follow-up organized?','I help real estate teams build a lightweight reminder and follow-up process so interested buyers are easier to stay in touch with.']],
  [/med spa|aesthetic|beauty clinic/,['Filling cancelled appointment slots','When someone cancels an appointment, how do you let interested clients know a time has opened up?','I help teams create consent-based notifications and a straightforward rebooking workflow.']],
  [/landscap|construction|contractor/,['Following up on open estimates','How does your team follow up on estimates when the schedule gets busy?','I help service businesses organize a simple estimate follow-up process so interested customers can take the next step.']],
  [/auto repair|mechanic/,['Keeping customers on schedule','How do customers know when it is time to return for maintenance?','I help shops organize permission-based maintenance reminders that make repeat visits easier to schedule.']],
  [/baker|coffee shop/,['Encouraging repeat visits','Do you have a straightforward way to recognize guests who come back regularly?','I help independent shops create simple, optional loyalty and repeat-visit workflows.']],
  [/clean/,['Following up with past clients','How do you keep in touch with clients who might be ready to book another cleaning?','I help cleaning businesses set up straightforward, permission-based rebooking reminders.']]
 ];
 const match=offers.find(([re])=>re.test(label));
 if(!match)throw Error('Choose a supported industry or service module before generating.');
 const [subject,question,solution]=match[1];
 const first=r.person?.trim().split(/\s+/)[0];
 const greet=first?'Hi '+first+',':'Hi '+r.name+' team,';
 const ask='Would it be useful if I sent over a short, two-minute walkthrough of the idea?';
 return {subject,draft:greet+'\n\n'+question+'\n\n'+solution+'\n\n'+ask,cta:ask};
}

async function generate(id){
 const r=records.find(x=>x.id===id);if(!r)return;
 if((r.draft||r.subject)&&!confirm('Replace the current UNSENT prospect draft and subject? This will not modify existing Gmail drafts or sent messages.'))return;
 const item=proposal(r);
 const {error}=await server.from('outreach_crm_prospects').update({...item,updated_at:new Date().toISOString()}).eq('id',id);if(error)throw error;
 await refresh();notify('Draft generated from the industry offer. Review accuracy before creating Gmail draft.');
}

function detail(id){
 selected=id;const r=records.find(x=>x.id===id);if(!r)return;
 const seq=messageSteps(r);
 $('detail').hidden=false;$('detailTitle').textContent=r.name;
 $('detailContent').innerHTML='<div class="detail-grid"><div><label>Industry<input id="r-industry" value="'+esc(r.industry)+'"></label><label>Location<input id="r-location" value="'+esc(r.location)+'"></label><label>Contact<input id="r-person" value="'+esc(r.person)+'"></label><label>Email<input id="r-email" value="'+esc(r.email)+'"></label><label>Official source URL<input id="r-source" value="'+esc(r.source_url)+'"></label><label><input id="r-verified" type="checkbox" style="width:auto" '+(r.contact_verified?'checked':'')+'> Email verified on official business website</label><p class="muted">'+esc(reacherLabel(r))+' · Last checked '+stamp(r.reacher_checked_at)+'. Official source verification and mailbox reachability are separate.</p><label>Offer module<input id="r-offer" value="'+esc(r.offer_module)+'"></label><label>Evidence / hypothesis<textarea id="r-hypothesis" rows="3">'+esc(r.pain_hypothesis)+'</textarea></label><label>Notes<textarea id="r-notes" rows="3">'+esc(r.notes)+'</textarea></label>'+button('Save prospect','save',r.id,'primary')+' '+button(r.opted_out?'Permanently blocked':'Permanently block contact','optout',r.id,'')+'</div><div><h3>Message and sequence</h3><label>Subject<input id="r-subject" value="'+esc(r.subject)+'"></label><label>Message body<textarea rows="10" id="r-draft">'+esc(r.draft)+'</textarea></label><label>CTA<input id="r-cta" value="'+esc(r.cta)+'"></label>'+button('Save text','save',r.id)+' '+button('Generate industry draft','generate',r.id)+' '+button('Create Gmail draft','draft',r.id,'primary')+' '+button('Check Gmail activity','check',r.id)+'<p class="muted">Creating a draft does not mark it sent. Historical Acquisition draft opens are unverified and should be reconciled against Gmail Sent before any follow-up is drafted.</p><h4>Sequence history</h4>'+(seq.length?seq.map(m=>'<details class="step"><summary><b>'+['Initial','Follow-up 1','Final'][m.sequence_step]+'</b> · '+esc(m.status)+'<small>Drafted '+stamp(m.drafted_at)+' · Sent '+stamp(m.sent_at)+'</small></summary><p class="muted">'+esc(m.subject)+' | CTA: '+esc(m.cta||'Not recorded')+'</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px">'+esc(m.body)+'</pre></details>').join(''):'<p class="muted">No recorded messages yet.</p>')+'</div></div>';
}
async function refresh(){
 owner();
 const [a,b,c,d,e]=await Promise.all([
  server.from('outreach_crm_prospects').select('*').order('updated_at',{ascending:false}).limit(2000),
  server.from('outreach_crm_messages').select('*').order('created_at',{ascending:false}).limit(3000),
  server.from('outreach_crm_events').select('*').order('occurred_at',{ascending:false}).limit(3000),
  server.from('outreach_crm_settings').select('*').eq('owner_id',user.id).maybeSingle(),
  server.from('outreach_crm_suppression').select('*').eq('owner_id',user.id)
 ]);
 records=ensure(a);messages=ensure(b);events=ensure(c);settingsRecord=ensure(d)||settingsRecord;suppressions=ensure(e);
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
 const {error}=await server.auth.signInWithPassword({email,password});if(error)throw Error(error.message+' Use the LeviOS account password, not the encrypted vault passphrase. You can also request an email sign-in link.');
 await auth();
}
async function emailSignIn(){
 const email=$('loginEmail').value.trim().toLowerCase();
 if(email!==OWNER)throw Error('Use the owner account email shown above.');
 const destination=location.origin+(location.pathname.startsWith('/oakrivet/outreach')?'/oakrivet/outreach/':'/levios-outreach/');
 const {error}=await server.auth.signInWithOtp({email,options:{emailRedirectTo:destination,shouldCreateUser:false}});
 if(error)throw error;
 notify('Sign-in email requested. Open the link from '+email+' on this same device. If the link redirects elsewhere, return to this page.');
}
async function save(id){
 const r=records.find(x=>x.id===id);if(!r)return;
 const update={industry:$('r-industry').value.trim(),location:$('r-location').value.trim(),person:$('r-person').value.trim(),email:$('r-email').value.trim(),source_url:$('r-source').value.trim(),contact_verified:$('r-verified').checked,verified_at:$('r-verified').checked?new Date().toISOString():null,offer_module:$('r-offer').value.trim(),pain_hypothesis:$('r-hypothesis').value.trim(),notes:$('r-notes').value.trim(),subject:$('r-subject').value.trim(),draft:$('r-draft').value.trim(),cta:$('r-cta').value.trim(),updated_at:new Date().toISOString()};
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
   if(x.type!=='Business'||!x.name||!validEmail(x.email)||protectedWisconsin(x.location)||x.verification!=='official-site'||x.contactVerified!=='official')continue;
   const key=x.name.trim().toLowerCase()+'|'+x.email.trim().toLowerCase();if(existing.has(key))continue;existing.add(key);
   items.push({id:makeId(),owner_id:user.id,name:x.name,industry:x.industry||'',location:x.location||'',person:x.person||'',email:x.email,contact_verified:true,verified_at:new Date().toISOString(),website:x.website||'',source_url:x.sourceUrl||'',contact_source:x.contactSource||'',pain_evidence_url:x.painEvidenceUrl||'',offer_module:x.offerModule||'',pain_hypothesis:x.painHypothesis||'',angle:x.angle||'',channel:'Email',stage:'Researched',original_record:{...x,source_batch:batch.batch_key}});
 }}
 if(!items.length)return notify('No new verified research records found.');
 if(!confirm('Import '+items.length+' verified research records into the private CRM? This does not send emails.'))return;
 for(let i=0;i<items.length;i+=50){const {error}=await server.from('outreach_crm_prospects').insert(items.slice(i,i+50));if(error)throw error;}
 notify('Imported '+items.length+' prospects. Research batches were left unchanged.');await refresh();
}
function businessDayDue(value,days){
  const pieces=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value)).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
  const date=new Date(Date.UTC(pieces.year,pieces.month-1,pieces.day,18));
  for(let i=0;i<days;){date.setUTCDate(date.getUTCDate()+1);if(date.getUTCDay()!==0&&date.getUTCDay()!==6)i++;}
  return date.toISOString();
}
function followupCopy(r,step){
  const service=r.offer_module||'the follow-up process';
  if(step===1)return 'Hi'+(r.person?' '+r.person.split(' ')[0]:'')+',\n\nJust following up on my earlier note about '+service+'. One of the services I offer is a practical way to make that process more consistent without adding another complicated system.\n\nIf you’re interested, I’d be happy to send over a short, two-minute video showing you how it works.';
  return 'Hi'+(r.person?' '+r.person.split(' ')[0]:'')+',\n\nI wanted to follow up one final time regarding '+service+'. If it could be useful down the road, you can always revisit the idea.\n\nIf you’re interested, I’d be happy to send over a short, two-minute video showing you how it works.';
}
function richOutreachHtml(message,signature){
 const encode=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 const paragraphs=String(message).split(/\n\s*\n/).filter(Boolean).map(p=>'<p style="margin:0 0 14px">'+encode(p).replace(/\n/g,'<br>')+'</p>').join('');
 const parts=String(signature).trim().split('\n');
 const thanks=parts.shift()||'Thanks,';
 while(parts.length&&!parts[0].trim())parts.shift();
 const name=parts.shift()||'Levi Van Stappen';
 const details=parts.join('\n').trim();
 return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#202124">'+paragraphs+
 '<div style="font-size:14px;line-height:1.5;font-style:normal;color:#202124;margin-top:16px">'+encode(thanks)+'<br><br>'+encode(name)+'</div>'+
 '<div style="font-size:11px;line-height:1.4;font-style:italic;color:#5f6368;margin-top:4px">'+encode(details).replace(/\n/g,'<br>')+'</div></div>';
}

async function makeDraft(id){
 const r=records.find(x=>x.id===id);if(!r||r.opted_out||r.last_reply_at)throw Error('Do not draft for an opted-out or replied prospect.');
 if(protectedWisconsin(r.location))throw Error('Wisconsin is protected territory; experimental outreach drafting is disabled.');
 if(!validEmail(r.email)||!r.contact_verified||!r.source_url?.startsWith('https://'))throw Error('Verify the contact email and save its official source URL first.');
 if(!gmail.connected)throw Error('Gmail is not connected. Open Settings to connect.');
 const {data:suppressed,error:suppressionError}=await server.from('outreach_crm_suppression').select('email').eq('email',r.email.trim().toLowerCase()).maybeSingle();
 if(suppressionError)throw suppressionError;
 if(suppressed)throw Error('Permanently suppressed contact. No draft will be created.');
 const signature=(settingsRecord.signature||'').trim();if(!signature||!signature.includes('\n')||!/\b\d{5}(?:-\d{4})?\b/.test(signature)||!/\b(opt\s*out|unsubscribe|stop (?:email|contact)|do not (?:email|contact)|prefer not to receive further emails)\b/i.test(signature))throw Error('Settings needs a complete outreach signature containing a valid postal address with ZIP and clear opt-out wording. Gmail API drafts do not inherit your web signature.');
 const verification=reacherStatus(r);
 if(verification==='invalid')throw Error('Reacher reports this address invalid. Correct it and verify again.');
 if(settingsRecord.require_reacher&&verification!=='safe')throw Error('Reacher must report safe for this exact email within 30 days before drafting.');
 const prior=messageSteps(r);
 if(prior.some(m=>m.status==='draft'))throw Error('An unsent draft already exists. Send or resolve that draft before continuing.');
 if(prior.some(m=>m.status==='planned'))throw Error('Existing legacy outreach attempt has not been reconciled to Gmail Sent. Verify before drafting another message.');
 const prev=prior.at(-1);
 const step=prev?prev.sequence_step+1:0;
 if(step>2)throw Error('The three-email sequence is already complete.');
 if(step>0){
   if(prev.status!=='sent'||!prev.sent_at||!prev.gmail_message_id||!prev.gmail_thread_id)throw Error('The previous message must be confirmed in Gmail Sent.');
   if(!prev.last_checked_at||Date.now()-Date.parse(prev.last_checked_at)>3600000)throw Error('Check Gmail for replies before preparing the next follow-up.');
   const delay=step===1?settingsRecord.first_followup_business_days:settingsRecord.final_followup_business_days;
   if(Date.now()<Date.parse(businessDayDue(prev.sent_at,delay)))throw Error('Follow-up is not due yet.');
 }
 const subject=step===0?r.subject:'Re: '+(prior[0]?.subject||r.subject).replace(/^Re:\s*/i,'');
 const body=step===0?r.draft:followupCopy(r,step);
 if(!subject?.trim()||!body?.trim())throw Error('Save an approved subject and body first.');
 const fullSig=signature.trim();
 const cleaned=body.trim().replace(/\n\nThanks,\s*\n[\s\S]*$/i,'').trim();
 const complete=(cleaned.includes(fullSig)?cleaned:cleaned+'\n\n'+fullSig);
 const payload={recordId:r.id+'-step-'+step,to:r.email,subject,body:complete,htmlBody:richOutreachHtml(cleaned,fullSig)};
 const response=step===0?await gmailCall('draft',payload):await gmailCall('crmThreadedDraft',{...payload,threadId:prev.gmail_thread_id,parentMessageId:prev.gmail_message_id});
 const now=new Date().toISOString();
 const {error}=await server.from('outreach_crm_messages').insert({owner_id:user.id,prospect_id:r.id,sequence_step:step,subject,body:complete,cta:r.cta||'',status:'draft',gmail_draft_id:response.draftId,gmail_message_id:response.messageId,gmail_thread_id:response.threadId||null,drafted_at:now});
 if(error)throw Error('Gmail draft exists but CRM tracking failed: '+error.message);
 await server.from('outreach_crm_prospects').update({stage:'Draft Ready',updated_at:now}).eq('id',id);
 notify('Gmail '+['initial','first follow-up','final follow-up'][step]+' draft created with your saved signature. Review before manually sending.');await refresh();
}
async function reconcile(recordsToCheck=records){
 if(!gmail.connected)throw Error('Connect Gmail in Settings first.');
 let sentCount=0,replyCount=0,checked=0;
 for(let offset=0;offset<recordsToCheck.length;offset+=8){
  const candidates=recordsToCheck.slice(offset,offset+8).filter(r=>validEmail(r.email)&&messageSteps(r).length>0&&!r.opted_out);
  if(!candidates.length)continue;
  const input=candidates.map(r=>({id:r.id,email:r.email,steps:messageSteps(r).map(m=>({step:m.sequence_step,subject:m.subject,draftedAt:m.drafted_at||m.created_at,threadId:m.status==='sent'?m.gmail_thread_id:null}))}));
  const response=await gmailCall('crmReconcile',{records:input});
  for(const result of response.records||[]){
   const r=records.find(x=>x.id===result.recordId);if(!r)continue;
   const now=new Date().toISOString();
   const steps=messageSteps(r);
   let latest=null;
   for(const match of result.sentMatches||[]){
    const row=steps.find(m=>m.sequence_step===match.step);if(!row)continue;
    if(row.status!=='sent'||row.gmail_message_id!==match.messageId){
      const {error}=await server.from('outreach_crm_messages').update({status:'sent',gmail_message_id:match.messageId,gmail_thread_id:match.threadId,sent_at:match.sentAt,last_checked_at:now}).eq('id',row.id);
      if(error)throw error;
      if(row.status!=='sent'){
        sentCount++;
        await server.from('outreach_crm_events').insert({owner_id:user.id,prospect_id:r.id,message_id:row.id,event_type:'gmail_sent_verified',details:{gmailMessageId:match.messageId,threadId:match.threadId,sentAt:match.sentAt}});
      }
    }else{
      await server.from('outreach_crm_messages').update({last_checked_at:now}).eq('id',row.id);
    }
    if(!latest||Date.parse(match.sentAt)>Date.parse(latest.sentAt))latest=match;
   }
   const reply=(result.replyCandidates||[]).sort((a,b)=>Date.parse(a.receivedAt)-Date.parse(b.receivedAt))[0];
   if(reply&&!r.last_reply_at){
     const {error}=await server.from('outreach_crm_prospects').update({last_reply_at:reply.receivedAt,stage:'Replied',next_followup_at:null,updated_at:now}).eq('id',r.id);if(error)throw error;
     replyCount++;
     await server.from('outreach_crm_events').insert({owner_id:user.id,prospect_id:r.id,event_type:'gmail_reply_detected',details:{gmailMessageId:reply.messageId,threadId:reply.threadId,receivedAt:reply.receivedAt}});
   }else if(latest&&!r.last_reply_at){
     const step=steps.find(m=>m.sequence_step===latest.step);
     const delay=latest.step===0?settingsRecord.first_followup_business_days:settingsRecord.final_followup_business_days;
     const nextDue=latest.step===2?null:businessDayDue(latest.sentAt,delay);
     await server.from('outreach_crm_prospects').update({last_sent_at:latest.sentAt,stage:latest.step===2?'Sequence Complete':'Contacted',next_followup_at:nextDue,updated_at:now}).eq('id',r.id);
   }
   checked++;
  }
 }
 await refresh();
 if(settingsRecord.auto_create_followup_drafts){
   const due=records.filter(r=>!r.opted_out&&!r.last_reply_at&&r.next_followup_at&&Date.parse(r.next_followup_at)<=Date.now()&&messageSteps(r).every(m=>m.status==='sent'));
   for(const r of due){try{await makeDraft(r.id);}catch(err){console.warn('Could not prepare due follow-up for '+r.id,err.message);}}
 }
 notify('Gmail checked '+checked+' prospect conversations: '+sentCount+' newly verified sends, '+replyCount+' new replies. No emails sent automatically.');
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
 if(r.opted_out)throw Error('This address is permanently suppressed. It cannot be reactivated through the CRM button.');
 if(!r.email?.includes('@'))throw Error('Recipient email missing.');
 if(!confirm('Permanently block future outreach to '+r.email+'? This also blocks newly imported records and future drafts.'))return;
 const {error}=await server.from('outreach_crm_suppression').insert({owner_id:user.id,email:r.email.trim().toLowerCase(),reason:'Manual do not contact',source:'Oak & Rivet CRM'});
 if(error&&error.code!=='23505')throw error;
 await refresh();notify('Permanent do-not-contact suppression recorded for '+r.email+'. Do not send any old Gmail drafts to this address.');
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
 if(a==='generate')await generate(id);
 if(a==='draft')await makeDraft(id);
 if(a==='check')await reconcile(records.filter(r=>r.id===id));
 if(a==='sync-gmail')await reconcile();
 if(a==='optout')await optout(id);
 if(a==='refresh'){await refresh();notify('Cloud records refreshed.');}
 if(a==='gmail-status'){gmail=await gmailCall('status');settings();notify(gmail.connected?'Gmail connected.':'Gmail setup required.');}
 if(a==='gmail-authorize'){const returnPath=location.pathname.startsWith('/oakrivet/outreach')?'/oakrivet/outreach/':'/levios-outreach/';const v=await gmailCall('authorize',{returnPath});location.assign(v.authorizeUrl);}
 if(a==='sequence-save'){const first=Number($('delayFirst').value),final=Number($('delayFinal').value);if(!Number.isInteger(first)||!Number.isInteger(final)||first<1||final<1||first>30||final>30)throw Error('Choose delays from 1–30 business days.');const values={owner_id:user.id,first_followup_business_days:first,final_followup_business_days:final,auto_create_followup_drafts:$('autoFollow').checked,updated_at:new Date().toISOString()};const {error}=await server.from('outreach_crm_settings').upsert(values,{onConflict:'owner_id'});if(error)throw error;settingsRecord={...settingsRecord,...values};notify('Sequence preferences synced to every device.');}
 if(a==='reacher-save'){const require_reacher=$('requireReacher').checked;const {error}=await server.from('outreach_crm_settings').upsert({owner_id:user.id,require_reacher,updated_at:new Date().toISOString()},{onConflict:'owner_id'});if(error)throw error;await refresh();notify('Reacher policy saved.');}
 if(a==='signature-save'){const sig=$('signature').value.trim();const {error}=await server.from('outreach_crm_settings').upsert({owner_id:user.id,signature:sig,updated_at:new Date().toISOString()},{onConflict:'owner_id'});if(error)throw error;settingsRecord.signature=sig;notify('Signature saved securely for all your devices.');}
 if(a==='logout'){await server.auth.signOut();user=null;$('app').hidden=true;$('login').hidden=false;}
 }catch(err){notify(err.message||String(err),true)}finally{busy=false;}
}
$('loginForm').addEventListener('submit',e=>login(e).catch(err=>notify(err.message,true)));
$('emailLogin').addEventListener('click',()=>emailSignIn().catch(err=>notify('Email login: '+err.message,true)));
document.addEventListener('click',action);
$('nav').addEventListener('click',e=>{const el=e.target.closest('[data-view]');if(!el)return;selected=null;$('detail').hidden=true;filter=el.dataset.view;shell();});
$('search').addEventListener('input',render);
const oauth=new URL(location.href);if(oauth.searchParams.get('gmail')){notify(oauth.searchParams.get('gmail')==='connected'?'Gmail authorization returned. Check connection in Settings.':'Gmail authorization failed.',oauth.searchParams.get('gmail')!=='connected');}
auth().catch(err=>notify(err.message,true));
})();