'use strict';
// Authored regression cases. NOT_RUN in the static audit cycle.
const {test}=require('node:test'),assert=require('node:assert/strict');
require('../storage-safety.js');
const api=global.RoomStorageSafety;
const INTENT='workspace-restore-intent-v1',COMMIT='workspace-commit-v1',RECEIPT='workspace-restore-receipt-v1',HISTORY='workspace-restore-history-v406:restore474',ARCHIVE='workspace-checkpoint-history-v406:older',HOLD='rd_recovery_hold_v469';
const clone=v=>v===undefined?undefined:structuredClone(v);
function storage(seed,limit=Infinity){
 const data=new Map(Object.entries(seed)),writes=[];
 const size=m=>[...m].reduce((n,[k,v])=>n+k.length+v.length,0);
 return {data,writes,get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,
  setItem(k,v){const next=new Map(data);next.set(k,String(v));if(size(next)>limit)throw Error('synthetic quota');writes.push([k,String(v)]);data.set(k,String(v))},
  removeItem(k){writes.push([k,null]);data.delete(k)}
 };
}
// FIFO request/commit fault adapter. Real IndexedDB browser validation remains pending.
function database(seed,fault={}){
 const data=new Map(Object.entries(seed)),requests=[];
 const db={data,requests,transaction(_name,mode){
  const view=new Map([...data].map(([k,v])=>[k,clone(v)])),queue=[];
  const tx={error:null,aborted:false,objectStore(){return store},abort(){if(this.aborted)return;this.aborted=true;Promise.resolve().then(()=>tx.onabort?.())}};
  function request(kind,key,value){
   const req={};queue.push(()=>{
    if(tx.aborted)return;
    requests.push({mode,kind,key});
    if(mode==='readwrite'&&fault.failKey===key&&fault.failKind===kind)throw Error('synthetic request quota');
    if(kind==='get')req.result=clone(view.get(key));
    else if(mode!=='readwrite')throw Error('readonly');
    else if(kind==='add'&&view.has(key))throw Error('constraint');
    else if(kind==='delete')view.delete(key);
    else view.set(key,clone(value));
    req.onsuccess?.()
   });return req
  }
  const store={get:k=>request('get',k),put:(v,k)=>request('put',k,v),add:(v,k)=>request('add',k,v),delete:k=>request('delete',k)};
  Promise.resolve().then(()=>{try{
   while(queue.length&&!tx.aborted)queue.shift()();if(tx.aborted)return;
   if(mode==='readwrite'&&fault.failCommit)throw Error('synthetic commit quota');
   if(mode==='readwrite'){data.clear();for(const [k,v] of view)data.set(k,v)}
   tx.oncomplete?.()
  }catch(error){tx.error=error;tx.abort()}});
  return tx
 }};
 return db
}
function record(id,extra){return api.makeWorkspaceRecord(Object.assign(Object.fromEntries(api.workspaceKeys.map(k=>[k,null])),extra),id,'2026-12-13T00:00:00Z')}
function setup({beforeExtra={rd_last:'A',rd_profiles:'old'},targetExtra={rd_last:'B',rd_profiles:'new'},localExtra={},direction='restore',fault={},limit=Infinity,meta={generation:1},seed={}}={}){
 const before=record('before',beforeExtra),target=record('target',targetExtra);
 const intent={format:1,id:'restore474',direction,before,target,priorCheckpoint:before,priorMirror:before.values.rd_last,priorMirrorMeta:meta};
 const initial=Object.fromEntries(Object.entries(before.values).filter(([,v])=>v!==null));
 const s=storage({...initial,[api.workspaceMarker]:intent.id,rd_preserved_migration_v325:'archive-preserved',...localExtra},limit);
 const db=database({[INTENT]:intent,[COMMIT]:before,last:intent.priorMirror,'last-meta':meta,[ARCHIVE]:{id:'older'},...seed},fault);
 return {before,target,intent,s,db,fault}
}
async function review(h){const r=api.captureWorkspaceRollbackReview(h.s,await api.readWorkspaceAuthority(h.db));return {r,raw:api.makeWorkspaceRollbackReviewBundle(r)}}
function unchanged(h){assert.equal(h.s.getItem('rd_last'),h.before.values.rd_last);assert.equal(h.s.getItem('rd_profiles'),h.before.values.rd_profiles);assert.deepEqual(h.s.writes,[]);assert.ok(h.db.data.has(INTENT));assert.equal(h.db.data.has(HISTORY),false)}

