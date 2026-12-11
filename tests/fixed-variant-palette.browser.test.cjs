'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},positionWorkspaceView,workspacePages,get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);




const expected={
 equipment:['1L-NE','1L-AZ','2L-NE','2L-AZ','3L-NE','3L-AZ','4L-NE','4L-AZ','6L-NE','6L-AZ','7L-NE','7L-AZ','8L-NE','18L-AT','کد تأیید نشده'],
 requests:['2R-NE','2R-AZ','3R-NE','3R-AZ','4R-NE','4R-AZ','6R-NE','6R-AZ','8R-NE','8R-AZ','SOS-NE','SOS-AZ']
};
for(const category of [...Object.keys(expected),'combined-products'])await page.locator('[data-section="'+category+'"] summary').click();
for(const [category,codes] of Object.entries(expected)){
 const actual=await page.locator('[data-section="'+category+'"] [data-desk-add]').evaluateAll(nodes=>nodes.map(n=>n.dataset.symbolCode));
 assert.deepEqual(actual,codes);
}
const root=page.locator('#deskProperties');
const cases=[
 ['equipment','1L-NE','negin',false],['equipment','1L-AZ','azin',false],['equipment','8L-NE','negin',true],
 ['requests','8R-NE','negin',false],['requests','8R-AZ','azin',false],['combined-products','8R-AL-L','almas',true]
];
for(const [category,code,model,selectMount]of cases){
 const tile=page.locator('[data-section="'+category+'"] [data-symbol-code="'+code+'"]');
 assert.equal(await tile.count(),1);await tile.locator('img').evaluate(n=>n.decode());
 const count=await page.evaluate(()=>audit.doc.devices.length);await tile.click();
 const d=await page.evaluate(()=>audit.doc.devices.at(-1));
 assert.equal(await page.evaluate(()=>audit.doc.devices.length),count+1);
 assert.equal(d.code,code);assert.equal(d.lightingModel,model);assert.equal(d.orientation,'landscape');
 assert.equal(d.backgroundColor,'#000000');assert.equal(d.iconColor,'#ffffff');assert.ok(d.gangIconColors.every(c=>c==='#ffffff'));
 assert.equal(await root.locator('[data-desk-prop="lightingModel"],[data-desk-prop="orientation"]').count(),0);assert.ok(d.paletteVariantId);
 assert.equal(await root.locator('[data-desk-prop="borderColor"]').inputValue(),model==='azin'?'#e9ca16':'#000000');
 assert.equal(await root.locator('[data-desk-prop="borderWidth"]').isDisabled(),true);
 const mount=root.locator('[data-desk-prop="installationDirection"]');
 assert.equal(await mount.count(),selectMount?1:0);
 if(selectMount)await mount.selectOption('portrait');
 await root.locator('[data-desk-prop="displayMode"][value="real"]').check();
 const real=await page.evaluate(()=>{const d=audit.doc.devices.at(-1);return {h:d.h,w:d.w,asset:d.realAssetId,svg:audit.effectiveArtwork(d)}});
 assert.equal(await page.evaluate(raw=>SvgEngine.sanitize(raw)!==null,real.svg),true);
 assert.ok(real.asset);
 if(selectMount){assert.ok(real.h>real.w);if(model==='almas')assert.equal(real.asset,'nsp-8r-almas-portrait');}
 const mountedCode=selectMount&&model==='almas'?'8R-AL':code;
 await root.locator('[data-desk-prop="displayMode"][value="code"]').check();
 assert.deepEqual(await page.evaluate(()=>{const d=audit.doc.devices.at(-1);return [d.code,d.w,d.h]}),[mountedCode,50,25]);
 if(selectMount)assert.equal(await mount.isDisabled(),true);
 await root.locator('[data-desk-prop="displayMode"][value="iconic"]').check();
 const after=await page.evaluate(()=>{const d=audit.doc.devices.at(-1);audit.validateRoomDocument(audit.doc);return [d.code,d.orientation,d.installationDirection,d.paletteVariantId]});
 assert.deepEqual(after,[mountedCode,'landscape',selectMount?'portrait':d.installationDirection,d.paletteVariantId]);
}
await page.waitForTimeout(800);await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);
assert.deepEqual(await page.evaluate(()=>{const d=audit.doc.devices.at(-1);return [d.code,d.orientation,d.installationDirection]}),['8R-AL','landscape','portrait']);
const gallery=await page.evaluate(()=>audit.doc.devices.slice(-6).map(d=>({code:d.code,real:audit.effectiveArtwork({...d,displayMode:'real'}),icon:audit.effectiveArtwork({...d,displayMode:'iconic'})})));
await page.setContent('<html><body style="background:#aaa;font:14px Arial;display:flex;gap:12px">'+gallery.map(d=>'<div style="width:180px"><p>'+d.code+'</p><img style="width:180px;height:220px;object-fit:contain" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(d.real)+'"><p>Iconic</p><img style="width:180px;height:220px;object-fit:contain" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(d.icon)+'"></div>').join('')+'</body></html>');await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode())));await page.screenshot({path:'work/fixed-variant-gallery.png'});
assert.deepEqual(errors,[]);console.log('PASS: exact palettes, six separate insertions, fixed identity and model, 8L and 8R Almas mounting, valid SVGs, code bounds and portrait reload.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
