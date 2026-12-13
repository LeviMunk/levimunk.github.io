import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
await mkdir('mobile-test-results',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const context=await browser.newContext({reducedMotion:'reduce'});
const page=await context.newPage();
const errors=[],navigations=[];
page.on('pageerror',e=>errors.push('pageerror: '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigations.push(frame.url())});
try{
 await page.goto('http://127.0.0.1:4173/planner/',{waitUntil:'domcontentloaded'});
 await page.locator('#vault').waitFor({state:'visible'});
 await page.locator('#pass').fill('planner-browser-test-passphrase-2026');
 await page.locator('#pass2').fill('planner-browser-test-passphrase-2026');
 await page.locator('#rememberBrowser').check();
 await page.locator('#unlock').click();
 await page.waitForFunction(()=>document.querySelector('#vault')?.hidden&&!document.querySelector('main')?.hidden,{timeout:15000});
 await page.waitForTimeout(500);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#vault')?.hidden&&!document.querySelector('main')?.hidden,{timeout:15000});
 console.log('PASS remembered browser automatically unlocks after reload');
 if(!(await page.locator('#rememberBrowser').isChecked()))throw new Error('Automatic unlock did not restore the remembered-browser setting');
 await page.locator('#lock').click();
 await page.locator('#vault').waitFor({state:'visible'});
 if(!(await page.locator('#rememberBrowser').isChecked()))throw new Error('Remember this browser checkbox was cleared by Lock vault');
 const before=navigations.length;
 await page.locator('#pass').fill('planner-browser-test-passphrase-2026');
 await page.locator('#unlock').click();
 await page.waitForFunction(()=>document.querySelector('#vault')?.hidden&&!document.querySelector('main')?.hidden,{timeout:15000});
 if(navigations.length!==before)throw new Error('Unlock caused a full page navigation/reload');
 if(errors.length)throw new Error(errors.join(' | '));
 console.log('PASS unlock submits without reloading; trusted browser remains checked');
}catch(e){
 await page.screenshot({path:'mobile-test-results/planner-vault-failure.png',fullPage:true}).catch(()=>{});
 console.error('PLANNER VAULT SMOKE FAIL',e.message,'ERRORS',JSON.stringify(errors),'NAVIGATIONS',JSON.stringify(navigations));
 process.exitCode=1;
}finally{await browser.close()}
