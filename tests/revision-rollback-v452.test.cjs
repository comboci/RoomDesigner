'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const range=(a,b,source=src)=>{const start=source.indexOf(a),end=source.indexOf(b,start+a.length);assert.ok(start>=0&&end>start);return source.slice(start,end)};
const checksumCode=range('function mirrorChecksum(','// V404-R:');
const mirrorChecksum=new Function(checksumCode+';return mirrorChecksum')();
const durableProof=range('function importDurableValues(','function importDurableSnapshot(');
const save=range('async function saveLocal(','function revisionMenu(');
const failed=range(' const lastSaved=saveAuto(true);',' // A successful Save As',save);
const rollbackStart=failed.indexOf('  doc=beforeRevisionSave;\n')+'  doc=beforeRevisionSave;\n'.length;
const rollbackEnd=failed.indexOf('\n  manualSaveFailed=true;persistenceStatus(false);',rollbackStart);
assert.ok(rollbackStart>30&&rollbackEnd>rollbackStart);
const source=failed.slice(rollbackStart,rollbackEnd);
const prior=JSON.stringify({id:'drawing',name:'prior',devices:[]}),newer=JSON.stringify({id:'drawing',name:'later',devices:[{id:'d'}]});
const oldProfiles=JSON.stringify({drawing:JSON.parse(prior)});
const fn=new Function('options','prior','newer','oldProfiles','mirrorChecksum',[
 'const {initialMirror=prior,restored=true,readFailed=false,invalidMeta=false,queued=false,mutateDuringRead=false,missingLocal=false}=options;',
 'const previousCurrentStorage=missingLocal?null:prior,previousProfilesStorage=oldProfiles;',
 "const data=new Map([['rd_last',previousCurrentStorage],['rd_profiles',oldProfiles],['rd_pending_revision','journal']]);",
 'let mirror=initialMirror,mirrorGeneration=1,documentEpoch=3,mirrorSaveOk=false,mirrorPending=false,manualSaveFailed=true,mirrorWrites=0,reads=0,priorQueueCompleted=false;',
 'const safeStorage={getItem:k=>data.get(k)??null},window={localStorage:safeStorage};let recoveryWritesBlocked=false;const revisionIntentRaw="journal";const notify=()=>{},persistenceStatus=()=>{},clearRecoveryJournal=k=>data.delete(k);',
 durableProof,
 'const mirrorOperation=async(_mode,raw)=>{mirrorWrites++;mirror=raw;return true};',
 "const readMirrorSnapshot=async()=>{reads++;if(mutateDuringRead)data.set('rd_profiles','later-profiles');return readFailed?null:{mirror,mirrorMeta:mirror==null?null:{length:mirror.length,checksum:invalidMeta?'00000000':mirrorChecksum(mirror)}}};",
 'let mirrorQueue=Promise.resolve().then(()=>{if(queued){mirror=newer;priorQueueCompleted=true}});',
 source,
 "return mirrorQueue.then(()=>({mirror,mirrorWrites,reads,priorQueueCompleted,journal:data.has('rd_pending_revision'),profiles:data.get('rd_profiles')}));"
].join('\n'));
const run=opts=>fn(opts,prior,newer,oldProfiles,mirrorChecksum);
test('divergent newer mirror is never overwritten; journal retained',async()=>{const r=await run({initialMirror:newer});assert.equal(r.mirror,newer);assert.equal(r.mirrorWrites,0);assert.equal(r.journal,true)});
test('aligned mirror verifies read only and clears journal',async()=>{const r=await run({});assert.equal(r.mirror,prior);assert.equal(r.mirrorWrites,0);assert.equal(r.reads,1);assert.equal(r.journal,false)});
test('unverified local rollback never writes mirror',async()=>{const r=await run({initialMirror:newer,restored:false});assert.equal(r.mirror,newer);assert.equal(r.mirrorWrites,0);assert.equal(r.journal,true)});
test('unavailable mirror read preserves journal',async()=>{const r=await run({readFailed:true});assert.equal(r.mirrorWrites,0);assert.equal(r.journal,true)});
test('corrupt mirror metadata prevents automatic cleanup',async()=>{const r=await run({invalidMeta:true});assert.equal(r.mirrorWrites,0);assert.equal(r.journal,true)});
test('earlier legitimate queued save is not undone by rollback',async()=>{const r=await run({queued:true});assert.equal(r.priorQueueCompleted,true);assert.equal(r.mirror,newer);assert.equal(r.mirrorWrites,0);assert.equal(r.journal,true)});
test('profiles changed during mirror verification preserves journal',async()=>{const r=await run({mutateDuringRead:true});assert.equal(r.profiles,'later-profiles');assert.equal(r.mirrorWrites,0);assert.equal(r.journal,true)});
test('missing local and different mirror preserved',async()=>{const r=await run({missingLocal:true,initialMirror:newer});assert.equal(r.mirror,newer);assert.equal(r.mirrorWrites,0);assert.equal(r.journal,true)});
test('both stores absent with no metadata can clear journal',async()=>{const r=await run({missingLocal:true,initialMirror:null});assert.equal(r.mirrorWrites,0);assert.equal(r.journal,false)});

