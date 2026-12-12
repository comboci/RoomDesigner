'use strict';
// Deterministic extracted-source checks; the IDB adapter is not a real browser database.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),safetySource=fs.readFileSync(path.join(__dirname,'..','storage-safety.js'),'utf8');
function range(a,b){const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return html.slice(i,j)}
const global={};new Function('globalThis',safetySource)(global);
const api=global.RoomStorageSafety,commit='workspace-commit-v1',intentKey='workspace-restore-intent-v1',receiptKey='workspace-restore-receipt-v1',history=id=>'workspace-restore-history-v406:'+id;
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
function local(seed={},opts={}){
 const data=new Map(Object.entries(seed)),writes=[];
 return {data,writes,get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem(k,v){writes.push([k,String(v)]);if(opts.noop===k)return;data.set(k,String(v));opts.afterSet?.(k,v,data)},removeItem(k){writes.push([k,null]);if(opts.noopRemove===k)return;data.delete(k);opts.afterRemove?.(k,data)}}
}
// Small transaction adapter: requests execute in FIFO microtasks, writes publish
// together on completion, abort discards staged IDB writes. LocalStorage stays independent.
function database(seed={},hook){
 const data=new Map(Object.entries(seed)),transactions=[];let serial=0;
 const db={data,transactions,transaction(_name,mode){
  const n=++serial;hook?.({n,mode,data,phase:'open'});
  const view=new Map([...data].map(([k,v])=>[k,clone(v)])),queue=[];
  const tx={error:null,aborted:false,objectStore(){return store},abort(){if(this.aborted)return;this.aborted=true;Promise.resolve().then(()=>tx.onabort?.())}};
  function request(kind,key,value){
   const req={};queue.push(()=>{if(tx.aborted)return;
    if(kind==='get')req.result=clone(view.get(key));
    else if(mode!=='readwrite')throw Error('readonly');
    else if(kind==='add'&&view.has(key))throw Error('constraint');
    else if(kind==='delete')view.delete(key);
    else view.set(key,clone(value));
    req.onsuccess?.()
   });return req
  }
  const store={get:k=>request('get',k),put:(v,k)=>request('put',k,v),add:(v,k)=>request('add',k,v),delete:k=>request('delete',k)};
  transactions.push({n,mode});
  Promise.resolve().then(()=>{try{while(queue.length&&!tx.aborted)queue.shift()();if(tx.aborted)return;
   if(mode==='readwrite'){data.clear();for(const [k,v] of view)data.set(k,v)}
   hook?.({n,mode,data,phase:'complete'});tx.oncomplete?.()
  }catch(error){tx.error=error;tx.abort()}});
  return tx
 }};
 return db
}
function values(extra){return Object.assign(Object.fromEntries(api.workspaceKeys.map(k=>[k,null])),extra)}
function setup(opts={}){
 const s=local({rd_last:'A',rd_profiles:'old',rd_types:'old types'},opts.local),before=api.makeWorkspaceRecord(values({rd_last:'A',rd_profiles:'old',rd_types:'old types'}),'before'),target=api.makeWorkspaceRecord(values({rd_last:'B',rd_profiles:'new',rd_types:'new types'}),'target');
 const intent={format:1,id:'restore468',direction:'restore',before,target,priorCheckpoint:null,priorMirror:'A',priorMirrorMeta:null};
 const seed={last:'A',...opts.seed};if(!opts.noIntent)seed[intentKey]=intent;
 const db=database(seed,opts.hook);
 if(opts.marker!==false)s.data.set(api.workspaceMarker,opts.marker||'prepare:restore468');
 return {s,db,intent,before,target}
}
function untouched(h){assert.equal(h.s.getItem('rd_last'),'A');assert.equal(h.s.getItem('rd_profiles'),'old');assert.equal(h.s.getItem('rd_types'),'old types');assert.deepEqual(h.s.writes,[])}
test('Workspace refuses changed prior mirror before any local projection',async()=>{const h=setup({seed:{last:'independent mirror'}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));untouched(h);assert.equal(h.db.data.get('last'),'independent mirror');assert.ok(h.db.data.has(intentKey))});
test('Workspace refuses changed prior checkpoint before local projection',async()=>{const h=setup({seed:{[commit]:{independent:true}}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));untouched(h);assert.ok(h.db.data.has(intentKey))});
test('Workspace refuses a receipt that changes after intent read',async()=>{const h=setup({hook:({n,phase,data})=>{if(n===1&&phase==='complete')data.set(receiptKey,{format:1,id:'other',direction:'restore'})}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));untouched(h);assert.equal(h.db.data.get(receiptKey).id,'other');assert.ok(h.db.data.has(intentKey))});
test('Workspace refuses existing history ID before local projection',async()=>{const h=setup({seed:{[history('restore468')]:{existing:true}}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));untouched(h);assert.ok(h.db.data.has(intentKey));assert.equal(h.db.data.get(history('restore468')).existing,true)});
test('Workspace refuses competing intent replaced after read',async()=>{const h=setup({hook:({n,phase,data})=>{if(n===1&&phase==='complete'){const next={...data.get(intentKey),id:'other'};data.set(intentKey,next)}}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));untouched(h);assert.equal(h.db.data.get(intentKey).id,'other')});
test('Workspace refuses changed local prepare marker after reading intent',async()=>{let h;h=setup({hook:({n,phase})=>{if(n===1&&phase==='complete')h.s.data.delete(api.workspaceMarker)}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));untouched(h);assert.ok(h.db.data.has(intentKey))});
test('Workspace stops before subsequent keys when legacy Journal appears during projection',async()=>{const h=setup({local:{afterSet(k,v,data){if(k==='rd_last')data.set('rd_pending_import','foreign import')}}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));assert.equal(h.s.getItem('rd_last'),'B');assert.equal(h.s.getItem('rd_profiles'),'old');assert.equal(h.s.getItem('rd_types'),'old types');assert.equal(h.s.getItem('rd_pending_import'),'foreign import');assert.ok(h.db.data.has(intentKey));assert.equal(h.db.data.get('last'),'A')});
test('Workspace does not overwrite third-state Profile introduced during projection',async()=>{const h=setup({local:{afterSet(k,v,data){if(k==='rd_last')data.set('rd_profiles','independent profile')}}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));assert.equal(h.s.getItem('rd_profiles'),'independent profile');assert.equal(h.s.getItem('rd_types'),'old types');assert.ok(h.db.data.has(intentKey));assert.equal(h.db.data.get('last'),'A')});
test('Workspace marker cleanup failure leaves verified receipt and recoverable marker',async()=>{const h=setup({local:{noopRemove:api.workspaceMarker}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));assert.equal(h.s.getItem(api.workspaceMarker),'restore468');assert.equal(h.db.data.get(receiptKey).id,'restore468');assert.equal(h.db.data.get('last'),'B');assert.equal(h.db.data.has(intentKey),false)});
test('Workspace successful restore publishes exact target, history and receipt before marker removal',async()=>{const h=setup();assert.equal(await api.resumeWorkspaceRestore(h.db,h.s),true);assert.equal(h.s.getItem(api.workspaceMarker),null);assert.equal(h.s.getItem('rd_last'),'B');assert.equal(h.s.getItem('rd_profiles'),'new');assert.equal(h.db.data.get('last'),'B');assert.equal(h.db.data.get(receiptKey).id,'restore468');assert.equal(h.db.data.get(history('restore468')).before.values.rd_last,'A');assert.equal(h.db.data.has(intentKey),false)});
test('Workspace rollback preserves prior mirror and local snapshot',async()=>{const h=setup();h.s.data.set('rd_last','B');h.s.data.set('rd_profiles','new');h.db.data.set(intentKey,{...h.intent,direction:'rollback'});assert.equal(await api.resumeWorkspaceRestore(h.db,h.s),true);assert.equal(h.s.getItem('rd_last'),'A');assert.equal(h.s.getItem('rd_profiles'),'old');assert.equal(h.db.data.get('last'),'A');assert.equal(h.db.data.get(receiptKey).direction,'rollback');assert.equal(h.s.getItem(api.workspaceMarker),null)});
test('Workspace stage refuses receipt ID or history collision',async()=>{const h=setup({noIntent:true,marker:false,seed:{[history('restore468')]:{existing:true}}});const authority=await api.readWorkspaceAuthority(h.db);await assert.rejects(api.stageWorkspaceRestore(h.db,h.before,h.target,authority,'restore468'));assert.equal(h.db.data.has(intentKey),false);untouched(h)});
test('Workspace stage refuses receipt changed since authority capture',async()=>{const h=setup({noIntent:true,marker:false});const authority=await api.readWorkspaceAuthority(h.db);h.db.data.set(receiptKey,{format:1,id:'foreign',direction:'restore'});await assert.rejects(api.stageWorkspaceRestore(h.db,h.before,h.target,authority,'restore468'));assert.equal(h.db.data.has(intentKey),false);untouched(h)});
test('Workspace begin verifies prepare marker and original local bytes in staging transaction',async()=>{let h;h=setup({noIntent:true,marker:false,hook:({n,phase})=>{if(n===2&&phase==='open')h.s.data.set('rd_profiles','independent')}});const authority=await api.readWorkspaceAuthority(h.db);await assert.rejects(api.beginWorkspaceRestore(h.db,h.s,h.before,h.target,authority,'restore468'));assert.equal(h.s.getItem('rd_profiles'),'independent');assert.equal(h.s.getItem(api.workspaceMarker),'prepare:restore468');assert.equal(h.db.data.has(intentKey),false)});
test('Prepare marker with historical same-ID completion cannot be discarded',async()=>{const h=setup({noIntent:true,seed:{[history('restore468')]:{existing:true}}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));assert.equal(h.s.getItem(api.workspaceMarker),'prepare:restore468');untouched(h)});
test('Uncommitted prepare marker with no history/receipt still clears safely',async()=>{const h=setup({noIntent:true});assert.equal(await api.resumeWorkspaceRestore(h.db,h.s),false);assert.equal(h.s.getItem(api.workspaceMarker),null);assert.deepEqual(h.s.writes,[[api.workspaceMarker,null]])});
test('Workspace marker cleanup refuses newly appeared legacy Journal',async()=>{const h=setup({local:{afterRemove(k,data){if(k===api.workspaceMarker)data.set('rd_pending_revision','foreign revision')}}});await assert.rejects(api.resumeWorkspaceRestore(h.db,h.s));assert.equal(h.s.getItem('rd_pending_revision'),'foreign revision');assert.equal(h.db.data.get(receiptKey).id,'restore468')});
const startup=range('// V404-R: capture original mirror bytes before legacy startup writes.','\n}catch(error){\n const panel=');
async function migration(opts={}){
 const equipmentRelease='equip-current',connectionVersion='conn-current',seed={rd_last:'A',rd_profiles:'old',rd_equipment_release:opts.legacy?'old-equip':equipmentRelease,rd_connection_model:opts.legacy?'old-conn':connectionVersion};
 if(opts.pending)seed.rd_pending_import='pending-import';
 const s=local(seed),calls=[],window={localStorage:s};
 const mirrorDb=Promise.resolve({}),indexedDB={};
 const RoomStorageSafety={...api,resumeWorkspaceRestore:async()=>false,ensureLegacyMirrorArchive:async()=>true,readWorkspaceControl:async()=>({intent:opts.workspaceIntent?{id:'foreign'}:null})};
 const RoomConnections={version:connectionVersion,resetKey:'rd_storage_reset_physical_v1',resetBrowserData:storage=>{calls.push('reset');storage.setItem('rd_storage_reset_physical_v1','done')}};
 const RoomEquipment={release:equipmentRelease,migrateStorage:storage=>{calls.push('equipment');storage.setItem('rd_equipment_release',equipmentRelease)}};
 const preserveMirrorForMigration=async()=>{calls.push('preserve-mirror');if(opts.mutate)s.data.set('rd_last','independent');return !opts.mirrorFail};
 const fn=new Function('window','mirrorDb','indexedDB','RoomStorageSafety','RoomConnections','RoomEquipment','preserveMirrorForMigration','return (async()=>{'+startup+'\nreturn {ok:true,deferred:typeof startupMigrationDeferred!=="undefined"&&startupMigrationDeferred}}catch(error){return {ok:false,error:String(error)}}})()');
 const result=await fn(window,mirrorDb,indexedDB,RoomStorageSafety,RoomConnections,RoomEquipment,preserveMirrorForMigration);
 return {result,s,calls,archives:api.migrationArchiveEntries(s)}
}
test('Startup preserves current-model pending local recovery evidence before mutation',async()=>{const h=await migration({pending:true});assert.equal(h.result.ok,true);assert.equal(h.archives.length,1);assert.equal(JSON.parse(h.archives[0].raw).values.rd_pending_import,'pending-import');assert.deepEqual(h.calls,['preserve-mirror']);assert.equal(h.s.getItem('rd_storage_reset_physical_v1'),null)});
test('Startup legacy migration defers reset and equipment writes while Journal pending',async()=>{const h=await migration({pending:true,legacy:true});assert.equal(h.result.ok,true);assert.equal(h.result.deferred,true);assert.equal(h.s.getItem('rd_equipment_release'),'old-equip');assert.deepEqual(h.calls,['preserve-mirror']);assert.equal(h.archives.length,1)});
test('Startup migration does not mutate changed local bytes during mirror preservation',async()=>{const h=await migration({legacy:true,mutate:true});assert.equal(h.result.ok,false);assert.equal(h.s.getItem('rd_last'),'independent');assert.equal(h.s.getItem('rd_equipment_release'),'old-equip');assert.deepEqual(h.calls,['preserve-mirror'])});
test('Startup migration stops on newly observed workspace intent',async()=>{const h=await migration({legacy:true,workspaceIntent:true});assert.equal(h.result.ok,false);assert.equal(h.s.getItem('rd_equipment_release'),'old-equip');assert.deepEqual(h.calls,['preserve-mirror'])});
test('Startup migration mirror archive failure stops all version/reset writes',async()=>{const h=await migration({legacy:true,mirrorFail:true});assert.equal(h.result.ok,false);assert.equal(h.s.getItem('rd_equipment_release'),'old-equip');assert.equal(h.archives.length,1);assert.deepEqual(h.calls,['preserve-mirror'])});
test('Healthy legacy startup preserves originals before changing release markers',async()=>{const h=await migration({legacy:true});assert.equal(h.result.ok,true);assert.equal(h.s.getItem('rd_equipment_release'),'equip-current');assert.equal(h.archives.length,1);assert.deepEqual(h.calls,['preserve-mirror','reset','equipment'])});

