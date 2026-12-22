'use strict';
// Authored regression cases only; runtime validation deferred.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {IDBFactory}=require('fake-indexeddb');
const HOLD='rd_recovery_hold_v469';
function api(){const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'..','storage-safety.js'),'utf8'),ctx);return ctx.RoomStorageSafety}
function storage(seed){const data=new Map(Object.entries(seed)),writes=[];return {writes,get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem(k,v){writes.push(k);data.set(k,String(v))},removeItem(k){writes.push(k);data.delete(k)}}}
const authority={checkpoint:null,intent:null,receipt:null,mirror:'original',mirrorMeta:null};
const values={[HOLD]:'review',rd_last:'x'.repeat(1000001)+' فارسی 😀'};
test('multipart evidence reconstructs exact records and deterministic order',()=>{
 const a=api(),parts=Array.from(a.makeRecoveryHoldReviewParts(values,authority)),groups=new Map();
 for(const raw of parts){const p=JSON.parse(raw),key=p.section+':'+p.key;assert.equal(p.format,'roomdesigner-recovery-hold-part/v1');assert.ok(p.data.length<=1000000);if(!groups.has(key))groups.set(key,[]);const group=groups.get(key);assert.equal(p.index,group.length);group.push(p)}
 for(const [section,record] of [['local',values],['authority',authority]])for(const key of Object.keys(record)){const group=groups.get(section+':'+key);assert.ok(group.every(p=>p.count===group.length));assert.deepEqual(JSON.parse(group.map(p=>p.data).join('')),record[key])}
 assert.equal(groups.size,Object.keys(values).length+Object.keys(authority).length);
 assert.ok(groups.get('local:rd_last').length>1);
 assert.equal(a.verifyRecoveryHoldReviewParts(values,authority,parts),true);
 assert.deepEqual(Array.from(a.makeRecoveryHoldReviewParts({...values}, {...authority})),parts)
});
for(const [name,mutate] of [
 ['missing',p=>p.slice(1)],['extra',p=>[...p,p[0]]],['duplicate replacing another',p=>[p[0],p[0],...p.slice(2)]],
 ['tampered',p=>[p[0]+' ',...p.slice(1)]],['reordered',p=>[p[1],p[0],...p.slice(2)]]
])test('rejects '+name+' parts',()=>{const a=api(),p=Array.from(a.makeRecoveryHoldReviewParts(values,authority));assert.equal(a.verifyRecoveryHoldReviewParts(values,authority,mutate(p)),false)});
test('rejects changed local or authority evidence',()=>{const a=api(),p=a.makeRecoveryHoldReviewParts(values,authority);assert.equal(a.verifyRecoveryHoldReviewParts({...values,rd_last:'changed'},authority,p),false);assert.equal(a.verifyRecoveryHoldReviewParts(values,{...authority,mirror:'changed'},p),false)});
test('unsupported evidence fails closed',()=>{const a=api();for(const n of [NaN,Infinity,-0])assert.throws(()=>a.makeRecoveryHoldReviewParts(values,{...authority,mirrorMeta:{generation:n}}))});
test('successful multipart verification is read-only and cannot authorize hold release',async()=>{
 const a=api(),db=await a.openRecoveryDb(new IDBFactory()),s=storage({[HOLD]:'review',rd_last:'original',rd_workspace_restore_pending_v406:'pending'});
 try{const v=a.captureRecoveryHoldValues(s),d=await a.readWorkspaceAuthority(db),parts=a.makeRecoveryHoldReviewParts(v,d);
 assert.equal(a.verifyRecoveryHoldReviewParts(v,d,parts),true);
 await assert.rejects(a.releaseRecoveryHoldAfterReview(db,s,v,d,parts));
 assert.equal(s.getItem(HOLD),'review');assert.equal(s.getItem('rd_workspace_restore_pending_v406'),'pending');assert.equal(s.getItem('rd_last'),'original');assert.deepEqual(s.writes,[])
 }finally{db.close()}
});
test('UI requires complete named files and current evidence without invoking release',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),start=html.indexOf('multiInput.onchange=async()=>'),end=html.indexOf("const capacity=document.createElement('button')",start);assert.ok(start>=0&&end>start);const body=html.slice(start,end);
 for(const fragment of ['files.length!==count','byName.size!==count','verifyRecoveryHoldReviewPartReader(reviewed.values,reviewed.authority,count,readPart)','checkMultipartCurrent(reviewed,readPart)','checkMultipartBaseline(reviewed)'])assert.ok(body.includes(fragment),fragment);
 assert.doesNotMatch(body,/releaseRecoveryHoldAfterReview|removeItem|location\.reload/)
});

test('sequential reader preserves exact parts and rejects incomplete or changed input',async()=>{
 const a=api(),parts=a.makeRecoveryHoldReviewParts(values,authority),seen=[];
 assert.equal(await a.verifyRecoveryHoldReviewPartReader(values,authority,parts.length,async i=>{seen.push(i);return parts[i]}),true);
 assert.deepEqual(seen,Array.from({length:parts.length},(_,i)=>i));
 assert.equal(await a.verifyRecoveryHoldReviewPartReader(values,authority,parts.length-1,i=>parts[i]),false);
 assert.equal(await a.verifyRecoveryHoldReviewPartReader(values,authority,parts.length,i=>i===1?'changed':parts[i]),false)
});

