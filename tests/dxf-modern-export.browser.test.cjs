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
const data=fs.readFileSync(process.env.TEST_MODERN_DXF||path.join(__dirname,'fixtures','dxf-modern-unicode.dxf'),'utf8');
const cases=[['modern',data,2]];
for(const [name,data] of cases){
 const ctx=await b.newContext({viewport:{width:1540,height:1040},acceptDownloads:true});
 await ctx.addInitScript(()=>{window.showSaveFilePicker=undefined;localStorage.setItem('rd_active_user','Synthetic Audit')});
 const p=await ctx.newPage(),errs=[];p.setDefaultTimeout(22000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(url);await p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
 const fileMenu=()=>p.locator('summary').filter({hasText:/^فایل$/}).click();
 await fileMenu();await p.locator('[data-desk-command="importMenu"]').click();await p.locator('#importFormat').selectOption('importDxf');
 const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.locator('[data-act="importChoose"]').click()]);
 await picker.setFiles({name:name+'.dxf',mimeType:'application/dxf',buffer:Buffer.from(data)});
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
 const walls=await p.evaluate(()=>JSON.parse(localStorage.getItem('rd_last')).walls);
 await p.screenshot({path:path.join(out,name+'.png')});
 const panel=p.locator('[data-section="doorbells"]');await panel.locator('summary').click();
 const tile=panel.locator('[data-desk-add][data-symbol-code]').first();await tile.click();
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')||'{}').devices?.length===1);
 await fileMenu();const [download]=await Promise.all([p.waitForEvent('download'),p.locator('[data-desk-command="dxf"]').click()]);
 const exported=path.join(out,'unicode-output.dxf');await download.saveAs(exported);
 const raw=fs.readFileSync(exported,'utf8'),parsed=E.parse(raw);
 const row={name,n:walls.length,bounds:bounds(walls),selectedBefore,warning,errs,version:/\$ACADVER\n1\n([^\n]+)/.exec(raw)?.[1],outNames:parsed.layers.map(l=>l.name),outUnits:parsed.unitCode};
 console.log(JSON.stringify(row));rows.push(row);await ctx.close();
}
assert.deepEqual(rows[0].selectedBefore.sort((a,b)=>a[0].localeCompare(b[0])),[['Café',true],['دیوار',true]].sort((a,b)=>a[0].localeCompare(b[0])));
assert.equal(rows[0].n,2);assert.deepEqual(rows[0].bounds,[500,30]);assert.deepEqual(rows[0].errs,[]);
assert.equal(rows[0].version,'AC1021');
assert.equal(rows[0].outUnits,5);
assert(rows[0].outNames.includes('دیوار')&&rows[0].outNames.includes('Café'));
console.log('PASS: Chromium Unicode import/download with editable blocks and centimeter metadata.');
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
