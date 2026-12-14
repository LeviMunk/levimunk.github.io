#!/usr/bin/env node
// Oak & Rivet local Reacher worker. Node 20+. No public endpoint, no sending.
// Credentials are read locally from a mode-0600 password file, never committed.
import {readFile} from 'node:fs/promises';
const env=process.env, need=k=>{if(!env[k])throw new Error('Missing '+k);return env[k]};
const base=need('LEVIOS_SUPABASE_URL').replace(/\/+$/,'');
const key=need('LEVIOS_PUBLISHABLE_KEY');
const email=need('LEVIOS_EMAIL').trim().toLowerCase();
const password=(await readFile(need('LEVIOS_PASSWORD_FILE'),'utf8')).trimEnd();
// Reacher is deliberately bound only to loopback. The deployed backend supports
// v1 on host port 18080, which honors its throttle/concurrency configuration.
const reacher=new URL(env.REACHER_URL||'http://127.0.0.1:18080/v1/check_email');
if(reacher.protocol!=='https:'&&!(reacher.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(reacher.hostname)))throw Error('Use local HTTP or HTTPS for Reacher');
const limit=Math.min(25,Math.max(1,Number(env.REACHER_BATCH_SIZE)||5));
const auth=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email,password}),signal:AbortSignal.timeout(20000)});
if(!auth.ok)throw Error('LeviOS login failed: HTTP '+auth.status);
const session=await auth.json();
if(session.user?.email?.toLowerCase()!==email||!session.access_token)throw Error('Unexpected authenticated identity');
const owner=session.user.id;
const headers={apikey:key,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'};
async function rest(table,params,options={}){
 const u=new URL(base+'/rest/v1/'+table);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 const res=await fetch(u,{...options,headers:{...headers,...options.headers},signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error(table+': HTTP '+res.status);
 return res.status===204?null:await res.json();
}
const now=Date.now(), cutoff=new Date(now-30*86400000).toISOString(), retry=new Date(now-86400000).toISOString();
const blocked=new Set((await rest('outreach_crm_suppression',{select:'email',owner_id:'eq.'+owner,limit:'10000'})).map(r=>r.email.trim().toLowerCase()));
const candidates=await rest('outreach_crm_prospects',{select:'id,email,location,source_url,stage,reacher_status,reacher_checked_at,reacher_checked_email',owner_id:'eq.'+owner,contact_verified:'eq.true',opted_out:'not.is.true',last_reply_at:'is.null',last_sent_at:'is.null',order:'reacher_checked_at.asc.nullsfirst',limit:'2000'});
const protectedWI=s=>/\b(Wisconsin|WI|Appleton|Fox Valley|Fox Cities|Green Bay|Oshkosh|Madison|Milwaukee|Neenah|Menasha|Kaukauna)\b/i.test(s||'');
const eligible=candidates.filter(r=>r.stage==='Researched'&&!protectedWI(r.location)&&String(r.source_url||'').startsWith('https://')&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email||'')&&!blocked.has(r.email.trim().toLowerCase())&&(!r.reacher_checked_at||r.reacher_checked_email!==r.email.trim().toLowerCase()||(r.reacher_status==='unknown'?r.reacher_checked_at<retry:r.reacher_checked_at<cutoff))).slice(0,limit);
// Record original verifier facts separately; never make drafting decisions here.
function verificationEvidence(out, fault) {
 const booleans=(obj, keys)=>Object.fromEntries(keys.filter(k=>typeof obj?.[k]==='boolean').map(k=>[k,obj[k]]));
 const smtp=booleans(out?.smtp,['can_connect_smtp','is_deliverable','is_catch_all','is_disabled','has_full_inbox']);
 const misc=booleans(out?.misc,['is_role_account','is_disposable']);
 const mx=booleans(out?.mx,['accepts_mail']);
 const syntax=booleans(out?.syntax,['is_valid_syntax']);
 const reasonCodes=[];
 if(fault) reasonCodes.push(fault.kind);
 if(misc.is_role_account===true) reasonCodes.push('role_account');
 if(misc.is_disposable===true) reasonCodes.push('disposable');
 if(smtp.is_catch_all===true) reasonCodes.push('catch_all');
 if(smtp.is_disabled===true) reasonCodes.push('disabled');
 if(smtp.has_full_inbox===true) reasonCodes.push('full_inbox');
 if(syntax.is_valid_syntax===false) reasonCodes.push('invalid_syntax');
 if(mx.accepts_mail===false) reasonCodes.push('domain_does_not_accept_mail');
 if(smtp.is_deliverable===false) reasonCodes.push('mailbox_not_confirmed_deliverable');
 if(smtp.can_connect_smtp===false) reasonCodes.push('smtp_not_connected');
 if(out?.is_reachable==='unknown') reasonCodes.push('reacher_unconfirmed');
 if(smtp.can_connect_smtp===true&&smtp.is_deliverable===true&&smtp.is_catch_all===false&&smtp.is_disabled===false&&smtp.has_full_inbox===false&&misc.is_disposable===false&&!fault) reasonCodes.push('smtp_reported_deliverable');
 if(!reasonCodes.length) reasonCodes.push('insufficient_detail');
 const errorType=e=>typeof e?.type==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(e.type)?e.type:null;
 return {smtp,misc,mx,syntax,reason_codes:reasonCodes,request_error:fault,smtp_error_type:errorType(out?.smtp?.error),mx_error_type:errorType(out?.mx?.error)};
}
let completed=0, diagnosticWrites=0, counts={safe:0,risky:0,invalid:0,unknown:0};
for(const r of eligible){
 const address=r.email.trim().toLowerCase();
 // Recheck suppression immediately before contacting the verification service.
 if((await rest('outreach_crm_suppression',{select:'email',owner_id:'eq.'+owner,email:'eq.'+address,limit:'1'})).length)continue;
 let status='unknown', raw=null, fault=null;
 try{
  const h={'Content-Type':'application/json'};if(env.REACHER_API_TOKEN)h.Authorization=env.REACHER_API_TOKEN;
  const response=await fetch(reacher,{method:'POST',headers:h,body:JSON.stringify({to_email:address}),signal:AbortSignal.timeout(90000)});
  if(!response.ok){fault={kind:'http_error',http_status:response.status};throw Error('Reacher HTTP '+response.status);}
  let out;
  try{out=await response.json();}catch(e){if(e.name!=='TimeoutError'&&e.name!=='AbortError')fault={kind:'invalid_json'};throw e;}
  if(typeof out?.input!=='string'||out.input.trim().toLowerCase()!==address||!['safe','risky','invalid','unknown'].includes(out.is_reachable)){
   fault={kind:'unexpected_response'};throw Error('Unexpected Reacher response');
  }
  raw=out;
  status=out.is_reachable;
 }catch(e){
  fault??={kind:e.name==='TimeoutError'||e.name==='AbortError'?'verification_timeout':'transport_error'};
  console.warn('Verification unavailable; address remains unknown:',fault.kind);
 }
 const checkedAt=new Date().toISOString();
 const updated=await rest('outreach_crm_prospects',{id:'eq.'+r.id,owner_id:'eq.'+owner,email:'eq.'+r.email,contact_verified:'eq.true',opted_out:'not.is.true',last_reply_at:'is.null'},{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({reacher_status:status,reacher_checked_at:checkedAt,reacher_checked_email:address})});
 if(updated?.length===1){
  counts[status]++;completed++;
  try {
   const diagnostic=await rest('outreach_crm_events',{select:'id'},{
    method:'POST',headers:{Prefer:'return=representation'},
    body:JSON.stringify({owner_id:owner,prospect_id:r.id,event_type:'reacher_diagnostic',occurred_at:checkedAt,
     details:{email:address,checked_at:checkedAt,reacher_status:status,...verificationEvidence(raw,fault)}})
   });
   if(diagnostic?.length!==1||!diagnostic[0].id)throw Error('Unexpected diagnostic write response');
   diagnosticWrites++;
  } catch(e) {
   // Preserve existing verdict behavior and do not log provider bodies or secrets.
   console.warn('Could not retain a Reacher diagnostic event:',e.name);
  }
 }
 await new Promise(resolve=>setTimeout(resolve,3000));
}
console.log(JSON.stringify({eligible:eligible.length,completed,counts,diagnosticWrites}));
// Do not auto-enable the gate; verify connectivity and enable it in CRM Settings.
