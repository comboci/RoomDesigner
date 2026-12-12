'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function range(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return src.slice(i,j)}
const safe=range('const safeStorage = {','\n\nrecoveryWritesBlocked=');
const checksumSource=range('function mirrorChecksum(','// V404-R:');
const helpers=range('function recoveryJournalPending()','async function saveLocal(');
const save=range('function saveAuto(){','// Read-only detection:');
const pdf=range('function schedulePdfImportMirror(','function commitPdfPageRecords(');
const startup=range("const pendingImport=readLocalJSON('rd_pending_import'",'// Invalid, future-schema');
const checksum=new Function(checksumSource+';return mirrorChecksum')();
const txId='ximport-transaction-466',otherId='xother-transaction-466';
const drawing=name=>JSON.stringify({id:'drawing',name,date:'2026-12-12',devices:[],walls:[],cables:[]});
function harness(options={}){
 const previous=drawing('Previous'),staged=drawing('Imported'),later=drawing('Later'),foreignDrawing=drawing('Independent');
 const payload=options.mode==='pdf'||options.mode==='startup'||options.exact?staged:later;
 const pdfScope=options.pdf||options.mode==='pdf';
 const rows=[['rd_last',staged],...pdfScope?[]:[['rd_catalog','[{"name":"imported"}]'],['rd_types','{"knx":{"name":"KNX"}}'],['rd_svg_drafts','{"symbols":[],"assets":{},"map":{}}']]];
 const intent={format:3,txId,...pdfScope?{scope:'pdf'}:{},previous:rows.map(([k])=>[k,k==='rd_last'?previous:null]),expected:rows.map(([k,v])=>[k,checksum(v)])};
 if(options.legacy)delete intent.txId;
 if(options.malformed)intent.expected=intent.expected.map((row,i)=>i===1?intent.expected[0]:row);
 const journal=JSON.stringify(intent),marker=JSON.stringify({format:1,txId:options.oldMarker?otherId:txId,checksum:options.staleChecksum?'00000000':checksum(staged)});
 const stored=new Map([...rows,['rd_pending_import',journal],['rd_import_committed',marker]]),fallbackStore=new Map(),volatileStorageKeys=new Set(),invalidLocalData=new Set();
 if(options.noMarker)stored.delete('rd_import_committed');
 if(options.realMismatch)stored.set('rd_catalog','[]');if(options.missingDrawing)stored.delete('rd_last');if(options.corruptDrawing)stored.set('rd_last','{corrupt independent drawing');if(options.previousDrawing)stored.set('rd_last',previous);
 const writes=[],removals=[],notices=[],mirrors=[];let deniedRead=null,importReads=0;
 function foreignFor(k){return k==='rd_last'?foreignDrawing:k==='rd_pending_import'?JSON.stringify({...intent,txId:otherId}):k==='rd_import_committed'?JSON.stringify({format:1,txId:otherId,checksum:checksum(foreignDrawing)}):'independent durable '+k}
 function inject(){
  const k=options.key;if(!k)return;
  if(options.fault==='hidden'){fallbackStore.delete(k);volatileStorageKeys.add(k);return}
  fallbackStore.set(k,stored.get(k));
  if(options.fault==='deny'){deniedRead=k;return}
  if(options.fault==='shadow'){volatileStorageKeys.add(k);stored.set(k,foreignFor(k));return}
  if(options.fault==='visible'){stored.set(k,foreignFor(k));return}
 }
 const window={localStorage:{getItem(k){if(k==='rd_pending_import'&&++importReads===2&&options.replaceOnParse)stored.set(k,foreignFor(k));if(k===deniedRead)throw Error('denied read');return stored.get(k)??null},setItem(k,v){writes.push([k,String(v)]);if(options.failMarkerWrite&&k==='rd_import_committed')throw Error('quota');stored.set(k,String(v))},removeItem(k){removals.push(k);if(options.failRemoval&&k==='rd_pending_import')throw Error('denied removal');if(options.noopRemoval===k)return;stored.delete(k);if(options.denyAfterRemoval===k)deniedRead=k;if(options.competingAfterRemoval&&k==='rd_pending_import')stored.set('rd_pending_revision','competing durable revision')}}};
 if(options.phase==='before'||options.mode==='startup')inject();
 const before=new Map(stored);
 const run=new Function('options','doc','window','stored','fallbackStore','volatileStorageKeys','invalidLocalData','notices','mirrors','removals','writes','journal','payload','txId','inject',[
 "let recoveryWritesBlocked=false,manualSaveFailed=false,rdLastBlocked=false,rdLastWarningShown=false,documentEpoch=0,mirrorGeneration=0,mirrorPending=false,mirrorSaveOk=false,primarySaveOk=true;",
 safe,checksumSource,helpers,
 "const normalizeSvgReferences=()=>{},persistenceStatus=()=>{},notify=m=>notices.push(m),$=()=>({});",
 "const readLocalJSON=(key,fallback,validate)=>{try{const v=JSON.parse(safeStorage.getItem(key));return validate(v)?v:fallback}catch(_){return fallback}};",
 "let mirrorQueue=Promise.resolve();const mirrorOperation=async(_mode,v)=>{mirrors.push(v);if(options.phase==='mirror')inject();return !options.failMirror};",
 save,pdf,
 "function runStartup(){let conflictingRecoveryJournals=false,recoveryIncomplete=false,svgDrafts={},svgReferenceCache=new Map();const validateRoomDocument=v=>{if(!Array.isArray(v?.devices))throw Error('invalid');return v},svgArtwork=v=>v;"+startup+";return recoveryIncomplete}",
 "return async()=>{let accepted=null,incomplete=null;if(options.mode==='startup')incomplete=runStartup();else if(options.mode==='pdf'){schedulePdfImportMirror(payload,journal,txId);await mirrorQueue}else{accepted=saveAuto(true);await mirrorQueue}return {accepted,incomplete,blocked:recoveryWritesBlocked,manualSaveFailed,remaining:stored.get('rd_pending_import')??null,visible:safeStorage.getItem('rd_pending_import'),marker:stored.get('rd_import_committed')??null,local:stored.get('rd_last'),removals,writes,mirrors,notices}};"
 ].join('\n'))(options,JSON.parse(payload),window,stored,fallbackStore,volatileStorageKeys,invalidLocalData,notices,mirrors,removals,writes,journal,payload,txId,inject);
 return {run,journal,marker,previous,staged,later,payload,stored,before,foreignFor};
}
function retained(h,r,changedKey=null){
 assert.equal(r.remaining,changedKey==='rd_pending_import'?h.foreignFor(changedKey):h.journal);
 assert.equal(r.removals.includes('rd_pending_import'),false);
 assert.equal(r.manualSaveFailed,true);assert.equal(r.blocked,true);
 if(changedKey)assert.equal(h.stored.get(changedKey),h.foreignFor(changedKey));
}
for(const key of ['rd_last','rd_catalog','rd_types','rd_svg_drafts','rd_pending_import','rd_import_committed']){
 test('Autosave mirror completion cannot clear Journal on shadow '+key,async()=>{
  const h=harness({phase:'mirror',fault:'shadow',key}),r=await h.run();assert.equal(r.accepted,true);retained(h,r,key);
 });
 test('Startup cannot consume Journal based on shadow '+key,async()=>{
  const h=harness({mode:'startup',fault:'shadow',key}),r=await h.run();assert.equal(r.incomplete,true);retained(h,r,key);assert.equal(r.writes.length,0);
 });
}
for(const key of ['rd_catalog','rd_import_committed','rd_pending_import']){
 test('Autosave mirror completion denies unavailable durable read '+key,async()=>{
  const h=harness({phase:'mirror',fault:'deny',key}),r=await h.run();retained(h,r);
 });
 test('Startup denies unavailable durable read '+key,async()=>{
  const h=harness({mode:'startup',fault:'deny',key}),r=await h.run();assert.equal(r.incomplete,true);retained(h,r);assert.equal(r.writes.length,0);
 });
}
for(const key of ['rd_last','rd_pending_import','rd_import_committed']){
 test('PDF mirror completion retains Journal and marker on shadow '+key,async()=>{
  const h=harness({mode:'pdf',phase:'mirror',fault:'shadow',key}),r=await h.run();retained(h,r,key);assert.equal(r.removals.includes('rd_import_committed'),false);
 });
}
test('PDF mirror completion denies unreadable durable marker',async()=>{
 const h=harness({mode:'pdf',phase:'mirror',fault:'deny',key:'rd_import_committed'}),r=await h.run();retained(h,r);assert.equal(r.marker,h.marker);
});
test('Before Autosave a shadow marker must not be overwritten to manufacture commit proof',async()=>{
 const h=harness({phase:'before',fault:'shadow',key:'rd_import_committed'}),r=await h.run();assert.equal(r.accepted,false);retained(h,r,'rd_import_committed');assert.ok(r.writes.every(([k])=>k==='rd_recovery_hold_v469'));assert.ok(h.stored.get('rd_recovery_hold_v469'));assert.equal(r.mirrors.length,0);
});
test('Before Autosave a stale owned marker must not be refreshed into proof',async()=>{
 const h=harness({staleChecksum:true}),r=await h.run();assert.equal(r.accepted,false);retained(h,r);assert.equal(r.marker,h.marker);assert.ok(r.writes.every(([k])=>k==='rd_recovery_hold_v469'));assert.ok(h.stored.get('rd_recovery_hold_v469'));
});
test('Hidden durable Journal blocks Autosave before writes',async()=>{
 const h=harness({phase:'before',fault:'hidden',key:'rd_pending_import'}),r=await h.run();assert.equal(r.accepted,false);retained(h,r);assert.ok(r.writes.every(([k])=>k==='rd_recovery_hold_v469'));assert.ok(h.stored.get('rd_recovery_hold_v469'));
});
test('Malformed expected key set cannot authorize Autosave cleanup',async()=>{
 const h=harness({malformed:true}),r=await h.run();assert.equal(r.accepted,false);retained(h,r);assert.ok(r.writes.every(([k])=>k==='rd_recovery_hold_v469'));assert.ok(h.stored.get('rd_recovery_hold_v469'));
});
test('Exact durable Autosave retires the Journal',async()=>{
 const h=harness({exact:true}),r=await h.run();assert.equal(r.accepted,true);assert.equal(r.remaining,null);assert.equal(r.local,h.staged);assert.equal(r.mirrors.length,1);
});
test('Continued Autosave binds updated marker to new durable payload',async()=>{
 const h=harness(),r=await h.run();assert.equal(r.accepted,true);assert.equal(r.remaining,null);assert.equal(r.local,h.later);assert.equal(JSON.parse(r.marker).checksum,checksum(h.later));
});
test('Actual mismatched dependent catalog retains Journal',async()=>{
 const h=harness({realMismatch:true}),r=await h.run();retained(h,r);assert.equal(h.stored.get('rd_catalog'),'[]');
});
test('Failed marker update retains Journal without fabricating a durable marker',async()=>{
 const h=harness({failMarkerWrite:true}),r=await h.run();retained(h,r);assert.equal(r.marker,h.marker);
});
test('A marker from a different transaction is never refreshed',async()=>{
 const h=harness({oldMarker:true}),r=await h.run();retained(h,r);assert.equal(r.marker,h.marker);
});
test('Mirror failure retains Journal without removing evidence',async()=>{
 const h=harness({failMirror:true}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.removals.length,0);
});
test('Removal failure keeps Journal accessible and blocks writes',async()=>{
 const h=harness({failRemoval:true}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.visible,h.journal);assert.equal(r.blocked,true);assert.equal(r.manualSaveFailed,true);
});
test('Generic startup accepts exact durable staged bytes before marker',async()=>{
 const h=harness({mode:'startup',noMarker:true}),r=await h.run();assert.equal(r.incomplete,false);assert.equal(r.remaining,null);assert.equal(r.local,h.staged);
});
test('Legacy unbound v3 fully staged bytes still prove generic startup commit',async()=>{
 const h=harness({mode:'startup',legacy:true,noMarker:true}),r=await h.run();assert.equal(r.incomplete,false);assert.equal(r.remaining,null);
});
test('PDF startup uses its owned marker, not generic staged bytes alone',async()=>{
 const h=harness({mode:'startup',pdf:true,oldMarker:true}),r=await h.run();assert.equal(r.incomplete,true);assert.equal(r.local,h.previous);assert.equal(r.remaining,h.journal);
});
test('PDF startup refuses rollback when marker read is denied',async()=>{
 const h=harness({mode:'startup',pdf:true,oldMarker:true,fault:'deny',key:'rd_import_committed'}),r=await h.run();assert.equal(r.incomplete,true);retained(h,r);assert.equal(r.local,h.staged);assert.equal(r.writes.length,0);
});
test('Valid PDF mirror retires its own Journal and marker',async()=>{
 const h=harness({mode:'pdf'}),r=await h.run();assert.equal(r.remaining,null);assert.equal(r.marker,null);assert.equal(r.local,h.staged);
});
test('Failed PDF mirror preserves Journal and marker',async()=>{
 const h=harness({mode:'pdf',failMirror:true}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.marker,h.marker);assert.equal(r.manualSaveFailed,true);
});

