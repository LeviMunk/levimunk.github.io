import { chromium, firefox } from 'playwright';
import { mkdir } from 'node:fs/promises';

const base = process.env.TEST_BASE_URL ?? 'https://levimunk.com/';
const report = [];
await mkdir('alien-live-results',{recursive:true});
for (const [engine,browserType] of [['chromium',chromium],['firefox',firefox]]) {
  const browser = await browserType.launch({headless:true});
  try {
    for (const [label,route] of [['demo','alien-rpg/?demo=levi'],['roster','alien-rpg/']]) {
      const context = await browser.newContext({viewport:{width:1440,height:1000}});
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror',e=>errors.push('pageerror: '+e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
      page.on('requestfailed',r=>errors.push('requestfailed: '+r.url()+' '+r.failure()?.errorText));
      const url = new URL(route,base).href;
      const response = await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
      await page.waitForTimeout(1500);
      if (!response || !response.ok()) throw new Error(engine+' '+label+' HTTP '+(response?.status()??'no response')+' '+url);
      if(label==='demo'){
        await page.locator('#sheetName').waitFor({state:'visible',timeout:10000});
        const name=(await page.locator('#sheetName').textContent()).trim();
        if(name!=='Levi Van Stappen') throw new Error(engine+' unexpected demo character: '+name);
        if(!(await page.locator('#skills .skill').count())) throw new Error(engine+' demo skills missing');
      } else {
        await page.locator('#playerSlots a[href="?player=Jason"]').waitFor({state:'visible',timeout:10000});
        if(await page.locator('#cards .card').count()) throw new Error(engine+' public saved-character cards are visible');
      }
      await page.screenshot({path:'alien-live-results/'+engine+'-'+label+'.png',fullPage:true});
      report.push({engine,label,url,status:response.status(),title:await page.title(),errors});
      if(errors.length) throw new Error(engine+' '+label+' browser errors: '+errors.join(' | '));
      await context.close();
    }
  } finally { await browser.close(); }
}
console.log('ALIEN LIVE CHECK PASS '+JSON.stringify(report));
