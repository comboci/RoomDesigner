const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),a=require('node:assert/strict'),{performance}=require('node:perf_hooks'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),urlroot=path.join(root,'index.html'),N=8000;
const fixture=Buffer.from('0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n5\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n'+Array.from({length:N},(_,i)=>{let x=(i%100)*12,y=-Math.floor(i/100)*12; return `0\nLINE\n8\n${i%2?'ZA':'ZB'}\n10\n${x}\n20\n${y}\n11\n${x+7}\n21\n${y}\n`}).join('')+'0\nENDSEC\n0\nEOF\n');
(async()=>{let b,s;try{b=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),args:['--no-sandbox']});const requests=[];s=http.createServer((q,r)=>{const rel=new URL(q.url,'http://127.0.0.1').pathname;if(/\/data\//.test(rel))requests.push(rel);const f=rel==='/'?urlroot:path.join(root,rel);try{const ext=path.extname(f);r.setHeader('content-type',({'.html':'text/html;charset=utf-8','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm'})[ext]||'application/octet-stream');r.end(fs.readFileSync(f))}catch{r.writeHead(404);r.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=await b.newPage({viewport:{width:1440,height:1000}}),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.addInitScript(()=>{if(!localStorage.getItem('rd_active_user')){localStorage.setItem('rd_active_user','Tester');localStorage.setItem('rd_storage_reset_physical_v1','done')}});await p.goto('http://127.0.0.1:'+s.address().port);await p.waitForFunction(()=>window.__roomStartupReady);
a(requests.includes('/data/svg-library.json')&&requests.includes('/data/equipment-svg-map.json'));a.equal(await p.locator('#canvas').isVisible(),true);
let t=performance.now();await p.locator('#fileInput').setInputFiles({name:`qa-${N}.dxf`,mimeType:'application/dxf',buffer:fixture});await p.locator('#dxfImportDialog .dxf-layers input').first().waitFor();let preview=performance.now()-t;a.equal(await p.locator('.dxf-layers input').count(),2);await p.locator('[data-dxf-confirm-unit]').check();t=performance.now();await p.locator('[data-dxf-import]').click();await p.locator('#dxfImportDialog').waitFor({state:'detached'});let imp=performance.now()-t;
const count=()=>p.locator('#drawing > path[stroke="#465160"]').count();a.equal(await count(),N);await p.waitForFunction(n=>JSON.parse(localStorage.getItem('rd_last')||'{}').walls?.length===n,N);
const hit=await p.evaluate(()=>{const w=JSON.parse(localStorage.rd_last).walls[Math.floor(JSON.parse(localStorage.rd_last).walls.length/200)*100+50];const svg=document.querySelector('#canvas');const q=svg.createSVGPoint();q.x=(w.a.x+w.b.x)/2;q.y=(w.a.y+w.b.y)/2;const xy=q.matrixTransform(svg.getScreenCTM());return {x:xy.x,y:xy.y}});console.log(JSON.stringify({test:'large-import',N,bytes:fixture.length,previewMs:Math.round(preview),commitMs:Math.round(imp)}));
await p.keyboard.press('Escape');if(await p.locator('#deskProperties [data-desk-act=ungroup]').count()) await p.mouse.click(hit.x,hit.y+17);a.equal(await p.locator('#deskProperties [data-desk-act=ungroup]').count(),0,'must be deselected before click');await p.evaluate(()=>{window.initialWallRow=document.querySelector('#deskExplorer [data-layer-kind=wall]')});const clickStart=performance.now();await p.mouse.click(hit.x,hit.y);await p.locator('#deskProperties [data-desk-act=ungroup]').waitFor({state:'attached'});a.match(await p.locator('#deskProperties').innerText(),new RegExp(N+' قطعه'));a.equal(await p.locator('#deskExplorer .tree-selected').count(),N);a.equal(await p.evaluate(()=>window.initialWallRow===document.querySelector('#deskExplorer [data-layer-kind=wall]')),true,'selection must update rows in place');console.log({selectionMs:Math.round(performance.now()-clickStart),selected:N})
const sel=await p.locator('#drawing').evaluate(d=>({dashes:d.querySelectorAll('[stroke-dasharray]').length,colors:[...new Set([...d.querySelectorAll('[stroke-dasharray]')].map(e=>e.getAttribute('stroke')))]}));console.log(JSON.stringify({test:'click-selection-evidence',sel}));
const durableMirrorMatches=n=>p.evaluate(async n=>{
 const local=localStorage.getItem('rd_last');
 if(!local||JSON.parse(local).walls?.length!==n)return false;
 const db=await RoomStorageSafety.openExistingRecoveryDb(indexedDB);if(!db)return false;
 try{return await new Promise(resolve=>{
  const tx=db.transaction('backups','readonly'),request=tx.objectStore('backups').get('last');
  tx.oncomplete=()=>resolve(request.result===local);tx.onabort=tx.onerror=()=>resolve(false);
 })}finally{db.close()}
},n);
async function waitForDurableMirror(n){
 const deadline=performance.now()+15000;
 // Poll actual evaluated Boolean values. An async waitForFunction predicate can
 // hand back a truthy Promise handle before its Boolean has resolved.
 while(performance.now()<deadline){
  if(await durableMirrorMatches(n))return;
  await new Promise(r=>setTimeout(r,100));
 }
 a.fail('Primary and IndexedDB did not converge for '+n+' segments');
}
await p.locator('#undoBtn').click();a.equal(await count(),0);await waitForDurableMirror(0);
await p.locator('#redoBtn').click();a.equal(await count(),N);await waitForDurableMirror(N);
await p.reload();try{await p.waitForFunction(()=>window.__roomStartupReady)}catch(error){console.error({errs,alerts:await p.getByRole('alert').allTextContents()});throw error};a.equal(await count(),N);a.deepEqual(errs,[]);console.log(JSON.stringify({test:'large-restore',N,undo:0,redo:N,reload:N,errors:errs}));
}finally{if(b)await b.close();if(s)await new Promise(r=>s.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
