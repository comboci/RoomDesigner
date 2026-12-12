'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function range(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return src.slice(i,j)}
const safe=range('const safeStorage = {','\n\nrecoveryWritesBlocked=');
const checksumSource=range('function mirrorChecksum(','// V404-R:');
const helpers=range('function recoveryJournalPending()','async function saveLocal(');
const save=range('function saveAuto(){','// Read-only detection:');
const checksum=new Function(checksumSource+';return mirrorChecksum')();
function harness(options={}){
 const row={number:1,snapshot:{devices:[],cables:[],walls:[]}};
 const committed={id:'drawing',name:'Saved',date:'2026-12-12',devices:[],cables:[],walls:[],revision:1,revisions:options.duplicate?[row,structuredClone(row)]:[row]};
 const committedRaw=JSON.stringify(committed),profileRaw=JSON.stringify({drawing:committed});
 const journal=JSON.stringify({format:2,previous:[['rd_profiles',null],['rd_last',null]],expected:[['rd_profiles',checksum(profileRaw)],['rd_last',checksum(committedRaw)]]});
 const doc=structuredClone(committed);if(options.continued)doc.name='Later edit';if(options.badLedger)doc.revisions[0].comment='changed';
 const payload=JSON.stringify(doc),foreign='foreign durable bytes';
 const stored=new Map([['rd_profiles',profileRaw],['rd_last',committedRaw],['rd_pending_revision',journal]]),fallbackStore=new Map(),volatileStorageKeys=new Set(),invalidLocalData=new Set();
 const removals=[],notices=[],mirrors=[];let deniedRead=null;
 const window={localStorage:{getItem(k){if(k===deniedRead)throw Error('denied read');return stored.get(k)??null},setItem(k,v){stored.set(k,String(v))},removeItem(k){removals.push(k);stored.delete(k)}}};
 const run=new Function('options','doc','window','stored','fallbackStore','volatileStorageKeys','invalidLocalData','notices','mirrors','removals','journal','payload','profileRaw','foreign','denyRead',[
 "let recoveryWritesBlocked=false,manualSaveFailed=false,rdLastBlocked=false,rdLastWarningShown=false,documentEpoch=0,mirrorGeneration=0,mirrorPending=false,mirrorSaveOk=false,primarySaveOk=true;",
 safe,checksumSource,helpers,
 "const normalizeSvgReferences=()=>{},persistenceStatus=()=>{},notify=m=>notices.push(m),$=()=>({});",
 "const readLocalJSON=(key,fallback,validate)=>{try{const v=JSON.parse(safeStorage.getItem(key));return validate(v)?v:fallback}catch(_){return fallback}};",
 "let mirrorQueue=Promise.resolve();const mirrorOperation=async(_mode,v)=>{mirrors.push(v);if(options.failMirror)return false;if(options.shadow){const k=options.shadow;fallbackStore.set(k,stored.get(k));volatileStorageKeys.add(k);stored.set(k,foreign)}if(options.denied){fallbackStore.set(options.denied,stored.get(options.denied));denyRead(options.denied)}return true};",
 save,
 "return async()=>{const accepted=saveAuto();await mirrorQueue;return {accepted,blocked:recoveryWritesBlocked,manualSaveFailed,remaining:stored.get('rd_pending_revision')??null,visible:safeStorage.getItem('rd_pending_revision'),local:stored.get('rd_last'),profiles:stored.get('rd_profiles'),mirror:mirrors.at(-1),removals,notices}};"
 ].join('\n'))(options,doc,window,stored,fallbackStore,volatileStorageKeys,invalidLocalData,notices,mirrors,removals,journal,payload,profileRaw,foreign,k=>{deniedRead=k});
 return {run,journal,payload,foreign};
}
for(const key of ['rd_profiles','rd_last','rd_pending_revision'])test('exact Revision commit cannot consume Journal based on shadow '+key,async()=>{
 const h=harness({shadow:key}),r=await h.run();assert.equal(r.accepted,true);
 assert.equal(r.remaining,key==='rd_pending_revision'?h.foreign:h.journal);
 assert.equal(r.removals.includes('rd_pending_revision'),false);assert.equal(r.blocked,true);assert.equal(r.manualSaveFailed,true);
});
test('exact Revision commit cannot consume Journal when durable profile read is denied',async()=>{
 const h=harness({denied:'rd_profiles'}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.removals.length,0);assert.equal(r.blocked,true);
});
test('exact Revision commit with durable matching bytes cleans its own Journal',async()=>{
 const h=harness(),r=await h.run();assert.equal(r.remaining,null);assert.deepEqual(r.removals,['rd_pending_revision','rd_recovery_hold_v469']);assert.equal(r.local,h.payload);assert.equal(r.mirror,h.payload);
});
test('valid continued edit still retires its committed Revision Journal',async()=>{
 const h=harness({continued:true}),r=await h.run();assert.equal(r.remaining,null);assert.equal(r.mirror,h.payload);
});
test('continued edit with duplicate latest historical Revision cannot prove continuity',async()=>{
 const h=harness({continued:true,duplicate:true}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.removals.length,0);
});
test('continued edit with altered ledger cannot prove continuity',async()=>{
 const h=harness({continued:true,badLedger:true}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.removals.length,0);
});
test('continued edit with volatile profile cannot authorize Journal cleanup',async()=>{
 const h=harness({continued:true,shadow:'rd_profiles'}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.removals.length,0);
});
test('failed mirror never authorizes Journal cleanup',async()=>{
 const h=harness({failMirror:true}),r=await h.run();assert.equal(r.remaining,h.journal);assert.equal(r.removals.length,0);
});
