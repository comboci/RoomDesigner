'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function range(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return src.slice(i,j)}
const safe=range('const safeStorage = {','\n\nrecoveryWritesBlocked='),checksumSource=range('function mirrorChecksum(','// V404-R:'),helpers=range('function recoveryJournalPending()','async function saveLocal(');
const startup=range('let recoveryIncomplete=false;','// Explicit, non-destructive recovery acknowledgement');
const review=range('function offerPendingJournalReview(){',src.includes('\ntry{\n if(recoveryIncomplete&&!recoveryJournalPending())')?'\ntry{\n if(recoveryIncomplete&&!recoveryJournalPending())':'\ntry{\n if(!recoveryJournalPending())');
const save=range('function saveAuto(){','// Read-only detection:'),cross=range('function divergentValidSnapshots(','async function recoverMirrorOnStartup(');
const checksum=new Function(checksumSource+';return mirrorChecksum')();
const old={id:'drawing',name:'Old',date:'2026-12-12',devices:[],walls:[],cables:[],revision:1,revisions:[{number:1,snapshot:{devices:[]}}]};
const committed={...old,name:'Saved',revision:2,revisions:[...old.revisions,{number:2,snapshot:{devices:[]}}]};
const later={...committed,name:'Later',devices:[{id:'later'}]},other={...committed,id:'independent',name:'Other'};
const raw=JSON.stringify,oldRaw=raw(old),committedRaw=raw(committed),laterRaw=raw(later),profilesRaw=raw({drawing:committed}),oldProfiles=raw({drawing:old}),otherProfiles=raw({independent:other});
const revKey='rd_pending_revision',impKey='rd_pending_import';
const journal=raw({format:2,previous:[['rd_profiles',oldProfiles],['rd_last',oldRaw]],expected:[['rd_profiles',checksum(profilesRaw)],['rd_last',checksum(committedRaw)]]});
const importJournal=raw({format:3,txId:'ximport-independent-467',previous:[['rd_last',oldRaw]],expected:[['rd_last',checksum(committedRaw)]]});
const foreignJournal=raw({format:2,previous:[['rd_profiles',otherProfiles],['rd_last',raw(other)]],expected:[['rd_profiles',checksum(otherProfiles)],['rd_last',checksum(raw(other))]]});
function harness(options={}){
 const stored=new Map([['rd_last',options.missing?null:options.corrupt?'{corrupt':options.continued?laterRaw:committedRaw],['rd_profiles',options.thirdProfile?otherProfiles:profilesRaw],[revKey,journal]]);
 if(options.noRevision)stored.delete(revKey);if(options.both)stored.set(impKey,importJournal);
 const fallbackStore=new Map(),volatileStorageKeys=new Set(),invalidLocalData=new Set(),writes=[],removals=[],notices=[],mirrors=[],exports=[],nodes=[];
 let denied=null,confirmCount=0,revisionReads=0;
 const foreign=k=>k===revKey?foreignJournal:k===impKey?importJournal:k==='rd_profiles'?otherProfiles:raw(other);
 function inject(phase){
  if(options.phase!==phase)return;const k=options.key;if(!k)return;
  if(options.fault==='deny'){fallbackStore.set(k,stored.get(k));denied=k;return}
  if(options.fault==='hidden'||options.fault==='hiddenAppear'){fallbackStore.delete(k);volatileStorageKeys.add(k);if(options.fault==='hiddenAppear')stored.set(k,foreign(k));return}
  if(options.fault==='shadow'){fallbackStore.set(k,stored.get(k));volatileStorageKeys.add(k);stored.set(k,foreign(k));return}
  stored.set(k,foreign(k))
 }
 const window={localStorage:{getItem(k){if(k===revKey&&++revisionReads===3&&options.replaceOnParse)stored.set(k,foreignJournal);if(k===denied)throw Error('denied');return stored.get(k)??null},setItem(k,v){writes.push([k,String(v)]);stored.set(k,String(v));if(options.badRestore&&k==='rd_profiles')stored.set(k,otherProfiles)},removeItem(k){removals.push(k);if(options.noopRemoval&&k===revKey)return;stored.delete(k)}},addEventListener(){},removeEventListener(){}};
 function element(tag){return {tag,style:{},children:[],disabled:false,inert:false,append(...nodes){this.children.push(...nodes)},setAttribute(){},addEventListener(name,fn){this[name]=fn},remove(){this.removed=true},showModal(){this.open=true},contains(){return true}}}
 const document={body:{children:[],append(node){nodes.push(node);this.children.push(node)}},createElement:element};
 const confirm=()=>{confirmCount++;if(options.cancelAt===confirmCount)return false;inject('confirm'+confirmCount);return true};
 const file=async(raw)=>{exports.push(JSON.parse(raw));inject('export');return options.outcome===undefined?true:options.outcome};
 inject('before');const original=new Map(stored);
 const run=new Function('options','window','document','confirm','file','stored','fallbackStore','volatileStorageKeys','invalidLocalData','writes','removals','notices','mirrors','exports','nodes','inject','committedRaw','laterRaw','oldRaw',[
 "let recoveryWritesBlocked=!!options.initialBlocked,manualSaveFailed=false,rdLastBlocked=false,rdLastWarningShown=false,documentEpoch=0,mirrorGeneration=0,mirrorPending=false,mirrorSaveOk=false,primarySaveOk=true,drawingChangedSinceStartup=false;",
 "let doc=JSON.parse(laterRaw),types={},catalog=[],svgDrafts={symbols:[],assets:{},map:{}},svgReferenceCache=new Map();const $=()=>({});",
 safe,checksumSource,helpers,
 "const normalizeSvgReferences=()=>{},notify=m=>notices.push(m),persistenceStatus=()=>{},svgArtwork=v=>v,attachRawRecoveryAccess=()=>{};",
 "const readLocalJSON=(key,fallback,validate)=>{try{const v=JSON.parse(safeStorage.getItem(key));return validate(v)?v:fallback}catch(_){return fallback}};",
 "const validateRoomDocument=v=>{if(!v||!Array.isArray(v.devices))throw Error('invalid');return v};",
 "let mirrorQueue=Promise.resolve(),mirrorReads=0;const mirrorDb=Promise.resolve({}),mirrorOperation=async(mode,v)=>{if(mode==='readonly')return null;mirrors.push(v);inject('mirror');return !options.failMirror};",
 "const readMirrorSnapshot=async()=>{mirrorReads++;inject('read'+mirrorReads);if(options.failMirror)return null;return {mirror:options.divergent||options.changeMirror&&mirrorReads>1?oldRaw:committedRaw,mirrorMeta:null}};",
 "const sameMirrorPair=(a,b)=>a?.mirror===b?.mirror&&JSON.stringify(a?.mirrorMeta??null)===JSON.stringify(b?.mirrorMeta??null);",
 "let mirrorRecovered=0;const recoverMirrorOnStartup=async()=>{mirrorRecovered++;inject('recover');return true},preserveMirrorForMigration=async()=>true,classifyStorageReceipt=()=>null;",
 save,review,cross,
 "function runStartup(){"+startup+";return recoveryIncomplete}",
 "return async()=>{let accepted=null,incomplete=null;if(options.mode==='startup')incomplete=runStartup();else if(options.mode==='review'){offerPendingJournalReview();inject('afterButton');const btn=nodes.find(x=>x.tag==='button');if(btn)await btn.click()}else if(options.mode==='cross'){accepted=await protectCrossStoreStartup()}else if(options.mode==='crossReview'){const gate=document.createElement('dialog');let finished=false;offerDivergentSnapshotBackup(committedRaw,oldRaw,null,gate).then(()=>{finished=true});await gate.children[0].children[1].onclick();await Promise.resolve();accepted=finished}else{accepted=saveAuto(true);await mirrorQueue}return {accepted,incomplete,blocked:recoveryWritesBlocked,manualSaveFailed,crossBlocked:safeStorage.crossStoreWriteBlocked,revision:stored.get('rd_pending_revision')??null,import:stored.get('rd_pending_import')??null,local:stored.get('rd_last')??null,profiles:stored.get('rd_profiles')??null,writes,removals,mirrors,exports,notices,nodes,mirrorRecovered}};"
 ].join('\n'))(options,window,document,confirm,file,stored,fallbackStore,volatileStorageKeys,invalidLocalData,writes,removals,notices,mirrors,exports,nodes,inject,committedRaw,laterRaw,oldRaw);
 return {run,original,stored};
}
function untouched(h,r,allowHold=false){const key='rd_recovery_hold_v469';assert.deepEqual([...h.stored].filter(([k])=>!allowHold||k!==key),[...h.original]);assert.deepEqual(r.writes.filter(([k])=>!allowHold||k!==key),[]);assert.deepEqual(r.removals,[]);if(allowHold)assert.ok(h.stored.get(key))}
function retained(r,expected=journal){assert.equal(r.revision,expected);assert.equal(r.removals.includes(revKey),false)}
for(const key of [revKey,'rd_last','rd_profiles']){
 for(const fault of ['shadow','deny'])test('Startup direct proof: '+fault+' '+key,async()=>{const h=harness({mode:'startup',phase:'before',fault,key}),r=await h.run();assert.equal(r.incomplete,true);assert.equal(r.blocked,true);untouched(h,r)});
 test('Startup continued Revision requires direct bytes '+key,async()=>{const h=harness({mode:'startup',continued:true,phase:'before',fault:'shadow',key}),r=await h.run();assert.equal(r.incomplete,true);untouched(h,r)});
}
test('Startup recognizes hidden durable Revision Journal',async()=>{const h=harness({mode:'startup',phase:'before',fault:'hidden',key:revKey}),r=await h.run();assert.equal(r.incomplete,true);assert.equal(r.blocked,true);untouched(h,r)});
test('Startup never consumes Revision while durable Import is hidden',async()=>{const h=harness({mode:'startup',both:true,phase:'before',fault:'hidden',key:impKey}),r=await h.run();assert.equal(r.incomplete,true);untouched(h,r)});
test('Startup preserves corrupt third-state drawing',async()=>{const h=harness({mode:'startup',corrupt:true}),r=await h.run();assert.equal(r.incomplete,true);untouched(h,r)});
test('Startup missing drawing cannot overwrite independent Profile registry',async()=>{const h=harness({mode:'startup',missing:true,thirdProfile:true}),r=await h.run();assert.equal(r.incomplete,true);untouched(h,r)});
test('Startup known partial state can restore previous Profile and drawing, retaining Journal',async()=>{const h=harness({mode:'startup',missing:true}),r=await h.run();assert.equal(r.incomplete,true);retained(r);assert.equal(r.local,oldRaw);assert.equal(r.profiles,oldProfiles)});
for(const continued of [false,true])test('Startup durable committed Revision remains accepted continued='+continued,async()=>{const h=harness({mode:'startup',continued}),r=await h.run();assert.equal(r.incomplete,false);assert.equal(r.revision,null);assert.equal(r.local,continued?laterRaw:committedRaw);assert.ok(r.writes.every(([k])=>k==='rd_recovery_hold_v469'));assert.equal(h.stored.has('rd_recovery_hold_v469'),false)});
test('Startup simultaneous visible Journals remain untouched',async()=>{const h=harness({mode:'startup',both:true}),r=await h.run();assert.equal(r.incomplete,true);untouched(h,r)});
for(const [name,opts] of [['hidden Revision',{phase:'before',fault:'hidden',key:revKey}],['simultaneous',{both:true}],['shadowed Profile',{phase:'before',fault:'shadow',key:'rd_profiles'}]])test('Autosave rejects '+name+' preflight',async()=>{const h=harness(opts),r=await h.run();assert.equal(r.accepted,false);assert.equal(r.blocked,true);untouched(h,r,true);assert.deepEqual(r.mirrors,[])});
test('Autosave cannot retire Revision if competing Import appears during mirror',async()=>{const h=harness({phase:'mirror',fault:'appear',key:impKey}),r=await h.run();assert.equal(r.accepted,true);retained(r);assert.equal(r.import,importJournal);assert.equal(r.blocked,true)});
test('Autosave detects visible replaced Revision during mirror',async()=>{const h=harness({phase:'mirror',fault:'replace',key:revKey}),r=await h.run();retained(r,foreignJournal);assert.equal(r.blocked,true);assert.equal(r.manualSaveFailed,true)});
test('Autosave failed physical deletion cannot report complete cleanup',async()=>{const h=harness({noopRemoval:true}),r=await h.run();assert.equal(r.revision,journal);assert.equal(r.blocked,true);assert.equal(r.manualSaveFailed,true)});
test('Autosave healthy continuation still retires exact Journal',async()=>{const h=harness(),r=await h.run();assert.equal(r.accepted,true);assert.equal(r.revision,null);assert.equal(r.local,laterRaw)});
for(const key of [revKey,'rd_last','rd_profiles'])test('Manual recovery exports both views but cannot retire shadowed '+key,async()=>{const h=harness({mode:'review',phase:'before',fault:'shadow',key}),r=await h.run();untouched(h,r);assert.equal(r.exports.length,1);assert.equal(r.exports[0].localProven,false);assert.equal(r.exports[0].durableLocal?.[key],h.original.get(key))});
test('Manual recovery exports hidden durable Revision without clearing it',async()=>{const h=harness({mode:'review',phase:'before',fault:'hidden',key:revKey}),r=await h.run();untouched(h,r);assert.equal(r.exports.length,1);assert.equal(r.exports[0].durableLocal?.[revKey],journal);assert.equal(r.exports[0].localProven,false)});
test('Manual recovery read denial is explicitly recorded and blocks cleanup',async()=>{const h=harness({mode:'review',phase:'before',fault:'deny',key:'rd_profiles'}),r=await h.run();untouched(h,r);assert.equal(r.exports[0]?.localReadFailedKeys?.includes('rd_profiles'),true)});
test('Manual recovery captures a second Journal that appears after button creation',async()=>{const h=harness({mode:'review',phase:'afterButton',fault:'appear',key:impKey}),r=await h.run();assert.equal(r.exports[0]?.journals?.[impKey],importJournal);assert.equal(r.revision,null);assert.equal(r.import,null);assert.equal(r.crossBlocked,true)});
for(const phase of ['export','confirm3'])test('Manual recovery refuses cleanup when opposite Journal appears during '+phase,async()=>{const h=harness({mode:'review',phase,fault:'appear',key:impKey}),r=await h.run();retained(r);assert.equal(r.import,importJournal);assert.deepEqual(r.removals,[])});
test('Manual recovery refuses cleanup on durable-only change during final mirror read',async()=>{const h=harness({mode:'review',phase:'read3',fault:'shadow',key:'rd_profiles'}),r=await h.run();retained(r);assert.equal(r.profiles,otherProfiles);assert.deepEqual(r.removals,[])});
test('Manual recovery refuses cleanup on replaced visible Journal',async()=>{const h=harness({mode:'review',phase:'export',fault:'replace',key:revKey}),r=await h.run();retained(r,foreignJournal)});
test('Manual recovery refuses unrecognized file outcome',async()=>{const h=harness({mode:'review',outcome:'unexpected'}),r=await h.run();retained(r)});
for(const opts of [{changeMirror:true},{failMirror:true},{cancelAt:3}])test('Manual recovery retains Journals on '+JSON.stringify(opts),async()=>{const h=harness({mode:'review',...opts}),r=await h.run();retained(r)});
test('Manual recovery permits explicit reviewed export of divergent local and mirror without rewriting either',async()=>{const h=harness({mode:'review',divergent:true}),r=await h.run();assert.equal(r.revision,null);assert.equal(r.local,committedRaw);assert.equal(r.exports[0].mirror,oldRaw);assert.ok(r.writes.every(([k])=>k==='rd_recovery_hold_v469'));assert.equal(h.stored.has('rd_recovery_hold_v469'),false);assert.equal(r.crossBlocked,true)});
test('Manual recovery permits requested download only with confirmations and requires reload',async()=>{const h=harness({mode:'review',outcome:'requested'}),r=await h.run();assert.equal(r.revision,null);assert.equal(r.crossBlocked,true);assert.equal(r.blocked,true)});
test('Cross-store protection refuses hidden durable Journal',async()=>{const h=harness({mode:'cross',phase:'before',fault:'hidden',key:revKey}),r=await h.run();assert.equal(r.accepted,false);assert.equal(r.crossBlocked,true);untouched(h,r)});
test('Cross-store protection refuses unverified local read before selecting mirror',async()=>{const h=harness({mode:'cross',noRevision:true,missing:true,phase:'before',fault:'deny',key:'rd_last'}),r=await h.run();assert.equal(r.accepted,false);assert.equal(r.mirrorRecovered,0);assert.equal(r.crossBlocked,true)});
test('Cross-store gate does not unlock if Journal appears during mirror recovery',async()=>{const h=harness({mode:'cross',noRevision:true,missing:true,phase:'recover',fault:'appear',key:revKey}),r=await h.run();assert.equal(r.accepted,false);assert.equal(r.revision,foreignJournal);assert.equal(r.crossBlocked,true)});
test('Cross-store aligned healthy local and mirror remain accepted',async()=>{const h=harness({mode:'cross',noRevision:true}),r=await h.run();assert.equal(r.accepted,true);assert.equal(r.crossBlocked,false);untouched(h,r)});

