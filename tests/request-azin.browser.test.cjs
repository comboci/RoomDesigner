'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);


const root=page.locator('#deskProperties'),placed=[];
const icons=['cleaning','do-not-disturb','laundry','room-service','vacuum','housekeeping'];
function readVariants({ids,stored=false}){
 const devices=stored?JSON.parse(localStorage.getItem('rd_last')).devices:audit.doc.devices;
 return ids.map(id=>{
  const {catalogId,paletteVariantId,code,lightingModel,orientation,realAssetId,gangIcons,displayMode,w,h}=devices.find(d=>d.id===id);
  return {id,catalogId,paletteVariantId,code,lightingModel,orientation,realAssetId,gangIcons,displayMode,w,h};
 });
}
for(const n of [2,3,4,6]){
 for(const model of ['negin','azin']){
  const code=n+'R-'+(model==='azin'?'AZ':'NE');
  const tile=page.locator('#deskLeft [data-section="requests"] [data-symbol-code="'+code+'"]');
  assert.equal(await tile.count(),1);
  await tile.evaluate(n=>{n.closest('details').open=true});
  await tile.locator('img').evaluate(n=>n.decode());
  await tile.click();
  assert.equal(await root.locator('[data-desk-prop="lightingModel"]').count(),0);
  assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).code),n+'R-'+(model==='azin'?'AZ':'NE'));
  assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).lightingModel),model);
  await root.locator('[data-desk-prop="displayMode"][value="iconic"]').check();
  assert.equal(await root.locator('[data-desk-prop="orientation"],[data-desk-prop="installationDirection"]').count(),0);
  assert.deepEqual(await page.evaluate(()=>audit.doc.devices.at(-1).gangIcons),icons.slice(0,n));
  const rendered=await page.evaluate(()=>{
   const svg=audit.effectiveArtwork(audit.doc.devices.at(-1));
   return new DOMParser().parseFromString(svg,'image/svg+xml').querySelectorAll('svg > svg').length;
  });
  assert.equal(rendered,n,code+' iconic commands');
  await root.locator('[data-desk-prop="displayMode"][value="real"]').check();
  const id=await page.evaluate(()=>audit.doc.devices.at(-1).id);
  const width=root.locator('[data-desk-prop="w"]');
  await width.fill('80');
  await width.blur();
  const [device]=await page.evaluate(readVariants,{ids:[id]});
  const catalogId='request-'+n+'r';
  assert.equal(device.catalogId,catalogId);
  assert.equal(device.paletteVariantId,catalogId+'/'+model+'/landscape');
  assert.equal(device.orientation,'landscape');
  assert.equal(device.displayMode,'real');
  assert.deepEqual(device.gangIcons,icons.slice(0,n));
  assert.equal(device.w,80);
  const ratio=await page.evaluate(()=>RoomEquipment.variantFor(audit.doc.devices.at(-1)).realAspectRatio);
  assert.ok(Math.abs(device.w/device.h-ratio)<1e-6,code+' locked real ratio');
  placed.push(device);
  const image=page.locator('g[data-id="'+id+'"] image');
  await image.evaluate(node=>{const img=new Image();img.src=node.getAttribute('href');return img.decode()});
  assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).realAssetId),model==='azin'?'nsp-'+n+'r-azin':'nsp-'+n+'r'+(n===6?'-01':''));
  if(model==='azin'){
   const svg=await page.evaluate(()=>audit.effectiveArtwork(audit.doc.devices.at(-1)));
   assert.ok(svg.includes('#e9ca16'));
   const box=svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
   assert.ok(box.every(Number.isFinite)&&box[2]>0&&box[3]>0);
   const pad=439.86*.01;const expected=[309-pad,253-pad,439.86+2*pad,422.86+2*pad];
   assert.ok(box.every((v,i)=>Math.abs(v-expected[i])<1e-4),'exact padded face crop');
   assert.ok(Math.abs(box[2]/box[3]-439.86/422.86)<0.02);
   assert.ok(await page.evaluate(()=>{const d=audit.doc.devices.at(-1);return Math.abs(d.w/d.h-439.86/422.86)<1e-6}));
  }
  await page.evaluate(()=>audit.validateRoomDocument(audit.doc));
 }
}
const ids=placed.map(d=>d.id);
assert.equal(new Set(ids).size,8);
await page.waitForFunction(expected=>{
 const devices=JSON.parse(localStorage.getItem('rd_last')||'{}').devices||[];
 return expected.every(e=>devices.some(d=>d.id===e.id&&d.displayMode==='real'&&d.w===e.w&&d.h===e.h));
},placed);
assert.deepEqual(await page.evaluate(readVariants,{ids,stored:true}),placed);
await page.reload();
await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);
assert.deepEqual(await page.evaluate(readVariants,{ids}),placed);
await page.evaluate(()=>audit.validateRoomDocument(audit.doc));
assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).code),'6R-AZ');assert.equal(await page.evaluate(()=>localStorage.getItem('rd_last').includes('<svg')),false);
const gallery=await page.evaluate(()=>[2,3,4,6].map(n=>({n,svg:audit.effectiveArtwork({...audit.doc.devices.find(d=>d.code===n+'R-AZ'),displayMode:'real'})})));
await page.setContent('<html><body style="background:#ccc;font:16px Arial;display:flex;gap:16px">'+gallery.map(({n,svg})=>'<div><p>'+n+'R-AZ</p><img width="280" height="280" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'"></div>').join('')+'</body></html>');await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode())));await page.screenshot({path:'work/request-azin-gallery.png'});
assert.deepEqual(errors,[]);console.log('PASS: four Azin request variants, independent toolbox variants/codes/assets, fixed landscape direction, cropped real faces, rendered iconic commands, independent model placement and reference-only reload.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
