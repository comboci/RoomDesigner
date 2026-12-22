'use strict';
// Actual downloads and independent coordinate/raster checks; CorelDRAW acceptance is separate.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..'),out=process.env.TEST_ARTIFACT_DIR||path.join(root,'work','new-panel-ports');
const area={x:0,y:0,w:1000,h:650};
const fixtures=[
 {catalogId:'rd413-8r-at-socket',name:'8R Atlas - bus and socket',x:240,y:190,w:180,h:100,rotation:30,flipX:true,flipY:false,busSide:'right',powerSide:'bottom'},
 {catalogId:'rd447-al-nine-socket',name:'9R Almas - bus and socket',x:760,y:430,w:150,h:120,rotation:270,flipX:false,flipY:true,busSide:'top',powerSide:'left'}
];
// These are a fixed geometric oracle for the chosen rectangle sides, with reflection before rotation.
const expectedPorts=[
 {x:240-45*Math.sqrt(3),y:145},
 {x:215,y:190+25*Math.sqrt(3)},
 {x:820,y:430},
 {x:760,y:505}
];
const secondSocket={x:700,y:430};
const busRoute=[expectedPorts[0],{x:100,y:145},{x:100,y:90},{x:900,y:90},{x:900,y:430},expectedPorts[2]];
const powerRoute=[expectedPorts[1],{x:180,y:300},{x:180,y:570},{x:760,y:570},expectedPorts[3]];
const close=(a,b,message='coordinate')=>assert.ok(Math.abs(a-b)<1e-7,message+': '+a+' != '+b);
function closePoint(a,b,message){close(a.x,b.x,message+' x');close(a.y,b.y,message+' y')}
function samePoint(a,b){return Math.hypot(a.x-b.x,a.y-b.y)<1e-6}
function sameLine(a,b){return samePoint(a.a,b.a)&&samePoint(a.b,b.b)||samePoint(a.a,b.b)&&samePoint(a.b,b.a)}
function linePairs(points){return points.slice(1).map((b,i)=>({a:points[i],b}))}
function markerLines(center,fixture){
 const radians=fixture.rotation*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians);
 const corners=[[-4,-4],[4,-4],[4,4],[-4,4]].map(([x,y])=>{
  if(fixture.flipX)x=-x;if(fixture.flipY)y=-y;
  return {x:center.x+x*cos-y*sin,y:center.y+x*sin+y*cos};
 });
 return linePairs([...corners,corners[0]]);
}
function parseDownloadedDxf(raw){
 const lines=raw.trimEnd().split(/\r?\n/);assert.equal(lines.length%2,0,'complete DXF pairs');
 const records=[];let record=null;
 for(let i=0;i<lines.length;i+=2){
  const code=Number(lines[i].trim()),value=lines[i+1];assert.ok(Number.isInteger(code),'DXF group code');
  if(code===0){record={type:value,fields:{}};records.push(record)}
  else if(record)record.fields[code]=value;
 }
 const blocks=new Map(),inserts=[],entities=[];let section=null,block=null;
 for(const r of records){
  if(r.type==='SECTION')section=r.fields[2];
  else if(r.type==='ENDSEC')section=null;
  else if(section==='BLOCKS'&&r.type==='BLOCK'){block=r.fields[2];blocks.set(block,[])}
  else if(section==='BLOCKS'&&r.type==='ENDBLK')block=null;
  else if(section==='BLOCKS'&&block)blocks.get(block).push(r);
  else if(section==='ENTITIES'){if(r.type==='INSERT')inserts.push(r);else entities.push(r)}
 }
 const toLine=(r,insert)=>{
  const f=r.fields,t=insert?.fields||{},angle=Number(t[50]||0)*Math.PI/180;
  const point=(x,y)=>{x*=Number(t[41]||1);y*=Number(t[42]||1);return {x:Number(t[10]||0)+x*Math.cos(angle)-y*Math.sin(angle),y:-(Number(t[20]||0)+x*Math.sin(angle)+y*Math.cos(angle))}};
  return {a:point(Number(f[10]),Number(f[20])),b:point(Number(f[11]),Number(f[21])),layer:f[8],block:insert?.fields[2]||null};
 };
 const segments=entities.filter(r=>r.type==='LINE').map(r=>toLine(r));
 for(const insert of inserts){assert.ok(blocks.has(insert.fields[2]),'INSERT references a defined block');for(const r of blocks.get(insert.fields[2]))if(r.type==='LINE')segments.push(toLine(r,insert))}
 return {blocks,inserts,segments};
}
function exactLines(actual,expected,label){
 assert.equal(actual.length,expected.length,label+' count');
 const remaining=[...actual];
 for(const line of expected){const i=remaining.findIndex(other=>sameLine(other,line));assert.ok(i>=0,label+' missing '+JSON.stringify(line));remaining.splice(i,1)}
 assert.equal(remaining.length,0,label+' extra lines');
}
function embeddedPdfJpeg(bytes){
 assert.equal(bytes.subarray(0,8).toString('ascii'),'%PDF-1.4','actual PDF header');
 const latin=bytes.toString('latin1');assert.match(latin,/\/Count 1\b/);assert.match(latin,/\/MediaBox \[0 0 841\.89 595\.28\]/);
 const match=/\/Subtype \/Image \/Width (\d+) \/Height (\d+)[^\n]*\/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/.exec(latin);
 assert.ok(match,'PDF image object');const start=match.index+match[0].length,length=Number(match[3]);
 const image=bytes.subarray(start,start+length);assert.equal(image.readUInt16BE(0),0xffd8,'JPEG marker');assert.equal(image.readUInt16BE(image.length-2),0xffd9,'complete JPEG');
 return {width:Number(match[1]),height:Number(match[2]),image};
}
function instrumentedHtml(){
 let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))?.[1];assert.ok(main,'editor script');
 const at=main.lastIndexOf('})();');assert.ok(at>0);
 const expose=`window.exportPortAudit={get doc(){return doc},get catalog(){return catalog},addDevice,portsForDisplay,render,portInfo,validateRoomDocument,printMenu,saveDrawingPdf,downloadDXF,buildPortableRoomEnvelope,setTool,cableDisplayPoints,setView(area){view={...area};selection=null;multiSelection=null;render()}};`;
 return html.replace(main,main.slice(0,at)+expose+main.slice(at));
}
const server=http.createServer((req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1'),relative=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)),target=path.resolve(root,relative);
  if(!target.startsWith(root+path.sep))throw Error('outside fixture root');
  const type=relative.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(relative)?'application/javascript':relative.endsWith('.json')?'application/json':relative.endsWith('.css')?'text/css':relative.endsWith('.svg')?'image/svg+xml':'application/octet-stream';
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'}).end(relative==='index.html'?instrumentedHtml():fs.readFileSync(target));
 }catch{res.writeHead(404).end()}
});
(async()=>{let browser;
 try{
  fs.mkdirSync(out,{recursive:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});
  const context=await browser.newContext({viewport:{width:1600,height:1100},acceptDownloads:true});
  await context.addInitScript(()=>{
   window.showSaveFilePicker=undefined;
   localStorage.setItem('rd_active_user','Synthetic export audit');
   localStorage.setItem('rd_storage_reset_physical_v1','done');
   localStorage.setItem('rd_connection_model','physical-connections-1');
   localStorage.setItem('rd_equipment_release','lighting-equipment-1');
  });
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.waitForFunction(()=>window.__roomStartupReady&&window.exportPortAudit);
  const placed=await page.evaluate(({fixtures,area})=>{
   const a=window.exportPortAudit;a.doc.name='NSP new panel ports';a.doc.canvasColorMode=true;
   return fixtures.map((f,i)=>{
    a.addDevice(a.catalog.findIndex(t=>t.catalogId===f.catalogId));const d=a.doc.devices.at(-1);
    Object.assign(d,{name:f.name,x:200+i*550,y:200+i*200,w:100,h:70,displayMode:'iconic',rotation:0,flipX:false,flipY:false,showLabel:true});
    d.ports=a.portsForDisplay(d);d.portsVisible=true;
    d.ports.find(p=>p.catalogPortId==='bus').side=f.busSide;
    d.ports.find(p=>p.catalogPortId==='socket-power-1').side=f.powerSide;
    a.setView(area);
    return {id:d.id,bus:d.ports.find(p=>p.catalogPortId==='bus').id,power:d.ports.find(p=>p.catalogPortId==='socket-power-1').id};
   });
  },{fixtures,area});
  for(const key of ['bus','power']){
   await page.locator('[data-port="'+placed[0][key]+'"]').click();
   await page.locator('[data-port="'+placed[1][key]+'"]').click();
  }
  assert.equal(await page.evaluate(()=>exportPortAudit.doc.cables.length),2,'real port clicks create both cables');
  const initialIds=await page.evaluate(()=>exportPortAudit.doc.devices.map(d=>d.ports.map(p=>p.id)));
  const scene=await page.evaluate(({fixtures,area,busRoute,powerRoute})=>{
   const a=exportPortAudit;
   fixtures.forEach((f,i)=>Object.assign(a.doc.devices[i],{x:f.x,y:f.y,w:f.w,h:f.h,rotation:f.rotation,flipX:f.flipX,flipY:f.flipY}));
   for(const c of a.doc.cables){c.waypoints=(c.type==='rs485'?busRoute:powerRoute).slice(1,-1);c.cableGeometryVersion=1;delete c.routeMode;delete c.autoRouting;c.strandCount=1;c.width=4;c.showLabel=false;c.color=c.type==='rs485'?'#16A34A':'#DC2626'}
   a.setView(area);a.validateRoomDocument(a.doc);
   const ports=a.doc.devices.flatMap(d=>['bus','socket-power-1'].map(id=>{const p=d.ports.find(p=>p.catalogPortId===id);return a.portInfo(d,p.id)}));
   return {ports,ids:a.doc.devices.map(d=>d.ports.map(p=>p.id)),doc:JSON.parse(JSON.stringify(a.doc)),portable:a.buildPortableRoomEnvelope(),version:document.title};
  },{fixtures,area,busRoute,powerRoute});
  assert.deepEqual(scene.ids,initialIds,'transform preserves endpoint identities');
  scene.ports.forEach((p,i)=>closePoint(p,expectedPorts[i],'independent port '+i));
  fs.writeFileSync(path.join(out,'transformed-panels.nrd'),JSON.stringify(scene.portable,null,2));
  await page.screenshot({path:path.join(out,'transformed-panels-editor.png'),fullPage:true});

  const [dxfDownload]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>exportPortAudit.downloadDXF())]);
  const dxfPath=path.join(out,'transformed-panels.dxf');await dxfDownload.saveAs(dxfPath);
  const dxf=parseDownloadedDxf(fs.readFileSync(dxfPath,'utf8'));assert.equal(dxf.blocks.size,2);assert.equal(dxf.inserts.length,2);
  dxf.inserts.forEach((insert,i)=>{close(Number(insert.fields[10]),fixtures[i].x,'block insertion x');close(Number(insert.fields[20]),-fixtures[i].y,'block insertion y')});
  exactLines(dxf.segments.filter(s=>s.layer==='RD_main_PORT_RS485'),[...markerLines(expectedPorts[0],fixtures[0]),...markerLines(expectedPorts[2],fixtures[1])],'RS485 markers');
  exactLines(dxf.segments.filter(s=>s.layer==='RD_main_PORT_POWER'),[...markerLines(expectedPorts[1],fixtures[0]),...markerLines(expectedPorts[3],fixtures[1]),...markerLines(secondSocket,fixtures[1])],'power markers');
  exactLines(dxf.segments.filter(s=>s.layer==='RD_main_CABLE_rs485'),linePairs(busRoute),'RS485 cable');
  exactLines(dxf.segments.filter(s=>s.layer==='RD_main_CABLE_power'),linePairs(powerRoute),'power cable');

  await page.evaluate(()=>exportPortAudit.printMenu());
  await page.locator('#pdfArea').selectOption('view');await page.locator('#pdfOrientation').selectOption('landscape');
  await page.locator('#pdfFilename').fill('transformed-panels.pdf');await page.locator('#pdfDesigner').fill('NSP export regression');await page.locator('#pdfRevision').fill('PORTS');
  const [pdfDownload]=await Promise.all([page.waitForEvent('download'),page.locator('[data-act="savePdf"]').click()]);
  const pdfPath=path.join(out,'transformed-panels.pdf');await pdfDownload.saveAs(pdfPath);
  const jpeg=embeddedPdfJpeg(fs.readFileSync(pdfPath));fs.writeFileSync(path.join(out,'transformed-panels-pdf-raster.jpg'),jpeg.image);
  // Compare rendered PDF pixels with known world coordinates, not with a screenshot of the editor.
  const samples=expectedPorts.map((point,i)=>({point,color:i%2===0?[22,163,74]:[220,38,38],label:'port '+i}));
  samples.push({point:secondSocket,color:[220,38,38],label:'second 9R socket'});
  for(const [route,color,label] of [[busRoute,[22,163,74],'RS485'],[powerRoute,[220,38,38],'power']])for(const [i,segment] of linePairs(route).entries())for(const t of [.25,.5,.75])samples.push({point:{x:segment.a.x+(segment.b.x-segment.a.x)*t,y:segment.a.y+(segment.b.y-segment.a.y)*t},color,label:label+' segment '+i+' t='+t});
  const rasterChecks=await page.evaluate(async({base64,width,height,area,samples})=>{
   const img=new Image();img.src='data:image/jpeg;base64,'+base64;await img.decode();
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
   const availableHeight=height-Math.max(100,Math.round(height*.105)),scale=Math.min(width/area.w,availableHeight/area.h),ox=(width-area.w*scale)/2,oy=(availableHeight-area.h*scale)/2;
   return samples.map(({point,color,label})=>{
    const x=Math.round(ox+(point.x-area.x)*scale),y=Math.round(oy+(point.y-area.y)*scale),data=ctx.getImageData(x-2,y-2,5,5).data;let matching=0,minDistance=Infinity;
    for(let i=0;i<data.length;i+=4){const distance=Math.hypot(data[i]-color[0],data[i+1]-color[1],data[i+2]-color[2]);minDistance=Math.min(minDistance,distance);if(distance<65)matching++}
    return {label,x,y,matching,minDistance};
   });
  },{base64:jpeg.image.toString('base64'),width:jpeg.width,height:jpeg.height,area,samples});
  for(const sample of rasterChecks)assert.ok(sample.matching>=3,'PDF raster '+JSON.stringify(sample));
  assert.deepEqual(errors,[],'no page errors');
  const evidence={browser:browser.version(),version:scene.version,devices:fixtures,expectedPorts,portIds:scene.ids,dxf:{blocks:dxf.blocks.size,inserts:dxf.inserts.length,portMarkerEdges:20,cableSegments:9},pdf:{width:jpeg.width,height:jpeg.height,samples:rasterChecks},pageErrors:errors,corelDraw:'NOT_RUN'};
  fs.writeFileSync(path.join(out,'export-evidence.json'),JSON.stringify(evidence,null,2));
  console.log('PASS: actual PDF/DXF downloads; two device blocks, 20 transformed port edges, nine cable segments and '+rasterChecks.length+' independent PDF raster samples; no CorelDRAW claim.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
