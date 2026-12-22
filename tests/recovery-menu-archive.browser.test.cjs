'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),head=process.env.TEST_SOURCE_SHA||'working-tree';
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),relative=url.pathname==='/'?'index.html':url.pathname.slice(1),file=path.resolve(root,relative);
 if(!file.startsWith(root+path.sep)){res.writeHead(404).end();return}
 try{
  const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'}[path.extname(file)]||'application/octet-stream';
  res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'}).end(fs.readFileSync(file));
 }catch{res.writeHead(404).end()}
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';let b;try{b=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});const mobile=process.argv.includes('--mobile');const context=await b.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile});const open=async()=>{const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>window.RoomEquipment&&document.getElementById('menuBtn'),null,{timeout:8000});try{await p.waitForFunction(()=>window.__roomStartupReady,null,{timeout:2500})}catch{}const state=await p.evaluate(()=>({title:document.title,api:typeof RoomEquipment.catalogForPartNumber,ready:!!window.__roomStartupReady}));return {p,errors,state};};

const legacy={schema:'room-designer/v0.3',equipmentRelease:'lighting-equipment-1',id:'legacy-rd-wired',name:'Synthetic legacy wired room',devices:[
 {id:'legacy-a',kind:'custom',name:'Legacy A',x:170,y:88,w:102,h:60,ports:[{id:'p-a',name:'Original A',type:'rs485',side:'right'}]},
 {id:'legacy-b',kind:'custom',name:'Legacy B',x:380,y:88,w:102,h:60,ports:[{id:'p-b',name:'Original B',type:'rs485',side:'left'}]}
],walls:[],cables:[{id:'original-cable',type:'rs485',name:'Old RS485 cable',a:{dev:'legacy-a',port:'p-a'},b:{dev:'legacy-b',port:'p-b'}}],revisions:[]};
legacy.revisions.push({number:1,at:'2024-01-01T00:00:00.000Z',by:'Synthetic Audit',comment:'Historical revision',snapshot:{devices:legacy.devices,walls:[],cables:legacy.cables,equipmentRelease:legacy.equipmentRelease}});
const raw=JSON.stringify(legacy),profiles=JSON.stringify({[legacy.id]:legacy});
await context.addInitScript(({raw,profiles})=>{
  if(localStorage.getItem('audit-seeded'))return;
  localStorage.setItem('audit-seeded','true');
  localStorage.setItem('rd_storage_reset_physical_v1','done');
  localStorage.setItem('rd_active_user','Synthetic Audit');
  localStorage.setItem('rd_users','["Synthetic Audit"]');
  localStorage.setItem('rd_equipment_release','lighting-equipment-1');
  localStorage.setItem('rd_last',raw);
  localStorage.setItem('rd_profiles',profiles);
},{raw,profiles});
const {p,errors}=await open();
await p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
await p.evaluate(()=>{window.showSaveFilePicker=undefined});
const state=await p.evaluate(()=>({last:localStorage.getItem('rd_last'),profiles:localStorage.getItem('rd_profiles'),archive:RoomStorageSafety.migrationArchiveEntries(localStorage),toast:document.querySelector('#toast').textContent,html:document.body.innerText.slice(-250)}));
const of=state.archive.find(e=>JSON.parse(e.raw).values.rd_last===raw);assert(of,'original bytes missing');
assert.equal(JSON.parse(of.raw).values.rd_profiles,profiles);
const migrated=JSON.parse(state.last);
assert.equal(migrated.connectionModel,'physical-connections-1');assert.equal(migrated.cables.length,1);
const activeCable=migrated.cables[0];assert.equal(activeCable.id,legacy.cables[0].id);assert.equal(activeCable.type,'rs485');assert.deepEqual(activeCable.a,legacy.cables[0].a);assert.deepEqual(activeCable.b,legacy.cables[0].b);
for(const endpoint of [activeCable.a,activeCable.b]){const device=migrated.devices.find(d=>d.id===endpoint.dev);assert.ok(device,'migrated endpoint device missing');assert.equal(device.ports.find(p=>p.id===endpoint.port)?.type,'rs485');}
assert.deepEqual(migrated.revisions,legacy.revisions);
assert.deepEqual(errors,[]);
const openRecovery=async()=>{if(mobile)await p.locator('#menuBtn').click();else{await p.locator('summary').filter({hasText:/^فایل$/}).click();await p.locator('[data-desk-command="recoveryCenter"]').click()}};
await openRecovery();
await p.locator('#migrationArchiveRestore').waitFor({state:'visible'});
const rawBundle=p.waitForEvent('download',{timeout:10000});
await p.locator('#migrationArchiveExport').click();
const rawBundleData=JSON.parse(fs.readFileSync(await (await rawBundle).path(),'utf8'));
assert.equal(rawBundleData.archives.find(e=>e.key===of.key).raw,of.raw);
await p.locator('#migrationArchiveRestore').click();
await p.waitForFunction(()=>!document.querySelector('#rdArchiveRawExport')?.disabled&&document.querySelector('#rdArchiveRestoreInfo')?.innerText.includes('کابل: 1'));
const dl=p.waitForEvent('download',{timeout:10000});
await p.locator('#rdArchiveRawExport').click();
const data=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));
assert.equal(data.entry.raw,of.raw);
console.log(JSON.stringify({scenario:'legacy-browser-startup-migration-archive',status:'PASS',head,chromium:b.version(),currentOldWirePreserved:true,rawOriginalAndProfilesExact:true,historicalRevisionExact:true,archiveReadThroughUI:true}));
const confirm=[];p.on('dialog',async d=>{confirm.push(d.message());await d.accept()});
const dl2=p.waitForEvent('download',{timeout:10000});
await p.locator('#rdArchiveRestoreApply').click();
const bkp=JSON.parse(fs.readFileSync(await (await dl2).path(),'utf8'));
assert.equal(bkp.format,'roomdesigner-portable/v1');assert.equal(bkp.doc.id,legacy.id);
await p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last'))?.name.endsWith(' — بازیابی'),null,{timeout:10000});
const renderedRestored=p.locator('#drawing [data-kind=cable][data-id=original-cable] path').first();await renderedRestored.waitFor({state:'attached'});assert.match(await renderedRestored.getAttribute('d'),/^M.+L/);
async function waitForImportedProof(p){
 await p.waitForFunction(()=>localStorage.getItem('rd_pending_import')===null&&localStorage.getItem('rd_recovery_hold_v469')===null);
 const durable=await p.evaluate(async()=>{
  const db=await RoomStorageSafety.openExistingRecoveryDb(indexedDB);
  if(!db)throw Error('Missing recovery DB');
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction('backups','readonly'),store=tx.objectStore('backups');
   const last=store.get('last'),meta=store.get('last-meta');
   tx.oncomplete=()=>resolve({local:localStorage.getItem('rd_last'),mirror:last.result,meta:meta.result,hold:localStorage.getItem('rd_recovery_hold_v469'),journal:localStorage.getItem('rd_pending_import')});
   tx.onerror=tx.onabort=()=>reject(tx.error||Error('Cannot read imported evidence'));
  })}finally{db.close()}
 });
 assert.equal(durable.journal,null);assert.equal(durable.hold,null);assert.equal(durable.local,durable.mirror);
 assert.equal(durable.meta.length,durable.local.length);
 let hash=2166136261;for(let i=0;i<durable.local.length;i++){hash^=durable.local.charCodeAt(i);hash=Math.imul(hash,16777619)}
 assert.equal(durable.meta.checksum,(hash>>>0).toString(16).padStart(8,'0'));
 return JSON.parse(durable.local);
}
const durableRestored=await waitForImportedProof(p);
const restored=await p.evaluate(()=>({doc:JSON.parse(localStorage.getItem('rd_last')),archives:RoomStorageSafety.migrationArchiveEntries(localStorage)}));
assert.notEqual(restored.doc.id,legacy.id);assert.deepEqual(restored.doc.cables,legacy.cables.map(c=>({...c,waypoints:[],cableGeometryVersion:1})));assert.deepEqual(restored.doc,durableRestored);assert.deepEqual(restored.doc.revisions,legacy.revisions);
assert.equal(restored.archives.find(e=>e.key===of.key).raw,of.raw);assert.equal(confirm.length,2);
assert.deepEqual(errors,[]);
await p.reload();await p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('rd_last')).cables[0].id),'original-cable');
console.log(JSON.stringify({scenario:'archive-restore-original-cable',status:'PASS',head,independentId:true,oldWireRestored:true,revisionAndRawUnchanged:true,matchingDurableStoresAndMetadata:true,reloadPreservesWire:true,confirm}));

