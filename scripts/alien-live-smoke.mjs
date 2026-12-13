import { chromium, devices } from 'playwright';
import { mkdir } from 'node:fs/promises';

const base = process.env.TEST_BASE_URL ?? 'https://levimunk.com/';
const browser = await chromium.launch({headless:true});
const report = [];
await mkdir('alien-live-results',{recursive:true});
try {
  for (const [label,route] of [['demo','alien-rpg/?demo=levi'],['roster','alien-rpg/']]) {
    const context = await browser.newContext({...devices['Desktop Chrome'],viewport:{width:1440,height:1000}});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror',e=>errors.push('pageerror: '+e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
    page.on('requestfailed',r=>errors.push('requestfailed: '+r.url()+' '+r.failure()?.errorText));
    const url = new URL(route,base).href;
    const response = await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
    await page.waitForTimeout(1500);
    if (!response || !response.ok()) throw new Error(label+' HTTP '+(response?.status()??'no response')+' '+url);
    if(label==='demo'){
      await page.locator('#sheetName').waitFor({state:'visible',timeout:10000});
      const name=(await page.locator('#sheetName').textContent()).trim();
      if(name!=='Levi Van Stappen') throw new Error('Unexpected demo character: '+name);
      if(!(await page.locator('#skills .skill').count())) throw new Error('Demo skills missing');
    } else {
      await page.locator('#playerSlots a[href="?player=Jason"]').waitFor({state:'visible',timeout:10000});
      if(await page.locator('#cards .card').count()) throw new Error('Public saved character cards are visible');
    }
    await page.screenshot({path:'alien-live-results/'+label+'.png',fullPage:true});
    report.push({label,url,status:response.status(),title:await page.title(),errors});
    if(errors.length) throw new Error(label+' browser errors: '+errors.join(' | '));
    await context.close();
  }
  console.log('ALIEN LIVE CHECK PASS '+JSON.stringify(report));
} catch(e) {
  console.error('ALIEN LIVE CHECK FAIL '+e.message);
  throw e;
} finally { await browser.close(); }
