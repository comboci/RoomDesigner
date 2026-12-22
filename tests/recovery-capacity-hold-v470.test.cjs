'use strict';
// Static authored scenarios; execution requires owner-authorized runtime validation.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {IDBFactory}=require('fake-indexeddb'),{html,extractFunction}=require('./source-harness.cjs');
const HOLD='rd_recovery_hold_v469',MARKER='rd_workspace_restore_pending_v406',INTENT='workspace-restore-intent-v1',ARCHIVE='preserved-before-v325';
function api(){const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'..','storage-safety.js'),'utf8'),ctx);return ctx.RoomStorageSafety}
function storage(seed={}){const data=new Map(Object.entries(seed)),writes=[];return {data,writes,get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem(k,v){writes.push(k);data.set(k,String(v))},removeItem(k){writes.push(k);data.delete(k)}}}
function tx(db,mode,fn){return new Promise((resolve,reject)=>{const t=db.transaction('backups',mode),s=t.objectStore('backups');let result;fn(s,v=>{result=v});t.oncomplete=()=>resolve(result);t.onabort=()=>reject(t.error);t.onerror=()=>{}})}
const put=(db,k,v)=>tx(db,'readwrite',s=>s.put(v,k)),get=(db,k)=>tx(db,'readonly',(s,done)=>{const r=s.get(k);r.onsuccess=()=>done(r.result)});
test('open creates schema but no legacy recovery payload or archive',async()=>{const a=api(),db=await a.openRecoveryDb(new IDBFactory());try{assert.ok(db);assert.equal(await get(db,ARCHIVE),undefined)}finally{db.close()}});
test('legacy archive is created once from exact observed mirror and metadata',async()=>{const a=api(),db=await a.openRecoveryDb(new IDBFactory()),s=storage();try{
 await put(db,'last','before');await put(db,'last-meta',{generation:2});await a.ensureLegacyMirrorArchive(db,s);
 assert.deepEqual(await get(db,ARCHIVE),{mirror:'before',mirrorMeta:{generation:2}});
 await put(db,'last','after');await a.ensureLegacyMirrorArchive(db,s);assert.equal((await get(db,ARCHIVE)).mirror,'before');assert.deepEqual(s.writes,[])
}finally{db.close()}});
for(const source of ['hold','marker','intent'])test('legacy archive mutation refused with '+source,async()=>{const a=api(),db=await a.openRecoveryDb(new IDBFactory()),s=storage(source==='hold'?{[HOLD]:'review'}:source==='marker'?{[MARKER]:'prepare:x'}:{});try{
 if(source==='intent')await put(db,INTENT,{id:'x'});
 await assert.rejects(a.ensureLegacyMirrorArchive(db,s));assert.equal(await get(db,ARCHIVE),undefined);assert.deepEqual(s.writes,[])
}finally{db.close()}});
test('capacity inspection is read only and reports approximate quantities, not restore success',async()=>{const a=api(),db=await a.openRecoveryDb(new IDBFactory()),s=storage({rd_last:'abc',foreign:'x'});try{
 await put(db,'last','abc');const r=await a.inspectRecoveryCapacity(s,db,{quota:1024,usage:512});
 assert.equal(r.localTextBytes,20);assert.equal(r.localRecordCount,1);assert.equal(r.indexedRecordCount,1);assert.equal(r.quotaBytes,1024);assert.deepEqual(s.writes,[]);assert.equal(await get(db,ARCHIVE),undefined)
}finally{db.close()}});
test('unavailable storage and estimate remain unknown',async()=>{const r=await api().inspectRecoveryCapacity(null,null,{usage:Infinity,quota:-1});assert.equal(r.quotaBytes,null);assert.equal(r.usageBytes,null);assert.equal(r.localTextBytes,null);assert.equal(r.indexedRecordCount,null)});
test('hold release rejects confirmation without exact reopened file',async()=>{const a=api(),db=await a.openRecoveryDb(new IDBFactory()),s=storage({[HOLD]:'review',rd_last:'a'});try{
 const values=a.captureRecoveryHoldValues(s),authority=await a.readWorkspaceAuthority(db),raw=a.makeRecoveryHoldReviewBundle(values,authority);
 await assert.rejects(a.releaseRecoveryHoldAfterReview(db,s,values,authority));
 await assert.rejects(a.releaseRecoveryHoldAfterReview(db,s,values,authority,raw+' '));
 assert.equal(s.getItem(HOLD),'review');assert.deepEqual(s.writes,[])
}finally{db.close()}});
test('exact reopened file still fails if durable IDB evidence changed',async()=>{const a=api(),db=await a.openRecoveryDb(new IDBFactory()),s=storage({[HOLD]:'review',rd_last:'a'});try{
 const values=a.captureRecoveryHoldValues(s),authority=await a.readWorkspaceAuthority(db),raw=a.makeRecoveryHoldReviewBundle(values,authority);
 await put(db,'last','changed');await assert.rejects(a.releaseRecoveryHoldAfterReview(db,s,values,authority,raw));assert.equal(s.getItem(HOLD),'review');assert.deepEqual(s.writes,[])
}finally{db.close()}});
test('strict hold bundle rejects lossy numeric metadata rather than authorizing deletion',()=>{const a=api();for(const n of [NaN,Infinity,-0])assert.throws(()=>a.makeRecoveryHoldReviewBundle({[HOLD]:'review'},{intent:null,mirrorMeta:{generation:n}}))});
test('startup checks authority and hold before any legacy archive or migration',()=>{
 const guard=html.indexOf("if(migrationStorage.getItem('rd_recovery_hold_v469')!==null)"),replay=html.indexOf('await RoomStorageSafety.resumeWorkspaceRestore(startupDb,migrationStorage)'),archive=html.indexOf('await RoomStorageSafety.ensureLegacyMirrorArchive(startupDb,migrationStorage)');
 assert.ok(guard>=0&&guard<replay&&replay<archive&&archive<html.indexOf('RoomEquipment.migrateStorage(migrationStorage)',archive));
 assert.match(html,/if\(!replayedWorkspace\)await RoomStorageSafety\.ensureLegacyMirrorArchive/);
 assert.match(html,/const raw=await selected\.text\(\)/);assert.match(html,/releaseRecoveryHoldAfterReview\(reviewed\.db,reviewed\.storage,reviewed\.values,reviewed\.authority,raw\)/)
});

