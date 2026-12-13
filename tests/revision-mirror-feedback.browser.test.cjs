'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)),p=path.resolve(root,f);if(!p.startsWith(root+path.sep)){res.writeHead(404).end();return}
try{res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(f)?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'}).end(fs.readFileSync(p));}catch{res.end()}});
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
b=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});
for(let i=0;i<2;i++){
const ctx=await b.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
await ctx.addInitScript(()=>{if(!localStorage.getItem('rd_active_user')){localStorage.setItem('rd_storage_reset_physical_v1','done');localStorage.setItem('rd_active_user','Synthetic Audit');localStorage.setItem('rd_equipment_release','lighting-equipment-1');localStorage.setItem('rd_connection_model','physical-connections-1')}window.auditEvents=[];document.addEventListener('keydown',e=>{if(e.code==='KeyO')window.auditEvents.push(['key',e.isTrusted,e.ctrlKey])},true);document.addEventListener('click',e=>{if(e.target.id==='fileInput')window.auditEvents.push(['input-click',e.isTrusted])},true);document.addEventListener('cancel',e=>{if(e.target.id==='fileInput')window.auditEvents.push(['cancel',e.isTrusted])},true)});
const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(e.message));const ready=()=>p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));await p.goto(url);await ready();
const menu=p.locator('nav.desktop-nav details').filter({has:p.locator('summary').getByText('فایل',{exact:true})}).first();
const command=async s=>{await menu.locator('summary').click();await menu.locator('[data-desk-command="'+s+'"]').click()};
const sample=async()=>p.evaluate(async()=>{const r=indexedDB.open('room-designer-recovery',1);const db=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=no});try{const tx=db.transaction('backups');const get=k=>new Promise((ok,no)=>{const x=tx.objectStore('backups').get(k);x.onsuccess=()=>ok(x.result);x.onerror=no});const [mirror,meta]=await Promise.all([get('last'),get('last-meta')]);return {raw:localStorage.getItem('rd_last'),profiles:localStorage.getItem('rd_profiles'),svg:localStorage.getItem('rd_svg_drafts'),importJournal:localStorage.getItem('rd_pending_import'),revisionJournal:localStorage.getItem('rd_pending_revision'),mirror,meta};}finally{db.close()}});
const steady=async()=>{for(let j=0;j<20;j++){const s=await sample();if(s.raw&&s.raw===s.mirror)return s;await p.waitForTimeout(100)}throw Error('mirror never synchronized')};

const add=async code=>{await p.locator('#deskToolSearch').fill(code);await p.locator('[data-exact-part-number="'+code+'"]').click()};
const save=async(copy,name,comment)=>{await command(copy?'saveCopy':'save');await p.locator('#saveName').fill(name);await p.locator('#saveComment').fill(comment);await p.locator('[data-act="'+(copy?'commitCopy':'commitSave')+'"]').click()};
const settled=async()=>{await p.waitForFunction(()=>localStorage.getItem('rd_pending_revision')===null);return steady()};
const exportAsDownload=()=>p.evaluate(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,writable:true,value:undefined}));
const actualDownload=async(copy,name,comment)=>{await exportAsDownload();const received=p.waitForEvent('download',{timeout:5000});received.catch(()=>{});await save(copy,name,comment);const download=await received;assert.equal(await download.failure(),null);assert.match(download.suggestedFilename(),/\.nrd$/);const bytes=fs.readFileSync(await download.path());return {payload:JSON.parse(bytes),size:bytes.length}};
await add('CR3R-NE-L');await steady();
const r=await actualDownload(false,'Synthetic original','Original revision one');
assert.equal(r.payload.format,'roomdesigner-portable/v1');
assert.equal(r.payload.doc.revision,1);assert.equal(r.payload.doc.revisions[0].comment,'Original revision one');
assert.equal(r.payload.doc.devices.length,1);assert.ok(r.payload.assets.svg.length>0);
const first=await settled(), original=r.payload.doc.id, firstProfile=JSON.parse(first.profiles)[original];assert.equal(firstProfile.revision,1);
await add('CR3R-NE-L');
await p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')||'{}').devices?.length===2);
const priorCopy=await steady();assert.equal(JSON.parse(priorCopy.raw).devices.length,2);


