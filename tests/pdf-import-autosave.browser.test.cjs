'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},get epoch(){return documentEpoch},get queued(){return persistTimer!==null},positionWorkspaceView,workspacePages,get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,performUndo,performRedo,pickPdfPages,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:/\.m?js$/.test(relative)?'application/javascript':relative.endsWith('.css')?'text/css':relative.endsWith('.wasm')?'application/wasm':relative.endsWith('.json')?'application/json':relative.endsWith('.svg')?'image/svg+xml':'application/octet-stream',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/',{timeout:30000});await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);









const {PDFDocument,rgb}=require('pdf-lib'),pdf=await PDFDocument.create();
pdf.addPage([180,240]).drawRectangle({x:15,y:25,width:120,height:160,color:rgb(.3,.4,.5)});
const pdfBytes=Buffer.from(await pdf.save());
const dialog=page.locator('#pdfImportDialog');
const openPdf=async()=>{
 const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.evaluate(()=>audit.pickPdfPages())]);
 await chooser.setFiles({name:'synthetic-preview.pdf',mimeType:'application/pdf',buffer:pdfBytes});
 await dialog.locator('.pdf-stage canvas').waitFor();
};
const newDrawing=async()=>{
 const snapshot=await page.evaluate(()=>audit.doc.id);
 page.once('dialog',d=>d.accept());
 await page.keyboard.press('Control+Alt+n');
 await page.waitForFunction(old=>audit.doc.id!==old,snapshot);
};
const evidence=()=>page.evaluate(()=>({id:audit.doc.id,raw:JSON.stringify(audit.doc),epoch:audit.epoch,queued:audit.queued,assets:Object.keys(audit.doc.imageAssets||{}).length}));
await openPdf();
await dialog.locator('[data-pdf-import]').click();
await dialog.waitFor({state:'detached'});
assert.equal((await evidence()).assets,1);
console.log('IDLE_PASS');
await newDrawing();
const before=await evidence();
await openPdf();
await page.waitForFunction(()=>!audit.queued);
const saved=await evidence();
assert.equal(before.raw,saved.raw);
console.log('NEW_PREVIEW',before.epoch,before.queued,saved.epoch,saved.queued,before.raw===saved.raw);
await dialog.locator('[data-pdf-import]').click();
await dialog.waitFor({state:'detached',timeout:4500}).catch(async e=>{console.log('IMPORT_REJECTED',await dialog.locator('[data-pdf-status]').textContent());throw e});
assert.equal((await evidence()).assets,1);
await page.reload();await page.waitForFunction(()=>window.audit&&window.__roomStartupReady);
assert.equal((await evidence()).assets,1);
await openPdf();
const mutation=await page.evaluate(()=>{audit.doc.name='synthetic intervening edit';audit.addDevice(0);return JSON.stringify(audit.doc);});
await dialog.locator('[data-pdf-import]').click();
await dialog.locator('[data-pdf-status]').filter({hasText:'نقشه در زمان آماده‌سازی PDF تغییر کرده است'}).waitFor();
assert.equal((await evidence()).raw,mutation);
assert.equal((await evidence()).assets,1);
await dialog.locator('[data-pdf-close]').first().click();

await page.evaluate(bytes=>{
 window.pdfEntered=false;
 void RoomPdfImport.open(new File([new Uint8Array(bytes)],'busy.pdf',{type:'application/pdf'}),async()=>{window.pdfEntered=true;await new Promise(r=>window.finishPdf=r);});
},[...pdfBytes]);
await dialog.locator('.pdf-stage canvas').waitFor();
await dialog.locator('[data-pdf-import]').click();
await page.waitForFunction(()=>window.pdfEntered);
await dialog.locator('[data-pdf-close]').first().click();
assert.equal(await dialog.count(),1,'busy modal close button must not release capture');
await page.evaluate(()=>window.finishPdf());
await dialog.waitFor({state:'detached'});
console.log('PASS: PDF close guard while the prepared import callback is pending');
assert.deepEqual(errors,[]);
console.log('PASS: idle and immediate synthetic PDF import, reload, actual edit rejected without geometry mutation');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
