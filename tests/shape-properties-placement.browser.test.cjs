'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},get view(){return {...view}},setView(v){selection=null;multiSelection=null;view=v;render()},positionWorkspaceView,workspacePages,get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);




await page.evaluate(()=>{audit.doc.devices=[];audit.doc.walls=[];audit.doc.pageLayout={version:1,originX:0,originY:0};audit.positionWorkspaceView(true);audit.render()});
await page.locator('[data-section="general"] summary').click();await page.locator('[data-desk-arch="rectangle"]').click();
const center=await page.evaluate(()=>{const w=audit.doc.walls;return {x:(Math.min(...w.map(w=>w.a.x))+Math.max(...w.map(w=>w.a.x)))/2,y:(Math.min(...w.map(w=>w.a.y))+Math.max(...w.map(w=>w.a.y)))/2}});
await page.keyboard.press('Escape');const screen=await page.evaluate(p=>{const m=document.getElementById('canvas').getScreenCTM();return {x:p.x*m.a+m.e,y:p.y*m.d+m.f}},center);await page.mouse.click(screen.x,screen.y);
await page.evaluate(center=>{audit.doc.devices.unshift({id:'background',kind:'image',category:'general',name:'عکس',x:center.x,y:center.y,w:400,h:400,ports:[],showLabel:false});audit.render()},center);await page.keyboard.press('Escape');await page.mouse.click(screen.x,screen.y);const root=page.locator('#deskProperties');assert.equal(await root.locator('[data-desk-prop="w"]').count(),1);assert.equal(await root.locator('[role="tablist"]').count(),0);assert.equal(await root.locator('[data-desk-prop="shapeBackgroundVisible"]').isChecked(),true);assert.equal(await page.locator('[data-shape-fill]').evaluate(n=>n.localName),'image');assert.equal(await root.locator('[data-desk-prop="shapeBackgroundColor"]').inputValue(),'#ffffff');assert.equal(await page.locator('[data-shape-fill]').getAttribute('preserveAspectRatio'),'none');assert.equal(await page.locator('[data-shape-fill]').getAttribute('pointer-events'),'none');assert.equal(await page.locator('[data-shape-fill]').getAttribute('href'),'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4////fwAJ+wP9KobjigAAAABJRU5ErkJggg==');
const fill=page.locator('[data-shape-fill]');
const color=root.locator('[data-desk-prop="shapeBackgroundColor"]');
// Only pure white uses the opaque white pixel, even for colors beginning with f.
for(const value of ['#ff0000','#f0a123','#fffffe','#ffffff','#44aa77']){
 await color.evaluate((n,value)=>{n.value=value;n.dispatchEvent(new Event('input',{bubbles:true}))},value);
 assert.equal(await page.evaluate(()=>audit.doc.walls[0].backgroundColor),value);
 assert.equal(await fill.evaluate(n=>n.localName),value==='#ffffff'?'image':'rect');
 if(value!=='#ffffff')assert.equal(await fill.getAttribute('fill'),value);
}
await root.locator('[data-desk-prop="shapeBackgroundVisible"]').uncheck();assert.equal(await page.locator('[data-shape-fill]').count(),0);await page.keyboard.press('Escape');await page.mouse.click(screen.x,screen.y);assert.equal(await root.locator('[data-desk-prop="w"]').count(),1);await root.locator('[data-desk-prop="shapeBackgroundVisible"]').check();
assert.equal(await fill.getAttribute('fill'),'#44aa77');
for(const [key,value]of [['x','-20'],['y','30'],['w','180'],['h','90']]){const field=root.locator('[data-desk-prop="'+key+'"]');assert.equal(await field.isEditable(),true);await field.fill(value);await field.press('Tab');}
assert.deepEqual(await page.evaluate(()=>{const xs=audit.doc.walls.flatMap(w=>[w.a.x,w.b.x]),ys=audit.doc.walls.flatMap(w=>[w.a.y,w.b.y]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)]}),[-20,30,180,90]);assert.ok(!(await root.textContent()).includes('فقط خواندنی'));
await page.locator('[data-desk-arch="circle"]').click();for(const [key,value]of [['w','80'],['h','60']]){await root.locator('[data-desk-prop="'+key+'"]').fill(value);await root.locator('[data-desk-prop="'+key+'"]').press('Tab');}assert.equal(await root.locator('[data-desk-prop="w"]').inputValue(),'80');assert.equal(await root.locator('[data-desk-prop="h"]').inputValue(),'60');
const ellipse=page.locator('ellipse[data-shape-fill]');
const [rx,ry]=await ellipse.evaluate(n=>['rx','ry'].map(k=>Number(n.getAttribute(k))));
assert.ok(Math.abs(rx-40)<1e-6&&Math.abs(ry-30)<1e-6);
assert.equal(await ellipse.getAttribute('fill'),'#ffffff');
await page.screenshot({path:'work/shape-properties-background.png'});await page.locator('[data-section="architecture"] summary').click();await page.locator('[data-section="equipment"] summary').click();
for(const selector of ['[data-desk-built="archBed"]','[data-section="architecture"] [data-desk-symbol]','[data-section="equipment"] [data-desk-add]','[data-desk-image]','[data-desk-arch="square"]']){
 await page.evaluate(()=>{audit.doc.devices=[];audit.doc.walls=[];audit.doc.pageLayout={version:1,originX:0,originY:0};audit.setView({x:200,y:300,w:300,h:212.5})});
 await page.locator(selector).first().click();const result=await page.evaluate(()=>{const m=document.getElementById('canvas').getScreenCTM(),r=document.getElementById('canvas').getBoundingClientRect(),cx=(r.left+r.width/2-m.e)/m.a,cy=(r.top+r.height/2-m.f)/m.d;const d=audit.doc.devices[0];if(d)return {distance:Math.hypot(d.x-cx,d.y-cy),pages:audit.workspacePages()};const xs=audit.doc.walls.flatMap(w=>[w.a.x,w.b.x]),ys=audit.doc.walls.flatMap(w=>[w.a.y,w.b.y]);return {distance:Math.hypot((Math.min(...xs)+Math.max(...xs))/2-cx,(Math.min(...ys)+Math.max(...ys))/2-cy),pages:audit.workspacePages()}});assert.ok(result.distance<.001);assert.equal(result.pages.minCol,0);assert.equal(result.pages.maxCol,0);assert.equal(result.pages.minRow,0);assert.equal(result.pages.maxRow,0);
}
assert.deepEqual(errors,[]);console.log('PASS: rectangle interior selection, editable shape geometry, single-pane inspector and centered placement across architecture/equipment/image/general shapes within the current page.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