test('bounded string serialization matches native JSON at slice and part boundaries',()=>{
 const a=api();
 for(const value of ['', 'x'.repeat(65535)+'😀', 'x'.repeat(999998)+'😀', '\uD800x\uDC00', ('"\\\n\t\u0000 فارسی 😀').repeat(100000)]){
  const v={[HOLD]:'review',rd_last:value},parts=Array.from(a.iterateRecoveryHoldReviewParts(v,authority)).map(JSON.parse).filter(p=>p.section==='local'&&p.key==='rd_last');
  const raw=JSON.stringify(value);
  assert.equal(parts.length,Math.ceil(raw.length/1000000));
  for(let i=0;i<parts.length;i++){assert.equal(parts[i].index,i);assert.equal(parts[i].count,parts.length);assert.equal(parts[i].data,raw.slice(i*1000000,(i+1)*1000000))}
 }
});

test('nested inert JSON preserves native ordering, escaping and v1 part boundaries',()=>{
 const a=api(),shared={text:'"\\\n فارسی 😀'.repeat(100000)},nullProto=Object.assign(Object.create(null),{z:1,a:true});
 const record={z:[null,false,1e-7,shared,[],{}],10:'ten',2:'two',a:{shared,nullProto,'\uD800':'\uDC00'}};
 const parts=Array.from(a.iterateRecoveryHoldReviewParts({[HOLD]:'review'},{...authority,mirrorMeta:record})).map(JSON.parse).filter(p=>p.section==='authority'&&p.key==='mirrorMeta');
 const raw=JSON.stringify(record);assert.equal(parts.length,Math.ceil(raw.length/1000000));
 for(let i=0;i<parts.length;i++){assert.equal(parts[i].index,i);assert.equal(parts[i].count,parts.length);assert.equal(parts[i].data,raw.slice(i*1000000,(i+1)*1000000))}
});
test('nested unsupported data and dynamic serialization fail closed',()=>{
 const a=api(),cycle={};cycle.self=cycle;
 const hidden=Object.defineProperty({},'hidden',{value:1}),accessor=Object.defineProperty({},'x',{enumerable:true,get(){throw Error('must not invoke')}});
 for(const record of [cycle,hidden,accessor,{a:[,1]},{a:undefined},{a:NaN},{a:-0},{a:1n},{a:new Date()}, {a:new Map()}, {a:{toJSON(){return 1}}}, {a:{[Symbol('x')]:1}}]){
  assert.throws(()=>Array.from(a.iterateRecoveryHoldReviewParts({[HOLD]:'review'},{...authority,mirrorMeta:record})))
 }
});

test('explicit traversal handles deeply nested arrays without recursive call stack',()=>{
 const a=api(),depth=20000;let record=0;for(let i=0;i<depth;i++)record=[record];
 const parts=Array.from(a.iterateRecoveryHoldReviewParts({[HOLD]:'review'},{...authority,mirrorMeta:record})).map(JSON.parse).filter(p=>p.section==='authority'&&p.key==='mirrorMeta');
 assert.equal(parts.map(p=>p.data).join(''),'['.repeat(depth)+'0'+']'.repeat(depth))
});
test('fresh snapshots are scoped to exact comparison helpers',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),start=html.indexOf('async function checkMultipartCurrent'),end=html.indexOf('multiExport.onclick',start);assert.ok(start>=0&&end>start);
 const helper=html.slice(start,end);assert.ok(helper.includes('readWorkspaceAuthority(reviewed.db)'));assert.ok(helper.includes('captureRecoveryHoldValues(reviewed.storage)'));assert.ok(helper.includes('verifyRecoveryHoldReviewPartReader(values,authority,reviewed.count,readPart)'));assert.ok(helper.includes('compareRecoveryHoldAuthority(reviewed.db,reviewed.authority)'));
 assert.doesNotMatch(helper,/releaseRecoveryHoldAfterReview|removeItem/)
});

test('recordwise authority comparison detects changed mirror without writes',async()=>{
 const a=api(),db=await a.openRecoveryDb(new IDBFactory());
 try{
  const before=await a.readWorkspaceAuthority(db);
  assert.equal(await a.compareRecoveryHoldAuthority(db,before),true);
  await new Promise((resolve,reject)=>{const tx=db.transaction('backups','readwrite');tx.objectStore('backups').put('changed','last');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)});
  const changed=await a.readWorkspaceAuthority(db);
  assert.equal(await a.compareRecoveryHoldAuthority(db,before),false);
  assert.equal(await a.compareRecoveryHoldAuthority(db,changed),true);
  assert.deepEqual(await a.readWorkspaceAuthority(db),changed)
 }finally{db.close()}
});
test('local capture rejects changed values during second read without writes',()=>{
 const a=api(),s=storage({[HOLD]:'review',rd_last:'original'}),get=s.getItem;let reads=0;
 s.getItem=k=>k==='rd_last'&&++reads>1?'changed':get(k);
 assert.throws(()=>a.captureRecoveryHoldValues(s));assert.deepEqual(s.writes,[])
});
