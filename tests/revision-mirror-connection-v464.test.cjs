'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),connections=fs.readFileSync(path.join(__dirname,'..','connection-model.js'),'utf8'),equipment=fs.readFileSync(path.join(__dirname,'..','equipment-release.js'),'utf8');
function range(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return src.slice(i,j)}
const recovery=range('async function recoverMirrorOnStartup(','function updateHistoryControls()');
const validator=range('function validateRoomDocument(','function prepareRoomImport(');
const checksumSource=range('function mirrorChecksum(','// V404-R:');
const globals={EquipmentCatalogBuiltin:{schemaVersion:2,entries:[],models:[],equipmentTypes:[],icons:[]}};
new Function('globalThis',connections+'\n'+equipment)(globals);
const {RoomConnections,RoomEquipment}=globals;
const checksum=new Function(checksumSource+';return mirrorChecksum')();
function drawing(options={}){
 const type=options.alias?'rs485_power':'rs485';
 const mk=(id,port,side)=>({id,kind:'custom',name:id,equipmentRelease:RoomEquipment.release,x:10,y:20,w:40,h:30,ports:[{id:port,name:options.alias?'RS-485 + Power':id,type,side}]});
 const devices=[mk('a','port-a','right'),mk('b','port-b','left')];
 if(options.mixed)devices[1].ports[0].type='do';
 const cables=[{id:'wire-1',type,name:options.alias?'کابل RS-485 + Power':'Original wire',a:{dev:'a',port:'port-a'},b:{dev:'b',port:'port-b'},waypoints:[{x:50,y:60}],width:2}];
 const d={id:'backupMap',schema:'room-designer/v0.3',name:'Legacy mirror',equipmentRelease:options.oldEquipment?'old-release':RoomEquipment.release,devices,cables,walls:[],revisions:[{number:1,snapshot:{devices:JSON.parse(JSON.stringify(devices)),cables:JSON.parse(JSON.stringify(cables)),walls:[]}}]};
 if(Object.hasOwn(options,'model'))d.connectionModel=options.model;
 return d;
}
function harness(options={}){
 const source=drawing(options),raw=JSON.stringify(source),original={id:'editor',devices:[],cables:[]};
 const meta={length:raw.length,checksum:options.badChecksum?'wrong':checksum(raw)};
 const backups=new Map([['last',raw],['last-meta',meta]]),notices=[],calls=[],writes=[];
 const run=new Function('RoomConnections','RoomEquipment','original','raw','meta','backups','notices','calls','writes','options','mirrorChecksum',[
  "let doc=original,documentEpoch=0,drawingChangedSinceStartup=false,manualSaveFailed=false,mirrorQueue=Promise.resolve();",
  "const catalog=[],LightingModel={isSwitch:()=>false},configurablePorts=()=>false;",
  "const safeStorage={getItem:k=>k==='rd_last'?(options.local??null):null,setItem:()=>{writes.push('set');throw Error('unexpected write')},removeItem:()=>{writes.push('remove');throw Error('unexpected remove')}};",
  "const readMirrorSnapshot=async()=>({mirror:raw,mirrorMeta:meta}),notify=m=>notices.push(m),persistenceStatus=()=>{},render=()=>calls.push('render'),positionWorkspaceView=()=>{},updateHistoryControls=()=>{};",
  "const preserveMirrorForMigration=async(snapshot,reason)=>{calls.push(reason);if(options.failArchive)return false;backups.set('archive',snapshot.mirror);if(options.changeEpoch){documentEpoch++;drawingChangedSinceStartup=true}return true};",
  validator,recovery,
  "return async()=>{const result=await recoverMirrorOnStartup(undefined,false);return {result,doc,notices,calls,writes,archived:backups.get('archive'),mirror:backups.get('last'),same:doc===original}};"
 ].join('\n'))(RoomConnections,RoomEquipment,original,raw,meta,backups,notices,calls,writes,options,checksum);
 return {source,raw,run};
}
for(const [label,options] of [['absent marker',{}],['null marker',{model:null}],['legacy alias',{alias:true}],['user-approved mixed endpoint types',{mixed:true}]]){
 test('current equipment mirror recovery preserves active wiring: '+label,async()=>{
  const h=harness(options),r=await h.run(),expected=JSON.parse(h.raw);
  RoomConnections.normalizeDocumentTypes(expected,false);
  assert.equal(r.result,true);assert.equal(r.doc.connectionModel,RoomConnections.version);
  assert.deepEqual(r.doc.devices,expected.devices);assert.deepEqual(r.doc.cables,expected.cables);
  assert.deepEqual(r.doc.revisions,h.source.revisions);assert.equal(r.archived,h.raw);assert.equal(r.mirror,h.raw);
  assert.deepEqual(r.calls,['mirror-document-migration']);assert.deepEqual(r.writes,[]);
 });
}
for(const [label,options] of [['explicit obsolete model',{model:'old-connections'}],['obsolete equipment',{oldEquipment:true}]]){
 test('legacy migration preserves wiring: '+label,async()=>{
  const h=harness(options),r=await h.run();assert.equal(r.result,true);
  assert.equal(r.doc.connectionModel,RoomConnections.version);assert.deepEqual(r.doc.cables,h.source.cables);assert.deepEqual(r.doc.devices,h.source.devices);
  assert.deepEqual(r.doc.revisions,h.source.revisions);assert.equal(r.archived,h.raw);assert.equal(r.mirror,h.raw);assert.deepEqual(r.writes,[]);
 });
}
test('already current mirror keeps wiring without a migration archive',async()=>{
 const h=harness({model:RoomConnections.version}),r=await h.run();
 assert.equal(r.result,true);assert.deepEqual(r.doc.cables,h.source.cables);assert.equal(r.archived,undefined);assert.deepEqual(r.calls,[]);assert.deepEqual(r.writes,[]);
});
for(const [label,options] of [['archive failed',{failArchive:true}],['epoch changed during archive',{changeEpoch:true}],['checksum invalid',{badChecksum:true}]]){
 test('mirror recovery refuses uncertain migration: '+label,async()=>{
  const h=harness(options),r=await h.run();assert.equal(r.result,false);assert.equal(r.same,true);assert.equal(r.mirror,h.raw);assert.deepEqual(r.writes,[]);
 });
}
test('valid local primary still wins over legacy mirror',async()=>{
 const h=harness({local:JSON.stringify({id:'local',devices:[],cables:[]})}),r=await h.run();
 assert.equal(r.result,true);assert.equal(r.same,true);assert.deepEqual(r.calls,[]);assert.deepEqual(r.writes,[]);
});
