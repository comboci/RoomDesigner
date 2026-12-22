'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);


const serviceIds=['cleaning','do-not-disturb','laundry','room-service','vacuum','housekeeping','garment','yoga'];
const data=JSON.parse(fs.readFileSync('data/equipment-catalog.json','utf8'));assert.deepEqual(data.icons.filter(i=>i.category==='services'&&!i.productIds).map(i=>i.id),serviceIds);assert.equal(data.icons.filter(i=>!i.productIds).length,11);
const shared=['bulb','pendant','spot',...serviceIds];
function checkCatalog({entries,icons,iconAliases}){
 assert.deepEqual(icons.filter(i=>!i.productIds).map(i=>i.id).sort(),[...shared].sort());
 assert.deepEqual(icons.filter(i=>i.category==='services'&&!i.productIds).map(i=>[i.id,i.assetId]),serviceIds.map(id=>[id,id]));
 assert.equal(iconAliases['service-bell'],'room-service');
 assert.equal(iconAliases.assistance,'housekeeping');
 for(const n of [2,3,4,6,8]){
  const family=entries.filter(t=>t.catalogId==='request-'+n+'r');
  assert.equal(family.length,1);
  assert.equal(family[0].gangCount,n);
  assert.deepEqual(family[0].gangIcons,n===8?
   ['service-power','stop-hand','pendant','pendant','bulb','room-service','cleaning','laundry']:serviceIds.slice(0,n));
 }
 assert.deepEqual(entries.find(t=>t.catalogId==='rd413-sos').gangIcons,[]);
}
checkCatalog(data);
checkCatalog(await page.evaluate(()=>window.EquipmentCatalogBuiltin));
const tile=page.locator('#deskLeft [data-symbol-code="6R-NE"]');assert.equal(await tile.count(),1);await tile.evaluate(n=>{n.closest('details').open=true});await tile.click();assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).code),'6R-NE');
const root=page.locator('#deskProperties');await root.locator('[data-desk-prop="displayMode"][value="iconic"]').check();await root.locator('[data-inspector-tab="lighting"]').click();
const deviceId=await page.evaluate(()=>audit.doc.devices.at(-1).id);
const picker=page.locator('#lightingPicker-0');
for(const id of serviceIds){
 await root.locator('[data-lighting-picker="0"]').click();
 const choices=picker.locator('[data-lighting-choice]');
 assert.deepEqual(await choices.evaluateAll(nodes=>nodes.map(n=>n.dataset.lightingChoice).sort()),[...shared].sort());
 await picker.locator('[data-lighting-gang="0"][data-lighting-choice="'+id+'"]').click();
 assert.deepEqual(await page.evaluate(()=>audit.doc.devices.at(-1).gangIcons),[id,...serviceIds.slice(1,6)]);
 await root.locator('[data-lighting-picker="0"] img').evaluate(n=>n.decode());
}
await page.evaluate(()=>{const d=audit.doc.devices.at(-1);d.gangIcons[0]='service-bell';d.gangIcons[1]='assistance';audit.validateRoomDocument(audit.doc);audit.render()});
assert.deepEqual(await page.evaluate(()=>audit.doc.devices.at(-1).gangIcons.slice(0,2)),['room-service','housekeeping']);
await root.locator('[data-live-prop="iconColor"]').evaluate(n=>{n.value='#ff7744';n.dispatchEvent(new Event('input',{bubbles:true}))});assert.ok((await page.evaluate(()=>audit.effectiveArtwork(audit.doc.devices.at(-1)))).includes('#ff7744'));
await root.locator('[data-inspector-tab="general"]').click();await root.locator('[data-desk-prop="displayMode"][value="real"]').check();assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).realAssetId),'nsp-6r-01');
const canonical=['room-service','housekeeping',...serviceIds.slice(2,6)];
function readDevice({id,stored}){
 const doc=stored?JSON.parse(localStorage.getItem('rd_last')):audit.doc;
 const {code,realAssetId,displayMode,gangIcons,gangIconColors}=doc.devices.find(d=>d.id===id);
 return {code,realAssetId,displayMode,gangIcons,gangIconColors};
}
const expected={code:'6R-NE',realAssetId:'nsp-6r-01',displayMode:'real',gangIcons:canonical,gangIconColors:Array(6).fill('#ff7744')};
assert.deepEqual(await page.evaluate(readDevice,{id:deviceId}),expected);
await page.waitForFunction(id=>JSON.parse(localStorage.getItem('rd_last')||'{}').devices?.some(d=>d.id===id&&d.displayMode==='real'),deviceId);
assert.deepEqual(await page.evaluate(readDevice,{id:deviceId,stored:true}),expected);
await page.reload();
await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);
assert.deepEqual(await page.evaluate(readDevice,{id:deviceId}),expected);
assert.equal(await page.evaluate(()=>localStorage.getItem('rd_last').includes('<svg')),false);
const icons=await page.evaluate(()=>LightingModel.icons.filter(i=>i.category==='services'&&!i.productIds).map(i=>({name:i.name,svg:LightingModel.iconSvg(i.id,'#111111')})));
assert.equal(icons.length,8);
assert.equal(new Set(icons.map(i=>i.svg)).size,8,'each supplied service has distinct artwork');
await page.setContent('<html dir="rtl"><body style="background:#eee;font:16px Arial;display:flex;flex-wrap:wrap;gap:16px">'+icons.map(({name,svg})=>'<div style="padding:12px;background:white;text-align:center"><img width="120" height="120" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'"><p>'+name+'</p></div>').join('')+'</body></html>');await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode())));await page.screenshot({path:'work/supplied-service-icons.png'});
assert.deepEqual(errors,[]);console.log('PASS: eight supplied service-vector choices and toolbox defaults, eleven shared choices without retired icons, every selection decodes, alias migration, recoloring, original real image reference and persisted IDs.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
