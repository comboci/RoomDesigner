'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const controllerIds=[
 'rd413-sos','rd413-curtain','rd413-bsp12tl','rd413-bsp9tl',
 'rd413-tmp7sec-4l','rd413-tmp7sec-3r','rd413-doorbell-fi-bp',
 'rd413-8r-at-socket','rd413-al-four-socket','rd447-al-nine-socket'
];

function instrumentedHtml(){
 let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"));
 assert.ok(script,'editor bootstrap must be present');
 const at=script[1].lastIndexOf('})();');assert.ok(at>0);
 const expose='window.newPanelPortAudit={get doc(){return doc},get catalog(){return catalog},get history(){return history},render,addDevice,portInfo,cableDisplayPoints,devicePortDefinitions,portsForDisplay,validateRoomDocument,prepareRoomImport,buildPortableRoomEnvelope,buildDXF,drawingPrintBounds,performUndo,performRedo,copyDrawing,pasteDrawing,selectAllCanvas,setTool,printMenu,select(id){selection={kind:"device",id};multiSelection=null;render()},fit(){view={x:100,y:80,w:1200,h:1000};render()}};';
 return html.replace(script[1],script[1].slice(0,at)+expose+script[1].slice(at));
}
function parseDxfCableLines(text){
 const lines=text.trimEnd().split(/\r?\n/),entities=[];let current=null;
 assert.equal(lines.length%2,0,'DXF must retain complete group-code pairs');
 for(let i=0;i<lines.length;i+=2){
  if(lines[i].trim()==='0'){if(current)entities.push(current);current={type:lines[i+1].trim(),values:{}}}
  else if(current)current.values[lines[i].trim()]=lines[i+1];
 }
 if(current)entities.push(current);
 return entities.filter(e=>e.type==='LINE'&&(e.values['8']||'').includes('_CABLE_')).map(e=>({
  layer:e.values['8'].toLowerCase(),
  a:{x:+e.values['10'],y:-Number(e.values['20'])},
  b:{x:+e.values['11'],y:-Number(e.values['21'])}
 }));
}

