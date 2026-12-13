'use strict';
const fs=require('node:fs/promises'), path=require('node:path'), http=require('node:http');
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'),types={'.html':'text/html;charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm'};
const fixture=Buffer.from([
 '0','SECTION','2','HEADER','9','$INSUNITS','70','5','0','ENDSEC','0','SECTION','2','ENTITIES',
 '0','LINE','8','WALLS','10','0','20','0','11','200','21','0',
 '0','LINE','8','FURNITURE','10','250','20','50','11','400','21','90',
 '0','ENDSEC','0','EOF',''
].join('\n'));
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
  try{const data=await fs.readFile(file);res.setHeader('content-type',types[path.extname(file)]||'application/octet-stream');res.end(data)}
  catch{res.writeHead(404);res.end()}
 });
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{if(!localStorage.getItem('rd_active_user'))localStorage.setItem('rd_active_user','QA Tester')});
  await page.goto('http://127.0.0.1:'+server.address().port);
  const ready=()=>page.waitForFunction(()=>window.__roomStartupReady,null,{timeout:8000});
  const assertCurrentBrand=async()=>{
   const titleVersion=(await page.title()).match(/V\d+$/)?.[0];
   assert(titleVersion);assert((await page.locator('header .brand small').textContent()).includes(titleVersion));
  };
  await ready();await assertCurrentBrand();
  await page.getByText('فایل',{exact:true}).first().click();
  await page.locator('[data-desk-command=importMenu]').click();
  await page.locator('#importFormat').selectOption('importDxf');
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.locator('[data-act=importChoose]').click()]);
  await chooser.setFiles({name:'two-layer-plan.dxf',mimeType:'application/dxf',buffer:fixture});
  await page.locator('#dxfImportDialog .dxf-layers input').first().waitFor();
  await page.locator('[data-dxf-confirm-unit]').check();
  await page.locator('[data-dxf-import]').click();
  await page.locator('#dxfImportDialog').waitFor({state:'detached'});
  async function bytes(){
   return page.evaluate(async()=>{
    const db=await RoomStorageSafety.openExistingRecoveryDb(indexedDB);
    if(!db)throw Error('Missing test recovery DB');
    try{return await new Promise((resolve,reject)=>{
     const tx=db.transaction('backups','readonly'),store=tx.objectStore('backups'),record=store.get('last'),metadata=store.get('last-meta');
     tx.oncomplete=()=>resolve({local:localStorage.getItem('rd_last'),mirror:record.result,metadata:metadata.result});
     tx.onabort=tx.onerror=()=>reject(tx.error||Error('Cannot read mirror'));
    })}finally{db.close()}
   });
  }
  async function durable(predicate){
   for(let i=0;i<80;i++){
    const snapshot=await bytes();
    if(snapshot.local&&snapshot.local===snapshot.mirror&&snapshot.metadata&&predicate(JSON.parse(snapshot.local)))return snapshot;
    await new Promise(resolve=>setTimeout(resolve,80));
   }
   assert.fail('Expected paired durable drawing bytes, not just a rendered state');
  }
  const initial=await durable(d=>d.walls.length===2);
  const document=JSON.parse(initial.local),layer=document.layers.find(l=>l.id!==document.activeLayer);
  assert(layer&&layer.visible!==false);
  // Deterministic interruption: only the synchronous local save is visible;
  // the previous IndexedDB record and independently bound metadata remain.
  await page.evaluate(id=>{const local=JSON.parse(localStorage.rd_last);local.activeLayer=id;localStorage.rd_last=JSON.stringify(local)},layer.id);
  const interrupted=await bytes();
  await page.reload();await ready();
  assert.equal(await page.locator('#rdCrossStoreStartupGate').count(),0);
  assert.equal(await page.locator('#deskExplorer .layer-active').getAttribute('data-layer'),layer.id);
  assert.equal(await page.locator('#drawing > path[stroke="#465160"]').count(),2);
  assert.deepEqual(await bytes(),interrupted,'startup must not rewrite either copy or metadata');
  console.log('PASS: active-layer-only split reopens, renders the two real DXF walls and preserves both records and metadata');

  // A normal real edit can now save through both stores, not a bypass of the
  // honest recovery path or a requirement to manually replace a healthy mirror.
  await page.locator('[data-layer-action=toggle][data-layer-id='+JSON.stringify(layer.id)+']').click();
  const afterEdit=await durable(d=>d.layers.find(l=>l.id===layer.id).visible===false);
  assert.equal(await page.locator('#drawing > path[stroke="#465160"]').count(),1);
  assert.equal(JSON.parse(afterEdit.local).walls.length,2);
  await page.reload();await ready();
  assert.equal(await page.locator('#drawing > path[stroke="#465160"]').count(),1);
  console.log('PASS: a subsequent layer edit commits byte-exact to both stores and persists across a fresh navigation');

  await page.evaluate(()=>{const local=JSON.parse(localStorage.rd_last);local.walls[0].b.x+=25;localStorage.rd_last=JSON.stringify(local)});
  const split=await bytes();
  await page.reload();
  const gate=page.locator('#rdCrossStoreStartupGate');
  await gate.getByRole('button',{name:'دریافت بسته هر دو نسخه'}).waitFor();
  assert.match(await gate.innerText(),/دو نقشه معتبر اما متفاوت/);
  assert.equal(await page.evaluate(()=>window.__roomStartupReady===true),false);
  assert.deepEqual(await bytes(),split,'neither valid divergent drawing may be overwritten');
  console.log('PASS: genuine wall geometry divergence still requires review and preserves both records');

  // Preference-only comparison is not permitted if the mirror lacks independently
  // bound metadata. Exercise the same gate with otherwise identical drawings.
  await page.evaluate(async({raw,olderLayer})=>{
   const local=JSON.parse(raw);local.activeLayer=olderLayer;localStorage.rd_last=JSON.stringify(local);
   const db=await RoomStorageSafety.openExistingRecoveryDb(indexedDB);
   try{await new Promise((resolve,reject)=>{
    const tx=db.transaction('backups','readwrite');tx.objectStore('backups').delete('last-meta');
    tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||Error('Cannot write the isolated fixture'));
   })}finally{db.close()}
  },{raw:afterEdit.local,olderLayer:document.activeLayer});
  const unbound=await bytes();
  await page.setViewportSize({width:390,height:844});await page.reload();
  await gate.getByRole('button',{name:'دریافت بسته هر دو نسخه'}).waitFor();
  assert.match(await gate.innerText(),/دو نقشه معتبر اما متفاوت/);
  assert.deepEqual(await bytes(),unbound);
  await assertCurrentBrand();
  assert.deepEqual(errors,[]);
  console.log('PASS: an active-layer split without valid mirror metadata remains blocked');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
})().catch(err=>{console.error(err);process.exitCode=1});