const fresh=await b.newContext({viewport:{width:1440,height:1000}});
await fresh.addInitScript(()=>{localStorage.setItem('rd_storage_reset_physical_v1','done');localStorage.setItem('rd_active_user','Synthetic Audit');localStorage.setItem('rd_equipment_release','lighting-equipment-1');localStorage.setItem('rd_connection_model','physical-connections-1')});
const q=await fresh.newPage(),issues=[];q.on('pageerror',e=>issues.push(e.message));await q.goto(url);await q.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
// A published SVG library swap is intentionally a concurrent context change
// and invalidates a file read. This independent import starts after it settles.
await q.waitForLoadState('networkidle');
await q.getByText('فایل',{exact:true}).first().click();
const [nrdf]=await Promise.all([q.waitForEvent('filechooser'),q.locator('[data-desk-command="import"]').click()]);
await nrdf.setFiles({name:'legacy-wired.nrd',mimeType:'application/json',buffer:Buffer.from(raw)});
await q.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')||'{}').id==='legacy-rd-wired');
const renderedDirect=q.locator('#drawing [data-kind=cable][data-id=original-cable] path').first();await renderedDirect.waitFor({state:'attached'});assert.match(await renderedDirect.getAttribute('d'),/^M.+L/);
const opened=await waitForImportedProof(q);
assert.deepEqual(opened.cables,legacy.cables.map(c=>({...c,waypoints:[],cableGeometryVersion:1})));assert.deepEqual(opened.revisions,legacy.revisions);assert.deepEqual(issues,[]);
console.log(JSON.stringify({scenario:'direct-nrd-open-legacy-wired',status:'PASS',head,legacyMarkersMissing:true,currentMarkersWritten:true,cableAndEndpointsPreserved:true,matchingDurableStoresAndMetadata:true,revisionExact:true}));
}finally{if(b)await b.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
