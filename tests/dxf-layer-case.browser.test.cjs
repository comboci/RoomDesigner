'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright'),F=require('./dxf-space-array-fixture.cjs');
const root=process.env.TEST_DXF_APP_ROOT||path.join(__dirname,'..'),out=process.env.TEST_ARTIFACT_DIR||path.join(root,'work','dxf-space-array');
const E=require(path.join(root,'dxf-engine.js'));fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1'),p=path.resolve(root,u.pathname==='/'?'index.html':'.'+decodeURIComponent(u.pathname));if(!p.startsWith(root+path.sep))throw Error();
 res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':p.endsWith('.json')?'application/json':p.endsWith('.svg')?'image/svg+xml':'application/octet-stream'}).end(fs.readFileSync(p));
}catch{res.writeHead(404).end()}});
const round=n=>Math.round(n*1e7)/1e7+0;
const lineKey=w=>[w.a.x,w.a.y,w.b.x,w.b.y].map(round);
const bounds=xs=>{const b=E.bounds(xs);return [round(b.w),round(b.h)]};
const points=xs=>xs.map(lineKey).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
b=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});
const rows=[];
function fileWithLayers(entities,layers){
 const t=['0','SECTION','2','TABLES','0','TABLE','2','LAYER','70',layers.length,...layers.flatMap(([n,c,f])=>['0','LAYER','2',n,'70',f,'62',c,'6','CONTINUOUS']),'0','ENDTAB','0','ENDSEC'].join('\n')+'\n';
 return F.file(entities).replace('0\nSECTION\n2\nBLOCKS',t+'0\nSECTION\n2\nBLOCKS');
}
const data=fileWithLayers([F.line(0,0,0,30,'A-WALL'),F.line(500,0,500,30,'a-wall'),F.line(6000,0,6000,30,'a-ref')],[['A-WALL',1,0],['A-REF',-3,1]]);
const p0=E.parse(data);
assert.deepEqual(p0.layers,[{name:'A-WALL',off:false,frozen:false,color:1,count:2},{name:'A-REF',off:true,frozen:true,color:3,count:1}]);
const unknown=E.parse(fileWithLayers([F.line(0,0,10,0,'NewLayer'),F.line(0,5,10,5,'newlayer')],[]));
assert.deepEqual(unknown.layers,[{name:'NewLayer',off:false,frozen:false,color:7,count:2}]);
const dup=E.parse(fileWithLayers([F.line(0,0,10,0,'DUP')],[['Dup',1,0],['dup',-1,1]]));
assert.equal(dup.warnings['DUPLICATE LAYER'],1);
assert.deepEqual(dup.layers,[{name:'Dup',off:true,frozen:true,color:1,count:1}]);
fs.writeFileSync(path.join(out,'mixed-layer-input.dxf'),data);
const repeated=fileWithLayers([F.line(200,20,300,20,'A-WALL')],[['A-WALL',5,0]]);
const cases=[['default',data,2],['opt-in',data,3],['same-name',data,3]];
cases.push(['roundtrip',null,3]);
if(process.env.TEST_HOTEL_CONTROL)cases.push(['hotel-control',fs.readFileSync(process.env.TEST_HOTEL_CONTROL,'utf8'),11263]);
for(const [name,data] of cases){
 const ctx=await b.newContext({viewport:{width:1540,height:1040},acceptDownloads:true});
 await ctx.addInitScript(()=>{window.showSaveFilePicker=undefined;localStorage.setItem('rd_active_user','Synthetic Audit')});
 const p=await ctx.newPage(),errs=[];p.setDefaultTimeout(22000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(url);await p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
 const fileMenu=()=>p.locator('summary').filter({hasText:/^فایل$/}).click();
 await fileMenu();await p.locator('[data-desk-command="importMenu"]').click();await p.locator('#importFormat').selectOption('importDxf');
 const input=name==='roundtrip'?fs.readFileSync(path.join(out,'same-name-output.dxf')):Buffer.from(data);
 const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.locator('[data-act="importChoose"]').click()]);
 await picker.setFiles({name:name+'.dxf',mimeType:'application/dxf',buffer:input});
 const dlg=p.locator('#dxfImportDialog');await dlg.locator('.dxf-layers input').first().waitFor({state:'attached'});
 const selectedBefore=await dlg.locator('.dxf-layers input').evaluateAll(ns=>ns.map(n=>[n.dataset.layer,n.checked]));
 if(name==='opt-in') {
  const hidden=dlg.locator('[data-layer="A-REF"]');
  if(await hidden.count())await hidden.check();
 }
 const warning=await dlg.locator('[data-dxf-warnings]').textContent();
 assert.equal(await dlg.locator('[data-dxf-import]').isDisabled(),true);
 if(name==='hotel-control')await dlg.locator('[data-dxf-unit]').selectOption('0.1');
 await dlg.locator('[data-dxf-preserve-coordinates]').check();
 await dlg.locator('[data-dxf-confirm-unit]').check();await dlg.locator('[data-dxf-import]').click();await dlg.waitFor({state:'detached',timeout:45000});
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')||'{}').walls?.length>0);
 if(name==='same-name'){
  await fileMenu();await p.locator('[data-desk-command="importMenu"]').click();await p.locator('#importFormat').selectOption('importDxf');
  const [second]=await Promise.all([p.waitForEvent('filechooser'),p.locator('[data-act="importChoose"]').click()]);
  await second.setFiles({name:'second.dxf',mimeType:'application/dxf',buffer:Buffer.from(repeated)});
  const secondDialog=p.locator('#dxfImportDialog');
  await secondDialog.locator('.dxf-layers input').first().waitFor({state:'attached'});
  await secondDialog.locator('[data-dxf-preserve-coordinates]').check();
  await secondDialog.locator('[data-dxf-confirm-unit]').check();await secondDialog.locator('[data-dxf-import]').click();
  await secondDialog.waitFor({state:'detached'});
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')||'{}').walls?.length===3);
 }
 if(name==='roundtrip'){
  await p.waitForFunction(async()=>{
   const stored=localStorage.getItem('rd_last');
   if(JSON.parse(stored||'{}').walls?.length!==3)return false;
   const mirrored=await new Promise(resolve=>{
    const open=indexedDB.open('room-designer-recovery',1);
    open.onerror=()=>resolve(null);
    open.onsuccess=()=>{const db=open.result;if(!db.objectStoreNames.contains('backups')){db.close();resolve(null);return}
     const tx=db.transaction('backups'),read=tx.objectStore('backups').get('last');
     read.onsuccess=()=>resolve(read.result);read.onerror=()=>resolve(null);tx.oncomplete=()=>db.close()};
   });
   return stored===mirrored;
  },null,{timeout:15000});
  await p.reload();await p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
 }
 const walls=await p.evaluate(()=>JSON.parse(localStorage.getItem('rd_last')).walls);
 await p.screenshot({path:path.join(out,name+'.png')});
 await fileMenu();const [download]=await Promise.all([p.waitForEvent('download'),p.locator('[data-desk-command="dxf"]').click()]);const dst=path.join(out,name+'-output.dxf');await download.saveAs(dst);
 const result=E.parse(fs.readFileSync(dst,'utf8'));
 const row={name,n:walls.length,bounds:bounds(walls),positions:name==='scaled-array'?points(walls):null,outN:result.segments.length,outBounds:bounds(result.segments),layerColors:result.layers.map(l=>[l.name,l.color]),selectedBefore,sameLines:JSON.stringify(points(walls))===JSON.stringify(points(result.segments)),warning,errs};
 console.log(JSON.stringify(row));rows.push(row);await ctx.close();
}
const [def,opt,sameName,roundtrip,hotel]=rows;
assert.deepEqual(roundtrip.layerColors,[['A-WALL',1]]);
assert.equal(roundtrip.n,3);
assert.deepEqual(roundtrip.bounds,sameName.bounds);
assert.equal(sameName.n,3);
assert.deepEqual(sameName.layerColors,[['A-WALL',1]]);
// Distinct source layers with the same CAD name keep the color on each line.
const colorGroups=name=>fs.readFileSync(path.join(out,name+'-output.dxf'),'utf8').trimEnd().split('\n').reduce((a,v,i,all)=>{
 if(i%2===0&&v==='0'&&all[i+1]==='LINE'){for(let j=i+2;j<all.length&&all[j]!=='0';j+=2){if(all[j]==='62'){a.push(Number(all[j+1]));break}}}
 return a;
},[]);
assert.deepEqual(colorGroups('same-name'),[1,1,5]);
assert.deepEqual(colorGroups('roundtrip'),[1,1,5]);
assert.deepEqual(def.selectedBefore,[['A-WALL',true],['A-REF',false]]);
assert.equal(def.n,2);assert.deepEqual(def.bounds,[500,30]);
assert.equal(opt.n,3);assert.deepEqual(opt.bounds,[6000,30]);
assert.deepEqual(def.layerColors,[['A-WALL',1]]);
assert.deepEqual(opt.layerColors,[['A-WALL',1],['A-REF',3]]);
if(hotel){assert.equal(hotel.n,11263);assert.deepEqual(hotel.bounds,[6000,3200]);}
for(const x of rows){assert.equal(x.outN,x.n);assert.equal(x.sameLines,true);assert.deepEqual(x.errs,[])}
console.log('PASS: layer IDs, hidden default, explicit override and actual exports.');
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
