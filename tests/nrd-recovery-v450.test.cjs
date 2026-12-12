'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const range=(start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a+start.length);assert.ok(a>=0&&b>a);return src.slice(a,b)};
const checksumSource=range('function mirrorChecksum(', '// V404-R:');
const checksum=new Function(checksumSource+';return mirrorChecksum')();
const startup=range("const pendingImport=readLocalJSON('rd_pending_import'",'// Invalid, future-schema');
const validator=range(src.includes('function importDurableValues(')?'function importDurableValues(':'function validRecoveryJournal(', 'async function saveLocal(');
const saveSource=range('function saveAuto(){','// Read-only detection:');
const makeDoc=name=>JSON.stringify({id:'doc-1',name,date:'2026-12-12',devices:[],walls:[],cables:[]});
const catalog='[{"name":"imported"}]',types='{"knx":{"name":"KNX","color":"#123"}}',staged=makeDoc('Imported'),later=makeDoc('Later edit'),previous=makeDoc('Previous');
const transaction='ximport-transaction-450',oldTransaction='xold-transaction-449';
function journal(scope,txId=transaction){
 const next=[['rd_last',staged],['rd_catalog',catalog],['rd_types',types]];
 const data=scope==='pdf'?next.slice(0,1):next;
 return {format:3,txId,...(scope==='pdf'?{scope}:{}),previous:data.map(([key])=>[key,key==='rd_last'?previous:null]),expected:data.map(([key,value])=>[key,checksum(value)])};
}
function storeOf({current=later,cat=catalog,kind='generic',marker=transaction,intent=journal(kind)}={}){
 const data=new Map([['rd_last',current],['rd_catalog',cat],['rd_types',types],['rd_pending_import',JSON.stringify(intent)]]);
 if(marker!==null)data.set('rd_import_committed',JSON.stringify({format:1,txId:marker,checksum:checksum(current)}));
 return data;
}
function storage(data,fail=false){return {getItem:k=>data.get(k)??null,setItem(k,v){if(fail&&k==='rd_last')return false;data.set(k,String(v));return true},removeItem(k){data.delete(k);return true}}}
function readLocalJSON(s,k,fallback,validate){try{const v=JSON.parse(s.getItem(k));return validate(v)?v:fallback}catch(_){return fallback}}
function startupRun(data){
 const safeStorage=storage(data),notices=[];
 const run=new Function('safeStorage','window','mirrorChecksum','readLocalJSON','validateRoomDocument','clearRecoveryJournal','notify',
 'let conflictingRecoveryJournals=false,recoveryIncomplete=false,recoveryWritesBlocked=false,manualSaveFailed=false,svgDrafts={},svgReferenceCache=new Map();'+validator+startup+';return {recoveryIncomplete,manualSaveFailed}');
 const result=run(safeStorage,{localStorage:safeStorage},checksum,(...a)=>readLocalJSON(safeStorage,...a),v=>{if(!v||!Array.isArray(v.devices))throw Error('invalid');return v},k=>safeStorage.removeItem(k),m=>notices.push(m));
 return {result,notices};
}
async function saveRun(data,{fail=false,strict=false}={}){
 const safeStorage=storage(data,fail),mirrors=[],notices=[];
 const run=new Function('safeStorage','window','mirrorChecksum','readLocalJSON','mirrorOperation','notify','clearRecoveryJournal','initial','strict',
 "let doc=JSON.parse(initial),documentEpoch=0,mirrorGeneration=0,mirrorQueue=Promise.resolve(),mirrorSaveOk=false,mirrorPending=false,manualSaveFailed=false,primarySaveOk=true,rdLastBlocked=false,rdLastWarningShown=false,recoveryWritesBlocked=false;const recoveryJournalPending=()=>safeStorage.getItem('rd_pending_import')!==null;const normalizeSvgReferences=()=>{},persistenceStatus=()=>{},$=()=>({});"+validator+saveSource+";const saved=saveAuto(strict);return mirrorQueue.then(()=>({saved,manualSaveFailed,recoveryWritesBlocked}));");
 const result=await run(safeStorage,{localStorage:safeStorage},checksum,(...a)=>readLocalJSON(safeStorage,...a),async(_mode,v)=>{mirrors.push(v);return true},m=>notices.push(m),k=>safeStorage.removeItem(k),later,strict);
 return {result,mirrors,notices};
}
test('startup retains valid later drawing and journal when catalog does not match',()=>{
 const data=storeOf({cat:'[{"name":"uncommitted"}]'});const r=startupRun(data);
 assert.equal(data.get('rd_last'),later);assert.equal(r.result.recoveryIncomplete,true);assert.ok(data.has('rd_pending_import'));
});
test('startup cannot accept a marker belonging to an earlier transaction',()=>{
 const data=storeOf({marker:oldTransaction});const r=startupRun(data);
 assert.equal(data.get('rd_last'),later);assert.equal(r.result.recoveryIncomplete,true);assert.ok(data.has('rd_pending_import'));
});
test('legacy generic import cannot accept a stale PDF transaction marker',()=>{
 const intent=journal('generic');delete intent.txId;
 const data=storeOf({intent,marker:oldTransaction});const r=startupRun(data);
 assert.equal(data.get('rd_last'),later);assert.equal(r.result.recoveryIncomplete,true);assert.ok(data.has('rd_pending_import'));
});
test('startup accepts a matching marker and matching dependent stores',()=>{
 const data=storeOf();const r=startupRun(data);assert.equal(r.result.recoveryIncomplete,false);assert.equal(data.has('rd_pending_import'),false);
});
test('startup accepts fully staged generic import even before marker write',()=>{
 const data=storeOf({current:staged,marker:null});startupRun(data);assert.equal(data.get('rd_last'),staged);assert.equal(data.has('rd_pending_import'),false);
});
test('PDF without its own marker retains rollback semantics',()=>{
 const data=storeOf({current:staged,kind:'pdf',marker:oldTransaction});startupRun(data);
 assert.equal(data.get('rd_last'),previous);assert.ok(data.has('rd_pending_import'));
});
test('mirror completion retains journal when dependent catalog differs',async()=>{
 const data=storeOf({cat:'[{"name":"uncommitted"}]'});const r=await saveRun(data);
 assert.equal(r.result.saved,true);assert.equal(r.mirrors.length,1);assert.ok(data.has('rd_pending_import'));assert.equal(r.result.manualSaveFailed,true);
});
test('autosave does not refresh or consume stale marker from prior import',async()=>{
 const data=storeOf({marker:oldTransaction,current:staged});const original=data.get('rd_import_committed');await saveRun(data);
 assert.equal(data.get('rd_import_committed'),original);assert.ok(data.has('rd_pending_import'));
});
test('mirror completion clears journal only for exact transaction and side stores',async()=>{
 const data=storeOf();const r=await saveRun(data);assert.equal(r.result.saved,true);assert.equal(data.has('rd_pending_import'),false);
});
test('strict failed primary write never enqueues rejected payload in mirror',async()=>{
 const data=storeOf({current:staged});const r=await saveRun(data,{fail:true,strict:true});
 assert.equal(r.result.saved,false);assert.equal(r.mirrors.length,0);assert.equal(data.get('rd_last'),staged);
});
test('Revision and NRD import both use the strict primary save path',()=>{
 assert.ok(range('async function saveLocal(', 'function revisionMenu(').includes('const lastSaved=saveAuto(true);'));
 assert.ok(range('function applyRoomImport(', '// RR-006:').includes('const importPrimarySaved=saveAuto(true);'));
});
test('prepared imported types use exactly the canonical live representation',()=>{
 const prepare=range('function prepareRoomImport(', '// RD-024:');
 const defaults={ethernet:{name:'Ethernet',color:'#123'}};
 // Same normalization contract as connection-model.js, without loading the editor.
 const normalizer=source=>{const out={...source,...defaults};delete out.rs485_power;return out};
 const fn=new Function('defaults','types','catalog','svgDrafts','RoomConnections','RoomEquipment','validateRoomDocument','roomSvgReferenceIds','stagePortableRoomSvg','normalizeSvgReferences','structuredClone',
 prepare+';return prepareRoomImport({doc:{devices:[],walls:[],cables:[]},catalog:[],types:{ethernet:{name:"Imported override",color:"#abc"},rs485_power:{name:"Retired",color:"#fff"},knx:{name:"KNX",color:"#456"}}})');
 const candidate=fn(defaults,defaults,[],{assets:{},symbols:[],map:{}},{normalizeTypes:normalizer,resetCatalog:x=>x}, {release:'test'},x=>x,()=>new Set(),()=>{},()=>{},x=>JSON.parse(JSON.stringify(x)));
 assert.equal(candidate.typesJSON,JSON.stringify(normalizer(candidate.types)));assert.equal(candidate.types.ethernet.name,'Ethernet');assert.equal(Object.hasOwn(candidate.types,'rs485_power'),false);
});
test('new generic import journals and commit markers carry a shared transaction ID',()=>{
 const apply=range('function applyRoomImport(', '// RR-006:');
 assert.ok(apply.includes('txId:uid()'));assert.ok(apply.includes('txId:importIntent.txId'));
});