const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function scaledSafety(limit){
 const source=fs.readFileSync(path.join(__dirname,'..','storage-safety.js'),'utf8');
 assert.equal(source.split('workspaceIntentLimit=48000000').length,2);
 const sandbox={};
 vm.runInNewContext(source.replace('workspaceIntentLimit=48000000','workspaceIntentLimit='+limit),sandbox);
 return sandbox.RoomStorageSafety
}
test('compact rollback review preserves exact full intent, receipt and every mixed local value',async()=>{
 const h=setup({beforeExtra:{rd_last:'A'.repeat(10000),rd_profiles:'old'},targetExtra:{rd_last:'B'.repeat(10000),rd_profiles:'new'},localExtra:{rd_profiles:'new'},seed:{[RECEIPT]:{id:'prior',format:1}}});
 const {r,raw}=await review(h),bundle=JSON.parse(raw);
 assert.equal(bundle.format,'roomdesigner-workspace-rollback-review/v2');
 assert.deepEqual(bundle.intent,r.authority.intent);assert.deepEqual(bundle.receipt,r.authority.receipt);assert.equal(bundle.marker,r.marker);
 assert.equal(bundle.localValueSources.rd_last,'before');assert.equal(bundle.localValueSources.rd_profiles,'target');
 const observed=Object.fromEntries(api.workspaceKeys.map(k=>[k,bundle.intent[bundle.localValueSources[k]].values[k]]));
 assert.deepEqual(observed,r.values);assert.deepEqual(bundle.intent.priorCheckpoint,r.authority.checkpoint);assert.equal(bundle.intent.priorMirror,r.authority.mirror);assert.deepEqual(bundle.intent.priorMirrorMeta,r.authority.mirrorMeta);
 assert.ok(raw.length<api.serializeRawRecoveryRecord(r).length);
 assert.equal((await api.requestWorkspaceRollback(h.db,h.s,r,raw)).direction,'rollback');assert.deepEqual(h.s.writes,[]);assert.deepEqual(h.db.data.get(ARCHIVE),{id:'older'})
});
test('compact proof refuses omitted, mismatched and unknown authority fields',async()=>{
 const h=setup(),{r}=await review(h);
 for(const changed of [{...r,authority:{...r.authority,mirror:'other'}},{...r,authority:{...r.authority,foreign:'evidence'}},{...r,values:{...r.values,rd_last:'third'}}])assert.throws(()=>api.makeWorkspaceRollbackReviewBundle(changed));
 const missing=structuredClone(r);delete missing.authority.receipt;assert.throws(()=>api.makeWorkspaceRollbackReviewBundle(missing));
 assert.deepEqual(h.s.writes,[]);assert.equal(h.db.data.get(INTENT).direction,'restore')
});
test('changing one known local value invalidates the compact reopened proof',async()=>{
 const h=setup(),{r,raw}=await review(h);h.s.data.set('rd_profiles','new');
 await assert.rejects(api.requestWorkspaceRollback(h.db,h.s,r,raw));assert.equal(h.db.data.get(INTENT).direction,'restore');assert.deepEqual(h.s.writes,[])
});
test('known lossy prior evidence is rejected before prepare marker or IDB writes',async()=>{
 const h=setup({meta:{generation:NaN}});h.s.data.delete(api.workspaceMarker);h.db.data.delete(INTENT);
 const expected=await api.readWorkspaceAuthority(h.db),requests=h.db.requests.length;
 await assert.rejects(api.beginWorkspaceRestore(h.db,h.s,h.before,h.target,expected,'restore474'));
 assert.equal(h.s.getItem(api.workspaceMarker),null);assert.deepEqual(h.s.writes,[]);assert.equal(h.db.requests.length,requests);assert.equal(h.db.data.has(INTENT),false)
});
test('scaled intent at exact restore-only text ceiling is refused before prepare marker',async()=>{
 const limit=4096,small=scaledSafety(limit),base=setup({meta:{padding:''}});
 const n=limit-api.serializeRawRecoveryRecord(base.intent).length;assert.ok(n>0);
 const h=setup({meta:{padding:'x'.repeat(n)}});assert.equal(api.serializeRawRecoveryRecord(h.intent).length,limit);
 h.s.data.delete(api.workspaceMarker);h.db.data.delete(INTENT);
 const expected=await small.readWorkspaceAuthority(h.db);
 await assert.rejects(small.beginWorkspaceRestore(h.db,h.s,h.before,h.target,expected,'restore474'));
 assert.equal(h.s.getItem(api.workspaceMarker),null);assert.deepEqual(h.s.writes,[]);assert.equal(h.db.data.has(INTENT),false);assert.deepEqual(h.db.data.get(ARCHIVE),{id:'older'})
});
test('scaled legacy restore-only ceiling refuses direction change but retains valid intent',async()=>{
 const limit=4096,small=scaledSafety(limit),base=setup({meta:{padding:''}});
 const h=setup({meta:{padding:'x'.repeat(limit-api.serializeRawRecoveryRecord(base.intent).length)}});
 const r=small.captureWorkspaceRollbackReview(h.s,await small.readWorkspaceAuthority(h.db)),raw=small.makeWorkspaceRollbackReviewBundle(r);
 await assert.rejects(small.requestWorkspaceRollback(h.db,h.s,r,raw));assert.deepEqual(h.db.data.get(INTENT),h.intent);assert.deepEqual(h.s.writes,[]);assert.deepEqual(h.db.data.get(ARCHIVE),{id:'older'})
});
test('actual stage request fault after successful preflight retains prepare marker',async()=>{
 const h=setup({fault:{failKind:'add',failKey:INTENT}});h.s.data.delete(api.workspaceMarker);h.db.data.delete(INTENT);
 const expected=await api.readWorkspaceAuthority(h.db);
 await assert.rejects(api.beginWorkspaceRestore(h.db,h.s,h.before,h.target,expected,'restore474'));
 assert.equal(h.s.getItem(api.workspaceMarker),'prepare:restore474');assert.equal(h.s.getItem('rd_last'),'A');assert.equal(h.db.data.has(INTENT),false);assert.deepEqual(h.db.data.get(ARCHIVE),{id:'older'})
});