const restoreUi=range('async function restoreWorkspaceRecord(input){','async function showWorkspaceRecovery(');
const durableValues=range('function importDurableValues(','function importDurableSnapshot(');
async function uiFailure(mode){
 const s=local({rd_last:'A',rd_profiles:'old'}),valuesBefore=api.captureWorkspace(s),doc={id:'drawing'},mirrorQueue=Promise.resolve(),documentEpoch=3,capture={values:valuesBefore,record:api.makeWorkspaceRecord(valuesBefore,'before'),state:{local:{rd_last:'A',rd_profiles:'old'},document:doc,epoch:documentEpoch,queue:mirrorQueue}};
 const window={localStorage:s,addEventListener(){},removeEventListener(){}},safeStorage={crossStoreWriteBlocked:false,getItem:k=>s.getItem(k)},notices=[],nodes=[];
 let authority={checkpoint:null,intent:null,receipt:null,mirror:'A',mirrorMeta:null},begun=false;
 const RoomStorageSafety={...api,readWorkspaceAuthority:async()=>{if(begun&&mode==='unreadable')throw Error('denied');return clone(authority)},beginWorkspaceRestore:async()=>{
  begun=true;
  if(mode==='intent')authority.intent={id:'independent'};
  if(mode==='receipt')authority.receipt={id:'independent'};
  if(mode==='local')s.data.set('rd_last','independent drawing');
  throw Error('stage failed')
 }};
 function node(){return {style:{},children:[],inert:false,append(...x){this.children.push(...x)},addEventListener(){},setAttribute(){},showModal(){},remove(){this.removed=true}}}
 const document={body:{children:[],append(x){nodes.push(x);this.children.push(x)}},createElement:node};
 const run=new Function('window','safeStorage','RoomStorageSafety','document','doc','documentEpoch','mirrorQueue','capture','notices',[
 'const recoveryWritesBlocked=false,recoveryJournalPending=()=>["rd_pending_import","rd_pending_revision","rd_workspace_restore_pending_v406"].some(k=>window.localStorage.getItem(k)!==null);',
 'const mirrorDb=Promise.resolve({}),location={reload(){throw Error("unexpected reload")}},notify=m=>notices.push(m),uid=()=>"test468",confirm=()=>true;',
 'const validateWorkspaceRestoreTarget=()=>({record:capture.record,summary:{name:"Test",profiles:0,shortcuts:0,symbols:0,users:0}}),captureWorkspaceForRecovery=()=>capture,workspaceCaptureUnchanged=()=>!safeStorage.crossStoreWriteBlocked,exportWorkspacePackage=async()=>true;',
 durableValues,restoreUi,
 'return restoreWorkspaceRecord({})'
 ].join('\n'));
 await run(window,safeStorage,RoomStorageSafety,document,doc,documentEpoch,mirrorQueue,capture,notices);
 return {blocked:safeStorage.crossStoreWriteBlocked,notices,s,nodes}
}
for(const mode of ['intent','receipt','local','unreadable'])test('Workspace failed stage cannot unlock on uncertain '+mode,async()=>{const r=await uiFailure(mode);assert.equal(r.blocked,true);assert.ok(r.nodes[0]);assert.equal(r.nodes[0].removed,undefined)});
test('Workspace failed stage with unchanged direct local and authority can safely release gate',async()=>{const r=await uiFailure('unchanged');assert.equal(r.blocked,false);assert.equal(r.nodes[0].removed,true);assert.equal(r.s.getItem('rd_last'),'A')});
