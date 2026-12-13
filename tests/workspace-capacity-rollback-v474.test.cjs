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
test('shrink replacements precede growth under a fixed synthetic text budget',async()=>{
 const beforeExtra={rd_last:'A',rd_profiles:'P'.repeat(100)},targetExtra={rd_last:'B'.repeat(100),rd_profiles:'N'};
 const h=setup({beforeExtra,targetExtra});const limit=[...h.s.data].reduce((n,[k,v])=>n+k.length+v.length,0);
 const bounded=setup({beforeExtra,targetExtra,limit});
 assert.equal(await api.resumeWorkspaceRestore(bounded.db,bounded.s),true);
 assert.deepEqual(bounded.s.writes.filter(([k])=>k==='rd_last'||k==='rd_profiles').map(([k])=>k),['rd_profiles','rd_last']);
 assert.equal(bounded.s.getItem('rd_last'),targetExtra.rd_last);assert.equal(bounded.s.getItem('rd_preserved_migration_v325'),'archive-preserved');
 assert.deepEqual(bounded.db.data.get(ARCHIVE),{id:'older'})
});
for(const [kind,key] of [['add',HISTORY],['put',RECEIPT]])test('IDB request abort before projection: '+key,async()=>{
 const h=setup({fault:{failKind:kind,failKey:key}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));unchanged(h)
});
test('commit-level failure after projection retains intent; retry resolves it',async()=>{
 const h=setup({fault:{failCommit:true}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));
 assert.equal(h.s.getItem('rd_last'),'B');assert.equal(h.s.getItem(api.workspaceMarker),'restore474');
 assert.ok(h.db.data.has(INTENT));assert.equal(h.db.data.has(HISTORY),false);assert.equal(h.db.data.get('last'),'A');
 h.fault.failCommit=false;assert.equal(await api.resumeWorkspaceRestore(h.db,h.s),true);assert.equal(h.db.data.has(INTENT),false);assert.equal(h.db.data.get('last'),'B')
});
test('rollback preserves proven prior authority without redundant record writes',async()=>{
 const h=setup({direction:'rollback',localExtra:{rd_last:'B',rd_profiles:'new'}});
 assert.equal(await api.resumeWorkspaceRestore(h.db,h.s),true);
 const writes=h.db.requests.filter(x=>x.mode==='readwrite'&&x.kind!=='get').map(x=>[x.kind,x.key]);
 assert.deepEqual(writes,[['delete',INTENT],['add',HISTORY],['put',RECEIPT]]);
 assert.equal(h.s.getItem('rd_last'),'A');assert.equal(h.db.data.get('last'),'A');assert.deepEqual(h.db.data.get(COMMIT),h.before);assert.deepEqual(h.db.data.get(ARCHIVE),{id:'older'})
});
test('rollback request requires exact reopened content',async()=>{
 const h=setup(),{r,raw}=await review(h);
 await assert.rejects(api.requestWorkspaceRollback(h.db,h.s,r));await assert.rejects(api.requestWorkspaceRollback(h.db,h.s,r,raw+' '));
 assert.equal(h.db.data.get(INTENT).direction,'restore');assert.deepEqual(h.s.writes,[])
});
test('rollback request rejects a changed but known local state',async()=>{
 const h=setup(),{r,raw}=await review(h);h.s.data.set('rd_last','B');
 await assert.rejects(api.requestWorkspaceRollback(h.db,h.s,r,raw));assert.equal(h.db.data.get(INTENT).direction,'restore');assert.equal(h.s.getItem('rd_last'),'B')
});
test('rollback request rejects a changed receipt after export',async()=>{
 const h=setup(),{r,raw}=await review(h);h.db.data.set(RECEIPT,{id:'different'});
 await assert.rejects(api.requestWorkspaceRollback(h.db,h.s,r,raw));assert.equal(h.db.data.get(INTENT).direction,'restore')
});
test('rollback request rejects a new independent hold after export',async()=>{
 const h=setup(),{r,raw}=await review(h);h.s.data.set(HOLD,'review');
 await assert.rejects(api.requestWorkspaceRollback(h.db,h.s,r,raw));assert.equal(h.s.getItem(HOLD),'review');assert.equal(h.db.data.get(INTENT).direction,'restore')
});
test('verified rollback only changes direction, then normal replay completes',async()=>{
 const h=setup({localExtra:{rd_last:'B'}}),{r,raw}=await review(h);
 assert.equal((await api.requestWorkspaceRollback(h.db,h.s,r,raw)).direction,'rollback');
 assert.deepEqual(h.s.writes,[]);assert.equal(h.db.data.get('last'),'A');assert.deepEqual(h.db.data.get(ARCHIVE),{id:'older'});
 const again=await review(h),prior=h.db.requests.length;await api.requestWorkspaceRollback(h.db,h.s,again.r,again.raw);
 assert.equal(h.db.requests.slice(prior).some(x=>x.kind==='put'),false);
 assert.equal(await api.resumeWorkspaceRestore(h.db,h.s),true);assert.equal(h.s.getItem('rd_last'),'A');assert.equal(h.db.data.get(RECEIPT).direction,'rollback')
});
test('lossy foreign metadata cannot match null in prior authority',async()=>{
 const h=setup({meta:{generation:null},seed:{'last-meta':{generation:NaN}}});
 await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));unchanged(h);assert.equal(Number.isNaN(h.db.data.get('last-meta').generation),true)
});
test('incomplete prior intent fields fail closed before mutation',async()=>{
 const h=setup();delete h.db.data.get(INTENT).priorMirrorMeta;await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));unchanged(h)
});
test('strict raw serialization rejects array properties, holes and lossy values',()=>{
 const extra=[1];extra.hidden='evidence';
 for(const value of [extra,Array(1),{n:NaN},{n:-0},{n:Infinity},{n:undefined},new Map([['a','b']])])assert.throws(()=>api.serializeRawRecoveryRecord(value));
 assert.equal(api.serializeRawRecoveryRecord({a:[1,null,'text']}),'{"a":[1,null,"text"]}')
});
test('archive prune cannot alias a lossy record with a JSON null',async()=>{
 const h=setup();h.db.data.delete(INTENT);h.db.data.set(ARCHIVE,{n:NaN});
 await assert.rejects(api.removeExportedWorkspaceHistory(h.db,ARCHIVE,{n:null},()=>true));
 assert.equal(Number.isNaN(h.db.data.get(ARCHIVE).n),true)
});
