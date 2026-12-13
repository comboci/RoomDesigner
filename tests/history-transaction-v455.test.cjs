'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const range=(a,b,source=src)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return source.slice(i,j)};
const historySource=range('function trimHistory(','function actionHistory(');
const selectedSource=range("document.addEventListener('click',e=>{const b=e.target.closest('[data-history-index]');","function migrateSvgReferenceStorage(");
const revisionSource=range('async function saveLocal(','function revisionMenu(');
function harness(options={}){
 const run=new Function('options','structuredClone',[
 "const drawing=(name,revision=7,id='room')=>({id,name,revision,revisions:[{number:revision,snapshot:{devices:[]}}],createdAt:'saved',devices:[],cables:[],walls:[]});",
 "let doc=drawing('current'),history=[JSON.stringify(drawing('oldest',2)),JSON.stringify(drawing('before',3))],redoHistory=[JSON.stringify(drawing('future',5))],selection={kind:'device',id:'d'},multiSelection={devices:['d']},liveEditSession={id:'d'},inspectorDeviceId='d',view={x:1,y:2,w:3,h:4};",
 "if(options.bad)history[1]='{bad';if(options.crossId)history[1]=JSON.stringify(drawing('other',1,'other'));",
 "let documentEpoch=4,persistTimer=123,drawingChangedSinceStartup=false,rdLastBlocked=!!options.invalid,recoveryWritesBlocked=!!options.recovery,drag=null,wireDrag=options.gesture?{}:null,wallGesture=null,cableGesture=null,pinch=null;",
 "const safeStorage={crossStoreWriteBlocked:!!options.blocked},recoveryJournalPending=()=>!!options.recovery;",
 "let saves=0,renderCalls=0,svgWrites=0,cleared=0,closed=0,historyUpdates=0,notices=[],selectedHandler;",
 "const document={addEventListener(type,fn){selectedHandler=fn}},confirm=()=>!options.cancel,close=()=>{closed++},notify=m=>notices.push(m),validateRoomDocument=d=>{if(!d||!Array.isArray(d.devices)||!Array.isArray(d.cables))throw Error('invalid');return d};",
 "const normalizeSvgReferences=()=>{svgWrites++},scheduleSave=()=>{saves++;persistTimer=999;documentEpoch++},clearPointerState=()=>{cleared++},updateHistoryControls=()=>{historyUpdates++;if(options.failControls&&historyUpdates===1)throw Error('controls failed')};",
 "const render=stage=>{renderCalls++;if(options.rendererSchedules&&stage!==true){normalizeSvgReferences(doc);scheduleSave()}if(options.failRender&&renderCalls===1)throw Error('renderer failed')};",
 historySource,selectedSource,
 "const state=()=>({doc:JSON.stringify(doc),history:JSON.stringify(history),redo:JSON.stringify(redoHistory),selection:JSON.stringify(selection),multi:JSON.stringify(multiSelection),session:JSON.stringify(liveEditSession),inspector:inspectorDeviceId,view:JSON.stringify(view),epoch:documentEpoch,timer:persistTimer,saves,svgWrites,closed,cleared,notices:notices.slice()});",
 "return {state,undo:()=>performUndo(),redo:()=>performRedo(),jump:index=>selectedHandler({target:{closest:()=>({dataset:{historyIndex:String(index)}})}})};"
 ].join('\n'));
 return run(options,structuredClone);
}
const unchanged=(h,b)=>{const a=h.state();for(const k of ['doc','history','redo','selection','multi','session','inspector','view','epoch','timer','saves','svgWrites','closed'])assert.equal(a[k],b[k],k)};
test('Undo renderer fault leaves the existing timer, stacks and document unchanged',()=>{const h=harness({failRender:true,rendererSchedules:true}),b=h.state();h.undo();unchanged(h,b)});
test('Redo renderer fault leaves the existing timer, stacks and document unchanged',()=>{const h=harness({failRender:true,rendererSchedules:true}),b=h.state();h.redo();unchanged(h,b)});
test('selected history renderer fault is rolled back rather than replacing the drawing',()=>{const h=harness({failRender:true,rendererSchedules:true}),b=h.state();h.jump(0);unchanged(h,b)});
test('history-control failure before save rolls back both stacks and timer',()=>{const h=harness({failControls:true,rendererSchedules:true}),b=h.state();h.undo();unchanged(h,b)});
test('ordinary Undo/Redo stage render once and preserve the current Revision ledger',()=>{const h=harness({rendererSchedules:true});h.undo();let r=h.state();assert.equal(JSON.parse(r.doc).name,'before');assert.equal(JSON.parse(r.doc).revision,7);assert.equal(JSON.parse(r.doc).revisions[0].number,7);assert.equal(r.saves,1);assert.equal(r.svgWrites,0);assert.equal(r.session,'null');assert.equal(r.inspector,null);h.redo();r=h.state();assert.equal(JSON.parse(r.doc).name,'current');assert.equal(JSON.parse(r.doc).revision,7);assert.equal(r.saves,2);assert.equal(r.svgWrites,0)});
test('selected history remains one undoable edit and clears Redo only after success',()=>{const h=harness({rendererSchedules:true});h.jump(0);let r=h.state();assert.equal(JSON.parse(r.doc).name,'oldest');assert.equal(JSON.parse(r.doc).revision,7);assert.equal(JSON.parse(r.history).length,3);assert.equal(JSON.parse(r.redo).length,0);assert.equal(r.saves,1);assert.equal(r.svgWrites,0);assert.equal(r.closed,1);h.undo();r=h.state();assert.equal(JSON.parse(r.doc).name,'current');assert.equal(JSON.parse(r.doc).revision,7)});
for(const flag of ['blocked','invalid','recovery','gesture'])test('Undo and selected history refuse '+flag+' without modifying state',()=>{const h=harness({[flag]:true}),b=h.state();h.undo();unchanged(h,b);h.jump(0);unchanged(h,b)});
test('malformed historical snapshot leaves current drawing and stacks untouched',()=>{const h=harness({bad:true}),b=h.state();h.undo();unchanged(h,b)});
test('history cannot cross project identity',()=>{const h=harness({crossId:true}),b=h.state();h.undo();unchanged(h,b)});
test('cancel selected history leaves both stacks and timer untouched',()=>{const h=harness({cancel:true}),b=h.state();h.jump(0);unchanged(h,b)});
test('invalid selected index is ignored',()=>{const h=harness(),b=h.state();h.jump(50);unchanged(h,b)});
// Actual saveLocal guard and first normalization boundary; no real profile writes.
async function revisionProbe(opts){
 const run=new Function('opts',[
 "let doc={id:'room',revisions:[]},catalog=[],drag=null,wireDrag=opts.gesture?{}:null,wallGesture=null,cableGesture=null,pinch=null,rdLastBlocked=!!opts.invalid,documentEpoch=0,notices=[],normalizations=0;",
 "const safeStorage={crossStoreWriteBlocked:false},recoveryJournalPending=()=>false,notify=m=>notices.push(m),persistenceStatus=()=>{};let manualSaveFailed=false,recoveryWritesBlocked=!!opts.recovery;",
 "const normalizeSvgReferences=()=>{normalizations++;throw Error('normalization boundary')};",
 revisionSource,
 "return saveLocal(false).then(()=>({normalizations,notices}));"
 ].join('\n'));
 return run(opts);
}
test('regular Revision rejects active gesture before normalization or writes',async()=>{const r=await revisionProbe({gesture:true});assert.equal(r.normalizations,0);assert.ok(r.notices.some(x=>x.includes('ترسیم')))});
test('regular Revision rejects invalid primary before normalization or writes',async()=>{const r=await revisionProbe({invalid:true});assert.equal(r.normalizations,0);assert.ok(r.notices.some(x=>x.includes('بازیابی')))});
test('normal Revision reaches its existing normalization path',async()=>{const r=await revisionProbe({});assert.equal(r.normalizations,1)});
test('a latched recovery stops ordinary Revision before normalization',async()=>{const r=await revisionProbe({recovery:true});assert.equal(r.normalizations,0);assert.ok(r.notices.some(x=>x.includes('بازیابی')))});
test('asynchronous Revision archive revalidates recovery and gesture gates before commit',()=>{const guard=revisionSource.slice(revisionSource.indexOf('if(doc!==revisionDocument'),revisionSource.indexOf('// Prepare the complete new Revision'));for(const name of ['safeStorage.crossStoreWriteBlocked','rdLastBlocked','wireDrag','pinch'])assert.ok(guard.includes(name),name)});
