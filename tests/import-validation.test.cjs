
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const {extractFunction}=require('./source-harness.cjs');
const source=['validateRoomDocument','prepareRoomImport','applyRoomImport','latchRecoveryHold','captureRoomProjectContext','mirrorChecksum','roomSvgReferenceIds','stagePortableRoomSvg',...(html.includes('function importDurableValues(')?['importDurableValues',...(html.includes('function importRollbackKnown(')?['importRollbackKnown']:[])]:[])].map(extractFunction).join('\n')+'\n'+html.slice(html.indexOf("$('fileInput').addEventListener('change',async e=>{"),html.indexOf('let recoveryIncomplete=false;'));

function drawing(name='Current'){
 return {schema:'room-designer/v0.3',id:name,name,date:'2026-10-11',devices:[{id:'d1',name:'A',kind:'custom',x:100,y:100,w:120,h:65,ports:[{id:'p1',name:'LAN',type:'ethernet',side:'right'}]}],cables:[],walls:[],layers:[{id:'main',name:'Main',visible:true}],activeLayer:'main'};
}
function harness(){
 const state={writes:[],messages:[],fitCalls:[],failRender:false,failStorage:false,cancelled:[],confirmations:[],reads:0,handler:null,stored:new Map()};
 const nodes={fileInput:{addEventListener:(_event,handler)=>state.handler=handler}};
 const context=vm.createContext({
  console,JSON,Map,Set,Number,Object,Array,Error,Math,structuredClone,uid:()=> 'ximport-fixture-001',
  RoomConnections:{normalizeTypes:x=>x,resetDocument:x=>x,resetCatalog:x=>x,version:undefined},RoomEquipment:{cleanDocument:x=>x,cleanCatalog:x=>x,release:'test',isArchitecture:()=>false},LightingModel:{isSwitch:()=>false},normalizeSvgReferences:()=>{},configurablePorts:()=>false,
  $:id=>nodes[id],defaults:{ethernet:{name:'Ethernet',color:'#17b77f'}},
  window:{localStorage:{getItem:key=>state.stored.get(key)??null}},
  safeStorage:{getItem:key=>state.stored.get(key)??null,setItem:(key,value)=>{state.writes.push([key,value]);if(state.failStorage)return false;state.stored.set(key,value);return true},removeItem:key=>{state.stored.delete(key);return true}},
  svgArtwork:()=>null,
  svgDrafts:{symbols:[],assets:{},map:{}},svgReferenceCache:new Map(),
  svgLibrary:{assets:{}},SvgLibraryBuiltin:{assets:{}},EquipmentCatalogBuiltin:{iconAliases:{}},
  SvgEngine:{parse:()=>({documentElement:{getAttribute:()=> '0 0 100 100'}})},
  notify:m=>state.messages.push(m),persistenceStatus:ok=>state.saved=ok,confirm:m=>{state.confirmations.push(m);return false},
  clearTimeout:id=>state.cancelled.push(id),close:()=>{},
  clearPointerState:()=>{},updateHistoryControls:()=>{},positionWorkspaceView:(...args)=>state.fitCalls.push(args),
  populateDesktopToolbox:()=>{context.catalog.map(x=>x.name)},
  render:()=>{if(state.failRender){state.failRender=false;throw Error('render failed')}},
  saveAuto:()=>{state.writes.push(['rd_last',JSON.stringify(context.doc)]);state.saved=!state.failStorage;return state.saved},
  setTool:t=>{context.tool=t;context.render()},
  doc:drawing(),types:{ethernet:{name:'Ethernet',color:'#17b77f'}},
  catalog:[{name:'Original',ports:[]}],selection:{kind:'device',id:'d1'},
  multiSelection:{devices:['d1'],walls:[],cables:[]},history:['previous'],redoHistory:['future'],
  drag:null,wireDrag:null,pinch:null,rdLastBlocked:false,volatileStorageKeys:new Set(),view:{x:0,y:0,w:960,h:680},wallGesture:null,wallStart:null,polyPreview:null,start:null,routePoints:[],
  previewPoint:null,cableGesture:null,tool:'select',resizeMode:false,persistTimer:null,
  documentEpoch:0,drawingChangedSinceStartup:false,manualSaveFailed:false,
  flushPendingSave:()=>{context.clearTimeout(context.persistTimer);context.persistTimer=null;context.saveAuto()},
  recoveryWritesBlocked:false,mirrorGeneration:0,mirrorQueue:Promise.resolve(),mirrorSaveOk:true,
  recoveryJournalPending:()=>state.stored.has('rd_pending_import')||state.stored.has('rd_pending_revision'),
  clearRecoveryJournal:k=>{state.stored.delete(k);return true}
 });
 vm.runInContext(source,context);
 const before=()=>JSON.stringify({doc:context.doc,types:context.types,catalog:context.catalog,selection:context.selection,multiSelection:context.multiSelection,history:context.history,redoHistory:context.redoHistory});
 async function importFile(input,size=100,kind='all',name='fixture.nrd'){
  const target={dataset:{importKind:kind},files:[{name,size,text:async()=>{state.reads++;return typeof input==='string'?input:JSON.stringify(input)}}],value:'selected'};
  await state.handler({target});assert.equal(target.value,'');assert.equal(target.dataset.importKind,undefined);
 }
 return {state,context,before,importFile};
}
const invalidCases=[
 ['invalid JSON','{broken'],
 ['invalid catalog type',{doc:drawing('Imported'),catalog:'invalid'}],
 ['null catalog entry',{doc:drawing('Imported'),catalog:[null]}],
 ['invalid catalog port',{doc:drawing('Imported'),catalog:[{name:'Bad',ports:[{name:'LAN',type:'ethernet',side:'diagonal'}]}]}],
 ['invalid types',{doc:drawing('Imported'),types:[]}],
 ['invalid type color',{doc:drawing('Imported'),types:{bad:{name:'Bad',color:'red" data-injected="true'}}}],
 ['invalid layers',{doc:{...drawing('Imported'),layers:[null]}}],
 ['duplicate layer IDs',{doc:{...drawing('Imported'),layers:[{id:'main',name:'A'},{id:'main',name:'B'}]}}],
 ['invalid revision snapshot',{doc:{...drawing('Imported'),revisions:[{number:1,snapshot:{devices:null,cables:[]}}]}}],
 ['missing port endpoint',{doc:{...drawing('Imported'),cables:[{id:'c1',a:{dev:'d1',port:'missing'},b:{dev:'d1',port:'p1'}}]}}],
 ['invalid SVG',{doc:{...drawing('Imported'),devices:[{...drawing().devices[0],svg:'invalid-svg'}]}}]
];
const expectedRejections={
 'invalid JSON':/JSON/,
 'invalid catalog type':/کتابخانه تجهیزات/,
 'null catalog entry':/تعریف تجهیز کتابخانه/,
 'invalid catalog port':/پورت کتابخانه/,
 'invalid types':/انواع ارتباط/,
 'invalid type color':/نوع ارتباط/,
 'invalid layers':/تعریف لایه/,
 'duplicate layer IDs':/تعریف لایه/,
 'invalid revision snapshot':/ساختار|تجهیزات/,
 'missing port endpoint':/کابل یا پورت مقصد/,
 'invalid SVG':/نماد SVG/
};
for(const [name,input] of invalidCases)test('rejected import preserves all current state: '+name,async()=>{
 const h=harness(),before=h.before();await h.importFile(input);
 assert.equal(h.before(),before);assert.equal(h.state.writes.length,0);
 assert.match(h.state.messages.at(-1),expectedRejections[name]);assert.equal(h.context.persistTimer,null);
});
test('valid envelope replaces drawing, types and catalog after validation',async()=>{
 const h=harness();await h.importFile({doc:drawing('Imported'),types:{knx:{name:'KNX',color:'#abc'}},catalog:[{name:'New',kind:'custom',ports:[{name:'BUS',type:'knx',side:'left'}]}]});
 assert.equal(h.context.doc.name,'Imported');assert.equal(h.context.types.knx.name,'KNX');assert.equal(h.context.catalog[0].name,'New');
 assert.equal(h.context.selection,null);assert.equal(h.context.multiSelection,null);assert.equal(h.context.history.length,0);assert.equal(h.context.redoHistory.length,0);
 assert.deepEqual(h.state.writes.map(x=>x[0]),['rd_pending_import','rd_last','rd_types','rd_catalog','rd_import_committed','rd_last']);assert.equal(h.state.saved,true);
});
test('legacy bare drawing retains existing types and catalog',async()=>{
 const h=harness(),oldTypes=h.context.types,oldCatalog=h.context.catalog;const legacy=drawing('Legacy');delete legacy.layers;delete legacy.activeLayer;delete legacy.walls;
 await h.importFile(legacy);assert.equal(h.context.doc.name,'Legacy');assert.equal(h.context.doc.walls.length,0);
 assert.deepEqual(h.context.types,oldTypes);assert.deepEqual(h.context.catalog,oldCatalog);assert.deepEqual(JSON.parse(h.state.stored.get('rd_catalog')),oldCatalog);assert.deepEqual(h.state.writes.map(x=>x[0]),['rd_pending_import','rd_last','rd_catalog','rd_import_committed','rd_last']);
});
test('old revision snapshot without walls or layers remains importable',async()=>{
 const h=harness(),old=drawing('Old');delete old.layers;delete old.walls;delete old.activeLayer;
 await h.importFile({doc:{...drawing('Imported'),revisions:[{number:1,snapshot:old}]}});
 assert.equal(h.context.doc.name,'Imported');assert.equal(h.state.saved,true);
});
test('unexpected render failure rolls back model and persistent storage',async()=>{
 const h=harness(),before=h.before();h.state.failRender=true;await h.importFile({doc:drawing('Imported'),catalog:[]});
 assert.equal(h.before(),before);assert.equal(h.state.stored.size,0);assert.match(h.state.messages.at(-1),/render failed/);
});
test('declining documented large-file confirmation preserves the current drawing',async()=>{
 const h=harness(),before=h.before();await h.importFile({doc:drawing('Imported')},80*1024*1024+1);
 assert.equal(h.before(),before);assert.equal(h.state.writes.length,0);assert.equal(h.state.confirmations.length,1);assert.equal(h.state.reads,0);
});
test('storage failure preserves current drawing and reports unsuccessful persistence',async()=>{
 const h=harness(),before=h.before();h.state.failStorage=true;await h.importFile({doc:drawing('Imported')});
 assert.equal(h.before(),before);assert.match(h.state.messages.at(-1),/ناموفق/);
});

