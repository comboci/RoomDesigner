'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const start=src.indexOf('async function restoreSelectedArchive('),end=src.indexOf('async function showArchiveRestore(',start);
assert.ok(start>=0&&end>start);
const archiveSource=src.slice(start,end);
function harness(id){
 return new Function('id',[
 "let doc={id:'active'},profiles={existing:{id:'existing'}},applied=[],notices=[];",
 "const state={queue:Promise.resolve(),raw:'{}',typesRaw:'{}',catalogRaw:'[]',local:{},draftsRaw:'{}'};",
 "const captureArchiveRestoreState=()=>state,readMirrorSnapshot=async()=>({mirror:'old',mirrorMeta:null}),archiveRestoreStateUnchanged=()=>true,archiveEntryUnchanged=async()=>true,decodeArchiveRestore=()=>({drawing:{id:'archived',name:'Archived',devices:[],cables:[]},hasHistoricalResources:true}),archiveRestoreEnvelope=()=>({}),prepareRoomImport=()=>({doc:{id:'archived',name:'Archived',devices:[],cables:[]}}),confirm=()=>true,packRecoveryDrawing=()=>({}),libraryAsset=()=>null,file=async()=>true,sameMirrorPair=()=>true,preserveMirrorForMigration=async()=>true,uid=()=>id,applyRoomImport=c=>applied.push(c.doc),notify=m=>notices.push(m);",
 archiveSource,
 "return async()=>{await restoreSelectedArchive({store:'local',key:'archive'});return {applied,notices}};"
 ].join('\n'))(id);
}
for(const id of ['active','existing','archived','new-id'])test('controlled archive restore identity '+id,async()=>{
 const r=await harness(id)();
 if(id==='new-id'){assert.equal(r.applied.length,1);assert.equal(r.applied[0].id,id)}
 else{assert.equal(r.applied.length,0);assert.equal(r.notices.length,1);assert.match(r.notices[0],/تداخل/)}
});
