import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const base = process.env.TEST_BASE_URL ?? 'http://127.0.0.1:4173/';
const browser = await chromium.launch({headless:true});
const results = [];
await mkdir('alien-mobile-results',{recursive:true});

async function noHorizontalOverflow(page,label){
  const m=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth}));
  if(m.scrollWidth>m.width+1||m.bodyWidth>m.width+1)throw new Error(label+' horizontal overflow: '+JSON.stringify(m));
}
async function targetsAtLeast(page,selector,min=44){
  const bad=await page.locator(selector).evaluateAll((nodes,min)=>nodes.map(n=>{const r=n.getBoundingClientRect();return {text:(n.innerText||n.getAttribute('aria-label')||'').trim().slice(0,40),width:Math.round(r.width),height:Math.round(r.height)}}).filter(r=>r.width+0.5<min||r.height+0.5<min),min);
  if(bad.length)throw new Error('Touch targets smaller than '+min+'px: '+JSON.stringify(bad));
}
for(const size of [{w:320,h:720},{w:360,h:800},{w:390,h:844},{w:430,h:932},{w:768,h:1024},{w:820,h:1180},{w:1024,h:768},{w:1180,h:820},{w:1366,h:900}]){
  const context=await browser.newContext({viewport:{width:size.w,height:size.h},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('alien-rpg/?demo=levi',base).href,{waitUntil:'load',timeout:30000});
  await page.locator('#sheetName').waitFor({state:'visible',timeout:10000});
  await noHorizontalOverflow(page,'demo '+size.w);
  const navVisible=await page.locator('#sheetNav').isVisible();
  if(size.w<=1280&&!navVisible)throw new Error('Section navigation missing at '+size.w+'px');
  if(size.w>1280&&navVisible)throw new Error('Section navigation should collapse to desktop layout at '+size.w+'px');
  if(navVisible){
    await targetsAtLeast(page,'#sheetNav button');
    await targetsAtLeast(page,'#vitalFields .counter button');
    await targetsAtLeast(page,'#skills .skill button');
    await page.locator('#sheetNav [data-target="skillPanel"]').click();
    await page.locator('#skillPanel').waitFor({state:'visible'});
    await page.locator('#sheetNav [data-target="equipment"]').click();
    if(!(await page.locator('#equipment').evaluate(n=>n.open))||!(await page.locator('#consumables').evaluate(n=>n.open)))throw new Error('Gear navigation did not expand both gear sections');
    await page.locator('#sheetNav [data-target="background"]').click();
    if(!(await page.locator('#background').evaluate(n=>n.open))||!(await page.locator('#injuries').evaluate(n=>n.open)))throw new Error('Story navigation did not expand both background sections');
    await page.locator('#sheetNav [data-target="attributePanel"]').click();
    await noHorizontalOverflow(page,'after section navigation '+size.w);
    await page.locator('#skills .skill button').first().click();
    if(!(await page.locator('#diceDialog').evaluate(n=>n.open)))throw new Error('Skill tap did not open dice roller');
    await targetsAtLeast(page,'#diceDialog button');
    await page.locator('#closeRoll').click();
  }
  if(size.w===320||size.w===390||size.w===768)await page.screenshot({path:'alien-mobile-results/demo-'+size.w+'.png',fullPage:true});
  if(errors.length)throw new Error('Demo JS errors at '+size.w+': '+errors.join(' | '));
  results.push({view:'demo',width:size.w,nav:navVisible,overflow:false,errors:errors.length});
  await context.close();
}

for(const size of [{w:320,h:720},{w:768,h:1024}]){
  const context=await browser.newContext({viewport:{width:size.w,height:size.h},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/rest/v1/crew_characters**',route=>route.fulfill({status:200,contentType:'application/json',body:'[]'}));
  await page.goto(new URL('alien-rpg/?player=Jason',base).href,{waitUntil:'load',timeout:30000});
  await page.locator('#wizard').waitFor({state:'visible',timeout:10000});
  await page.locator('#name').fill('Mobile Test Character');
  await page.locator('.careerchoice').filter({hasText:'Roughneck'}).click();
  await page.locator('#wizardNext').click();
  await targetsAtLeast(page,'#attributes .pointcontrol button');
  await noHorizontalOverflow(page,'creation attributes '+size.w);
  await page.locator('#recommendation button').first().click();
  await page.locator('#wizardNext').click();
  await targetsAtLeast(page,'#skills .pointcontrol button');
  await noHorizontalOverflow(page,'creation skills '+size.w);
  await page.locator('#recommendation button').first().click();
  await page.locator('#wizardNext').click();
  await page.locator('.talentchoice').first().click();
  await page.locator('#wizardNext').click();
  await noHorizontalOverflow(page,'creation equipment '+size.w);
  await page.locator('#wizardNext').click();
  await noHorizontalOverflow(page,'creation final step '+size.w);
  const navHidden=await page.locator('#sheetNav').evaluate(n=>n.hidden);
  if(!navHidden)throw new Error('Play navigation should stay out of the creation wizard');
  if(errors.length)throw new Error('Creation JS errors at '+size.w+': '+errors.join(' | '));
  await page.screenshot({path:'alien-mobile-results/create-'+size.w+'.png',fullPage:true});
  results.push({view:'create-wizard',width:size.w,overflow:false,errors:errors.length});
  await context.close();
}
console.log('ALIEN MOBILE CHECK PASS '+JSON.stringify(results));
await browser.close();
