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
const guestRoom=F.block('GuestRoom',0,0,F.line(0,0,500,0,'0'));
const caseVariant=F.file([F.line(0,0,0,100),F.insert('GUESTROOM',1000,200)],[guestRoom]);
fs.writeFileSync(path.join(out,'mixed-case-input.dxf'),caseVariant);
const cases=[['mixed-model-paper',F.mixed(),2],['scaled-array',F.scaled(),4],['mixed-case',caseVariant,2]];
if(process.env.TEST_HOTEL_CONTROL)cases.push(['hotel-control',fs.readFileSync(process.env.TEST_HOTEL_CONTROL,'utf8'),11263]);
for(const [name,data] of cases){
 const ctx=await b.newContext({viewport:{width:1540,height:1040},acceptDownloads:true});
 await ctx.addInitScript(()=>{window.showSaveFilePicker=undefined;localStorage.setItem('rd_active_user','Synthetic Audit')});
 const p=await ctx.newPage(),errs=[];p.setDefaultTimeout(22000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(url);await p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
 const fileMenu=()=>p.locator('summary').filter({hasText:/^فایل$/}).click();
 await fileMenu();await p.locator('[data-desk-command="importMenu"]').click();await p.locator('#importFormat').selectOption('importDxf');
 const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.locator('[data-act="importChoose"]').click()]);
 await picker.setFiles({name:name+'.dxf',mimeType:'application/dxf',buffer:Buffer.from(data)});
 const dlg=p.locator('#dxfImportDialog');await dlg.locator('.dxf-layers input').first().waitFor({state:'attached'});
 const warning=await dlg.locator('[data-dxf-warnings]').textContent();
 assert.equal(await dlg.locator('[data-dxf-import]').isDisabled(),true);
 if(name==='hotel-control')await dlg.locator('[data-dxf-unit]').selectOption('0.1');
 await dlg.locator('[data-dxf-preserve-coordinates]').check();
 await dlg.locator('[data-dxf-confirm-unit]').check();await dlg.locator('[data-dxf-import]').click();await dlg.waitFor({state:'detached',timeout:45000});
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')||'{}').walls?.length>0);
 const walls=await p.evaluate(()=>JSON.parse(localStorage.getItem('rd_last')).walls);
 await p.screenshot({path:path.join(out,name+'.png')});
 await fileMenu();const [download]=await Promise.all([p.waitForEvent('download'),p.locator('[data-desk-command="dxf"]').click()]);const dst=path.join(out,name+'-output.dxf');await download.saveAs(dst);
 const result=E.parse(fs.readFileSync(dst,'utf8'));
 const row={name,n:walls.length,bounds:bounds(walls),positions:name==='scaled-array'?points(walls):null,outN:result.segments.length,outBounds:bounds(result.segments),sameLines:JSON.stringify(points(walls))===JSON.stringify(points(result.segments)),warning,errs};
 console.log(JSON.stringify(row));rows.push(row);await ctx.close();
}
const [mixed,array,caseResult,hotel]=rows;
assert.equal(mixed.n,2);assert.deepEqual(mixed.bounds,[6000,3200]);assert.match(mixed.warning,/Paper Space/);
assert.equal(array.n,4);assert.deepEqual(array.positions,[[-50,-300,-50,-320],[-50,-200,-50,-220],[100,-300,100,-320],[100,-200,100,-220]]);
assert.equal(caseResult.n,2);assert.deepEqual(caseResult.bounds,[1500,200]);assert.doesNotMatch(caseResult.warning,/MISSING BLOCK/);
if(hotel){assert.equal(hotel.n,11263);assert.deepEqual(hotel.bounds,[6000,3200]);assert.match(hotel.warning,/TEXT/)}
for(const x of rows){assert.equal(x.outN,x.n);assert.equal(x.sameLines,true);assert.deepEqual(x.errs,[])}
console.log('PASS: actual DXF picker, model geometry, scaled array, canvas and export.');
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
