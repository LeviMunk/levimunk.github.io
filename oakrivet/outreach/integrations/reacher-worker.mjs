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
let completed=0, counts={safe:0,risky:0,invalid:0,unknown:0};
for(const r of eligible){
 const address=r.email.trim().toLowerCase();
 // Recheck suppression immediately before contacting the verification service.
 if((await rest('outreach_crm_suppression',{select:'email',owner_id:'eq.'+owner,email:'eq.'+address,limit:'1'})).length)continue;
 let status='unknown';
 try{
  const h={'Content-Type':'application/json'};if(env.REACHER_API_TOKEN)h.Authorization=env.REACHER_API_TOKEN;
  const response=await fetch(reacher,{method:'POST',headers:h,body:JSON.stringify({to_email:address}),signal:AbortSignal.timeout(90000)});
  if(!response.ok)throw Error('Reacher HTTP '+response.status);
  const out=await response.json();
  if(typeof out.input!=='string'||out.input.trim().toLowerCase()!==address||!['safe','risky','invalid','unknown'].includes(out.is_reachable))throw Error('Unexpected Reacher response');
  status=out.is_reachable;
 }catch(e){console.warn('Verification unavailable; address remains unknown:',e.name);}
 const updated=await rest('outreach_crm_prospects',{id:'eq.'+r.id,owner_id:'eq.'+owner,email:'eq.'+r.email,contact_verified:'eq.true',opted_out:'not.is.true',last_reply_at:'is.null'},{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({reacher_status:status,reacher_checked_at:new Date().toISOString(),reacher_checked_email:address})});
 if(updated?.length===1){counts[status]++;completed++;}
 await new Promise(resolve=>setTimeout(resolve,3000));
}
console.log(JSON.stringify({eligible:eligible.length,completed,counts}));
// Do not auto-enable the gate; verify connectivity and enable it in CRM Settings.
