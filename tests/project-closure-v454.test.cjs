'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const range=(a,b,source=src)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return source.slice(i,j)};
const optional=(a,b)=>src.includes(a)?range(a,b):'';
const checksum=range('function mirrorChecksum(','// V404-R:');
const storage=range('const safeStorage = {','\n\nrecoveryWritesBlocked=');
const helpers=range('function recoveryJournalPending()','async function saveLocal(');
const save=range('function saveAuto(){','// Read-only detection:');
const shared=optional('function assertSharedRoomWritable(){','function commitSvgDrafts(');
const transitions=optional('function assertProjectReplacementAllowed(){','function saveDialog(');
const apply=range('function applyRoomImport(candidate)','// RR-006:');
const handler=range("$('fileInput').addEventListener('change',async e=>{",'let recoveryIncomplete=false;');
function harness(options={}){
 const run=new Function('options','structuredClone',[
 "const initial={id:'old',name:'Old',date:'2026-12-12',devices:[],walls:[],cables:[]},incoming={id:'new',name:'New',date:'2026-12-12',devices:[],walls:[],cables:[]};",
 "let doc=structuredClone(initial),types={ethernet:{name:'Ethernet',color:'#123'}},catalog=[{name:'Old catalog'}],svgDrafts={assets:{},symbols:[],map:{}},svgLibrary={assets:{}},svgReferenceCache=new Map();",
 "let selection={kind:'device',id:'old'},multiSelection={devices:['old']},history=['undo'],redoHistory=['redo'],drag=null,wireDrag=null,wallGesture=null,wallStart=null,polyPreview=null,start=null,routePoints=[],previewPoint=null,cableGesture=null,pinch=null,tool='select',resizeMode=true,view={x:1,y:2,w:3,h:4},liveEditSession={},inspectorDeviceId='old',svgEditor={},svgLibraryTarget='old';",
 "let recoveryWritesBlocked=false,manualSaveFailed=false,rdLastBlocked=false,rdLastWarningShown=false,documentEpoch=0,mirrorGeneration=0,mirrorPending=false,mirrorSaveOk=true,primarySaveOk=true,drawingChangedSinceStartup=false,persistTimer=options.queued?123:null;",
 "const stored=new Map([['rd_last',JSON.stringify(initial)],['rd_catalog',JSON.stringify(catalog)],['rd_types',JSON.stringify(types)],['rd_svg_drafts',JSON.stringify(svgDrafts)]]),fallbackStore=new Map(),volatileStorageKeys=new Set(),invalidLocalData=new Set();",
 "if(options.shadowCatalog){fallbackStore.set('rd_catalog',stored.get('rd_catalog'));volatileStorageKeys.add('rd_catalog');stored.set('rd_catalog','foreign durable catalog')}if(options.pending)stored.set('rd_pending_import','pending');if(options.invalid)rdLastBlocked=true;if(options.gesture)wireDrag={id:'old'};if(options.volatile){fallbackStore.set('rd_last',JSON.stringify(initial));volatileStorageKeys.add('rd_last')}",
 "let attempts=0,writes=[],mirrors=[],notices=[],cleared=[],fits=[],handlerFn,renderCalls=0,fitCalls=0;const input={dataset:{importKind:'project'},value:'selected',files:[],addEventListener(_type,fn){handlerFn=fn}};",
 "const window={localStorage:{getItem:k=>stored.get(k)??null,setItem(k,v){writes.push(k);if(options.noopJournal&&k==='rd_pending_import')return;if(options.foreignCatalog&&k==='rd_import_committed'){stored.set('rd_catalog','independent durable catalog');throw Error('quota')}if(options.foreignJournal&&k==='rd_import_committed'){stored.set('rd_pending_import','foreign durable journal');volatileStorageKeys.add('rd_pending_import');throw Error('quota')}if(k==='rd_last')attempts++;if((k===options.failKey&&(!options.failOnce||writes.filter(x=>x===k).length===1))||(k==='rd_last'&&options.failSecond&&attempts===2))throw Error('quota');stored.set(k,String(v));if(options.badRestore&&k==='rd_catalog'&&String(v).includes('Old catalog'))stored.set(k,'foreign durable catalog')},removeItem:k=>{if(options.noopRemoval&&k==='rd_pending_import')return;stored.delete(k)}}};",
 storage,checksum,helpers,
 "const $=id=>id==='fileInput'?input:{};const notify=m=>notices.push(m),persistenceStatus=()=>{},normalizeSvgReferences=()=>{},validateRoomDocument=x=>x,uid=()=> 'xtransaction-453';",
 "const RoomConnections={normalizeTypes:x=>x},readLocalJSON=(key,fallback,validate)=>{try{const v=JSON.parse(safeStorage.getItem(key));return validate(v)?v:fallback}catch(_){return fallback}};",
 "const clearPointerState=()=>{},clearTimeout=x=>cleared.push(x),close=()=>{},updateHistoryControls=()=>{},setTool=(t,stage)=>{tool=t;render(stage)},render=stage=>{renderCalls++;if(options.renderSchedules&&stage!==true){clearTimeout(persistTimer);scheduleSave()}if(options.failRender&&renderCalls===1)throw Error('renderer failure')},positionWorkspaceView=(...a)=>{fits.push(a);view={x:8,y:9,w:10,h:11};if(options.failFit&&++fitCalls===1)throw Error('fit failure')},populateDesktopToolbox=()=>{},scheduleSave=()=>{persistTimer=999;documentEpoch++},flushPendingSave=()=>{persistTimer=null;saveAuto()},confirm=()=>true;",
 "const mirrorOperation=async(_mode,v)=>{mirrors.push(v);return true};let mirrorQueue=Promise.resolve();",
 save,shared,transitions,apply,
 "const candidate=()=>({doc:structuredClone(incoming),types:{knx:{name:'KNX',color:'#456'}},catalog:[{name:'New catalog'}],typesJSON:'{\"knx\":{\"name\":\"KNX\",\"color\":\"#456\"}}',catalogJSON:'[{\"name\":\"New catalog\"}]',svgDraftsJSON:null,nextSvgDrafts:null});",
 "const prepareRoomImport=()=>candidate();",
 handler,
 "const state=()=>({doc:JSON.stringify(doc),history:JSON.stringify(history),selection:JSON.stringify(selection),last:stored.get('rd_last'),catalog:JSON.stringify(catalog),storedCatalog:stored.get('rd_catalog'),types:JSON.stringify(types),storedTypes:stored.get('rd_types'),drafts:JSON.stringify(svgDrafts),shadow:safeStorage.getItem('rd_last'),catalogShadow:safeStorage.getItem('rd_catalog'),pending:stored.has('rd_pending_import'),marker:stored.get('rd_import_committed')??null,timer:persistTimer,view:JSON.stringify(view),epoch:documentEpoch,blocked:recoveryWritesBlocked,markerShadow:safeStorage.getItem('rd_import_committed'),mirrors:mirrors.slice(),writes:writes.slice(),notices:notices.slice(),fit:fits.length});",
 "return {state,initial,incoming,stored,input,done:()=>mirrorQueue,transition:()=>{if(typeof switchLocalRoomProject!=='function')throw Error('switch helper absent');return switchLocalRoomProject(incoming,true)},apply:()=>applyRoomImport(candidate(),true),autosave:()=>saveAuto(),seedMarker(){const p=JSON.stringify(doc),txId='xtransaction-454';stored.set('rd_pending_import',JSON.stringify({format:3,txId,previous:[['rd_last',p]],expected:[['rd_last',mirrorChecksum(p)]]}));stored.set('rd_import_committed',JSON.stringify({format:1,txId,checksum:mirrorChecksum(p)}))},shared:()=>{if(typeof commitSharedRoomState!=='function')throw Error('shared helper absent');const next=[{name:'replacement'}];commitSharedRoomState('rd_catalog',next);catalog=next},change(kind){if(kind==='catalog')catalog.push({name:'intervening'});if(kind==='types')types.knx={name:'Intervening'};if(kind==='drafts')svgDrafts.assets.extra='asset';if(kind==='published')svgLibrary={assets:{extra:'svg'}};if(kind==='stored')stored.set('rd_catalog','external');if(kind==='journal')stored.set('rd_pending_revision','pending');if(kind==='doc')doc.name='intervening'},submit(){let release;const gate=new Promise(r=>release=r);input.files=[{name:'test.nrd',size:10,text:()=>gate}];input.dataset.importKind='project';const p=handlerFn({target:input});return {release:()=>release('{}'),p}}};"
 ].join('\n'));
 return run(options,structuredClone);
}
const keys=['doc','history','selection','last','catalog','storedCatalog','types','storedTypes','drafts','shadow','catalogShadow','timer','view','epoch'];
function unchanged(h,b){for(const k of keys)assert.equal(h.state()[k],b[k],k)}
test('local renderer failure leaves previous document, durable primary, history and mirror unchanged',async()=>{
 const h=harness({failRender:true,queued:true}),b=h.state();assert.throws(()=>h.transition(),/renderer failure/);await h.done();unchanged(h,b);assert.equal(h.state().writes.length,0);assert.equal(h.state().mirrors.length,0);
});
test('local viewport-fit failure does not replace primary or cancel previous autosave',async()=>{
 const h=harness({failFit:true,queued:true}),b=h.state();assert.throws(()=>h.transition(),/fit failure/);await h.done();unchanged(h,b);assert.equal(h.state().writes.length,0);assert.equal(h.state().mirrors.length,0);
});
test('local staged render must not replace pending timer before failed strict save',async()=>{
 const h=harness({renderSchedules:true,queued:true,failKey:'rd_last'}),b=h.state();assert.throws(()=>h.transition(),/ناموفق/);await h.done();unchanged(h,b);assert.equal(h.state().mirrors.length,0);
});
test('ordinary local project replacement still commits rendered candidate once',async()=>{
 const h=harness({renderSchedules:true,queued:true});h.transition();await h.done();const r=h.state();assert.equal(JSON.parse(r.doc).id,'new');assert.equal(r.last,r.doc);assert.equal(r.timer,null);assert.equal(r.mirrors.length,1);assert.equal(r.fit,1);
});
test('NRD renderer failure does not disturb previous autosave or stage SVG writes',async()=>{
 const h=harness({failRender:true,renderSchedules:true,queued:true}),b=h.state();assert.throws(()=>h.apply(),/renderer failure/);await h.done();unchanged(h,b);assert.equal(h.state().pending,false);assert.equal(h.state().mirrors.length,0);
});
test('NRD fit failure rolls back before committing marker and mirror',async()=>{
 const h=harness({failFit:true,queued:true}),b=h.state();assert.throws(()=>h.apply(),/fit failure/);await h.done();unchanged(h,b);assert.equal(h.state().pending,false);assert.equal(h.state().marker,null);assert.equal(h.state().mirrors.length,0);
});
test('NRD file handler treats fit error as rejected transaction, not committed document',async()=>{
 const h=harness({failFit:true}),b=h.state(),request=h.submit();request.release();await request.p;await h.done();unchanged(h,b);assert.equal(h.state().mirrors.length,0);assert.equal(h.state().pending,false);assert.ok(h.state().notices.some(x=>x.includes('fit failure')));
});
test('invalid primary blocks NRD before any journal or catalog write',()=>{const h=harness({invalid:true}),b=h.state();assert.throws(()=>h.apply(),/ناپایدار/);unchanged(h,b);assert.equal(h.state().writes.length,0)});
test('volatile newer primary blocks NRD before any write',()=>{const h=harness({volatile:true}),b=h.state();assert.throws(()=>h.apply(),/ناپایدار/);unchanged(h,b);assert.equal(h.state().writes.length,0)});
test('active wire gesture blocks NRD before any write',()=>{const h=harness({gesture:true}),b=h.state();assert.throws(()=>h.apply(),/ترسیم/);unchanged(h,b);assert.equal(h.state().writes.length,0)});
test('failed marker refresh cannot clear journal using only volatile shadow bytes',async()=>{
 const h=harness({failKey:'rd_import_committed'});h.seedMarker();h.change('doc');h.autosave();await h.done();const r=h.state();assert.equal(r.pending,true);assert.equal(r.blocked,true);assert.equal(r.mirrors.length,0);assert.ok(r.marker!==r.markerShadow);assert.ok(h.stored.get('rd_recovery_hold_v469'));
});
test('unchanged already-durable marker is not rewritten',async()=>{
 const h=harness({failKey:'rd_import_committed'});h.seedMarker();h.autosave();await h.done();const r=h.state();assert.equal(r.writes.includes('rd_import_committed'),false);assert.equal(r.pending,false);assert.equal(r.mirrors.length,1);
});
test('staged render contract suppresses SVG normalization and renderer-triggered autosave',()=>{
 const render=range('function render(){','function sheet('),layout=range('function restoreEquipmentConnectionPorts()','function cableLabelPosition(');
 assert.ok(render.includes('if(!staging)try{normalizeSvgReferences(doc);normalizeSvgReferences(catalog)}'));assert.ok(render.includes('restoreEquipmentConnectionPorts(staging)'));assert.ok(layout.includes('if(changed&&arguments[0]!==true)scheduleSave()'));
});