// Execute the real saveLocal, strict saveAuto, safeStorage and journal helper together.
const saveAuto=range('function saveAuto(){','// Read-only detection:');
const safe=range('const safeStorage = {','\n\nrecoveryWritesBlocked=');
const helpers=range('function recoveryJournalPending()','async function saveLocal(')+range('function captureStorageShadow(','function commitSharedRoomState(');
const startup=range('let recoveryIncomplete=false;','// Explicit, non-destructive recovery acknowledgement');
const integration=new Function('options','structuredClone',[
 "const original={id:'drawing',name:'Prior',date:'2026-12-12',devices:[],walls:[],cables:[],revisions:[],revision:0};",
 "const later={...original,name:'Later',devices:[{id:'newer'}]};",
 'const before=JSON.stringify(original),newer=JSON.stringify(later),previousProfiles=JSON.stringify({drawing:original});',
 "let doc=structuredClone(original),profiles={drawing:structuredClone(original)},catalog=[],svgDrafts={},svgLibrary={},activeUser='audit',history=[],redoHistory=[];let drag=null,wireDrag=null,wallGesture=null,cableGesture=null,pinch=null,persistTimer=null;const clearTimeout=()=>{};",
 'let recoveryWritesBlocked=false,manualSaveFailed=false,rdLastBlocked=false,rdLastWarningShown=false,documentEpoch=0,mirrorGeneration=0,mirrorPending=false,mirrorSaveOk=false,primarySaveOk=true;',
 "const stored=new Map([['rd_last',before],['rd_profiles',previousProfiles]]),fallbackStore=new Map(),volatileStorageKeys=new Set(),invalidLocalData=new Set();",
 'let lastAttempts=0,mirror=options.aligned?before:newer,mirrorWrites=[],notices=[];if(options.shadowProfile){fallbackStore.set("rd_profiles",previousProfiles);volatileStorageKeys.add("rd_profiles");stored.set("rd_profiles","independent durable profile")}',
 "const window={localStorage:{getItem:k=>stored.get(k)??null,setItem(k,v){if(options.foreignOnProfile&&k==='rd_profiles'){stored.set('rd_pending_revision','foreign durable intent');throw Error('simulated quota')}if(k==='rd_last'&&++lastAttempts&&options.fail&&(lastAttempts===1||options.failRestore)){if(options.foreignOnLast)stored.set('rd_pending_revision','foreign durable intent');throw Error('simulated quota')}stored.set(k,String(v))},removeItem:k=>stored.delete(k)}};",
 safe,checksumCode,helpers,
 "const $=id=>id==='saveName'?{value:'Revision candidate'}:id==='saveComment'?{value:'test'}:{};",
 "const uid=()=> 'xnew-revision-452',normalizeSvgReferences=()=>{},ensureMeta=()=>{},snapshot=d=>({devices:d.devices,walls:d.walls,cables:d.cables}),diffSummary=()=> 'test',MAX_EMBEDDED_REVISIONS=20;",
 'const notify=m=>notices.push(m),persistenceStatus=()=>{},close=()=>{},updateHistoryControls=()=>{},file=async()=>true,buildPortableRoomEnvelope=()=>({});',
 'const readLocalJSON=(key,fallback,validate)=>{try{const v=JSON.parse(safeStorage.getItem(key));return validate(v)?v:fallback}catch(_){return fallback}};',
 'const mirrorOperation=async(_mode,v)=>{mirrorWrites.push(v);mirror=v;return true};',
 'const readMirrorSnapshot=async()=>({mirror,mirrorMeta:{length:mirror.length,checksum:mirrorChecksum(mirror)}});',
 'let mirrorQueue=Promise.resolve();',
 "if(options.unboundMarker){stored.set('rd_pending_import',JSON.stringify({format:3,previous:[['rd_last',before]],expected:[['rd_last',mirrorChecksum(before)]]}));stored.set('rd_import_committed',JSON.stringify({format:1,checksum:'00000000'}));doc=structuredClone(later)}",
 saveAuto,save,
 "return Promise.resolve(options.unboundMarker?saveAuto():saveLocal(false)).then(()=>mirrorQueue).then(()=>({before,newer,previousProfiles,mirror,mirrorWrites,notices,last:stored.get('rd_last'),profilesRaw:stored.get('rd_profiles'),doc,revisionJournal:stored.has('rd_pending_revision'),revisionRaw:stored.get('rd_pending_revision')??null,importJournal:stored.has('rd_pending_import'),marker:stored.get('rd_import_committed'),manualSaveFailed,recoveryWritesBlocked}));"
].join('\n'));
const runSave=opts=>integration(opts,x=>JSON.parse(JSON.stringify(x)));
test('strict quota failure in actual Revision save preserves newer independent mirror',async()=>{const r=await runSave({fail:true});assert.equal(r.last,r.before);assert.equal(r.profilesRaw,r.previousProfiles);assert.equal(r.doc.name,'Prior');assert.equal(r.mirror,r.newer);assert.equal(r.mirrorWrites.length,0);assert.equal(r.revisionJournal,true);assert.equal(r.manualSaveFailed,true)});
test('failed restoration cannot authorize a compensating write even with volatile fallback',async()=>{const r=await runSave({fail:true,failRestore:true});assert.equal(r.mirror,r.newer);assert.equal(r.mirrorWrites.length,0);assert.equal(r.revisionJournal,true)});
test('failed Revision with verified aligned stores can clear its journal without mirror write',async()=>{const r=await runSave({fail:true,aligned:true});assert.equal(r.last,r.before);assert.equal(r.mirror,r.before);assert.equal(r.mirrorWrites.length,0);assert.equal(r.revisionJournal,false);assert.equal(r.manualSaveFailed,true)});
test('successful Revision still commits both stores and clears journal',async()=>{const r=await runSave({});assert.equal(r.doc.revision,1);assert.equal(r.last,r.mirror);assert.equal(r.mirrorWrites.length,1);assert.equal(r.revisionJournal,false);assert.equal(JSON.parse(r.profilesRaw).drawing.revision,1)});
test('unbound legacy marker cannot be refreshed or consumed by autosave',async()=>{const r=await runSave({unboundMarker:true});assert.equal(r.importJournal,true);assert.equal(JSON.parse(r.marker).checksum,'00000000');assert.equal(r.recoveryWritesBlocked,true)});

