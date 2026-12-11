'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);


const root=page.locator('#deskProperties');
const field=key=>root.locator('[data-desk-prop="'+key+'"]');
const mode=value=>root.locator('input[type="radio"][data-desk-prop="displayMode"][value="'+value+'"]');
const entries=await page.evaluate(()=>audit.catalog.map((d,index)=>({index,kind:d.kind,code:d.code,orientation:d.orientation,installationDirection:d.installationDirection})).filter(d=>['lighting-switch','request-switch'].includes(d.kind)));
assert.ok(entries.length>=20);assert.equal(new Set(entries.map(d=>d.code)).size,entries.length);
const flexible=new Set(['8L-NE','18L-AT','8R-AL-L']);
assert.deepEqual(entries.filter(d=>d.installationDirection!=null).map(d=>d.code).sort(),[...flexible].sort());
for(const entry of entries){
 const inserted=await page.evaluate(index=>{const before=audit.doc.devices.length;audit.addDevice(index);const d=audit.doc.devices.at(-1);return [audit.doc.devices.length-before,d.code,d.orientation,d.id]},entry.index);
 assert.deepEqual(inserted.slice(0,3),[1,entry.code,entry.code.startsWith('7L-')?'portrait':'landscape']);
 assert.equal(await root.locator('[data-desk-prop="orientation"],[data-desk-prop="lightingModel"]').count(),0);
 const mounting=field('installationDirection');
 if(flexible.has(entry.code)){
  assert.equal(await mounting.isEnabled(),true);
  assert.deepEqual(await mounting.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value)),['landscape','portrait']);
 } else assert.equal(await mounting.count(),0);
 const row=await root.locator('#generalProperties').evaluate(panel=>{
  const q=k=>panel.querySelector('[data-desk-prop="'+k+'"]');
  return {captionRow:q('showLabel').closest('.desk-field')===q('labelFontSize').closest('.desk-field'),beforeX:!!(q('showLabel').compareDocumentPosition(q('x'))&Node.DOCUMENT_POSITION_FOLLOWING)};
 });
 assert.deepEqual(row,{captionRow:true,beforeX:true});
}
const entry=entries.find(x=>x.code==='8L-NE');assert.ok(entry);
await page.evaluate(i=>audit.addDevice(i),entry.index);
const before=await page.evaluate(()=>{const d=audit.doc.devices.at(-1);return [d.id,d.code,d.orientation,d.paletteVariantId,d.installationDirection]});
assert.equal(before.at(-1),'landscape');
await field('installationDirection').selectOption('portrait');
assert.deepEqual(await page.evaluate(()=>{const d=audit.doc.devices.at(-1);return [d.id,d.code,d.orientation,d.paletteVariantId,d.installationDirection]}),[...before.slice(0,4),'portrait']);
await mode('code').check();assert.equal(await field('installationDirection').isDisabled(),true);
assert.ok((await page.evaluate(()=>audit.effectiveArtwork(audit.doc.devices.at(-1)))).includes('>8L-NE</text>'));
await mode('iconic').check();assert.equal(await field('installationDirection').inputValue(),'portrait');
await field('showLabel').uncheck();assert.equal(await field('labelFontSize').isDisabled(),true);
await field('showLabel').check();assert.equal(await field('labelFontSize').isEnabled(),true);
await page.evaluate(()=>audit.validateRoomDocument(audit.doc));
await page.waitForTimeout(800);
await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);
assert.deepEqual(await page.evaluate(()=>{const d=audit.doc.devices.at(-1);return [d.id,d.installationDirection,d.showLabel]}),[before[0],'portrait',true]);
await page.screenshot({path:'work/orientation-and-label-row.png'});
assert.deepEqual(errors,[]);
console.log('PASS: caption controls, '+entries.length+' catalog entries, fixed product direction and portrait mounting persisted independently.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
