'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.setDefaultTimeout(9000);page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('dialog',d=>d.accept());
 let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');
 html=html.replace(main,main.slice(0,at)+`window.routeAudit={get doc(){return doc},get mode(){return cableMode},get history(){return history},get bends(){return routePoints.map(p=>({x:p.x,y:p.y}))},reset(d){clearPointerState();doc=structuredClone(d);selection=null;multiSelection=null;history=[];redoHistory=[];setTool('select');updateHistoryControls()},set selected(v){selection=v;multiSelection=null;render()},propertyMenu,buildDXF,drawingPrintBounds,captureExport(){const old=file;let output;try{file=data=>output=data;downloadDrawingSvg();return output}finally{file=old}},changeCableRouteMode,setTool,render,portInfo,cableDisplayPoints,cablePathPoints,portSide,draftCablePreview,prepareRoomImport,applyRoomImport,smartRouteAllCables,optimizeConnectedPortOrder,performUndo,performRedo,points(){return doc.cables.map(c=>cableDisplayPoints(c,portInfo(device(c.a.dev),c.a.port),portInfo(device(c.b.dev),c.b.port)))}};`+main.slice(at));
 await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
 await page.addInitScript(()=>{localStorage.setItem('rd_storage_reset_physical_v1','done');localStorage.setItem('rd_active_user','Tester');localStorage.setItem('rd_equipment_release','lighting-equipment-1');localStorage.setItem('rd_connection_model','physical-connections-1')});
 await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.routeAudit);

 const scenario={schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'lighting-equipment-1',id:'rotation',name:'Rotate test',devices:[{id:'a',kind:'custom',equipmentRelease:'lighting-equipment-1',name:'Source',x:240,y:240,w:120,h:80,ports:[{id:'pa',name:'Bus',type:'rs485_power',side:'right'}]},{id:'b',kind:'custom',equipmentRelease:'lighting-equipment-1',name:'Target',x:640,y:420,w:120,h:80,ports:[{id:'pb',name:'Bus',type:'rs485_power',side:'left'}]}],cables:[],walls:[],layers:[{id:'main',name:'Main',visible:true}],activeLayer:'main'};
 await page.evaluate(d=>routeAudit.reset(d),scenario);
 async function screen(p){return page.evaluate(p=>{const svg=document.getElementById('canvas'),q=svg.createSVGPoint();q.x=p.x;q.y=p.y;const r=q.matrixTransform(svg.getScreenCTM());return{x:r.x,y:r.y}},p)}
 async function drag(a,b){const p=await screen(a),q=await screen(b);await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(q.x,q.y,{steps:10});await page.mouse.up()}
 await page.evaluate(()=>{routeAudit.render();routeAudit.setTool('cable')});
 await page.locator('[data-port="pa"]').click();await page.locator('[data-port="pb"]').click();
 const created=await page.evaluate(()=>routeAudit.doc.cables[0]);assert.equal(created.cableGeometryVersion,1);assert.deepEqual(created.a,{dev:'a',port:'pa'});assert.deepEqual(created.b,{dev:'b',port:'pb'});assert.equal(created.routeMode,undefined);assert.deepEqual(created.waypoints,[]);assert.deepEqual(await page.evaluate(()=>routeAudit.points()[0]),[{x:300,y:240},{x:580,y:420}]);
 // Legacy route modes migrate into explicit editable polyline geometry.
 const source={x:300,y:240},targetPort={x:580,y:420};
 const corners=[{x:440,y:240},{x:440,y:420}];
 for(const [mode,input,expected,reserve] of [
  ['direct',[],[],false],
  ['broken',[{x:440,y:330}],[{x:440,y:330}],false],
  ['orthogonal',corners,corners,false],
  // The legacy horizontal source adds the first corner before the diagonal anchor.
  ['orthogonal',[{x:440,y:420}],corners,true]
 ]){
  const legacy=structuredClone(scenario);
  // A visible, named cable is required for the independent label rotation handle.
  legacy.cables=[{id:'c',name:'Bus A',showLabel:true,a:{dev:'a',port:'pa'},b:{dev:'b',port:'pb'},
   type:'rs485_power',routeMode:mode,autoRouting:false,offset:0,reserve,waypoints:input}];
  await page.evaluate(d=>{routeAudit.reset(d);routeAudit.render()},legacy);
  const c=await page.evaluate(()=>routeAudit.doc.cables[0]);
  assert.equal(c.cableGeometryVersion,1);
  for(const key of ['routeMode','autoRouting','offset','reserve'])assert.equal(Object.hasOwn(c,key),false,key);
  if(reserve)assert.equal(c.lineStyle,'dashed');
  assert.equal(c.id,'c');assert.equal(c.type,'rs485');
  assert.deepEqual(c.a,legacy.cables[0].a);assert.deepEqual(c.b,legacy.cables[0].b);
  assert.deepEqual(c.waypoints,expected,mode+' frozen bends');
  assert.deepEqual(await page.evaluate(()=>routeAudit.points()[0]),[source,...expected,targetPort]);
  await page.evaluate(()=>routeAudit.render());
  assert.deepEqual(await page.evaluate(()=>routeAudit.doc.cables[0]),c,'migration is idempotent');
 }
 await page.evaluate(()=>routeAudit.selected={kind:'cable',id:'c'});
 assert.equal(await page.locator('#deskProperties [data-desk-prop="routeMode"]').count(),0);
 const originalBends=await page.evaluate(()=>structuredClone(routeAudit.doc.cables[0].waypoints));
 const identity=await page.evaluate(()=>{const c=routeAudit.doc.cables[0];return JSON.stringify({id:c.id,a:c.a,b:c.b,type:c.type})});
 const bend=await page.evaluate(()=>routeAudit.doc.cables[0].waypoints[0]);
 await drag(bend,{x:bend.x,y:bend.y+60});
 assert.ok(await page.evaluate(b=>routeAudit.doc.cables[0].waypoints.some(p=>Math.hypot(p.x-b.x,p.y-b.y-60)<2),bend));
 assert.equal(await page.evaluate(()=>{const c=routeAudit.doc.cables[0];return JSON.stringify({id:c.id,a:c.a,b:c.b,type:c.type})}),identity);
 const edited=await page.evaluate(()=>routeAudit.doc.cables[0]);
 await page.evaluate(()=>routeAudit.performUndo());assert.deepEqual(await page.evaluate(()=>routeAudit.doc.cables[0].waypoints),originalBends);await page.evaluate(()=>routeAudit.performRedo());assert.ok(await page.evaluate(b=>routeAudit.doc.cables[0].waypoints.some(p=>Math.hypot(p.x-b.x,p.y-b.y-60)<2),bend));
 assert.deepEqual(await page.evaluate(()=>routeAudit.doc.cables[0]),edited,'redo restores the whole cable');
 // Rotate a device by an arbitrary angle using its visible handle.
 await page.evaluate(()=>routeAudit.selected={kind:'device',id:'a'});
 let handle=page.locator('[data-rotate-kind="device"] circle');let anchor=await handle.evaluate(n=>({x:Number(n.getAttribute('cx')),y:Number(n.getAttribute('cy'))}));
 const center={x:240,y:240},angle=37*Math.PI/180,dx=anchor.x-center.x,dy=anchor.y-center.y,target={x:center.x+dx*Math.cos(angle)-dy*Math.sin(angle),y:center.y+dx*Math.sin(angle)+dy*Math.cos(angle)};
 await drag(anchor,target);assert.ok(Math.abs((await page.evaluate(()=>routeAudit.doc.devices[0].rotation))-37)<.1);
 const rotated=await page.evaluate(()=>routeAudit.points()[0]);
 assert.ok(Math.hypot(rotated[0].x-center.x-60*Math.cos(angle),rotated[0].y-center.y-60*Math.sin(angle))<1e-6);
 assert.deepEqual(rotated.slice(1),[...edited.waypoints,targetPort]);
 await page.keyboard.press('Control+z');assert.equal(await page.evaluate(()=>Number(routeAudit.doc.devices[0].rotation)||0),0);await page.keyboard.press('Control+Shift+z');assert.ok(Math.abs((await page.evaluate(()=>routeAudit.doc.devices[0].rotation))-37)<.1);
 await page.evaluate(()=>routeAudit.selected={kind:'device',id:'a'});
 handle=page.locator('[data-rotate-kind="device"] circle');anchor=await handle.evaluate(n=>({x:Number(n.getAttribute('cx')),y:Number(n.getAttribute('cy'))}));
 const snapAngle=13*Math.PI/180,sdx=anchor.x-center.x,sdy=anchor.y-center.y;
 await page.keyboard.down('Shift');await drag(anchor,{x:center.x+sdx*Math.cos(snapAngle)-sdy*Math.sin(snapAngle),y:center.y+sdx*Math.sin(snapAngle)+sdy*Math.cos(snapAngle)});await page.keyboard.up('Shift');
 assert.equal(await page.evaluate(()=>routeAudit.doc.devices[0].rotation),45);await page.keyboard.press('Control+z');
 await page.evaluate(()=>{routeAudit.doc.devices[0].locked=true;routeAudit.render()});assert.equal(await page.locator('[data-rotate-kind="device"]').count(),0);
 await page.evaluate(()=>{routeAudit.doc.devices[0].locked=false;routeAudit.render()});
 // Cable text rotates separately and dragging the rotated text remains in world coordinates.
 await page.evaluate(()=>routeAudit.selected={kind:'cable',id:routeAudit.doc.cables[0].id});
 assert.equal(await page.locator('[data-cable-label="c"]').textContent(),'Bus A');
 assert.deepEqual(await page.evaluate(()=>routeAudit.points()[0]),rotated);
 const geometry=JSON.stringify(await page.evaluate(()=>routeAudit.points()[0]));handle=page.locator('[data-rotate-kind="label"] circle');anchor=await handle.evaluate(n=>({x:Number(n.getAttribute('cx')),y:Number(n.getAttribute('cy'))}));
 const label=page.locator('[data-cable-label]'),pivot=await label.evaluate(n=>({x:Number(n.getAttribute('x')),y:Number(n.getAttribute('y'))}));
 const a=-52*Math.PI/180,lx=anchor.x-pivot.x,ly=anchor.y-pivot.y;
 await drag(anchor,{x:pivot.x+lx*Math.cos(a)-ly*Math.sin(a),y:pivot.y+lx*Math.sin(a)+ly*Math.cos(a)});
 assert.ok(Math.abs((await page.evaluate(()=>routeAudit.doc.cables[0].labelRotation))-308)<.1);assert.equal(JSON.stringify(await page.evaluate(()=>routeAudit.points()[0])),geometry);assert.ok(Math.abs(Number((await label.getAttribute('transform')).match(/rotate\(([^ ]+)/)[1])-308)<.1);
 // Drag from the transformed text interior, away from the baseline.
 const pos=await label.evaluate(n=>{
  const box=n.getBBox(),p=new DOMPoint(box.x+box.width/2,box.y+box.height/2);
  const q=p.matrixTransform(n.getScreenCTM()).matrixTransform(document.getElementById('canvas').getScreenCTM().inverse());
  return {x:q.x,y:q.y};
 });
 await drag(pos,{x:pos.x+30,y:pos.y-20});{const off=await page.evaluate(()=>routeAudit.doc.cables[0].labelOffset);assert.ok(Math.abs(off.x-30)<.1&&Math.abs(off.y+20)<.1)};assert.equal(JSON.stringify(await page.evaluate(()=>routeAudit.points()[0])),geometry);
 const dxf=await page.evaluate(()=>routeAudit.buildDXF());
 const lines=dxf.trimEnd().split(/\r?\n/),texts=[];
 let entity=null;
 for(let i=0;i<lines.length;i+=2){
  const key=lines[i].trim(),value=lines[i+1];
  if(key==='0'){
   entity=value==='TEXT'?{}:null;
   if(entity)texts.push(entity);
  }else if(entity)entity[key]=value;
 }
 assert.ok(texts.some(t=>t[1]==='Bus A'&&Number(t[50])===-308),'DXF retains the cable text angle');
 function state(stored=false){
  const doc=stored?JSON.parse(localStorage.getItem('rd_last')):routeAudit.doc;
  return {rotation:doc.devices.find(d=>d.id==='a').rotation,cable:doc.cables.find(c=>c.id==='c')};
 }
 const saved=await page.evaluate(state);
 assert.deepEqual(saved.cable,{...edited,labelRotation:308,labelOffset:saved.cable.labelOffset});
 await page.evaluate(()=>routeAudit.applyRoomImport(routeAudit.prepareRoomImport({doc:JSON.parse(JSON.stringify(routeAudit.doc))})));
 assert.deepEqual(await page.evaluate(state),saved);
 const exported=await page.evaluate(()=>routeAudit.captureExport());
 assert.ok(!exported.includes('↻'));
 assert.ok(/<text\b[^>]*transform="rotate\(308 [^"]+\)"[^>]*>Bus A<\/text>/.test(exported));
 const printArea=await page.evaluate(()=>routeAudit.drawingPrintBounds());assert.ok(printArea.w>0&&printArea.h>0);
 assert.deepEqual(await page.evaluate(state,true),saved,'import committed the cable to rd_last');
 await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.routeAudit);
 assert.deepEqual(await page.evaluate(state),saved);
 assert.deepEqual(await page.evaluate(()=>routeAudit.points()[0]),rotated);
 if(await page.locator('#sheet.show').count())await page.locator('#closeSheet').click();
 await page.evaluate(()=>routeAudit.selected={kind:'cable',id:routeAudit.doc.cables[0].id});
 await page.screenshot({path:'work/rotation-controls.png'});
 assert.deepEqual(errors,[]);console.log('PASS: legacy direct/free/orthogonal geometry migration, free bend editing, reserve-to-dashed migration, arbitrary device and independent cable-text drag rotation, rotated text dragging, Undo/Redo, DXF and import persistence.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
