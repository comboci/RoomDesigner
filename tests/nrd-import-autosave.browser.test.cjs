'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},get epoch(){return documentEpoch},get queued(){return persistTimer!==null},scheduleSave,positionWorkspaceView,workspacePages,get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,performUndo,performRedo,pickPdfPages,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:/\.m?js$/.test(relative)?'application/javascript':relative.endsWith('.css')?'text/css':relative.endsWith('.wasm')?'application/wasm':relative.endsWith('.json')?'application/json':relative.endsWith('.svg')?'image/svg+xml':'application/octet-stream',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/',{timeout:30000});await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);










const state=()=>page.evaluate(()=>({id:audit.doc.id,raw:JSON.stringify(audit.doc),epoch:audit.epoch,queued:audit.queued,storage:localStorage.getItem('rd_last')}));
const installGate=()=>page.evaluate(()=>{
 const read=File.prototype.text;
 File.prototype.text=function(){const original=read.call(this);if(!this.name.startsWith('queued-nrd-'))return original;return new Promise((resolve,reject)=>{window.releaseNrd=()=>{window.releaseNrd=null;original.then(resolve,reject)}})};
});
await installGate();
const submit=async(name,id)=>{
 const input=await page.evaluate(({name,id})=>{const d=structuredClone(audit.doc);d.id=id;d.name=name;d.devices=[];d.cables=[];d.walls=[];return JSON.stringify(d)},{name,id});
 await page.locator('#fileInput').setInputFiles({name:'queued-nrd-'+name+'.nrd',mimeType:'application/json',buffer:Buffer.from(input)});
 await page.waitForFunction(()=>typeof window.releaseNrd==='function');
};
const release=()=>page.evaluate(()=>window.releaseNrd());
await page.waitForFunction(()=>!audit.queued);
await submit('Idle', 'fixture-idle');await release();await page.waitForFunction(()=>audit.doc.id==='fixture-idle');
console.log('PASS idle NRD control');
await page.waitForFunction(()=>localStorage.getItem('rd_pending_import')===null);
const beforeNew=await state();
page.once('dialog',d=>d.accept());await page.keyboard.press('Control+Alt+n');
await page.waitForFunction(old=>audit.doc.id!==old,beforeNew.id);
await page.evaluate(()=>{audit.doc.name='New with pending edit';audit.scheduleSave()});
const start=await state();
assert.equal(start.queued,true,'fixture must have a pending autosave after the durable New');
await submit('AfterNew', 'fixture-after-new');
await page.waitForFunction(()=>!audit.queued);
const settled=await state();assert.equal(settled.raw,start.raw);assert.equal(settled.storage,settled.raw);
console.log('held read, active autosave state',start.epoch,settled.epoch,start.raw===settled.raw);
await release();
await page.waitForFunction(()=>audit.doc.id==='fixture-after-new',null,{timeout:3500}).catch(async e=>{console.log('NRD import status',await page.locator('#toast').textContent());throw e});
await page.reload();await page.waitForFunction(()=>window.audit&&window.__roomStartupReady);
assert.equal((await state()).id,'fixture-after-new');
await installGate();
await submit('Stale', 'fixture-should-not-import');
const independentlyEdited=await page.evaluate(()=>{audit.doc.name='Synthetic intervening edit';audit.addDevice(0);return JSON.stringify(audit.doc)});
await release();
await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('نقشه در زمان خواندن فایل تغییر کرد'));
assert.equal((await state()).raw,independentlyEdited);
assert.deepEqual(errors,[]);
console.log('PASS: pending autosave does not reject unchanged NRD target; genuine edit during read still rejects; reload preserves the valid imported drawing');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
