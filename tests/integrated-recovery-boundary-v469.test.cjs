'use strict';
// Authored static regression scenarios. Execution requires the owner-authorized test cycle.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {IDBFactory}=require('fake-indexeddb'),{html,extractFunction}=require('./source-harness.cjs');
const HOLD='rd_recovery_hold_v469',IMPORT='rd_pending_import',REVISION='rd_pending_revision',GEN='rd_save_generation',LAST='rd_last',MARKER='rd_import_committed';
const old=JSON.stringify({id:'drawing',name:'Old',date:'2026-12-12',devices:[],walls:[],cables:[]}),drawing={id:'drawing',name:'New',date:'2026-12-12',devices:[],walls:[],cables:[]},payload=JSON.stringify(drawing);
function local(seed={},fault={}){
 const data=new Map(Object.entries(seed)),writes=[],removals=[];
 return {data,writes,removals,get length(){return data.size},key:i=>[...data.keys()][i],getItem(k){if(fault.denyRead===k)throw Error('denied');return data.get(k)??null},setItem(k,v){writes.push(k);if(fault.failWrite===k)throw Error('quota');if(fault.noopWrite!==k)data.set(k,String(v))},removeItem(k){removals.push(k);if(fault.noopRemove!==k)data.delete(k);if(fault.denyAfterRemove===k)fault.denyRead=k}}
}
function openDb(){return new Promise((resolve,reject)=>{const req=new IDBFactory().open('v469',1);req.onupgradeneeded=()=>req.result.createObjectStore('backups');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function put(db,rows){return new Promise((resolve,reject)=>{const tx=db.transaction('backups','readwrite'),s=tx.objectStore('backups');for(const [k,v] of rows)s.put(v,k);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)})}
function get(db,key){return new Promise((resolve,reject)=>{const tx=db.transaction('backups','readonly'),req=tx.objectStore('backups').get(key);tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error)})}
const storageSource=html.slice(html.indexOf('const safeStorage = {'),html.indexOf('\n\nrecoveryWritesBlocked='));
const names=['mirrorChecksum','buildMirrorCommitMeta','classifyStorageReceipt','mirrorOperation','persistenceStatus','saveAuto','nextDurableSaveGeneration','mirrorRevisionProof','captureMirrorWritePermit','queueDrawingMirror','recoveryJournalPending','recoveryJournalObserved','latchRecoveryHold','recoveryOwnedWrite','clearRecoveryJournal','importDurableValues','importDurableSnapshot','importCommitMarker','durableImportCommit','revisionDurableSnapshot','validRecoveryJournal','schedulePdfImportMirror'];
function harness(s,db=null){
 const notices=[],backup={style:{},setAttribute(){}},title={};
 const ctx=vm.createContext({window:{localStorage:s},doc:JSON.parse(payload),documentEpoch:0,mirrorGeneration:0,mirrorPending:false,mirrorSaveOk:false,primarySaveOk:true,manualSaveFailed:false,recoveryWritesBlocked:false,rdLastBlocked:false,rdLastWarningShown:false,invalidLocalData:new Set(),volatileStorageKeys:new Set(),fallbackStore:new Map(),mirrorQueue:Promise.resolve(),mirrorDb:Promise.resolve(db),normalizeSvgReferences(){},notify:m=>notices.push(m),$:k=>k==='backupNow'?backup:title});
 vm.runInContext(storageSource+'\n'+names.map(extractFunction).join('\n'),ctx);
 return {ctx,backup,notices,safe:vm.runInContext('safeStorage',ctx)};
}
function safetyApi(){const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'..','storage-safety.js'),'utf8'),ctx);return ctx.RoomStorageSafety}
for(const raw of ['-1','1.5','1e3','Infinity','01','9007199254740991','9007199254740992'])test('noncanonical or exhausted Generation remains unknown: '+raw,()=>{
 const s=local({[LAST]:payload,[GEN]:raw}),h=harness(s);assert.equal(h.ctx.nextDurableSaveGeneration(payload),null);assert.equal(s.getItem(GEN),raw)
});
test('absent generation starts at one, valid generation increments with direct readback',()=>{
 const s=local({[LAST]:payload}),h=harness(s);assert.equal(h.ctx.nextDurableSaveGeneration(payload),1);assert.equal(s.getItem(GEN),'1');assert.equal(h.ctx.nextDurableSaveGeneration(payload),2)
});
test('no-op sidecar write cannot produce a receipt generation',()=>{
 const s=local({[LAST]:payload,[GEN]:'7'},{noopWrite:GEN}),h=harness(s);assert.equal(h.ctx.nextDurableSaveGeneration(payload),null);assert.equal(s.getItem(GEN),'7')
});
test('denied sidecar read or unrelated primary cannot produce a generation',()=>{
 const s=local({[LAST]:old,[GEN]:'7'}),h=harness(s);assert.equal(h.ctx.nextDurableSaveGeneration(payload),null);
 const denied=local({[LAST]:payload,[GEN]:'7'},{denyRead:GEN});assert.equal(harness(denied).ctx.nextDurableSaveGeneration(payload),null)
});
test('receipt does not claim generation for divergent primary or invalid numeric value',()=>{
 const h=harness(local()),c=h.ctx;assert.equal(c.buildMirrorCommitMeta(payload,4,()=>old).generation,null);
 assert.equal(c.buildMirrorCommitMeta(payload,Infinity,()=>payload).generation,null);
 const valid=c.buildMirrorCommitMeta(payload,4,()=>payload);assert.equal(valid.generation,4);assert.equal(c.classifyStorageReceipt(payload,payload,{...valid,generation:-1}),'unverified')
});
test('ordinary primary failure still mirrors without inventing authority or generation',async()=>{
 const db=await openDb();try{
  await put(db,[['last',old]]);const s=local({[LAST]:old},{failWrite:LAST}),h=harness(s,db);
  assert.equal(h.ctx.saveAuto(),false);await h.ctx.mirrorQueue;
  assert.equal(await get(db,'last'),payload);assert.equal((await get(db,'last-meta')).generation,null);assert.equal(s.getItem(LAST),old);assert.equal(h.ctx.manualSaveFailed,true)
 }finally{db.close()}
});
test('successful ordinary save commits pair and proven generation',async()=>{
 const db=await openDb();try{const s=local({[LAST]:old}),h=harness(s,db);assert.equal(h.ctx.saveAuto(),true);await h.ctx.mirrorQueue;assert.equal(await get(db,'last'),payload);const meta=await get(db,'last-meta');assert.equal(meta.generation,1);assert.equal(meta.primaryObservation,'matched');assert.equal(h.ctx.mirrorSaveOk,true)}finally{db.close()}
});
test('queue does not overwrite existing mirror after foreign journal appears before execution',async()=>{
 const db=await openDb();try{await put(db,[['last',old]]);const s=local({[LAST]:old}),h=harness(s,db);let release;h.ctx.mirrorQueue=new Promise(r=>release=r);assert.equal(h.ctx.saveAuto(),true);s.setItem(IMPORT,'foreign');release();await h.ctx.mirrorQueue;assert.equal(await get(db,'last'),old);assert.equal(s.getItem(IMPORT),'foreign');assert.ok(s.getItem(HOLD));assert.equal(h.ctx.recoveryWritesBlocked,true)}finally{db.close()}
});
test('IDB-only workspace intent aborts queued last write even without local marker',async()=>{
 const db=await openDb();try{await put(db,[['last',old],['workspace-restore-intent-v1',{id:'pending'}]]);const s=local({[LAST]:old}),h=harness(s,db);assert.equal(h.ctx.saveAuto(),true);await h.ctx.mirrorQueue;assert.equal(await get(db,'last'),old);assert.equal((await get(db,'workspace-restore-intent-v1')).id,'pending');assert.equal(h.ctx.recoveryWritesBlocked,true);assert.equal(s.getItem(HOLD),null)}finally{db.close()}
});
test('Import marker write failure never reaches mirror queue',async()=>{
 const db=await openDb();try{
  await put(db,[['last',old]]);const s=local({[LAST]:old},{failWrite:MARKER}),h=harness(s,db),txId='xtransaction469';
  s.data.set(IMPORT,JSON.stringify({format:3,txId,previous:[[LAST,null]],expected:[[LAST,h.ctx.mirrorChecksum(old)]]}));
  s.data.set(MARKER,JSON.stringify({format:1,txId,checksum:h.ctx.mirrorChecksum(old)}));
  assert.equal(h.ctx.saveAuto(),true);await h.ctx.mirrorQueue;assert.equal(await get(db,'last'),old);assert.ok(s.getItem(IMPORT));assert.ok(s.getItem(HOLD));assert.equal(h.ctx.manualSaveFailed,true)
 }finally{db.close()}
});
test('stale rejected callback cannot modify the current generation',async()=>{
 const s=local({[LAST]:payload}),h=harness(s);let reject,entered;const started=new Promise(r=>entered=r);
 h.ctx.mirrorOperation=()=>{entered();return new Promise((_r,j)=>reject=j)};
 h.ctx.mirrorGeneration=1;h.ctx.queueDrawingMirror(1,payload,null,()=>true,true,()=>assert.fail('stale completion'));
 await started;h.ctx.mirrorGeneration=2;h.ctx.manualSaveFailed=false;h.ctx.mirrorPending=true;reject(Error('stale'));await h.ctx.mirrorQueue;
 assert.equal(h.ctx.manualSaveFailed,false);assert.equal(h.ctx.mirrorPending,true);assert.equal(s.getItem(HOLD),null)
});
test('current thrown completion keeps unresolved Import warning and latch',async()=>{
 const s=local({[LAST]:payload,[IMPORT]:'intent'}),h=harness(s);h.ctx.mirrorOperation=async()=>{throw Error('failure')};h.ctx.mirrorGeneration=1;
 h.ctx.queueDrawingMirror(1,payload,null,()=>true,true,()=>assert.fail('not committed'));await h.ctx.mirrorQueue;
 assert.equal(h.ctx.manualSaveFailed,true);assert.equal(h.ctx.recoveryWritesBlocked,true);assert.ok(s.getItem(HOLD));assert.notEqual(h.backup.style.display,'none')
});
test('journal retirement stages exact raw evidence before removal and clears hold only on proof',()=>{
 const s=local({[IMPORT]:'original'}),h=harness(s);assert.equal(h.ctx.clearRecoveryJournal(IMPORT),true);assert.ok(s.writes.includes(HOLD));assert.equal(s.getItem(IMPORT),null);assert.equal(s.getItem(HOLD),null)
});
test('quota denial when preparing hold retains journal and blocks managed settings',()=>{
 const s=local({[IMPORT]:'original'},{failWrite:HOLD}),h=harness(s);assert.equal(h.ctx.clearRecoveryJournal(IMPORT),false);assert.equal(s.getItem(IMPORT),'original');assert.equal(s.removals.includes(IMPORT),false);assert.equal(h.safe.recoveryHold,true);assert.equal(h.safe.recoveryHoldPersisted,false);assert.equal(h.safe.setItem('rd_workspace_dock_v1','{}'),false)
});
test('physical removal with denied post-read retains exact Journal in durable independent hold',()=>{
 const s=local({[IMPORT]:'original'},{denyAfterRemove:IMPORT}),h=harness(s);assert.equal(h.ctx.clearRecoveryJournal(IMPORT),false);assert.equal(s.data.has(IMPORT),false);assert.equal(JSON.parse(s.getItem(HOLD)).raw,'original');assert.equal(h.safe.setItem('rd_catalog','[]'),false)
});
test('verified owned recovery write can pass provisional journal gate but not independent hold',()=>{
 const s=local({[REVISION]:'owner',[LAST]:old}),h=harness(s);h.ctx.recoveryWritesBlocked=true;assert.equal(h.safe.setItem(LAST,payload),false);assert.equal(h.ctx.recoveryOwnedWrite(LAST,payload,[[REVISION,'owner'],[IMPORT,null]]),true);
 h.ctx.latchRecoveryHold('independent');assert.equal(h.ctx.recoveryOwnedWrite(LAST,old,[[REVISION,'owner'],[IMPORT,null]]),false);assert.equal(s.getItem(LAST),payload)
});
test('unavailable IndexedDB is not an empty authority even without local marker',async()=>{await assert.rejects(safetyApi().resumeWorkspaceRestore(null,local({[LAST]:old})))});
test('independent hold blocks workspace capture and replay',async()=>{
 const api=safetyApi(),db=await openDb(),s=local({[LAST]:old,[HOLD]:'review'});try{assert.throws(()=>api.captureWorkspace(s));await assert.rejects(api.resumeWorkspaceRestore(db,s));assert.equal(s.getItem(LAST),old)}finally{db.close()}
});
test('reviewed hold release requires unchanged local and IDB evidence',async()=>{
 const api=safetyApi(),db=await openDb(),s=local({[LAST]:old,[HOLD]:'review'});try{
  const values=api.captureRecoveryHoldValues(s),authority=await api.readWorkspaceAuthority(db);s.setItem(LAST,payload);
  await assert.rejects(api.releaseRecoveryHoldAfterReview(db,s,values,authority,api.makeRecoveryHoldReviewBundle(values,authority)));assert.equal(s.getItem(HOLD),'review');
  const current=api.captureRecoveryHoldValues(s);assert.equal(await api.releaseRecoveryHoldAfterReview(db,s,current,authority,api.makeRecoveryHoldReviewBundle(current,authority)),true);assert.equal(s.getItem(HOLD),null);assert.equal(s.getItem(LAST),payload)
 }finally{db.close()}
});
test('archive deletion rechecks local guard inside transaction and retains archive on change',async()=>{
 const api=safetyApi(),db=await openDb(),key='workspace-checkpoint-history-v406:old',value={id:'old'};try{
  await put(db,[[key,value]]);let calls=0;await assert.rejects(api.removeExportedWorkspaceHistory(db,key,value,()=>++calls===1));assert.deepEqual(await get(db,key),value)
 }finally{db.close()}
});
test('migration archive quota failure does not prune previously valid archive',()=>{
 const api=safetyApi(),key=api.archiveKey,previous=JSON.stringify({format:1,values:{[LAST]:old}}),s=local({[LAST]:payload,[key]:previous},{failWrite:key+':1'});
 assert.throws(()=>api.preserveMigration(s,'new-equip','new-connection',true));assert.equal(s.getItem(key),previous);assert.equal(s.getItem(LAST),payload);assert.deepEqual(s.removals,[])
});
test('explicit hold review never consumes a simultaneous workspace intent or its marker',async()=>{
 const api=safetyApi(),db=await openDb(),s=local({[LAST]:old,[HOLD]:'review',[api.workspaceMarker]:'prepare:pending'}),intent={id:'pending'};
 try{await put(db,[['workspace-restore-intent-v1',intent]]);const values=api.captureRecoveryHoldValues(s),authority=await api.readWorkspaceAuthority(db);
  assert.equal(await api.releaseRecoveryHoldAfterReview(db,s,values,authority,api.makeRecoveryHoldReviewBundle(values,authority)),true);
  assert.equal(s.getItem(HOLD),null);assert.equal(s.getItem(api.workspaceMarker),'prepare:pending');assert.deepEqual(await get(db,'workspace-restore-intent-v1'),intent)
 }finally{db.close()}
});
