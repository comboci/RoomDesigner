'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const range=(a,b,source=src)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return source.slice(i,j)};
const historySource=range('function trimHistory(','function actionHistory(');
const branch=range('if(b.dataset.restore){','if(b.dataset.group)');
const restoreSource=src.includes('function restoreSavedRevision(')?range('function restoreSavedRevision(','function revisionMenu('):'';
const viewSource=range('function applyRevisionViewState(','// V410:');
const polylineSource=range('function restorePolylineCheckpoint(','function finishPolylineGesture(');
function harness(options={}){
 const run=new Function('options','structuredClone',[
 "const snap={name:'Historical',date:'2026-01-01',devices:[{id:'historic',svgAssetId:'historical-svg'}],cables:[],walls:[],layers:[{id:'main',name:'main'}],activeLayer:'main',historicalArtwork:{format:'roomdesigner-revision-artwork/v1',assets:['<svg>historic</svg>'],devices:[{deviceId:'historic',face:0}]}};",
 "if(options.badArtwork)snap.historicalArtwork.assets[0]='invalid';if(options.legacyWalls)delete snap.walls;",
 "let doc={id:'room',name:'Current',date:'2026-12-12',revision:7,revisions:[{number:7,snapshot:snap}],createdAt:'saved',devices:[{id:'current'}],cables:[],walls:[{id:'current-wall'}],layers:[{id:'main',name:'main'}],activeLayer:'main'};",
 "let svgDrafts={assets:{'old-svg':'<svg>old</svg>'}},history=['previous'],redoHistory=['redo'],selection={kind:'device',id:'current'},multiSelection={devices:['current']},liveEditSession={id:'current'},inspectorDeviceId='current',view={x:1,y:2,w:3,h:4},documentEpoch=4,persistTimer=123,drawingChangedSinceStartup=false;",
 "let saves=0,renderCalls=0,svgWrites=0,normalizations=0,closed=0,dialogs=0,prepares=0,controls=0,notices=[],durableDrafts=JSON.stringify(svgDrafts);const svgReferenceCache=new Map();",
 "const safeStorage={crossStoreWriteBlocked:false},rdLastBlocked=false,recoveryWritesBlocked=false,drag=null,wireDrag=null,wallGesture=null,cableGesture=null,pinch=null,recoveryJournalPending=()=>false;",
 "const assertProjectReplacementAllowed=()=>{if(options.blocked)throw Error('recovery blocked')},validateRoomDocument=d=>d,notify=m=>notices.push(m),confirm=()=>!options.cancel,close=()=>{closed++},saveDialog=()=>{dialogs++};",
 "const validateRevisionArtwork=s=>{if(s.historicalArtwork?.assets.some(a=>a==='invalid'))throw Error('invalid historical artwork')};",
 "const prepareRoomImport=input=>{prepares++;return {doc:structuredClone(input.doc),nextSvgDrafts:options.noDraft?null:{assets:{...svgDrafts.assets,'historical-svg':'<svg>historic</svg>'}},legacyCleaned:false}};",
 "const commitSvgDrafts=next=>{if(options.failSvg)throw Error('quota SVG');svgWrites++;svgDrafts=next;durableDrafts=JSON.stringify(next)};",
 "const normalizeSvgReferences=()=>{normalizations++},scheduleSave=()=>{saves++;persistTimer=999;documentEpoch++},clearPointerState=()=>{},updateHistoryControls=()=>{controls++;if(options.failControls&&controls===1)throw Error('controls failed')};",
 "const render=stage=>{renderCalls++;if(stage!==true)scheduleSave();if(options.failRender&&renderCalls===1)throw Error('renderer failure');if(doc.devices[0]?.id==='historic'&&options.noDraft!==true&&!svgDrafts.assets['historical-svg'])throw Error('missing staged SVG')};",
 historySource,viewSource,polylineSource,restoreSource,
 "const state=()=>({doc:JSON.stringify(doc),ledger:JSON.stringify(doc.revisions),history:JSON.stringify(history),redo:JSON.stringify(redoHistory),drafts:JSON.stringify(svgDrafts),durableDrafts,selection:JSON.stringify(selection),multi:JSON.stringify(multiSelection),session:JSON.stringify(liveEditSession),inspector:inspectorDeviceId,view:JSON.stringify(view),epoch:documentEpoch,timer:persistTimer,saves,svgWrites,normalizations,closed,dialogs,prepares,notices:notices.slice()});",
 "function restore(){const b={dataset:{restore:'7'}};"+branch+"}",
 "function compactCheckpoint(){doc.revisions[0].snapshot.large='x'.repeat(4*1024*1024);history=[];redoHistory=[];for(let i=0;i<60;i++){doc.name='edit-'+i;checkpoint()}return {count:history.length,bytes:history.reduce((n,x)=>n+x.length*2,0),raw:history.at(-1)}}",
 "function undoRedo(){history=[JSON.stringify({...doc,name:'prior'})];redoHistory=[];performUndo();performRedo();return {undo:JSON.parse(history.at(-1)),ledger:doc.revisions}}",
 "function cancelGesture(){const original=JSON.stringify(doc.revisions);const {revisions,...editable}=doc;const raw=JSON.stringify({...editable,name:'pre-gesture'});restorePolylineCheckpoint({undoSnapshot:raw,undoBefore:['prior'],redoBefore:['redo']});return {name:doc.name,ledger:JSON.stringify(doc.revisions),original,history,redoHistory}}",
 "return {state,restore,compactCheckpoint,undoRedo,cancelGesture};"
 ].join('\n'));
 return run(options,structuredClone);
}
const unchanged=(h,b)=>{const a=h.state();for(const k of ['doc','ledger','history','redo','drafts','durableDrafts','selection','multi','session','inspector','view','epoch','timer','saves','svgWrites','normalizations','closed','dialogs'])assert.equal(a[k],b[k],k)};
test('Revision renderer fault preserves drawing, ledger, draft bytes, history and old autosave',()=>{const h=harness({failRender:true}),b=h.state();h.restore();unchanged(h,b)});
test('Revision restore during recovery is refused before preflight or writes',()=>{const h=harness({blocked:true}),b=h.state();h.restore();unchanged(h,b);assert.equal(h.state().prepares,0)});
test('Revision restore refuses malformed captured historical artwork',()=>{const h=harness({badArtwork:true}),b=h.state();h.restore();unchanged(h,b);assert.equal(h.state().prepares,0)});
test('failed SVG registry write after staged render rolls back all live state',()=>{const h=harness({failSvg:true}),b=h.state();h.restore();unchanged(h,b)});
test('history-control failure cannot publish restored SVG assets',()=>{const h=harness({failControls:true}),b=h.state();h.restore();unchanged(h,b)});
test('successful restore keeps identity and historical ledger, commits staged SVG and queues one save',()=>{const h=harness(),b=h.state();h.restore();const r=h.state(),d=JSON.parse(r.doc);assert.equal(d.id,'room');assert.equal(d.revision,7);assert.equal(d.name,'Historical');assert.equal(r.ledger,b.ledger);assert.equal(r.saves,1);assert.equal(r.svgWrites,1);assert.equal(r.drafts,r.durableDrafts);assert.equal(r.dialogs,1);assert.equal(JSON.parse(r.redo).length,0);assert.equal(JSON.parse(r.history).length,2);assert.equal(JSON.parse(JSON.parse(r.history).at(-1)).revisions,undefined);assert.equal(r.session,'null')});
test('legacy Revision without walls retains current walls',()=>{const h=harness({legacyWalls:true});h.restore();assert.equal(JSON.parse(h.state().doc).walls[0].id,'current-wall')});
test('cancel Revision restore preserves active drawing and history',()=>{const h=harness({cancel:true}),b=h.state();h.restore();unchanged(h,b)});
test('large immutable Revision ledger does not consume all 60 operation-history entries',()=>{const r=harness().compactCheckpoint();assert.equal(r.count,60);assert.ok(r.bytes<65536);assert.equal(JSON.parse(r.raw).revisions,undefined);assert.equal(JSON.parse(r.raw).name,'edit-59')});
test('Undo and Redo omit duplicate ledger bytes but keep current Revision metadata',()=>{const r=harness().undoRedo();assert.equal(r.undo.revisions,undefined);assert.equal(r.ledger[0].number,7)});
test('polyline cancellation restores compact snapshot with current saved ledger',()=>{const r=harness().cancelGesture();assert.equal(r.name,'pre-gesture');assert.equal(r.ledger,r.original);assert.deepEqual(r.history,['prior']);assert.deepEqual(r.redoHistory,['redo'])});
test('PDF and DXF operation snapshots use same compact serializer',()=>{assert.ok(src.includes('const nextHistory=[...history,historyDocumentBytes(doc)]'));assert.ok(src.includes('const stagedHistory=[...history,historyDocumentBytes(doc)]'))});
const numbering=src.includes('function nextRoomRevisionNumber(')?new Function(range('function nextRoomRevisionNumber(','async function saveLocal(')+';return nextRoomRevisionNumber')():d=>Math.max(Number.isInteger(d.revision)?d.revision:0,...d.revisions.map(r=>Number.isInteger(r.number)?r.number:0))+1;
test('Revision numbering is monotonic across non-contiguous retained history',()=>{assert.equal(numbering({revision:8,revisions:[{number:2},{number:11}]}),12)});
test('Revision numbering rejects exhausted or unsafe integers instead of emitting ambiguous IDs',()=>{assert.throws(()=>numbering({revision:Number.MAX_SAFE_INTEGER,revisions:[]}));assert.throws(()=>numbering({revision:1,revisions:[{number:Number.MAX_SAFE_INTEGER+1}]}))});
test('Revision numbering does not spread huge imported arrays as call arguments',()=>{const revisions=Array.from({length:200000},(_,i)=>({number:i+1}));assert.equal(numbering({revision:1,revisions}),200001)});