(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1700,height:1200}}),errors=[];
  page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  const html=instrumentedHtml();
  await page.route('https://roomdesigner.test/**',route=>{
   const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);
   if(!relative)return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
   const file=path.resolve(root,relative);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:''});
   const type={'.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.mjs':'application/javascript','.wasm':'application/wasm'}[path.extname(file)]||'application/octet-stream';
   return route.fulfill({contentType:type,body:fs.readFileSync(file)});
  });
  await page.addInitScript(()=>{
   if(!localStorage.getItem('rd_active_user')){
    localStorage.setItem('rd_active_user','PanelPortsRegression');
    localStorage.setItem('rd_users','["PanelPortsRegression"]');
    localStorage.setItem('rd_storage_reset_physical_v1','done');
    localStorage.setItem('rd_equipment_release','lighting-equipment-1');
    localStorage.setItem('rd_connection_model','physical-connections-1');
   }
  });
  await page.goto('https://roomdesigner.test/');
  await page.waitForFunction(()=>window.__roomStartupReady&&window.newPanelPortAudit);
  const created=await page.evaluate(ids=>{
   const a=newPanelPortAudit,indexes=a.catalog.map((t,i)=>ids.includes(t.catalogId)?i:-1).filter(i=>i>=0);
   for(const [i,index]of indexes.entries()){
    a.addDevice(index);const d=a.doc.devices.at(-1);
    d.x=240+(i%4)*220;d.y=210+Math.floor(i/4)*270;
   }
   a.addDevice(a.catalog.findIndex(t=>t.catalogId==='power-terminal'));
   const sink=a.doc.devices.at(-1);sink.x=1160;sink.y=540;
   sink.displayMode='code';sink.w=100;sink.h=120;
   a.fit();
   return {products:a.doc.devices.slice(0,-1).map(d=>({id:d.id,catalogId:d.catalogId,variant:d.paletteVariantId})),sink:sink.id};
  },controllerIds);
  assert.equal(created.products.length,11);
  const inspector=page.locator('#deskProperties');
  for(const entry of [...created.products,{id:created.sink}]){
   await page.evaluate(id=>newPanelPortAudit.select(id),entry.id);
   await inspector.locator('[data-inspector-tab="ports"]').click();
   const visibility=inspector.locator('[data-desk-prop="portsVisible"]');
   assert.equal(await visibility.isChecked(),false,'new products retain hidden ports until enabled');
   await visibility.check();
   const state=await page.evaluate(id=>{
    const a=newPanelPortAudit,d=a.doc.devices.find(d=>d.id===id);
    return {expected:a.devicePortDefinitions(d).length,actual:d.ports.length,ports:d.ports};
   },entry.id);
   assert.equal(state.actual,state.expected);
   assert.equal(await page.locator('[data-kind="device"][data-id="'+entry.id+'"] [data-port]').count(),state.expected);
   if(entry.catalogId)assert.equal(state.ports.filter(p=>p.type==='rs485').length,1,entry.variant);
  }
  const connectionPlan=await page.evaluate(({products,sink})=>{
   const a=newPanelPortAudit,target=a.doc.devices.find(d=>d.id===sink);
   return products.flatMap(({id})=>a.doc.devices.find(d=>d.id===id).ports.map(p=>({
    source:id,sourcePort:p.id,type:p.type,
    destination:sink,destinationPort:target.ports.find(q=>q.type===p.type).id
   })));
  },created);
  assert.equal(connectionPlan.length,14,'eleven controllers include three separate socket power ports');
  async function clickPort(deviceId,portId){
   const box=await page.locator('[data-kind="device"][data-id="'+deviceId+'"] [data-port="'+portId+'"]').boundingBox();
   assert.ok(box,'visible port must have a real browser hit area');
   await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  }
  for(const [i,wire]of connectionPlan.entries()){
   await page.evaluate(()=>newPanelPortAudit.setTool('cable'));
   await clickPort(wire.source,wire.sourcePort);
   await clickPort(wire.destination,wire.destinationPort);
   await page.waitForFunction(n=>newPanelPortAudit.doc.cables.length===n,i+1);
   const cable=await page.evaluate(()=>newPanelPortAudit.doc.cables.at(-1));
   assert.deepEqual(cable.a,{dev:wire.source,port:wire.sourcePort});
   assert.deepEqual(cable.b,{dev:wire.destination,port:wire.destinationPort});
   assert.equal(cable.type,wire.type);
  }
  await page.evaluate(()=>newPanelPortAudit.setTool('select'));
  const connected=await page.evaluate(()=>newPanelPortAudit.doc.cables.map(c=>({id:c.id,a:c.a,b:c.b,type:c.type})));
  const subject=created.products.find(d=>d.catalogId==='rd413-8r-at-socket').id;
  await page.evaluate(id=>newPanelPortAudit.select(id),subject);
  await inspector.locator('[data-inspector-tab="ports"]').click();
  await inspector.locator('[data-desk-prop="portSide"][data-port-side-for="bus"][value="left"]').check();
  await inspector.locator('[data-inspector-tab="general"]').click();
  for(const [property,value]of [['x','330'],['y','290'],['w','130'],['h','100']]){
   const input=inspector.locator('[data-desk-prop="'+property+'"]');await input.fill(value);await input.press('Tab');
  }
  const beforeRotation=await page.evaluate(id=>Number(newPanelPortAudit.doc.devices.find(d=>d.id===id).rotation)||0,subject);
  await inspector.locator('[data-property-rotate="90"]').click();
  const afterRotation=await page.evaluate(id=>newPanelPortAudit.doc.devices.find(d=>d.id===id).rotation,subject);
  assert.equal(afterRotation,(beforeRotation+90)%360);
  await page.evaluate(()=>newPanelPortAudit.performUndo());
  assert.equal(await page.evaluate(id=>Number(newPanelPortAudit.doc.devices.find(d=>d.id===id).rotation)||0,subject),beforeRotation);
  await page.evaluate(()=>newPanelPortAudit.performRedo());
  assert.equal(await page.evaluate(id=>newPanelPortAudit.doc.devices.find(d=>d.id===id).rotation,subject),afterRotation);
  await page.evaluate(id=>newPanelPortAudit.select(id),subject);
  await inspector.locator('[data-property-flip="x"]').click();
  await inspector.locator('[data-property-flip="y"]').click();
  const geometry=await page.evaluate(id=>{
   const a=newPanelPortAudit,d=a.doc.devices.find(d=>d.id===id),canvas=document.getElementById('canvas');
   const originalIds=d.ports.map(p=>p.id);let cases=0,maxError=0,worst=null;
   const record=(error,details)=>{if(error>maxError){maxError=error;worst=details}};
   for(const size of [[80,50],[150,95]])for(const rotation of [0,37,90,180,270])for(const flipX of [false,true])for(const flipY of [false,true]){
    Object.assign(d,{w:size[0],h:size[1],rotation,flipX,flipY,x:440+size[0]/3,y:390+size[1]/4});a.render();
    for(const p of d.ports){
     const world=a.portInfo(d,p.id),node=[...document.querySelectorAll('[data-kind="device"][data-id="'+id+'"] [data-port]')].find(n=>n.dataset.port===p.id);
     const x=+node.getAttribute('x')+Number(node.getAttribute('width'))/2,y=+node.getAttribute('y')+Number(node.getAttribute('height'))/2;
     const matrix=canvas.getCTM().inverse().multiply(node.getCTM());
     const actual={x:matrix.a*x+matrix.c*y+matrix.e,y:matrix.b*x+matrix.d*y+matrix.f};
     record(Math.hypot(actual.x-world.x,actual.y-world.y),{phase:'port',rotation,flipX,flipY,world,actual});cases++;
    }
    for(const c of a.doc.cables.filter(c=>c.a.dev===id)){
     const source=a.portInfo(d,c.a.port),sink=a.portInfo(a.doc.devices.find(d=>d.id===c.b.dev),c.b.port);
     const path=document.querySelector('[data-kind="cable"][data-id="'+c.id+'"] path:not([opacity])').getAttribute('d');
     const points=[...path.matchAll(/[ML]\s*([-+\d.e]+)[ ,]+([-+\d.e]+)/gi)].map(m=>({x:+m[1],y:+m[2]}));
     record(Math.hypot(points[0].x-source.x,points[0].y-source.y),{phase:'cable-start',rotation,flipX,flipY,source,actual:points[0]});
     record(Math.hypot(points.at(-1).x-sink.x,points.at(-1).y-sink.y),{phase:'cable-end',rotation,flipX,flipY,sink,actual:points.at(-1)});
    }
   }
   return {cases,maxError,worst,originalIds,finalIds:d.ports.map(p=>p.id),cables:a.doc.cables.map(c=>({id:c.id,a:c.a,b:c.b,type:c.type}))};
  },subject);
  // Chromium's native SVG matrices round fractional translations internally.
  // A 0.0001 drawing-unit tolerance stays far below a visible pixel.
  assert.equal(geometry.cases,80);assert.ok(geometry.maxError<1e-4,'rendered handles and cable endpoints must coincide after every transform: '+JSON.stringify(geometry.worst));
  assert.deepEqual(geometry.finalIds,geometry.originalIds);assert.deepEqual(geometry.cables,connected);

  await page.evaluate(()=>{const a=newPanelPortAudit;a.selectAllCanvas();a.copyDrawing();a.pasteDrawing();a.validateRoomDocument(a.doc)});
  const pasted=await page.evaluate(()=>JSON.parse(JSON.stringify(newPanelPortAudit.doc)));
  assert.equal(pasted.devices.length,24);assert.equal(pasted.cables.length,28);
  assert.deepEqual(pasted.cables.slice(0,14).map(c=>({id:c.id,a:c.a,b:c.b,type:c.type})),connected);
  const copiedIds=new Set(pasted.devices.slice(12).map(d=>d.id));
  for(const cable of pasted.cables.slice(14))for(const end of [cable.a,cable.b]){
   assert.ok(copiedIds.has(end.dev),'copied cable must belong to copied devices');
   assert.ok(pasted.devices.find(d=>d.id===end.dev).ports.some(p=>p.id===end.port));
  }
  assert.equal(new Set(pasted.devices.map(d=>d.id)).size,24);
  for(let i=0;i<12;i++){
   assert.equal(pasted.devices[i].ports.length,pasted.devices[i+12].ports.length);
   assert.deepEqual(pasted.devices[i].ports.map(p=>p.catalogPortId),pasted.devices[i+12].ports.map(p=>p.catalogPortId));
   assert.ok(pasted.devices[i+12].ports.every(p=>!pasted.devices[i].ports.some(q=>q.id===p.id)));
  }
  await page.evaluate(()=>newPanelPortAudit.performUndo());
  assert.equal(await page.evaluate(()=>newPanelPortAudit.doc.cables.length),14);
  await page.evaluate(()=>newPanelPortAudit.performRedo());
  const topology=d=>({devices:d.devices.map(v=>({id:v.id,ports:v.ports})),cables:d.cables.map(c=>({id:c.id,a:c.a,b:c.b,type:c.type}))});
  assert.deepEqual(topology(await page.evaluate(()=>newPanelPortAudit.doc)),topology(pasted));
  await page.waitForFunction(()=>{const d=JSON.parse(localStorage.getItem('rd_last')||'null');return d?.devices.length===24&&d.cables.length===28});
  await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.newPanelPortAudit);
  const reopened=await page.evaluate(()=>{newPanelPortAudit.validateRoomDocument(newPanelPortAudit.doc);return newPanelPortAudit.doc});
  assert.deepEqual(topology(reopened),topology(pasted));
  const portable=await page.evaluate(()=>{const a=newPanelPortAudit;return a.prepareRoomImport(JSON.parse(JSON.stringify(a.buildPortableRoomEnvelope()))).doc});
  assert.deepEqual(topology(portable),topology(pasted));

  const exportResult=await page.evaluate(()=>{
   const a=newPanelPortAudit;return {dxf:a.buildDXF(),endpoints:a.doc.cables.map(c=>({type:c.type,a:a.portInfo(a.doc.devices.find(d=>d.id===c.a.dev),c.a.port),b:a.portInfo(a.doc.devices.find(d=>d.id===c.b.dev),c.b.port)}))};
  });
  const dxfLines=parseDxfCableLines(exportResult.dxf);
  assert.ok(dxfLines.length>=28);
  for(const cable of exportResult.endpoints)for(const endpoint of [cable.a,cable.b])
   assert.ok(dxfLines.some(l=>l.layer.includes('_cable_'+cable.type)&&(Math.hypot(l.a.x-endpoint.x,l.a.y-endpoint.y)<1e-6||Math.hypot(l.b.x-endpoint.x,l.b.y-endpoint.y)<1e-6)),'DXF cable endpoint must match its transformed canvas port');

  await page.evaluate(()=>{
   window.__panelPdf=null;window.__panelPdfSvg=[];
   const create=URL.createObjectURL.bind(URL);
   URL.createObjectURL=blob=>{if(blob?.type?.startsWith('image/svg+xml'))window.__panelPdfSvg.push(blob.text());return create(blob)};
   // Capture the real generated PDF bytes at the browser's save boundary.
   window.showSaveFilePicker=async()=>({createWritable:async()=>({async write(blob){window.__panelPdf={type:blob.type,bytes:Array.from(new Uint8Array(await blob.arrayBuffer()))}},async close(){}})});
   newPanelPortAudit.printMenu();
  });
  await page.locator('#pdfArea').selectOption('all');
  await page.locator('#pdfOrientation').selectOption('landscape');
  await page.locator('[data-act="savePdf"]').click();
  await page.waitForFunction(()=>window.__panelPdf?.bytes.length>1000);
  const pdf=await page.evaluate(async()=>{
   const source=(await Promise.all(window.__panelPdfSvg)).at(-1),parsed=new DOMParser().parseFromString(source,'image/svg+xml');
   const current=[...document.querySelectorAll('#drawing [data-kind="cable"]')].map(n=>n.querySelector('path:not([opacity])')?.getAttribute('d'));
   const exported=[...parsed.querySelectorAll('[data-kind="cable"]')].map(n=>n.querySelector('path:not([opacity])')?.getAttribute('d'));
   return {...window.__panelPdf,current,exported,handles:parsed.querySelectorAll('[data-editor-handle]').length,ports:parsed.querySelectorAll('[data-port]').length};
  });
  const bytes=Buffer.from(pdf.bytes);
  assert.equal(pdf.type,'application/pdf');assert.ok(bytes.subarray(0,8).toString('ascii').startsWith('%PDF-1.4'));
  assert.ok(bytes.subarray(-32).toString('ascii').includes('%%EOF'));assert.ok(bytes.includes(Buffer.from('/Subtype /Image')));
  assert.equal(pdf.exported.length,28);assert.deepEqual(pdf.exported,pdf.current);
  assert.equal(pdf.handles,0);assert.equal(pdf.ports,42,'PDF source contains all visible original and copied port markers');
  assert.deepEqual(errors,[]);
  console.log('PASS: 10 controller families / 11 variants, 14 real compatible port-click connections, 80 transformed DOM-port checks, stable cable endpoints, Undo/Redo, copied graph identities, local reload, portable NRD, DXF endpoint parsing and real PDF generation. CorelDRAW acceptance remains external.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