test('V468 generic mirror must not report successful Import Journal deletion on no-op removal',async()=>{const h=harness({noopRemoval:'rd_pending_import'}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.blocked,true);assert.equal(r.manualSaveFailed,true)});
test('V468 PDF mirror does not remove marker if journal remains durable',async()=>{const h=harness({mode:'pdf',noopRemoval:'rd_pending_import'}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.marker,h.marker);assert.equal(r.blocked,true);assert.equal(r.manualSaveFailed,true)});
test('V468 PDF marker no-op removal reports uncertain cleanup',async()=>{const h=harness({mode:'pdf',noopRemoval:'rd_import_committed'}),r=await h.run();assert.equal(r.remaining,null);assert.equal(r.marker,h.marker);assert.equal(r.blocked,true);assert.equal(r.manualSaveFailed,true)});
test('V468 startup no-op removal keeps recovery incomplete',async()=>{const h=harness({mode:'startup',noopRemoval:'rd_pending_import'}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.incomplete,true);assert.equal(r.blocked,true)});
test('V468 denied read after Import Journal removal preserves uncertainty',async()=>{const h=harness({denyAfterRemoval:'rd_pending_import'}),r=await h.run();assert.equal(r.blocked,true);assert.equal(r.manualSaveFailed,true);assert.equal(r.visible,h.journal)});
test('V468 competing Revision appearing during cleanup cannot unlock recovery',async()=>{const h=harness({competingAfterRemoval:true}),r=await h.run();assert.equal(h.stored.get('rd_pending_revision'),'competing durable revision');assert.equal(r.blocked,true);assert.equal(r.manualSaveFailed,true)});
test('V468 startup rejects replaced journal between parse and snapshot',async()=>{const h=harness({mode:'startup',replaceOnParse:true}),r=await h.run();assert.equal(r.remaining,h.foreignFor('rd_pending_import'));assert.equal(r.incomplete,true);assert.equal(r.writes.length,0);assert.equal(r.removals.length,0)});
test('V468 startup refuses rollback over independent catalog with missing drawing',async()=>{const h=harness({mode:'startup',missingDrawing:true,realMismatch:true}),r=await h.run();assert.equal(r.incomplete,true);assert.equal(h.stored.has('rd_last'),false);assert.equal(h.stored.get('rd_catalog'),'[]');assert.equal(r.writes.length,0)});
test('V468 startup refuses rollback over corrupt independent drawing',async()=>{const h=harness({mode:'startup',corruptDrawing:true}),r=await h.run();assert.equal(r.incomplete,true);assert.equal(r.local,'{corrupt independent drawing');assert.equal(r.writes.length,0)});
test('V468 known partial generic import can restore prior drawing and retain Journal',async()=>{const h=harness({mode:'startup',missingDrawing:true}),r=await h.run();assert.equal(r.incomplete,true);assert.equal(r.local,h.previous);assert.equal(r.remaining,h.journal)});
test('V468 workspace marker prevents ordinary Import continuation',async()=>{const h=harness();h.stored.set('rd_workspace_restore_pending_v406','prepare:foreign');const r=await h.run();assert.equal(r.accepted,false);assert.equal(r.remaining,h.journal);assert.equal(r.writes.length,0);assert.equal(r.mirrors.length,0)});
