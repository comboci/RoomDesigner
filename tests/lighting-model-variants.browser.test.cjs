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
const section=page.locator('[data-section="equipment"]');
await section.locator('summary').click();
const modelInputs=root.locator('[data-desk-prop="lightingModel"],[data-desk-prop="orientation"]');
const codeTile=code=>section.locator('[data-desk-add][data-symbol-code="'+code+'"]');
const inspect=()=>page.evaluate(()=>{
 const d=audit.doc.devices.at(-1),svg=audit.effectiveArtwork(d);
 return {id:d.id,code:d.code,variant:d.paletteVariantId,model:d.lightingModel,asset:d.realAssetId,mode:d.displayMode,w:d.w,h:d.h,svg};
});
async function put(code){
 const tile=codeTile(code);assert.equal(await tile.count(),1,code);
 await tile.locator('img').evaluate(img=>img.decode());
 await tile.click();const d=await inspect();assert.equal(d.code,code);assert.ok(d.variant);
 assert.equal(await modelInputs.count(),0,'model and orientation belong to the stock choice');
 return d;
}
const mode=value=>root.locator('[data-desk-prop="displayMode"][value="'+value+'"]').check();
const expected=[];
for(const n of [1,2,3,4,6]){
 const negin=await put(n+'L-NE');assert.equal(negin.model,'negin');
 await mode('real');const neginReal=await inspect();assert.ok(!neginReal.svg.includes('#e9ca16'),'the Negin real face is not the Azin face');
 const azin=await put(n+'L-AZ');assert.equal(azin.model,'azin');assert.notEqual(azin.variant,negin.variant);
 assert.ok(azin.svg.startsWith('<svg'));assert.equal(await root.locator('[data-desk-prop="borderColor"]').inputValue(),'#e9ca16');
 await mode('real');const real=await inspect();
 assert.equal(real.asset,'nsp-'+n+'l-azin');assert.equal(real.id,azin.id);assert.equal(real.code,azin.code);assert.ok(real.svg.includes('#e9ca16'));
 assert.ok(await page.evaluate(svg=>SvgEngine.sanitize(svg)!==null,real.svg));
 if(n===1){
  assert.ok(real.svg.includes('#020207'));const crop=real.svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  assert.ok(crop[0]>290&&crop[0]<310&&crop[1]>240&&crop[1]<255&&crop[2]>430&&crop[2]<460,JSON.stringify(crop));
 }else assert.ok(real.svg.includes('stroke="#fff"'));
 await root.locator('[data-desk-prop="w"]').fill('90');
 const resized=await inspect();assert.equal(resized.w,90);assert.ok(resized.h>0);
 await mode('code');const coded=await inspect();
 assert.ok(coded.svg.includes('>'+n+'L-AZ</text>'));assert.equal(coded.id,azin.id);assert.equal(coded.asset,real.asset);
 await page.keyboard.press('Control+z');await page.evaluate(()=>audit.select(audit.doc.devices.at(-1).id));
 const undone=await inspect();assert.deepEqual([undone.mode,undone.w,undone.h,undone.code,undone.variant],['real',resized.w,resized.h,azin.code,azin.variant]);
 expected.push([undone.id,undone.code,undone.variant,undone.model,undone.asset,undone.mode,undone.w,undone.h]);
}
assert.equal(await codeTile('8L-AZ').count(),0,'8L has no stocked Azin variant');
await put('8L-NE');await page.waitForTimeout(800);
await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);
const persisted=await page.evaluate(ids=>ids.map(id=>{const d=audit.doc.devices.find(d=>d.id===id);return [d.id,d.code,d.paletteVariantId,d.lightingModel,d.realAssetId,d.displayMode,d.w,d.h]}),expected.map(x=>x[0]));
assert.deepEqual(persisted,expected);
const raw=await page.evaluate(()=>JSON.parse(localStorage.getItem('rd_last')).devices.filter(d=>d.paletteVariantId));
assert.ok(raw.length>=11);assert.ok(raw.every(d=>!d.svg&&!d.svgOriginal),'fixed stock artwork stays reference-only');
assert.deepEqual(errors,[]);console.log('PASS: fixed Negin/Azin cards; five artwork assets, code modes, resize/Undo and persisted references.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