test('NRD import refuses to journal or overwrite a shadowed original catalog',()=>{const h=harness({shadowCatalog:true});assert.throws(()=>h.apply(),/پایدار/);assert.equal(h.stored.get('rd_catalog'),'foreign durable catalog');assert.equal(h.state().writes.length,0);assert.equal(h.state().pending,false)});
test('NRD rollback cannot consume a different durable journal',async()=>{const h=harness({foreignJournal:true});assert.throws(()=>h.apply(),/ناموفق/);await h.done();const r=h.state();assert.equal(h.stored.get('rd_pending_import'),'foreign durable journal');assert.equal(r.blocked,true);assert.equal(JSON.parse(r.doc).id,'old');assert.equal(JSON.parse(r.last).id,'new');assert.equal(r.mirrors.length,0)});
test('NRD rollback retains intent when restored durable side store does not match',async()=>{const h=harness({badRestore:true,failKey:'rd_import_committed',failOnce:true});assert.throws(()=>h.apply(),/ناموفق/);await h.done();const r=h.state();assert.equal(h.stored.get('rd_catalog'),'foreign durable catalog');assert.equal(r.pending,true);assert.equal(r.blocked,true);assert.equal(r.mirrors.length,0)});

test('V468 NRD refuses a journal write that reports success without durable bytes',()=>{const h=harness({noopJournal:true});assert.throws(()=>h.apply(),/ناموفق/);assert.equal(JSON.parse(h.state().last).id,'old');assert.deepEqual(h.state().writes.filter(k=>k!=='rd_recovery_hold_v469'),['rd_pending_import']);assert.ok(h.stored.get('rd_recovery_hold_v469'));assert.equal(h.state().mirrors.length,0)});
test('V468 NRD rollback cannot overwrite an independent catalog even with matching journal',async()=>{const h=harness({foreignCatalog:true});assert.throws(()=>h.apply(),/ناموفق/);await h.done();assert.equal(h.stored.get('rd_catalog'),'independent durable catalog');assert.equal(h.state().pending,true);assert.equal(h.state().blocked,true)});
test('V468 NRD failed rollback removal preserves recovery block',async()=>{const h=harness({noopRemoval:true,failKey:'rd_import_committed',failOnce:true});assert.throws(()=>h.apply(),/ناموفق/);await h.done();assert.equal(h.state().pending,true);assert.equal(h.state().blocked,true)});