test('Startup cannot consume a journal replaced between parsing and cleanup',async()=>{const h=harness({mode:'startup',replaceOnParse:true}),r=await h.run();retained(r,foreignJournal);assert.equal(r.incomplete,true);assert.deepEqual(r.writes,[])});
test('Uncertain recovery write block survives loss of observable Journal',async()=>{const h=harness({noRevision:true,initialBlocked:true}),r=await h.run();assert.equal(r.accepted,false);assert.equal(r.blocked,true);untouched(h,r)});
test('Cross-store review refuses a shadowed direct Profile before backup acceptance',async()=>{const h=harness({mode:'crossReview',noRevision:true,divergent:true,phase:'before',fault:'shadow',key:'rd_profiles'}),r=await h.run();assert.equal(r.accepted,false);assert.equal(r.exports.length,0);untouched(h,r)});
test('Cross-store review refuses hidden competing Journal created during export',async()=>{const h=harness({mode:'crossReview',noRevision:true,divergent:true,phase:'export',fault:'hiddenAppear',key:revKey}),r=await h.run();assert.equal(r.accepted,false);assert.equal(r.revision,foreignJournal);assert.deepEqual(r.removals,[]);assert.deepEqual(r.writes,[])});
test('Cross-store review healthy divergent pair requires explicit backup before acceptance',async()=>{const h=harness({mode:'crossReview',noRevision:true,divergent:true}),r=await h.run();assert.equal(r.accepted,true);assert.equal(r.exports[0].local,committedRaw);assert.equal(r.exports[0].mirror,oldRaw);untouched(h,r)});
