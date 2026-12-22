'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
  page.setDefaultTimeout(7500);page.on('pageerror',e=>errors.push(String(e)));
  const html=fs.readFileSync(process.env.TEST_RD_HTML||'index.html','utf8');
  await page.route('https://roomdesigner.test/**',route=>{
   const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);
   if(!relative)return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
   const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:''});
   return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':relative.endsWith('.css')?'text/css':'image/svg+xml',body:fs.readFileSync(file)});
  });
  await page.addInitScript(()=>{if(!localStorage.getItem('rd_active_user')){localStorage.setItem('rd_active_user','Synthetic Audit');localStorage.setItem('rd_storage_reset_physical_v1','done');}});
  await page.goto('https://roomdesigner.test/');const ready=()=>page.waitForFunction(()=>window.__roomStartupReady);await ready();
  const sheet=page.locator('#sheetContent'),add=()=>page.locator('#addBtn').tap();
  const tabs=['requests','thermostats','doorbells','power-switches','combined-products','actuators'],all=[];
  const tabButton=tab=>sheet.locator('[data-mobile-tab="'+tab+'"]');
  async function pickTab(tab){await tabButton(tab).evaluate(el=>el.scrollIntoView({block:'nearest',inline:'center'}));await tabButton(tab).tap();}
  await add();
  assert.equal(await sheet.locator('.equipment-item .equipment-code').getByText('SOS-AZ',{exact:true}).count(),1,'default equipment list already shows exact code');
  for(const tab of tabs){
   await pickTab(tab);
   const entries=await sheet.locator('.tile[data-add]').evaluateAll(nodes=>nodes.map(el=>[el.dataset.add+'|'+(el.dataset.palettePart||''),el.innerText.replace(/\s+/g,' ').trim()]));
   assert.ok(entries.length,tab);all.push({tab,entries});
  }
  console.log(JSON.stringify(all));
  for(const {tab,entries} of all){
   assert.equal(new Set(entries.map(x=>x[0])).size,entries.length,tab+' insertion indices');
   assert.equal(new Set(entries.map(x=>x[1])).size,entries.length,tab+' must distinguish stock cards by visible identity');
   assert.ok(entries.every(x=>x[1].includes('پورت')),tab+' must retain port count');
  }
  await pickTab('combined-products');
  for(const [code,count] of [['8R-AT-L',2],['12R-AT-L',2],['9R-SOCKET',3],['3-SOCKET',4]]){
   const card=sheet.locator('.tile[data-add]').filter({has:page.getByText(code,{exact:true})});
   assert.equal(await card.count(),1);
   assert.equal(await card.getByText(count+' پورت',{exact:true}).count(),1);
  }
  for(const label of ['پریز تک با زه فلزی','پریز تک نگین']){
   const card=sheet.locator('.tile[data-add]').filter({has:page.getByText(label,{exact:true})});
   assert.equal(await card.count(),1);
   assert.equal(await card.locator('.equipment-code').count(),0);
   assert.equal(await card.getByText('1 پورت',{exact:true}).count(),1);
  }
  assert.ok(await sheet.getByText('کد تأیید نشده',{exact:true}).count()>0,'unknown codes remain visibly unknown');
  for(const [tab,sku] of [['requests','SOS-AZ'],['power-switches','CR3R-AZ'],['combined-products','9R-SOCKET']]){
   if(!await page.locator('#sheet.show').count())await add();
   await pickTab(tab);
   const card=sheet.locator('.tile[data-add]').filter({has:page.getByText(sku,{exact:true})});
   assert.equal(await card.count(),1,sku);await card.tap();
   await page.waitForFunction(sku=>JSON.parse(localStorage.getItem('rd_last')||'{}').devices?.some(d=>d.code===sku),sku);
  }
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('rd_last')).devices.map(d=>[d.id,d.code,d.lightingModel,d.paletteVariantId]));
  const before=await state();
  assert.equal(new Set(before.map(x=>x[0])).size,3);assert.deepEqual(before.map(x=>x.slice(1,3)),[['SOS-AZ','azin'],['CR3R-AZ','azin'],['9R-SOCKET','almas']]);assert.ok(before.slice(0,2).every(x=>x[3]?.includes('/azin/')));assert.equal(before[2][3],'rd447-al-nine-socket/almas/landscape');
  await page.reload();await ready();assert.deepEqual(await state(),before);
  await add();await pickTab('requests');assert.equal(await sheet.getByText('SOS-AZ',{exact:true}).count(),1);
  assert.deepEqual(errors,[]);console.log('PASS: differentiated mobile categories; exact SOS/CR3R Azin and 9R Almas insertion and persisted variant identity.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
