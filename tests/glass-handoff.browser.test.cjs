'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const area={x:0,y:0,w:1060,h:740};
const products=[
 ['rd-glass-atlas-8r','8R-AT-L','combined-products',['power','rs485']],
 ['rd-glass-atlas-12r','12R-AT-L','combined-products',['power','rs485']],
 ['rd-glass-9r-socket','9R-SOCKET','combined-products',['power','rs485','power']],
 ['rd-glass-cr3r-1l','CR3R-1L','power-switches',['rs485']],
 ['rd-glass-db-ne-l','DB-NE-L','doorbells',['rs485']],
 ['rd-glass-8r-b','8R-B','equipment',['rs485']],
 ['rd-glass-tmp-7seg','TMP-7SEG','thermostats',['rs485']],
 ['rd-glass-2l-b','2L-B','equipment',['rs485']],
 ['rd-glass-3-socket','3-SOCKET','combined-products',['power','power','ethernet','telephone']],
 ['rd-glass-single-socket-metal','','combined-products',['power']],
 ['rd-glass-single-socket-negin','','combined-products',['power']],
];
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1];
const end=main.lastIndexOf('})();');
const rendered=html.replace(main,main.slice(0,end)+`
 window.glassAudit={
  get doc(){return doc},get catalog(){return catalog},portsForDisplay,deviceArtwork,portInfo,
  saveAuto,validateRoomDocument,printMenu,downloadDXF,
  setView(area){view={...area};selection=null;multiSelection=null;render()},
  flushMirror(){return mirrorQueue}
 };
`+main.slice(end));
const server=http.createServer((req,res)=>{
 try{
  const name=new URL(req.url,'http://127.0.0.1').pathname;
  const file=path.resolve(root,'.'+name);
  if(name==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(rendered);
  if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
  const type={'.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream';
  res.writeHead(200,{'Content-Type':type}).end(fs.readFileSync(file));
 }catch{res.writeHead(404).end()}
});
function dxfRecords(raw){
 const rows=raw.trimEnd().split(/\r?\n/),records=[];
 let record;
 for(let i=0;i<rows.length;i+=2){
  const code=Number(rows[i].trim());
  if(code===0){record={type:rows[i+1],fields:{}};records.push(record)}
  else if(record)record.fields[code]=rows[i+1];
 }
 return records;
}
const marker=(page,id)=>page.locator('#drawing [data-port="'+id+'"]');
const stable=page=>page.evaluate(()=>{
 const {devices,cables}=glassAudit.doc;
 return JSON.parse(JSON.stringify({devices:devices.map(({id,catalogId,code,x,y,w,h,rotation,ports})=>({id,catalogId,code,x,y,w,h,rotation,ports})),
  cables:cables.map(({id,type,a,b})=>({id,type,a,b}))}));
});
async function artifact(download,name){
 const bytes=fs.readFileSync(await download.path());
 if(process.env.TEST_ARTIFACT_DIR){
  fs.mkdirSync(process.env.TEST_ARTIFACT_DIR,{recursive:true});
  fs.writeFileSync(path.join(process.env.TEST_ARTIFACT_DIR,name),bytes);
 }
 return bytes;
}
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{});
  const context=await browser.newContext({viewport:{width:1740,height:1150},acceptDownloads:true});
  await context.addInitScript(()=>{
   window.showSaveFilePicker=undefined;
   localStorage.setItem('rd_active_user','Glass regression');
   localStorage.setItem('rd_storage_reset_physical_v1','done');
   localStorage.setItem('rd_connection_model','physical-connections-1');
   localStorage.setItem('rd_equipment_release','lighting-equipment-1');
  });
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(7000);page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>window.__roomStartupReady&&window.glassAudit);
  const stock=await page.evaluate(products=>products.map(([asset])=>{
   const matches=glassAudit.catalog.map((d,i)=>({d,i})).filter(({d})=>d.realAssetId===asset);
   if(matches.length!==1)throw Error('Expected one catalog record for '+asset);
   const {d,i}=matches[0];return {i,code:d.code,section:RoomEquipment.toolboxSectionFor(d)};
  }),products);
  for(const [n,[asset,code,section]] of products.entries()){
   assert.deepEqual([stock[n].code,stock[n].section],[code,section],asset);
   const card=page.locator('#deskLeft [data-desk-add="'+stock[n].i+'"][data-symbol-code="'+code+'"]');
   assert.equal(await card.count(),1,asset+' desktop card');
   await card.evaluate(button=>{for(let el=button.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true});
   await card.click();
   await page.evaluate(({n,area})=>{
    const d=glassAudit.doc.devices.at(-1);
    Object.assign(d,{x:130+n%4*265,y:115+Math.floor(n/4)*235});
    glassAudit.setView(area);
   },{n,area});
  }
  const pairs=await page.evaluate(({products,area})=>{
   glassAudit.doc.canvasColorMode=true;
   const devices=glassAudit.doc.devices.slice();
   const pairs=devices.flatMap((d,n)=>{
    if(d.realAssetId!==products[n][0])throw Error('Wrong model placed');
    d.rotation=n%2?90:0;d.displayMode='real';d.showLabel=false;
    d.ports=glassAudit.portsForDisplay(d);d.portsVisible=true;
    return d.ports.map((p,i)=>{
     const port=glassAudit.portInfo(d,p.id);
     const vertical=p.side==='top'||p.side==='bottom';
     const sideSign=p.side==='top'||p.side==='left'?-1:1;
     const delta={x:vertical?0:sideSign*44,y:vertical?sideSign*44:0};
     const x=port.x+(n%2?-delta.y:delta.x),y=port.y+(n%2?delta.x:delta.y);
     const id='glass-sink-'+n+'-'+i;
     glassAudit.doc.devices.push({id,name:id,kind:'custom',category:'equipment',x,y,w:9,h:9,showLabel:false,portsVisible:true,layerId:'main',
      ports:[{id:id+'-port',name:p.name,type:p.type,side:'right'}]});
     return {from:p.id,to:id+'-port',type:p.type};
    });
   });
   glassAudit.setView(area);
   return pairs;
  },{products,area});
  assert.deepEqual(pairs.map(p=>p.type),products.flatMap(p=>p[3]));
  for(const {from,to,type} of pairs){
   const before=await page.evaluate(()=>glassAudit.doc.cables.length);
   await marker(page,from).click();await marker(page,to).click();
   assert.equal(await page.evaluate(()=>glassAudit.doc.cables.at(-1)?.type),type);
   assert.equal(await page.evaluate(()=>glassAudit.doc.cables.length),before+1);
  }
  await page.evaluate(async()=>{for(const cable of glassAudit.doc.cables)cable.showLabel=false;glassAudit.validateRoomDocument(glassAudit.doc);if(!glassAudit.saveAuto())throw Error('Save failed');await glassAudit.flushMirror()});
  const before=await stable(page);
  await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.glassAudit);
  const after=await stable(page);assert.deepEqual(after,before);
  await page.evaluate(area=>glassAudit.setView(area),area);
  const [dxf]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>glassAudit.downloadDXF())]);
  const dxfBytes=await artifact(dxf,'11-glass-models.dxf');
  const records=dxfRecords(dxfBytes.toString());
  const selected=after.devices.slice(0,products.length);
  for(const device of selected){
   const inserts=records.filter(r=>r.type==='INSERT'&&Number(r.fields[10])===device.x&&Number(r.fields[20])===-device.y);
   assert.equal(inserts.length,1,'one selectable DXF insert for '+device.name);
   const blockStart=records.findIndex(r=>r.type==='BLOCK'&&r.fields[2]===inserts[0].fields[2]);
   assert.ok(blockStart>=0,'DXF block definition');
   const art=records.slice(blockStart+1,records.findIndex((r,i)=>i>blockStart&&r.type==='ENDBLK'))
    .filter(r=>r.type==='LINE'&&r.fields[8]==='RD_main_DEVICE');
   assert.ok(art.length>4,'DXF block contains more than the face outline');
   const xs=art.flatMap(r=>[Number(r.fields[10]),Number(r.fields[11])]);
   const ys=art.flatMap(r=>[Number(r.fields[20]),Number(r.fields[21])]);
   const expectedW=device.rotation===90?device.h:device.w,expectedH=device.rotation===90?device.w:device.h;
   for(const [actual,expected] of [[Math.min(...xs),-expectedW/2],[Math.max(...xs),expectedW/2],
    [Math.min(...ys),-expectedH/2],[Math.max(...ys),expectedH/2]])assert.ok(Math.abs(actual-expected)<1e-6,device.name+' DXF extent '+actual+' vs '+expected);
  }
  for(const type of new Set(pairs.map(p=>p.type)))assert.ok(records.some(r=>r.type==='LINE'&&r.fields[8]==='RD_main_CABLE_'+type),type+' cable layer');
  await page.evaluate(()=>glassAudit.printMenu());
  await page.locator('#pdfArea').selectOption('view');await page.locator('#pdfOrientation').selectOption('landscape');
  await page.locator('#pdfFilename').fill('11-glass-models.pdf');
  const [pdf]=await Promise.all([page.waitForEvent('download'),page.locator('[data-act="savePdf"]').click()]);
  const pdfBytes=await artifact(pdf,'11-glass-models.pdf'),raw=pdfBytes.toString('latin1');
  assert.match(raw,/^%PDF-1\.4/);assert.match(raw,/\/Count 1\b/);
  const jpeg=/\/Subtype \/Image \/Width (\d+) \/Height (\d+)[^\n]*\/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/.exec(raw);
  assert.ok(jpeg,'embedded drawing image');
  const start=jpeg.index+jpeg[0].length;
  const blackFaces=await page.evaluate(async({encoded,width,height,area,selected})=>{
   const image=new Image();image.src='data:image/jpeg;base64,'+encoded;await image.decode();
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
   const drawingHeight=height-Math.max(100,Math.round(height*.105));
   const scale=Math.min(width/area.w,drawingHeight/area.h);
   const ox=(width-area.w*scale)/2,oy=(drawingHeight-area.h*scale)/2;
   return selected.map(d=>{
    const angle=d.rotation*Math.PI/180;
    const dx=-d.w*.40,dy=-d.h*.34;
    const x=Math.round(ox+(d.x+dx*Math.cos(angle)-dy*Math.sin(angle))*scale);
    const y=Math.round(oy+(d.y+dx*Math.sin(angle)+dy*Math.cos(angle))*scale);
    const p=ctx.getImageData(x-1,y-1,3,3).data;let dark=0;
    for(let i=0;i<p.length;i+=4)if(Math.max(p[i],p[i+1],p[i+2])<62)dark++;
    return dark>=5;
   });
  },{encoded:pdfBytes.subarray(start,start+Number(jpeg[3])).toString('base64'),width:Number(jpeg[1]),height:Number(jpeg[2]),area,selected});
  assert.deepEqual(blackFaces,products.map(()=>true),'all 11 face positions appear in the PDF');
  assert.deepEqual(errors,[]);
  console.log('PASS: 11 palette items, '+pairs.length+' wired ports, exact reload, 11 selectable DXF blocks, and 11 sampled PDF faces.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