// Startup recovery runs against actual journal validation and decision code.
const oldDoc=JSON.stringify({id:'drawing',name:'Old',devices:[],walls:[],cables:[]});
const laterDoc=JSON.stringify({id:'drawing',name:'Newer',devices:[{id:'later'}],walls:[],cables:[]});
const oldCatalog='[{"name":"old"}]',newCatalog='[{"name":"new"}]';
const oldProfile='{"drawing":{"id":"drawing","name":"old"}}',newProfile='{"drawing":{"id":"drawing","name":"new"}}';
function startupRun(values){
 const data=new Map(Object.entries(values)),writes=[],notices=[];
 const run=new Function('data','writes','notices',[
 'let recoveryWritesBlocked=false,manualSaveFailed=false,svgDrafts={},svgReferenceCache=new Map();const fallbackStore=new Map();',
 "const safeStorage={getItem:k=>data.get(k)??null,setItem(k,v){writes.push([k,v]);data.set(k,String(v));return true},removeItem(k){writes.push([k,null]);data.delete(k);return true}};",
 'const window={localStorage:safeStorage};const notify=m=>notices.push(m),svgArtwork=v=>v;',
 'const readLocalJSON=(key,fallback,validate)=>{try{const v=JSON.parse(safeStorage.getItem(key));return validate(v)?v:fallback}catch(_){return fallback}};',
 "const validateRoomDocument=v=>{if(!v||!Array.isArray(v.devices))throw Error('invalid');return v};",
 checksumCode,helpers,startup,
 'return {recoveryIncomplete,recoveryWritesBlocked,manualSaveFailed};'
 ].join('\n'));
 const state=run(data,writes,notices);return {data,writes,notices,state};
}
test('legacy Revision v1 does not overwrite later drawing or profile registry',()=>{
 const j={format:1,previous:[['rd_last',oldDoc],['rd_profiles',oldProfile]]};
 const r=startupRun({rd_last:laterDoc,rd_profiles:newProfile,rd_pending_revision:JSON.stringify(j)});
 assert.equal(r.data.get('rd_last'),laterDoc);assert.equal(r.data.get('rd_profiles'),newProfile);assert.equal(r.writes.length,0);assert.equal(r.state.recoveryWritesBlocked,true);
});
for(const format of [1,2])test('legacy Import v'+format+' cannot replay old drawing/catalog over newer stores',()=>{
 const j={format,previous:[['rd_last',oldDoc],['rd_catalog',oldCatalog]]};
 const r=startupRun({rd_last:laterDoc,rd_catalog:newCatalog,rd_pending_import:JSON.stringify(j)});
 assert.equal(r.data.get('rd_last'),laterDoc);assert.equal(r.data.get('rd_catalog'),newCatalog);assert.equal(r.writes.length,0);assert.equal(r.state.recoveryWritesBlocked,true);
});
const importIntent=(txId,expectedDoc=oldDoc)=>({format:3,...(txId?{txId}:{}),previous:[['rd_last',oldDoc],['rd_catalog',oldCatalog]],expected:[['rd_last',mirrorChecksum(expectedDoc)],['rd_catalog',mirrorChecksum(newCatalog)]]});
test('unbound v3 marker matching later document is not a commit proof',()=>{
 const j=importIntent(null),marker={format:1,checksum:mirrorChecksum(laterDoc)};
 const r=startupRun({rd_last:laterDoc,rd_catalog:newCatalog,rd_pending_import:JSON.stringify(j),rd_import_committed:JSON.stringify(marker)});
 assert.equal(r.data.get('rd_last'),laterDoc);assert.equal(r.writes.length,0);assert.equal(r.state.recoveryWritesBlocked,true);
});
test('unbound v3 journal with missing current drawing retains other stores unchanged',()=>{
 const j=importIntent(null);const r=startupRun({rd_catalog:newCatalog,rd_pending_import:JSON.stringify(j)});
 assert.equal(r.data.get('rd_catalog'),newCatalog);assert.equal(r.data.has('rd_last'),false);assert.equal(r.writes.length,0);assert.equal(r.state.recoveryWritesBlocked,true);
});
test('fully staged unbound v3 import remains recoverable using exact expected bytes',()=>{
 const j=importIntent(null,laterDoc);const r=startupRun({rd_last:laterDoc,rd_catalog:newCatalog,rd_pending_import:JSON.stringify(j)});
 assert.equal(r.data.get('rd_last'),laterDoc);assert.equal(r.data.has('rd_pending_import'),false);assert.equal(r.state.recoveryIncomplete,false);
});
test('bound v3 import marker and dependent stores still prove commit',()=>{
 const j=importIntent('xtransaction-452'),marker={format:1,txId:j.txId,checksum:mirrorChecksum(laterDoc)};
 const r=startupRun({rd_last:laterDoc,rd_catalog:newCatalog,rd_pending_import:JSON.stringify(j),rd_import_committed:JSON.stringify(marker)});
 assert.equal(r.data.get('rd_last'),laterDoc);assert.equal(r.data.has('rd_pending_import'),false);assert.equal(r.state.recoveryIncomplete,false);
});
test('modern Revision journal exact checksums still prove commit',()=>{
 const j={format:2,previous:[['rd_last',oldDoc],['rd_profiles',oldProfile]],expected:[['rd_last',mirrorChecksum(laterDoc)],['rd_profiles',mirrorChecksum(newProfile)]]};
 const r=startupRun({rd_last:laterDoc,rd_profiles:newProfile,rd_pending_revision:JSON.stringify(j)});
 assert.equal(r.data.has('rd_pending_revision'),false);assert.equal(r.data.get('rd_last'),laterDoc);assert.equal(r.state.recoveryIncomplete,false);
});

test('Revision preflight refuses a shadowed original Profile',async()=>{const r=await runSave({shadowProfile:true});assert.equal(r.last,r.before);assert.equal(r.profilesRaw,'independent durable profile');assert.equal(r.revisionJournal,false);assert.equal(r.mirrorWrites.length,0);assert.equal(r.manualSaveFailed,true)});
test('Profile write failure cannot delete a replacement Revision Journal',async()=>{const r=await runSave({foreignOnProfile:true});assert.equal(r.revisionRaw,'foreign durable intent');assert.equal(r.last,r.before);assert.equal(r.profilesRaw,r.previousProfiles);assert.equal(r.recoveryWritesBlocked,true);assert.equal(r.mirrorWrites.length,0)});
test('Strict primary failure cannot replay previous Profile over another transaction',async()=>{const r=await runSave({fail:true,aligned:true,foreignOnLast:true});assert.equal(r.revisionRaw,'foreign durable intent');assert.equal(r.last,r.before);assert.notEqual(r.profilesRaw,r.previousProfiles);assert.equal(r.recoveryWritesBlocked,true);assert.equal(r.mirrorWrites.length,0)});
