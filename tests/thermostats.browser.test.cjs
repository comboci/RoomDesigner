'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},positionWorkspaceView,workspacePages,get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);




const group=page.locator('[data-section="thermostats"]');assert.equal(await group.count(),1);await group.locator('summary').click();assert.equal(await group.locator('[data-desk-add]').count(),7);const root=page.locator('#deskProperties');
const placed=[];
function readThermostats({ids,stored=false}){
 const doc=stored?JSON.parse(localStorage.getItem('rd_last')):audit.doc;
 const devices=doc.devices.filter(d=>d.kind==='thermostat');
 return {count:devices.length,items:ids.map(id=>{
  const d=devices.find(item=>item.id===id);
  const {catalogId,paletteVariantId,lightingModel,orientation,code,realAssetId,displayMode,w,h,ports}=d;
  return {id,catalogId,paletteVariantId,lightingModel,orientation,code,realAssetId,displayMode,w,h,ports,inline:!!(d.svg||d.svgOriginal)};
 })};
}
const tab=name=>root.locator('[data-inspector-tab="'+name+'"]').click();
const mode=value=>root.locator('[data-desk-prop="displayMode"][value="'+value+'"]').check();
const models=['O','7S','F'].flatMap(key=>['NE','AZ'].map(model=>{
 const lightingModel=model==='AZ'?'azin':'negin';
 return {code:'TMP-'+key+'-'+model,lightingModel,catalogId:'thermostat-'+key.toLowerCase(),
  realAssetId:'nsp-tmp-'+key.toLowerCase()+'-'+lightingModel,ink:model==='AZ'?'#e9ca16':'#020208'};
}));
models.push({code:'TMP-7SEG',lightingModel:'metal-trim',catalogId:'thermostat-7s',realAssetId:'rd-glass-tmp-7seg',ink:'#bd833d'});
for(const {code,lightingModel,catalogId,realAssetId,ink} of models){
 const tile=group.locator('[data-symbol-code="'+code+'"]');
 assert.equal(await tile.count(),1,code);
 await tile.locator('img').evaluate(n=>n.decode());
 await tile.click();
 const d=await page.evaluate(()=>audit.doc.devices.at(-1));
 const expected={id:d.id,catalogId,paletteVariantId:catalogId+'/'+lightingModel+'/landscape',
  lightingModel,orientation:'landscape',code,realAssetId,displayMode:'real',w:50,h:50,ports:[],inline:false};
 placed.push(expected);
 assert.equal(d.kind,'thermostat');
 assert.deepEqual(await page.evaluate(readThermostats,{ids:[d.id]}),{count:placed.length,items:[expected]},code+' insertion');
 assert.equal(await root.locator('[data-desk-prop="lightingModel"]').count(),0);
 assert.deepEqual(await root.locator('[data-desk-prop="displayMode"]').evaluateAll(nodes=>nodes.map(n=>n.value)),['code','real']);
 await tab('ports');
 const bus=root.locator('[data-locate-port="bus"]');
 assert.equal(await bus.count(),1);
 assert.equal(await bus.textContent(),'RS-485');
 assert.equal(await bus.getAttribute('data-port-owner'),d.id);
 assert.equal(await root.locator('[data-desk-prop="portsVisible"]').isChecked(),false);
 await tab('lighting');
 assert.equal(await root.locator('[data-lighting-picker]').count(),0);
 await tab('general');
 await mode('code');
 const label=await page.evaluate(()=>{
  const d=audit.doc.devices.at(-1);
  return [d.displayMode,d.w,d.h,SvgEngine.parse(audit.effectiveArtwork(d)).querySelector('text').textContent];
 });
 assert.deepEqual(label,['code',50,25,code]);
 await mode('real');
 const raw=await page.evaluate(()=>audit.effectiveArtwork(audit.doc.devices.at(-1)));
 assert.ok(raw.includes(ink));
 assert.equal(await page.evaluate(raw=>SvgEngine.sanitize(raw)!==null,raw),true);
 await page.evaluate(()=>audit.validateRoomDocument(audit.doc));
}
const ids=placed.map(d=>d.id);
assert.equal(new Set(ids).size,models.length);
const expectedState={count:models.length,items:placed};
assert.deepEqual(await page.evaluate(readThermostats,{ids}),expectedState);
await page.waitForFunction(ids=>{
 const devices=JSON.parse(localStorage.getItem('rd_last')||'{}').devices||[];
 return ids.every(id=>devices.some(d=>d.id===id&&d.displayMode==='real'));
},ids);
assert.deepEqual(await page.evaluate(readThermostats,{ids,stored:true}),expectedState);
await page.reload();
await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);
assert.deepEqual(await page.evaluate(readThermostats,{ids}),expectedState);
await page.evaluate(()=>audit.validateRoomDocument(audit.doc));
const gallery=await page.evaluate(()=>audit.doc.devices.filter(d=>d.kind==='thermostat').map(d=>({name:d.code,real:audit.effectiveArtwork({...d,displayMode:'real'}),codeArt:audit.effectiveArtwork({...d,displayMode:'code',w:50,h:25})})));
await page.setContent('<html><body style="background:#ccc;font:16px Arial;display:grid;grid-template-columns:repeat(3,260px);gap:20px">'+gallery.map(d=>'<div><p>'+d.name+'</p><img width="260" height="260" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(d.real)+'"><p>Code</p><img width="200" height="100" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(d.codeArt)+'"></div>').join('')+'</body></html>');await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode())));await page.screenshot({path:'work/thermostats-gallery.png',fullPage:true});
assert.deepEqual(errors,[]);console.log('PASS: three thermostat families, toolbox SVGs, 50x50 size, independent model placement, code/real modes and inactive RS485, safe vectors and reference-only reload.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
