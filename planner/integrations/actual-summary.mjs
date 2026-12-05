// Read-only Actual Budget summary publisher. Run on the private host, never in a browser.
// Uses the installed @actual-app/api version from your existing finance project.
import * as imported from '@actual-app/api';
import {readFile,mkdir} from 'node:fs/promises';
const api=imported.default??imported;
const required=k=>{const v=process.env[k];if(!v)throw Error('Missing '+k);return v};
const secret=async k=> (await readFile(required(k),'utf8')).trim();
const url=required('LEVIOS_SUPABASE_URL'),key=required('LEVIOS_PUBLISHABLE_KEY');
const monthNow=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit'}).formatToParts(new Date());
const current=monthNow.find(x=>x.type==='year').value+'-'+monthNow.find(x=>x.type==='month').value;
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const cents=v=>Number.isSafeInteger(v)?v:null;
const add=(a,b)=>a===null||b===null?null:a+b;
const sum=a=>a.reduce(add,0);
const check=async(res,label)=>{if(!res.ok)throw Error(label+' failed (HTTP '+res.status+')');return res.json()};
const auth=await check(await fetch(url+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email:required('LEVIOS_EMAIL'),password:await secret('LEVIOS_PASSWORD_FILE')})}),'LeviOS authentication');
const cache=required('ACTUAL_SUMMARY_CACHE');await mkdir(cache,{recursive:true,mode:0o700});
await api.init({dataDir:cache,serverURL:required('ACTUAL_SERVER_URL'),password:await secret('ACTUAL_PASSWORD_FILE')});
try{
 await api.downloadBudget(await secret('ACTUAL_SYNC_ID_FILE'),process.env.ACTUAL_ENCRYPTION_PASSWORD_FILE?{password:await secret('ACTUAL_ENCRYPTION_PASSWORD_FILE')}:undefined);await api.sync();
 const accounts=await api.getAccounts(),active=accounts.filter(a=>!a.closed),budgetAccounts=accounts.filter(a=>!a.offbudget);
 const balances=[];for(const a of active)balances.push({name:a.name,balance:cents(await api.getAccountBalance(a.id)),offbudget:!!a.offbudget});
 const categories=await api.getCategories();const catById=new Map(categories.map(c=>[c.id,c]));
 const months=(await api.getBudgetMonths()).filter(m=>typeof m==='string'&&m<=current).sort().slice(-6);
 if(!months.includes(current))months.push(current);
 const records=[];
 for(const month of months){
  const end=month===current?today:new Date(Date.UTC(+month.slice(0,4),+month.slice(5,7),0)).toISOString().slice(0,10);
  let income=0,spending=0;
  for(const a of budgetAccounts){const tx=await api.getTransactions(a.id,month+'-01',end);for(const t of tx){if(t.is_parent||t.transfer_id||!Number.isSafeInteger(t.amount))continue;const cat=catById.get(t.category);if(cat?.is_income){income+=t.amount}else if(t.amount<0||cat){spending-=t.amount}else{income+=t.amount}}}
  const budget=await api.getBudgetMonth(month);
  if(!Array.isArray(budget?.categoryGroups))throw Error('Unsupported budget response: expected categoryGroups. Check installed Actual API version.');
  const cats=budget.categoryGroups.filter(g=>!g.is_income).flatMap(g=>g.categories??[]).filter(c=>!c.is_income).map(c=>({name:c.name,budgeted:cents(c.budgeted),spent:Number.isSafeInteger(c.spent)?Math.abs(c.spent):null,balance:cents(c.balance)}));
  records.push({user_id:auth.user.id,month,synced_at:new Date().toISOString(),summary:{accounts:balances,netBalance:sum(balances.map(a=>a.balance)),income,spending,remaining:cats.length?sum(cats.map(c=>c.balance)):null,categories:cats}});
 }
 const res=await fetch(url+'/rest/v1/levios_finance_summary?on_conflict=user_id,month',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+auth.access_token,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(records)});
 if(!res.ok)throw Error('Summary upload failed (HTTP '+res.status+')');
 console.log('Published '+records.length+' monthly summaries; no transaction records uploaded.');
}finally{await api.shutdown()}
