'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},positionWorkspaceView,workspacePages,get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);




const root=page.locator('#deskProperties');
const field=key=>root.locator('[data-desk-prop="'+key+'"]');
const mode=value=>root.locator('input[type="radio"][data-desk-prop="displayMode"][value="'+value+'"]');
const stroke=()=>page.evaluate(()=>{const d=audit.doc.devices.at(-1),r=new DOMParser().parseFromString(audit.effectiveArtwork(d),'image/svg+xml').querySelector('rect');return {color:r?.getAttribute('stroke'),width:r?.getAttribute('stroke-width')}});
const cases=[['8R-NE','negin',false],['8R-AL-L','almas',false],['8R-AZ','azin',true]];
for(const [code,model,gold] of cases){
 const inserted=await page.evaluate(code=>{const i=audit.catalog.findIndex(t=>t.code===code);if(i<0)throw new Error('Missing product '+code);const before=audit.doc.devices.length;audit.addDevice(i);const d=audit.doc.devices.at(-1);return [audit.doc.devices.length-before,d.code,d.lightingModel]},code);
 assert.deepEqual(inserted,[1,code,model]);
 const baseStroke=gold?'#e9ca16':'none';
 assert.equal((await stroke()).color,baseStroke);
 assert.equal(await field('borderWidth').isDisabled(),true);
 assert.equal(await field('borderVisible').isDisabled(),true);
 await field('backgroundVisible').uncheck();
 assert.equal((await stroke()).color,gold?'#e9ca16':'#000000');
 assert.equal(await field('borderColor').isDisabled(),gold);
 await mode('code').check();
 assert.equal(await field('borderWidth').isEnabled(),true);
 assert.equal(await field('borderColor').isEnabled(),true);
 await field('borderWidth').fill('7');await field('borderWidth').press('Tab');
 assert.equal(await field('borderWidth').inputValue(),'7');
 const widthCode=await page.evaluate(()=>audit.doc.devices.at(-1).borderWidth);
 assert.equal(widthCode,7);
 await mode('iconic').check();
 assert.equal(await field('borderWidth').isDisabled(),true);
 assert.notEqual((await stroke()).width,'7');
 assert.equal((await stroke()).color,gold?'#e9ca16':'#000000');
 await field('backgroundVisible').check();
 assert.equal((await stroke()).color,baseStroke);
 await page.evaluate(()=>audit.validateRoomDocument(audit.doc));
}
await page.waitForTimeout(800);
await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);
for(const [code,model,gold] of cases){
 await page.evaluate(code=>audit.select(audit.doc.devices.find(d=>d.code===code).id),code);
 assert.equal(await field('borderColor').inputValue(),gold?'#e9ca16':'#000000');
 assert.equal(await field('borderVisible').isDisabled(),true);
 assert.equal(await mode('iconic').isChecked(),true);
 await mode('code').check();assert.equal(await field('borderWidth').inputValue(),'7');
 await mode('iconic').check();
}
assert.deepEqual(errors,[]);
console.log('PASS: independent Negin, Almas and Azin fixtures; automatic stroke, code width 7 isolated from iconic outline and persisted across reload.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
