'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},positionWorkspaceView,workspacePages,get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);




await page.locator('[data-section="thermostats"] summary').click();assert.equal(await page.locator('[data-section="thermostats"] [data-desk-add]').count(),6);const root=page.locator('#deskProperties');
const border=root.locator('[data-desk-prop="borderColor"]');
const mode=value=>root.locator('[data-desk-prop="displayMode"][value="'+value+'"]').check();
const placed=[];
function readThermostats({ids,stored=false}){
 const doc=stored?JSON.parse(localStorage.getItem('rd_last')):audit.doc;
 return ids.map(id=>{
  const d=doc.devices.find(item=>item.id===id);
  const {code,lightingModel,realAssetId,paletteVariantId,orientation,displayMode,w,h}=d;
  return {id,code,lightingModel,realAssetId,paletteVariantId,orientation,displayMode,w,h,
   rotation:d.rotation??0,codeBorder:d.appearanceByMode?.code?.borderColor};
 });
}
for(const family of ['o','7s','f']){
 const code='TMP-'+family.toUpperCase()+'-AZ';
 const tile=page.locator('#deskLeft [data-section="thermostats"] [data-symbol-code="'+code+'"]');
 assert.equal(await tile.count(),1);
 const outline=await tile.locator('img').evaluate(async img=>{
  await img.decode();
  const raw=decodeURIComponent(img.src.slice(img.src.indexOf(',')+1));
  return new DOMParser().parseFromString(raw,'image/svg+xml').documentElement.firstElementChild.getAttribute('stroke');
 });
 assert.equal(outline,'#e9ca16',code+' palette outline');
 await tile.click();
 const {id,displayMode}=await page.evaluate(()=>audit.doc.devices.at(-1));
 assert.equal(displayMode,'real');
 assert.equal(await border.isDisabled(),true);
 await mode('code');
 assert.equal(await border.isDisabled(),false);
 assert.equal(await border.inputValue(),'#000000');
 await border.evaluate(n=>{n.value='#2864ad';n.dispatchEvent(new Event('input',{bubbles:true}))});
 const codeFrame=await page.evaluate(()=>SvgEngine.parse(audit.effectiveArtwork(audit.doc.devices.at(-1))).documentElement.firstElementChild.getAttribute('stroke'));
 assert.equal(codeFrame,'#2864ad');
 await mode('real');
 assert.equal(await border.isDisabled(),true);
 const face=await page.evaluate(()=>{
  const raw=audit.effectiveArtwork(audit.doc.devices.at(-1));
  const svg=SvgEngine.parse(raw).documentElement;
  const [frame,inner]=svg.children;
  return {safe:SvgEngine.sanitize(raw)!==null,frame:frame.getAttribute('fill'),inner:inner.getAttribute('fill'),
   rounded:Number(inner.getAttribute('rx'))>0};
 });
 assert.deepEqual(face,{safe:true,frame:'#e9ca16',inner:'#020208',rounded:family==='7s'},code);
 await mode('code');
 assert.equal(await border.inputValue(),'#2864ad');
 await mode('real');
 placed.push({id,code,lightingModel:'azin',realAssetId:'nsp-tmp-'+family+'-azin',
  paletteVariantId:'thermostat-'+family+'/azin/landscape',orientation:'landscape',
  displayMode:'real',w:50,h:50,rotation:0,codeBorder:'#2864ad'});
 await page.evaluate(()=>audit.validateRoomDocument(audit.doc));
}
const ids=placed.map(d=>d.id);
assert.equal(new Set(ids).size,3);
assert.deepEqual(await page.evaluate(readThermostats,{ids}),placed);
const angle=root.locator('[data-desk-prop="rotation"]');assert.equal(await angle.getAttribute('step'),'1');await angle.fill('13.8');await angle.press('Tab');assert.equal(await angle.inputValue(),'14');assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).rotation),14);for(const [input,expected] of [['-1','359'],['360','0']]){
 await angle.fill(input);await angle.press('Tab');
 assert.equal(await angle.inputValue(),expected);
 assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).rotation),Number(expected));
}
const geometry=await page.locator('[data-rotate-kind="device"] circle').evaluate(n=>{const m=document.getElementById('canvas').getScreenCTM();return {x:Number(n.getAttribute('cx')),y:Number(n.getAttribute('cy')),a:m.a,d:m.d,e:m.e,f:m.f}}),center=await page.evaluate(()=>{const d=audit.doc.devices.at(-1);return {x:d.x,y:d.y}}),dx=geometry.x-center.x,dy=geometry.y-center.y;
await page.mouse.move(geometry.x*geometry.a+geometry.e,geometry.y*geometry.d+geometry.f);await page.mouse.down();
for(const degrees of [7.3,12.6,21.6]){const rad=degrees*Math.PI/180,x=center.x+dx*Math.cos(rad)-dy*Math.sin(rad),y=center.y+dx*Math.sin(rad)+dy*Math.cos(rad);await page.mouse.move(x*geometry.a+geometry.e,y*geometry.d+geometry.f,{steps:3});assert.equal(await page.evaluate(()=>Number.isInteger(audit.doc.devices.at(-1).rotation)),true);assert.match(await angle.inputValue(),/^\d+$/)}await page.mouse.up();assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).rotation),22);
placed.at(-1).rotation=22;
await page.waitForFunction(id=>JSON.parse(localStorage.getItem('rd_last')||'{}').devices?.some(d=>d.id===id&&d.rotation===22),ids.at(-1));
assert.deepEqual(await page.evaluate(readThermostats,{ids,stored:true}),placed);
await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).rotation),22);
assert.deepEqual(await page.evaluate(readThermostats,{ids}),placed);
const gallery=await page.evaluate(()=>audit.doc.devices.filter(d=>d.kind==='thermostat').map(d=>({code:d.code,raw:audit.effectiveArtwork({...d,displayMode:'real'})})));
assert.equal(gallery.length,3);
await page.setContent('<html><body style="display:flex;gap:20px;background:#aaa;font:16px Arial">'+gallery.map(d=>'<div><p>'+d.code+'</p><img width="300" height="300" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(d.raw)+'"></div>').join('')+'</body></html>');await page.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode())));await page.screenshot({path:'work/thermostats-azin-gallery.png'});
assert.deepEqual(errors,[]);console.log('PASS: six thermostat palette variants, three Azin vectors/gold icons, integer numeric/drag angles, safe references and reload.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
