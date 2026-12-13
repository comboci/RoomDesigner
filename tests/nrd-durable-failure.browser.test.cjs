'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),relative=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname).slice(1),file=path.resolve(root,relative);
 if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
 const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm'}[path.extname(file)]||'application/octet-stream';
 try{const bytes=fs.readFileSync(file);return res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'}).end(bytes)}
 catch{return res.writeHead(404).end()}
});
const fixture=(id,name,y)=>({schema:'room-designer/v0.3',id,name,date:'2026-12-13',connectionModel:'physical-connections-1',equipmentRelease:'lighting-equipment-1',devices:[],walls:[{id:'wall',a:{x:120,y},b:{x:360,y},width:8,layerId:'main'}],cables:[],layers:[{id:'main',name:'Main',visible:true}],activeLayer:'main'});
const original=fixture('original','Original floor',100),replacement=fixture('replacement','Replacement floor',200);
const incoming={format:'roomdesigner-portable/v1',doc:replacement,assets:{svg:[]},types:{qa_side_record:{name:'Synthetic side value',color:'#113355'}}};

async function read(page){
 return page.evaluate(async()=>{
  const keys=['rd_last','rd_types','rd_catalog','rd_pending_import','rd_import_committed','rd_recovery_hold_v469'];
  const local=Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]));
  const db=await RoomStorageSafety.openExistingRecoveryDb(indexedDB);if(!db)return {local,mirror:null,meta:null};
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction('backups','readonly'),store=tx.objectStore('backups');
   const mirror=store.get('last'),meta=store.get('last-meta');
   tx.oncomplete=()=>resolve({local,mirror:mirror.result,meta:meta.result});tx.onerror=tx.onabort=()=>reject(tx.error);
  })}finally{db.close()}
 });
}
async function waitForRead(page,ok){
 for(let attempt=0;attempt<80;attempt++){
  const result=await read(page);if(ok(result))return result;
  await new Promise(r=>setTimeout(r,80));
 }throw Error('Document and both durable stores did not reach expected state');
}
async function enter(page,name,value){
 await page.locator('summary').filter({hasText:/^فایل$/}).click();
 const chooser=page.waitForEvent('filechooser');await page.locator('[data-desk-command="import"]').click();
 await (await chooser).setFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
}
async function run(browser,url,denyRollback){
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 try{
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(9000);page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
   if(localStorage.getItem('rd_active_user'))return;
   for(const [key,value] of Object.entries({rd_active_user:'Synthetic QA',rd_equipment_release:'lighting-equipment-1',rd_connection_model:'physical-connections-1',rd_storage_reset_physical_v1:'done'}))localStorage.setItem(key,value);
  });
  const ready=()=>page.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked,.equipment-migration-block'));
  await page.goto(url);await ready();await page.waitForLoadState('networkidle');await enter(page,'original.nrd',original);
  const before=await waitForRead(page,r=>JSON.parse(r.local.rd_last??'{}').id===original.id&&r.local.rd_last===r.mirror&&r.meta&&r.local.rd_pending_import===null);
  const rendered=page.locator('#drawing > path[d="M120 100 L360 100"]');
  assert.equal(await rendered.count(),1);
  // One side-store error after the new rd_last was staged. The second case
  // separately denies the primary restoration and must protect the evidence.
  await page.evaluate(({prior,denyRollback})=>{
   const set=Storage.prototype.setItem;let fired=false;
   window.qaFaults=[];
   Storage.prototype.setItem=function(key,value){
    if(key==='rd_types'&&value.includes('qa_side_record')&&!fired){fired=true;window.qaFaults.push(key);throw new DOMException('Synthetic side-store failure','QuotaExceededError')}
    if(denyRollback&&fired&&key==='rd_last'&&value===prior){window.qaFaults.push('restore:'+key);throw new DOMException('Synthetic rollback failure','QuotaExceededError')}
    return set.call(this,key,value);
   };
  },{prior:before.local.rd_last,denyRollback});
  await enter(page,'replacement.nrd',incoming);
  await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('خطا در بازکردن فایل'));
  const got=await read(page);
  assert.ok((await page.evaluate(()=>window.qaFaults)).length,'expected injected side-store fault: '+await page.locator('#toast').textContent());
  assert.equal(await rendered.count(),1,'old canvas remains visible after a failed import');
  assert.equal(await page.locator('#drawing > path[d="M120 200 L360 200"]').count(),0);
  assert.equal(got.mirror,before.mirror);
  assert.equal(got.local.rd_types,before.local.rd_types);
  if(!denyRollback){
   assert.deepEqual(await page.evaluate(()=>window.qaFaults),['rd_types']);
   assert.deepEqual(got,before,'rollback must restore exact bytes and remove pending journal');
   await page.reload();await ready();assert.equal(await rendered.count(),1);
   console.log('PASS NRD side-write failure: old canvas and exact both-store snapshot remain; rollback and reload clean.');
  }else{
   assert.deepEqual(await page.evaluate(()=>window.qaFaults),['rd_types','restore:rd_last']);
   assert.notEqual(got.local.rd_last,before.local.rd_last);
   const journal=JSON.parse(got.local.rd_pending_import),hold=JSON.parse(got.local.rd_recovery_hold_v469);
   assert.equal(journal.previous.find(([key])=>key==='rd_last')[1],before.local.rd_last);
   assert.equal(hold.reason,'import-rollback-uncertain');assert.ok(hold.evidence.failedKeys.includes('rd_last'));
   await page.reload();await page.getByText('راه‌اندازی یا بازیابی فضای کاری متوقف شد',{exact:false}).waitFor();
   assert.deepEqual(await read(page),got,'startup hold must preserve exact local/IDB evidence and avoid opening editor');
   console.log('PASS NRD side-write and rollback failure: keeps original canvas, prior mirror, pending evidence and hold across reload.');
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close()}
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});
 try{const url='http://127.0.0.1:'+server.address().port+'/';await run(browser,url,false);await run(browser,url,true)}
 finally{await browser.close();server.close()}
})().catch(err=>{console.error(err);server.close();process.exitCode=1});