test('V448 opens a project with actual DXF segments and fits its drawing',async()=>{
 const h=harness(),candidate=drawing('DXF project');
 candidate.devices[0].dxfGeometry=[[0,0,10,20],[10,20,30,40]];
 await h.importFile(candidate,100,'project');
 assert.equal(h.context.doc.name,'DXF project');
 assert.deepEqual(JSON.parse(JSON.stringify(h.context.doc.devices[0].dxfGeometry)),candidate.devices[0].dxfGeometry);
 assert.deepEqual(h.state.fitCalls,[[true,true]]);
 assert.doesNotMatch(h.state.messages.at(-1),/خطا در بازکردن/);
});
test('V448 rejects nonnumeric and out-of-bounds DXF segment data before writes',async()=>{
 for(const bad of [['0',0,10,20],[0,0,1000001,20],[0,0,null,20]]){
  const h=harness(),before=h.before(),candidate=drawing('Bad DXF');candidate.devices[0].dxfGeometry=[bad];
  await h.importFile(candidate,100,'project');assert.equal(h.before(),before);assert.equal(h.state.writes.length,0);assert.match(h.state.messages.at(-1),/DXF/);
 }
});
test('V448 Open Project rejects PDF and CAD before reading any file',async()=>{
 for(const name of ['file.pdf','file.dxf','file.dwg']){
  const h=harness(),before=h.before();await h.importFile(drawing('Not a project'),100,'project',name);
  assert.equal(h.before(),before);assert.equal(h.state.reads,0);assert.equal(h.state.writes.length,0);assert.match(h.state.messages.at(-1),/NRD/);
 }
});
test('V448 native picker supports unregistered NRD extensions on desktop and iOS',()=>{
 const source=extractFunction('pickRoomDocumentFile');
 for(const [kind,userAgent,platform,expected] of [['project','Windows','Win32',''],['project','iPhone','iPhone',''],['dxf','Windows','Win32','.dxf'],['dwg','Windows','Win32','.dwg']]){
  const input={dataset:{},click(){this.clicked=true}};vm.runInNewContext(source+';pickRoomDocumentFile(kind)',{kind,$:()=>input,navigator:{userAgent,platform,maxTouchPoints:0}});
  assert.equal(input.dataset.importKind,kind);assert.equal(input.accept,expected);assert.equal(input.clicked,true);
 }
});
