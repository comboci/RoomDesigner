'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},positionWorkspaceView,workspacePages,get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,snapDoorToWall,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);




await page.locator('[data-section="architecture"] summary').click();await page.locator('[data-desk-built="archDoor"]').click();const root=page.locator('#deskProperties');assert.equal(await root.locator('[data-desk-prop="name"]').inputValue(),'در');
// The white wall-gap mask extends beyond the logical object and is not door ink.
async function assertDoorGeometry(){
 const result=await page.evaluate(()=>{
  const d=audit.doc.devices.at(-1),node=[...document.querySelectorAll('#drawing g[data-kind="device"]')].find(n=>n.dataset.id===d.id);
  const outline=[...document.querySelectorAll('[data-device-outline]')].find(n=>n.dataset.deviceOutline===d.id);
  const bounds=n=>{const b=n.getBBox();return {x:b.x,y:b.y,w:b.width,h:b.height}};
  const mask=node.querySelector('[data-door-gap-mask]'),arc=node.querySelector('path[stroke-dasharray]'),hinge=node.querySelector('circle');
  return {d:{x:d.x,y:d.y,w:d.w,h:d.h},outline:bounds(outline.querySelector('path')),body:bounds(node.querySelector('.body')),
   mask:bounds(mask),maskPointer:mask.getAttribute('pointer-events'),arc:bounds(arc),hinge:bounds(hinge),handles:outline.querySelectorAll('[data-resize-handle]').length};
 });
 const {d,outline,body,mask,maskPointer,arc,hinge,handles}=result,left=d.x-d.w/2,top=d.y-d.h/2,base=d.y+d.h/2-9,opening=d.w*.78;
 const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.01,JSON.stringify({actual,expected}));
 for(const [key,value] of Object.entries({x:left,y:top,w:d.w,h:d.h}))near(outline[key],value);
 assert.equal(handles,8);
 for(const [key,value] of Object.entries({x:left,y:base-9,w:opening,h:18}))near(body[key],value);
 for(const [key,value] of Object.entries({x:left+4,y:top+1.5,w:opening-4,h:d.h-10.5}))near(arc[key],value);
 near(hinge.x,left);near(hinge.y,base-4);near(hinge.w,8);near(hinge.h,8);
 near(mask.x,left-8);near(mask.y,base);near(mask.w,opening+16);assert.equal(maskPointer,'none');
}
await assertDoorGeometry();
await root.locator('[data-desk-prop="h"]').fill('130');assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).h),130);await assertDoorGeometry();
const snapped=await page.evaluate(()=>{const d=audit.doc.devices.at(-1);Object.assign(d,{x:203,y:250,rotation:23,doorOrientationManual:true});const theta=23*Math.PI/180;
const near={id:'near',a:{x:200-150*Math.cos(theta),y:250-150*Math.sin(theta)},b:{x:200+150*Math.cos(theta),y:250+150*Math.sin(theta)},width:2};
audit.doc.walls=[near];audit.snapDoorToWall(d);const compatible={angle:d.rotation,wall:d.attachedWallId};
Object.assign(d,{x:203,y:250});audit.doc.walls=[{id:'perpendicular',a:{x:200,y:100},b:{x:200,y:400},width:2}];audit.snapDoorToWall(d);audit.render();
return {compatible,incompatible:{angle:d.rotation,wall:d.attachedWallId}}});
assert.deepEqual(snapped.compatible,{angle:23,wall:'near'});assert.deepEqual(snapped.incompatible,{angle:23,wall:null});
await page.evaluate(()=>{audit.doc.devices.push({id:'legacy-door',kind:'door',name:'Door',x:400,y:400,w:100,h:36,ports:[],rotation:0});audit.render()});const legacyDoor=await page.evaluate(()=>audit.doc.devices.find(d=>d.id==='legacy-door'));assert.equal(legacyDoor.name,'در');assert.equal(legacyDoor.h,96);assert.equal(legacyDoor.y,361);await page.evaluate(()=>audit.validateRoomDocument(audit.doc));assert.deepEqual(errors,[]);console.log('PASS: Persian door name, tight full-face selection geometry, resize, wall proximity preserves manual angle, legacy bounds migration.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
