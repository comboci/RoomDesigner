'use strict';
// Real editor interactions, downloads and independent geometry/color oracles.
// A parser or browser pass is not native CorelDRAW acceptance.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=process.env.TEST_ARTIFACT_DIR||path.join(root,'work','socket-combination-ports');
const area={x:0,y:0,w:1040,h:680};
const roles=[
 {id:'socket-power-1',name:'برق پریز 1',type:'power',side:'left',color:'#DC2626'},
 {id:'socket-power-2',name:'برق پریز 2',type:'power',side:'bottom',color:'#DC2626'},
 {id:'socket-network',name:'شبکه',type:'ethernet',side:'top',color:'#2563EB'},
 {id:'socket-telephone',name:'تلفن',type:'telephone',side:'right',color:'#9333EA'}
];
const fixtures=[
 {x:240,y:200,w:240,h:80,rotation:30,flipX:true,flipY:false},
 {x:760,y:440,w:200,h:90,rotation:270,flipX:false,flipY:true}
];
// Fixed world-coordinate oracle: one port per side, reflection before rotation.
const expectedPorts=[
 [{x:240+60*Math.sqrt(3),y:260},{x:220,y:200+20*Math.sqrt(3)},{x:260,y:200-20*Math.sqrt(3)},{x:240-60*Math.sqrt(3),y:140}],
 [{x:760,y:540},{x:715,y:440},{x:805,y:440},{x:760,y:340}]
];
const routes={
 'socket-power-1':[expectedPorts[0][0],{x:440,y:260},{x:440,y:610},{x:880,y:610},{x:880,y:540},expectedPorts[1][0]],
 'socket-power-2':[expectedPorts[0][1],{x:180,y:310},{x:180,y:570},{x:650,y:570},{x:650,y:440},expectedPorts[1][1]],
 'socket-network':[expectedPorts[0][2],{x:300,y:100},{x:920,y:100},{x:920,y:440},expectedPorts[1][2]],
 'socket-telephone':[expectedPorts[0][3],{x:80,y:140},{x:80,y:50},{x:980,y:50},{x:980,y:280},{x:760,y:280},expectedPorts[1][3]]
};
const close=(a,b,label,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,label+': '+a+' != '+b);
function closePoint(a,b,label,tolerance){close(a.x,b.x,label+' x',tolerance);close(a.y,b.y,label+' y',tolerance)}
function samePoint(a,b){return Math.hypot(a.x-b.x,a.y-b.y)<1e-6}
function sameLine(a,b){return samePoint(a.a,b.a)&&samePoint(a.b,b.b)||samePoint(a.a,b.b)&&samePoint(a.b,b.a)}
function linePairs(points){return points.slice(1).map((b,i)=>({a:points[i],b}))}
function markerLines(center,fixture){
 const angle=fixture.rotation*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
 const points=[[-4,-4],[4,-4],[4,4],[-4,4]].map(([x,y])=>{
  if(fixture.flipX)x=-x;if(fixture.flipY)y=-y;
  return {x:center.x+x*cos-y*sin,y:center.y+x*sin+y*cos};
 });
 return linePairs([...points,points[0]]);
}
function exactLines(actual,expected,label){
 assert.equal(actual.length,expected.length,label+' count');const remaining=[...actual];
 for(const line of expected){const i=remaining.findIndex(other=>sameLine(other,line));assert.ok(i>=0,label+' missing '+JSON.stringify(line));remaining.splice(i,1)}
}
function parseDownloadedDxf(raw){
 const lines=raw.trimEnd().split(/\r?\n/);assert.equal(lines.length%2,0,'complete DXF group-code pairs');
 const records=[];let record=null;
 for(let i=0;i<lines.length;i+=2){
  const code=Number(lines[i].trim()),value=lines[i+1];assert.ok(Number.isInteger(code),'DXF group code');
  if(code===0){record={type:value,fields:{}};records.push(record)}else if(record)record.fields[code]=value;
 }
 const blocks=new Map(),layers=new Map(),inserts=[],entities=[];let section=null,block=null;
 for(const r of records){
  if(r.type==='SECTION')section=r.fields[2];else if(r.type==='ENDSEC')section=null;
  else if(section==='TABLES'&&r.type==='LAYER')layers.set(r.fields[2],Number(r.fields[62]));
  else if(section==='BLOCKS'&&r.type==='BLOCK'){block=r.fields[2];blocks.set(block,[])}
  else if(section==='BLOCKS'&&r.type==='ENDBLK')block=null;
  else if(section==='BLOCKS'&&block)blocks.get(block).push(r);
  else if(section==='ENTITIES'){if(r.type==='INSERT')inserts.push(r);else entities.push(r)}
 }
 const toLine=(r,insert)=>{
  const f=r.fields,t=insert?.fields||{},angle=Number(t[50]||0)*Math.PI/180;
  const point=(x,y)=>{x*=Number(t[41]||1);y*=Number(t[42]||1);return {x:Number(t[10]||0)+x*Math.cos(angle)-y*Math.sin(angle),y:-(Number(t[20]||0)+x*Math.sin(angle)+y*Math.cos(angle))}};
  return {a:point(Number(f[10]),Number(f[20])),b:point(Number(f[11]),Number(f[21])),layer:f[8]};
 };
 const segments=entities.filter(r=>r.type==='LINE').map(r=>toLine(r));
 for(const insert of inserts){assert.ok(blocks.has(insert.fields[2]),'INSERT has a block');for(const r of blocks.get(insert.fields[2]))if(r.type==='LINE')segments.push(toLine(r,insert))}
 return {blocks,inserts,layers,segments};
}
function embeddedPdfJpeg(bytes){
 assert.equal(bytes.subarray(0,8).toString('ascii'),'%PDF-1.4');const latin=bytes.toString('latin1');
 assert.match(latin,/\/Count 1\b/);assert.match(latin,/\/MediaBox \[0 0 841\.89 595\.28\]/);
 const m=/\/Subtype \/Image \/Width (\d+) \/Height (\d+)[^\n]*\/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/.exec(latin);
 assert.ok(m,'PDF image object');const start=m.index+m[0].length,image=bytes.subarray(start,start+Number(m[3]));
 assert.equal(image.readUInt16BE(0),0xffd8);assert.equal(image.readUInt16BE(image.length-2),0xffd9);
 return {width:Number(m[1]),height:Number(m[2]),image};
}
function topology(d){return {connectionModel:d.connectionModel,devices:d.devices.map(v=>({id:v.id,x:v.x,y:v.y,w:v.w,h:v.h,rotation:v.rotation,flipX:v.flipX,flipY:v.flipY,portsVisible:v.portsVisible,ports:v.ports})),cables:d.cables.map(c=>({id:c.id,a:c.a,b:c.b,type:c.type,name:c.name,waypoints:c.waypoints}))}}
function instrumentedHtml(){
 let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))?.[1];assert.ok(main);
 const at=main.lastIndexOf('})();');assert.ok(at>0);
 const expose=`window.socketPortAudit={get doc(){return doc},get catalog(){return catalog},get types(){return types},addDevice,render,portInfo,devicePortDefinitions,validateRoomDocument,prepareRoomImport,buildPortableRoomEnvelope,printMenu,downloadDXF,menu,typesMenu,close,setTool,checkpoint,scheduleSave,performUndo,performRedo,copyDrawing,pasteDrawing,selectAllCanvas,select(id){selection={kind:'device',id};multiSelection=null;render()},setView(area){view={...area};selection=null;multiSelection=null;render()}};`;
 return html.replace(main,main.slice(0,at)+expose+main.slice(at));
}
const server=http.createServer((req,res)=>{
 try{
  const relative=new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html',target=path.resolve(root,decodeURIComponent(relative));
  if(!target.startsWith(root+path.sep))throw Error('outside fixture root');
  const type=relative.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(relative)?'application/javascript':relative.endsWith('.json')?'application/json':relative.endsWith('.css')?'text/css':relative.endsWith('.svg')?'image/svg+xml':'application/octet-stream';
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'}).end(relative==='index.html'?instrumentedHtml():fs.readFileSync(target));
 }catch{res.writeHead(404).end()}
});
(async()=>{let browser;
 try{
  fs.mkdirSync(out,{recursive:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});
  const errors=[],dialogs=[];
  async function newEditor(){
   const context=await browser.newContext({viewport:{width:1700,height:1200},acceptDownloads:true});
   await context.addInitScript(()=>{
    window.showSaveFilePicker=undefined;
    if(!localStorage.getItem('socket-test-seeded')){
     for(const [key,value]of Object.entries({rd_active_user:'Synthetic socket audit',rd_users:'["Synthetic socket audit"]',rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'lighting-equipment-1'}))localStorage.setItem(key,value);
     localStorage.setItem('socket-test-seeded','1');
    }
   });
   const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
   page.on('dialog',async dialog=>{dialogs.push({type:dialog.type(),message:dialog.message()});await dialog.dismiss()});
   await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.__roomStartupReady&&window.socketPortAudit);
   return {page,context};
  }
  const {page,context}=await newEditor(),inspector=page.locator('#deskProperties');
  const ids=await page.evaluate(area=>{
   const a=socketPortAudit;a.doc.name='Socket combination - four independent connections';a.doc.canvasColorMode=true;
   const index=a.catalog.findIndex(t=>t.catalogId==='rd413-socket-combination');if(index<0)throw Error('Socket combination missing');
   const ids=[];for(let i=0;i<2;i++){a.addDevice(index);const d=a.doc.devices.at(-1);Object.assign(d,{name:'Socket combination '+(i+1),x:250+i*510,y:220+i*200,w:200,h:80,rotation:0,flipX:false,flipY:false,displayMode:'iconic',showLabel:true});ids.push(d.id)}a.setView(area);return ids;
  },area);
  for(const id of ids){
   await page.evaluate(id=>socketPortAudit.select(id),id);await inspector.locator('[data-inspector-tab="ports"]').click();
   assert.equal(await inspector.locator('[data-desk-prop="portsVisible"]').isChecked(),false,'ports begin hidden');
   assert.equal(await inspector.locator('[data-add-device-port]').count(),0,'catalog combination has fixed roles');
   await inspector.locator('[data-desk-prop="portsVisible"]').check();
   const ports=await page.evaluate(id=>socketPortAudit.doc.devices.find(d=>d.id===id).ports,id);
   assert.deepEqual(ports.map(p=>({id:p.catalogPortId,name:p.name,type:p.type})),roles.map(({id,name,type})=>({id,name,type})));
   for(const role of roles)await inspector.locator('[data-desk-prop="portSide"][data-port-side-for="'+role.id+'"][value="'+role.side+'"]').check();
   for(const port of ports){
    const role=roles.find(r=>r.id===port.catalogPortId),hit=page.locator('[data-id="'+id+'"] [data-port="'+port.id+'"]');
    assert.ok((await hit.getAttribute('aria-label')).includes(role.name));
    assert.equal(await hit.evaluate(n=>n.nextElementSibling.getAttribute('fill')),role.color,'independent port color');
   }
  }
  const placed=await page.evaluate(()=>socketPortAudit.doc.devices.map(d=>({id:d.id,ports:Object.fromEntries(d.ports.map(p=>[p.catalogPortId,p.id]))})));
  const types=await page.evaluate(()=>socketPortAudit.types);
  assert.deepEqual(types.telephone,{name:'Telephone',color:'#9333EA'});assert.deepEqual(types.ethernet,{name:'Ethernet',color:'#2563EB'});
  await page.evaluate(()=>socketPortAudit.typesMenu());assert.match(await page.locator('#sheetContent').innerText(),/Telephone/);await page.evaluate(()=>socketPortAudit.close());
  async function clickPort(deviceId,portId){
   const box=await page.locator('[data-kind="device"][data-id="'+deviceId+'"] [data-port="'+portId+'"]').boundingBox();assert.ok(box,'port has real hit area');
   await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  }
  await page.evaluate(()=>socketPortAudit.setTool('cable'));
  await clickPort(ids[0],placed[0].ports['socket-telephone']);await clickPort(ids[1],placed[1].ports['socket-network']);
  assert.equal(dialogs.length,1);assert.equal(dialogs[0].type,'confirm');assert.match(dialogs[0].message,/ناسازگار/);
  assert.equal(await page.evaluate(()=>socketPortAudit.doc.cables.length),0,'Cancel rejects telephone to Ethernet mismatch');
  await page.evaluate(()=>socketPortAudit.setTool('select'));
  // Telephone is first so any crossing jumps are drawn on the subsequent cables.
  for(const [i,role]of [roles[3],roles[2],roles[0],roles[1]].entries()){
   await page.evaluate(()=>socketPortAudit.setTool('cable'));await clickPort(ids[0],placed[0].ports[role.id]);await clickPort(ids[1],placed[1].ports[role.id]);
   await page.waitForFunction(n=>socketPortAudit.doc.cables.length===n,i+1);
   const cable=await page.evaluate(()=>socketPortAudit.doc.cables.at(-1));
   assert.equal(cable.type,role.type);assert.deepEqual(cable.a,{dev:ids[0],port:placed[0].ports[role.id]});assert.deepEqual(cable.b,{dev:ids[1],port:placed[1].ports[role.id]});
   assert.equal(cable.name,{telephone:'کابل تلفن',ethernet:'کابل Ethernet / CAT6',power:'کابل برق'}[role.type]);
   assert.equal(await page.locator('[data-kind="cable"][data-id="'+cable.id+'"] path:not([opacity])').getAttribute('stroke'),role.color);
  }
  const connected=await page.evaluate(()=>socketPortAudit.doc.cables.map(c=>({id:c.id,a:c.a,b:c.b,type:c.type})));
  await page.evaluate(id=>socketPortAudit.select(id),ids[0]);await inspector.locator('[data-inspector-tab="general"]').click();
  for(const [key,value]of [['x','240'],['y','200'],['w','240'],['h','80']]){const field=inspector.locator('[data-desk-prop="'+key+'"]');await field.fill(value);await field.press('Tab')}
  await inspector.locator('[data-property-rotate="90"]').click();assert.equal(await page.evaluate(()=>socketPortAudit.doc.devices[0].rotation),90);
  await page.locator('#undoBtn').click();assert.equal(await page.evaluate(()=>socketPortAudit.doc.devices[0].rotation),0);
  await page.locator('#redoBtn').click();assert.equal(await page.evaluate(()=>socketPortAudit.doc.devices[0].rotation),90);
  await page.evaluate(id=>socketPortAudit.select(id),ids[0]);await inspector.locator('[data-property-flip="x"]').click();
  assert.equal(await page.evaluate(()=>socketPortAudit.doc.devices[0].flipX),true);
  const scene=await page.evaluate(({fixtures,routes,area})=>{
   const a=socketPortAudit;a.checkpoint();fixtures.forEach((f,i)=>Object.assign(a.doc.devices[i],f));
   for(const c of a.doc.cables){const d=a.doc.devices.find(d=>d.id===c.a.dev),p=d.ports.find(p=>p.id===c.a.port);c.waypoints=routes[p.catalogPortId].slice(1,-1);c.cableGeometryVersion=1;c.width=4;c.strandCount=1;c.showLabel=false;delete c.routeMode;delete c.autoRouting;delete c.color}
   a.setView(area);a.validateRoomDocument(a.doc);a.scheduleSave();return JSON.parse(JSON.stringify(a.doc));
  },{fixtures,routes,area});
  assert.equal(scene.connectionModel,'physical-connections-1');assert.deepEqual(scene.cables.map(c=>({id:c.id,a:c.a,b:c.b,type:c.type})),connected);
  for(let i=0;i<2;i++)assert.deepEqual(Object.fromEntries(scene.devices[i].ports.map(p=>[p.catalogPortId,p.id])),placed[i].ports,'transforms retain original endpoint IDs');
  const browserGeometry=await page.evaluate(()=>{
   const a=socketPortAudit,canvas=document.getElementById('canvas');
   return {ports:a.doc.devices.map(d=>d.ports.map(p=>{
    const n=document.querySelector('[data-kind="device"][data-id="'+d.id+'"] [data-port="'+p.id+'"]'),x=Number(n.getAttribute('x'))+Number(n.getAttribute('width'))/2,y=Number(n.getAttribute('y'))+Number(n.getAttribute('height'))/2,m=canvas.getCTM().inverse().multiply(n.getCTM());
    return {role:p.catalogPortId,computed:a.portInfo(d,p.id),dom:{x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f},color:n.nextElementSibling.getAttribute('fill')};
   })),cables:a.doc.cables.map(c=>{const n=document.querySelector('[data-kind="cable"][data-id="'+c.id+'"] path:not([opacity])'),points=[...n.getAttribute('d').matchAll(/[ML]\s*([-+\d.e]+)[ ,]+([-+\d.e]+)/gi)].map(m=>({x:+m[1],y:+m[2]}));return {role:a.doc.devices.find(d=>d.id===c.a.dev).ports.find(p=>p.id===c.a.port).catalogPortId,a:points[0],b:points.at(-1),color:n.getAttribute('stroke')}})};
  });
  for(let d=0;d<2;d++)for(let p=0;p<4;p++){
   closePoint(browserGeometry.ports[d][p].computed,expectedPorts[d][p],'independent model port '+d+'/'+p);
   closePoint(browserGeometry.ports[d][p].dom,expectedPorts[d][p],'independent SVG port '+d+'/'+p,1e-4);
   assert.equal(browserGeometry.ports[d][p].color,roles[p].color);
  }
  for(const cable of browserGeometry.cables){const i=roles.findIndex(r=>r.id===cable.role);closePoint(cable.a,expectedPorts[0][i],'SVG cable start');closePoint(cable.b,expectedPorts[1][i],'SVG cable end');assert.equal(cable.color,roles[i].color)}
  await page.evaluate(()=>{const a=socketPortAudit;a.selectAllCanvas();a.copyDrawing();a.pasteDrawing();a.validateRoomDocument(a.doc)});
  const pasted=await page.evaluate(()=>JSON.parse(JSON.stringify(socketPortAudit.doc)));assert.equal(pasted.devices.length,4);assert.equal(pasted.cables.length,8);
  assert.deepEqual(topology({...pasted,devices:pasted.devices.slice(0,2),cables:pasted.cables.slice(0,4)}),topology(scene));
  const copiedIds=new Set(pasted.devices.slice(2).map(d=>d.id));
  for(let i=0;i<2;i++){
   assert.deepEqual(pasted.devices[i+2].ports.map(p=>({role:p.catalogPortId,type:p.type,name:p.name})),pasted.devices[i].ports.map(p=>({role:p.catalogPortId,type:p.type,name:p.name})));
   assert.ok(pasted.devices[i+2].ports.every(p=>!pasted.devices[i].ports.some(q=>q.id===p.id)));
  }
  for(const c of pasted.cables.slice(4))for(const end of [c.a,c.b]){assert.ok(copiedIds.has(end.dev));assert.ok(pasted.devices.find(d=>d.id===end.dev).ports.some(p=>p.id===end.port&&p.type===c.type))}
  await page.locator('#undoBtn').click();assert.deepEqual(topology(await page.evaluate(()=>socketPortAudit.doc)),topology(scene));
  await page.locator('#redoBtn').click();assert.deepEqual(topology(await page.evaluate(()=>socketPortAudit.doc)),topology(pasted));
  await page.locator('#undoBtn').click();
  await page.waitForFunction(()=>{const d=JSON.parse(localStorage.getItem('rd_last')||'null');return d?.devices.length===2&&d.cables.length===4});
  await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.socketPortAudit);
  assert.deepEqual(topology(await page.evaluate(()=>socketPortAudit.doc)),topology(scene),'local reload retains transformed ports and all four connections');
  await page.evaluate(area=>socketPortAudit.setView(area),area);
  await page.screenshot({path:path.join(out,'socket-combination-editor.png'),fullPage:true});
  await page.locator('#canvas').screenshot({path:path.join(out,'socket-combination-canvas.png')});
  await page.evaluate(()=>socketPortAudit.menu());
  const [nrdDownload]=await Promise.all([page.waitForEvent('download'),page.locator('[data-act="exportJson"]').click()]);
  const nrdPath=path.join(out,'socket-combination.nrd');await nrdDownload.saveAs(nrdPath);
  const portable=JSON.parse(fs.readFileSync(nrdPath,'utf8'));assert.deepEqual(topology(portable.doc),topology(scene));assert.deepEqual(portable.types.telephone,types.telephone);
  const imported=await newEditor();await imported.page.locator('#fileInput').setInputFiles(nrdPath);
  await imported.page.waitForFunction(id=>socketPortAudit.doc.devices[0]?.id===id,ids[0]);
  assert.deepEqual(topology(await imported.page.evaluate(()=>{socketPortAudit.validateRoomDocument(socketPortAudit.doc);return socketPortAudit.doc})),topology(scene),'actual downloaded NRD opens unchanged');
  await imported.page.reload();await imported.page.waitForFunction(()=>window.__roomStartupReady&&window.socketPortAudit);
  assert.deepEqual(topology(await imported.page.evaluate(()=>socketPortAudit.doc)),topology(scene),'imported NRD also survives reload');await imported.context.close();
  const [dxfDownload]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>socketPortAudit.downloadDXF())]);
  const dxfPath=path.join(out,'socket-combination.dxf');await dxfDownload.saveAs(dxfPath);
  const dxf=parseDownloadedDxf(fs.readFileSync(dxfPath,'utf8'));assert.equal(dxf.blocks.size,2);assert.equal(dxf.inserts.length,2);
  for(const [type,aci]of [['power',1],['ethernet',5],['telephone',6]]){
   assert.equal(dxf.layers.get('RD_main_PORT_'+type.toUpperCase()),aci);assert.equal(dxf.layers.get('RD_main_CABLE_'+type),aci);
   const expected=roles.flatMap((r,i)=>r.type===type?[...markerLines(expectedPorts[0][i],fixtures[0]),...markerLines(expectedPorts[1][i],fixtures[1])]:[]);
   exactLines(dxf.segments.filter(s=>s.layer==='RD_main_PORT_'+type.toUpperCase()),expected,'DXF '+type+' port markers');
  }
  exactLines(dxf.segments.filter(s=>s.layer==='RD_main_CABLE_telephone'),linePairs(routes['socket-telephone']),'DXF telephone cable geometry');
  for(let i=0;i<4;i++)for(const point of [expectedPorts[0][i],expectedPorts[1][i]])assert.ok(dxf.segments.some(s=>s.layer==='RD_main_CABLE_'+roles[i].type&&(samePoint(s.a,point)||samePoint(s.b,point))),'DXF endpoint '+roles[i].id);
  await page.evaluate(()=>socketPortAudit.printMenu());await page.locator('#pdfArea').selectOption('view');await page.locator('#pdfOrientation').selectOption('landscape');
  await page.locator('#pdfFilename').fill('socket-combination.pdf');await page.locator('#pdfDesigner').fill('NSP socket regression');await page.locator('#pdfRevision').fill('SOCKET PORTS');
  const [pdfDownload]=await Promise.all([page.waitForEvent('download'),page.locator('[data-act="savePdf"]').click()]);
  const pdfPath=path.join(out,'socket-combination.pdf');await pdfDownload.saveAs(pdfPath);
  const jpeg=embeddedPdfJpeg(fs.readFileSync(pdfPath));fs.writeFileSync(path.join(out,'socket-combination-pdf-raster.jpg'),jpeg.image);
  const samples=expectedPorts.flatMap((ports,d)=>ports.map((point,i)=>({point,color:roles[i].color,label:'port '+d+'/'+roles[i].id})));
  for(const [i,line]of linePairs(routes['socket-telephone']).entries())for(const t of [.25,.5,.75])samples.push({point:{x:line.a.x+(line.b.x-line.a.x)*t,y:line.a.y+(line.b.y-line.a.y)*t},color:'#9333EA',label:'telephone segment '+i+' t='+t});
  const rasterChecks=await page.evaluate(async({base64,width,height,area,samples})=>{
   const image=new Image();image.src='data:image/jpeg;base64,'+base64;await image.decode();const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
   const available=height-Math.max(100,Math.round(height*.105)),scale=Math.min(width/area.w,available/area.h),ox=(width-area.w*scale)/2,oy=(available-area.h*scale)/2;
   return samples.map(({point,color,label})=>{const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),x=Math.round(ox+(point.x-area.x)*scale),y=Math.round(oy+(point.y-area.y)*scale),pixels=ctx.getImageData(x-2,y-2,5,5).data;let matching=0,minDistance=Infinity;for(let i=0;i<pixels.length;i+=4){const distance=Math.hypot(pixels[i]-rgb[0],pixels[i+1]-rgb[1],pixels[i+2]-rgb[2]);if(distance<65)matching++;minDistance=Math.min(minDistance,distance)}return {label,x,y,matching,minDistance}});
  },{base64:jpeg.image.toString('base64'),width:jpeg.width,height:jpeg.height,area,samples});
  for(const sample of rasterChecks)assert.ok(sample.matching>=3,'PDF independent color/position sample '+JSON.stringify(sample));

  // The new type is also selectable in the configurable electrical-panel UI.
  const configurable=await newEditor(),cp=configurable.page,ci=cp.locator('#deskProperties');
  const panelId=await cp.evaluate(()=>{const a=socketPortAudit;a.addDevice(a.catalog.findIndex(d=>d.catalogId==='electrical-panel'));return a.doc.devices.at(-1).id});
  await ci.locator('[data-inspector-tab="ports"]').click();await ci.locator('[data-new-port="type"]').selectOption('telephone');await ci.locator('[data-new-port="side"]').selectOption('right');await ci.locator('[data-new-port="name"]').fill('Telephone acceptance');await ci.locator('[data-add-device-port]').click();
  assert.equal(await ci.locator('[data-new-port="type"]').inputValue(),'telephone');await ci.locator('[data-desk-prop="portsVisible"]').check();
  const customPort=await cp.evaluate(()=>{socketPortAudit.validateRoomDocument(socketPortAudit.doc);return socketPortAudit.doc.devices.at(-1).ports[0]});assert.equal(customPort.type,'telephone');assert.equal(customPort.name,'Telephone acceptance');
  assert.equal(await cp.locator('[data-port="'+customPort.id+'"]').evaluate(n=>n.nextElementSibling.getAttribute('fill')),'#9333EA');
  await cp.evaluate(()=>socketPortAudit.menu());const [customDownload]=await Promise.all([cp.waitForEvent('download'),cp.locator('[data-act="exportJson"]').click()]);const customPath=path.join(out,'configurable-telephone.nrd');await customDownload.saveAs(customPath);
  const customImport=await newEditor();await customImport.page.locator('#fileInput').setInputFiles(customPath);await customImport.page.waitForFunction(id=>socketPortAudit.doc.devices[0]?.id===id,panelId);
  assert.deepEqual(await customImport.page.evaluate(()=>{socketPortAudit.validateRoomDocument(socketPortAudit.doc);return socketPortAudit.doc.devices[0].ports[0]}),customPort,'configurable telephone opens in a fresh browser context');
  await customImport.page.reload();await customImport.page.waitForFunction(()=>window.__roomStartupReady&&window.socketPortAudit);assert.deepEqual(await customImport.page.evaluate(()=>{socketPortAudit.validateRoomDocument(socketPortAudit.doc);return socketPortAudit.doc.devices[0].ports[0]}),customPort);
  await customImport.context.close();await configurable.context.close();assert.equal(dialogs.length,1,'only deliberate mismatch prompts');assert.deepEqual(errors,[],'no browser errors');
  const evidence={browser:browser.version(),version:await page.title(),connectionModel:scene.connectionModel,portDefinitions:roles,devices:fixtures,expectedPorts,portIds:placed,mismatch:{cancelled:true,...dialogs[0]},connections:connected,browserGeometry,copyUndoRedo:true,localReload:true,downloadedNrdImportAndReload:true,configurableTelephone:{panelId,port:customPort,importAndReload:true},dxf:{blocks:dxf.blocks.size,inserts:dxf.inserts.length,portMarkerEdges:32,telephoneCableSegments:6,telephoneAci:6,totalCableSegments:dxf.segments.filter(s=>s.layer.includes('_CABLE_')).length},pdf:{width:jpeg.width,height:jpeg.height,samples:rasterChecks},pageErrors:errors,corelDraw:'NOT_RUN'};
  fs.writeFileSync(path.join(out,'export-evidence.json'),JSON.stringify(evidence,null,2));await context.close();
  console.log('PASS: two socket combinations; eight UI-enabled ports; four real connections; telephone/Ethernet mismatch Cancel; independent names/colors and transformed endpoints; copy/UndoRedo; local and actual NRD reload; configurable telephone; actual PDF/DXF downloads; 32 port edges, six telephone segments, ACI 6 and '+rasterChecks.length+' PDF samples. CorelDRAW NOT_RUN.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