test('pending capacity plan proves logical growth without changing intent or archives',async()=>{
 const a=api(),db=await a.openRecoveryDb(new IDBFactory()),s=storage({rd_last:'abc',[MARKER]:'prepare:quota-plan'});
 try{
  const before=a.makeWorkspaceRecord(a.captureWorkspace(s),'before'),target=a.makeWorkspaceRecord({...before.values,rd_last:'abcdefgh'},'target');
  await put(db,ARCHIVE,{mirror:'original'});const expected=await a.readWorkspaceAuthority(db);
  await a.stageWorkspaceRestore(db,before,target,expected,'quota-plan',s);
  const durable=await a.readWorkspaceAuthority(db),plan=await a.inspectPendingWorkspaceCapacity(db,s);
  assert.equal(plan.growthChars,5);assert.equal(plan.shrinkChars,0);assert.equal(plan.netChars,5);assert.equal(plan.direction,'restore');
  assert.deepEqual(await a.readWorkspaceAuthority(db),durable);assert.deepEqual(await get(db,ARCHIVE),{mirror:'original'});assert.deepEqual(s.writes,[]);
  s.data.set('rd_last','foreign');await assert.rejects(a.inspectPendingWorkspaceCapacity(db,s));
  assert.deepEqual(await a.readWorkspaceAuthority(db),durable);assert.deepEqual(s.writes,[])
 }finally{db.close()}
});
test('pending capacity plan refuses missing intent and independent hold',async()=>{
 const a=api(),db=await a.openRecoveryDb(new IDBFactory()),s=storage({rd_last:'abc',[HOLD]:'review'});
 try{await assert.rejects(a.inspectPendingWorkspaceCapacity(db,s));assert.deepEqual(s.writes,[])}finally{db.close()}
});