await p.evaluate(({persistent})=>{
 const put=IDBObjectStore.prototype.put;window.auditMirror={attempts:0,aborts:0,writes:[]};
 IDBObjectStore.prototype.put=function(value,key){
  const r=put.call(this,value,key);
  if(this.name==='backups'&&key==='last-meta'&&(persistent||window.auditMirror.attempts===0)){
   window.auditMirror.attempts++;const tx=this.transaction;
   tx.addEventListener('abort',()=>{window.auditMirror.aborts++},{once:true});tx.abort();
  }else if(this.name==='backups'&&key==='last'){window.auditMirror.writes.push(JSON.parse(value).name)}
  return r;
 };
},{persistent:i===1});
const f=await actualDownload(true,'Copy with mirror failure','Copy revision one');
await p.waitForFunction(()=>window.auditMirror.aborts===1);
const saved=await sample(),d=JSON.parse(saved.raw);assert.equal(d.id,f.payload.doc.id);assert.equal(d.devices.length,2);
assert.equal(saved.mirror,priorCopy.mirror);assert.deepEqual(saved.meta,priorCopy.meta);
assert.notEqual(saved.revisionJournal,null);
const journal=JSON.parse(saved.revisionJournal);assert.equal(journal.format,2);
assert.deepEqual(journal.previous,[['rd_profiles',priorCopy.profiles],['rd_last',priorCopy.raw]]);
assert.deepEqual(JSON.parse(saved.profiles)[original],firstProfile);
const ui=await p.evaluate(()=>({warning:document.querySelector('#backupNow').title,status:document.querySelector('#toast').textContent,backupVisible:document.querySelector('#backupNow').style.display!=='none',count:window.auditMirror.aborts}));

assert.equal(ui.backupVisible,true,'a retained revision with failed IndexedDB mirror needs visible recovery feedback');
assert.match(ui.warning,/Journal بازیابی.*فایل نقشه را صادر کنید/);
await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('آینه تأیید نشد'));
if(i===1){
 await add('CR3R-NE-L');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')).devices.length===3&&window.auditMirror.aborts===2);
}
const later=await sample();assert.equal(later.mirror,priorCopy.mirror);assert.equal(later.revisionJournal,saved.revisionJournal);
await p.reload();
const review=p.locator('#rdCrossStoreReview');await review.waitFor({state:'visible'});
assert.equal(await p.evaluate(()=>document.querySelector('#deskLeft').inert),true);
const compared=await sample();for(const k of ['raw','profiles','mirror','meta'])assert.deepEqual(compared[k],later[k]);
await exportAsDownload();
const packageReview=async (approve)=>{
 const dl=p.waitForEvent('download',{timeout:5000});dl.catch(()=>{});
 const decision=p.waitForEvent('dialog',{timeout:5000});decision.catch(()=>{});
 const click=review.getByRole('button',{name:'دریافت بسته هر دو نسخه'}).click();click.catch(()=>{});
 const sink=await decision;
 try{const item=await dl;assert.equal(await item.failure(),null);const dump=JSON.parse(fs.readFileSync(await item.path()));assert.equal(dump.format,'roomdesigner-cross-store-review/v1');assert.equal(dump.local,later.raw);assert.equal(dump.mirror,later.mirror);assert.deepEqual(dump.mirrorMeta,later.meta);assert.equal(dump.autoReconciled,false);}
 finally{await (approve?sink.accept():sink.dismiss());}
 await click;
};
await packageReview(false);
await review.getByText('ادامه کار تأیید نشد',{exact:false}).waitFor();assert.deepEqual(await sample(),compared);
await packageReview(true);await ready();
assert.equal((await sample()).raw,later.raw);
await add('CR3R-NE-L');await p.waitForFunction(n=>JSON.parse(localStorage.getItem('rd_last')).devices.length===n,(i===1?4:3));
const a=await steady();assert.equal(JSON.parse(a.raw).id,f.payload.doc.id);assert.deepEqual(a.profiles,later.profiles);
console.log(JSON.stringify({scenario:i===0?'mirror-abort-then-restart':'mirror-repeat-abort-then-restart-with-later-edit',version:b.version(),localCommitted:true,mirrorUnchangedBeforeRestart:true,journalBeforeRestart:true,blockedUntilReview:true,bothRawBytesExported:true,cancelPreservedBoth:true,confirmedLaterEditMirrored:true,ui}));
assert.deepEqual(errors,[]);
await ctx.close()
}
}finally{if(b)await b.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
