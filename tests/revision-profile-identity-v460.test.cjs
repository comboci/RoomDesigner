'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const range=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return src.slice(i,j)};
const safe=range('const safeStorage = {','\n\nrecoveryWritesBlocked=');
const checksum=range('function mirrorChecksum(','// V404-R:');
const helpers=range('function recoveryJournalPending()','async function saveLocal(')+range('function captureStorageShadow(','function commitSharedRoomState(');
const save=range('function saveAuto(){','// Read-only detection:');
const revision=range('async function saveLocal(','function restoreSavedRevision(');
const restore=range('function restoreSavedRevision(','function revisionMenu(');
const viewState=range('function applyRevisionViewState(','// V410:');
const art=range('function pinRevisionSvgArtwork(','function showRevisionArtwork(')+range('function snapshot(d)','function diffSummary(');
const portable=range('function roomSvgReferenceIds(','function stagePortableRoomSvg(');
const history=range('function trimHistory(','function actionHistory(');
function harness(options={}){
 const run=new Function('options','structuredClone',[
 "const A='<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 10 10\"><rect width=\"10\" height=\"10\"/></svg>',B='<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 10 10\"><circle cx=\"5\" cy=\"5\" r=\"3\"/></svg>';",
 "const count=options.count??20,makeRecord=n=>({number:n,at:'2026-01-01',by:'old',snapshot:{name:'R'+n,date:'2026-01-01',devices:[{id:'d',kind:'custom',svg:B}],cables:[],walls:[],imageAssets:{pic:{data:'data:image/png;base64,AAAA'+n,width:10,height:10}},historicalArtwork:{format:'roomdesigner-revision-artwork/v1',assets:[B],devices:[{deviceId:'d',face:0}]}}});",
 "const order=Array.from({length:count},(_,i)=>i+1);if(count>1)order.unshift(order.pop());if(options.duplicate)order[order.length-1]=order[0];",
 "let doc={id:'room',name:'Current',date:'2026-12-12',revision:count,revisions:order.map(makeRecord),devices:[{id:'d',kind:'custom',svgAssetId:'current-svg'}],cables:[],walls:[],imageAssets:{pic:{data:'data:image/png;base64,BBBB',width:10,height:10}},createdAt:'saved',createdBy:'owner'};",
 "let types={ethernet:{name:'Ethernet',color:'#123'}},catalog=[],svgDrafts={assets:{'current-svg':A},symbols:[{id:'current-svg',name:'Current'}],map:{}},svgLibrary={assets:{}},profiles={room:structuredClone(doc)},activeUser='owner';const svgReferenceCache=new Map();",
 "if(Object.hasOwn(options,'id'))doc.id=options.id;if(options.missingId)delete doc.id;if(options.imported)profiles={other:{...structuredClone(doc),id:'other',name:'Existing project'}};const previousRegistry=profiles;",
 "const original=doc,originalRaw=JSON.stringify(doc),originalProfiles=JSON.stringify(profiles),stored=new Map([['rd_last',originalRaw],['rd_profiles',originalProfiles]]),fallbackStore=new Map(),volatileStorageKeys=new Set(),invalidLocalData=new Set();",
 "let recoveryWritesBlocked=false,manualSaveFailed=false,rdLastBlocked=false,rdLastWarningShown=false,documentEpoch=0,mirrorGeneration=0,mirrorPending=false,mirrorSaveOk=false,primarySaveOk=true,drawingChangedSinceStartup=false,persistTimer=123;",
 "let drag=null,wireDrag=null,wallGesture=null,cableGesture=null,pinch=null,history=['prior'],redoHistory=['redo'],selection=null,multiSelection=null,liveEditSession=null,inspectorDeviceId=null,view={};",
 "let writes=[],notices=[],files=[],cleared=[],mirrors=[],confirmations=0,failed=false,mirror=originalRaw,formOpen=true;let nameField={value:'Accepted name'},commentField={value:'Accepted comment'};const sheetElement={classList:{contains:()=>formOpen}};",
 "const window={localStorage:{getItem:k=>stored.get(k)??null,setItem(k,v){writes.push([k,String(v)]);if(k===options.failKey&&!failed){failed=true;throw Error('simulated quota')}stored.set(k,String(v))},removeItem:k=>{stored.delete(k)}}};",
 safe,checksum,helpers,
 "const $=id=>id==='saveName'?nameField:id==='saveComment'?commentField:id==='sheet'?sheetElement:{};const notify=m=>notices.push(m),persistenceStatus=()=>{},close=()=>{formOpen=false},updateHistoryControls=()=>{},clearTimeout=x=>cleared.push(x);",
 "const normalizeSvgReferences=x=>x,RoomConnections={version:'current'},RoomEquipment={release:'current'},EquipmentCatalogBuiltin={iconAliases:{}},LightingModel={isSwitch:()=>false};const svgArtwork=x=>typeof x==='string'&&x.startsWith('<svg ')?x:null,libraryAsset=id=>svgDrafts.assets[id],libraryEntries=()=>svgDrafts.symbols,effectiveArtwork=item=>item.svg||libraryAsset(item.svgAssetId);",
 "const ensureMeta=d=>d,uid=()=> 'xcopy-457',diffSummary=previous=>previous?.name||'',MAX_EMBEDDED_REVISIONS=20;",
 "const assertProjectReplacementAllowed=()=>{},validateRoomDocument=x=>x,prepareRoomImport=x=>({doc:structuredClone(x.doc),nextSvgDrafts:null,legacyCleaned:false}),render=()=>{},commitSvgDrafts=x=>{svgDrafts=x},scheduleSave=()=>{persistTimer=999;documentEpoch++},clearPointerState=()=>{},saveDialog=()=>{formOpen=true};",
 "const readLocalJSON=(key,fallback,validate)=>{try{const v=JSON.parse(safeStorage.getItem(key));return validate(v)?v:fallback}catch(_){return fallback}};",
 "const mirrorOperation=async(_mode,v)=>{mirrors.push(v);mirror=v;return true};const readMirrorSnapshot=async()=>({mirror,mirrorMeta:{length:mirror.length,checksum:mirrorChecksum(mirror)}});let mirrorQueue=Promise.resolve();",
 "const confirm=()=>{confirmations++;return !(options.cancelConfirm&&confirmations===2)};",
 "const file=async(raw,name)=>{files.push({raw,name});if(!name.includes('-history-before-'))return true;await Promise.resolve();if(options.change==='name')nameField.value='Later name';if(options.change==='form')nameField={value:nameField.value};if(options.change==='comment')commentField.value='Later comment';if(options.change==='user')activeUser='Later user';if(options.change==='types')types.knx={name:'New type'};if(options.change==='profiles')profiles.other={id:'other'};if(options.change==='closed')formOpen=false;if(options.change==='drawing')doc.name='Later drawing';return options.archiveOutcome===undefined?true:options.archiveOutcome};",
 save,art,portable,history,viewState,revision,restore,
 "const state=()=>({same:doc===original,doc:structuredClone(doc),last:stored.get('rd_last'),profiles:stored.get('rd_profiles'),originalRaw,originalProfiles,pending:safeStorage.getItem('rd_pending_revision'),durablePending:stored.get('rd_pending_revision')??null,blocked:recoveryWritesBlocked,timer:persistTimer,cleared:cleared.slice(),files:files.slice(),writes:writes.map(x=>x[0]),mirrors:mirrors.slice(),notices:notices.slice(),confirmations,registrySame:profiles===previousRegistry,profileKeys:Object.keys(profiles),plainPrototype:Object.getPrototypeOf(profiles)===Object.prototype,history:history.slice(),redo:redoHistory.slice()});",
 "return {state,run:async(copy=false)=>{await saveLocal(copy);await mirrorQueue;return state()},restoreEdit:()=>{restoreSavedRevision(1);doc.devices.push({id:'edited',kind:'custom',svg:A});doc.name='Restored and edited'}};"
 ].join('\n'));
 return run(options,structuredClone);
}

test('prototype-named imported project persists as an own Profile without changing registry prototype',async()=>{const r=await harness({count:2,id:'__proto__',imported:true}).run();const p=JSON.parse(r.profiles);assert.equal(r.doc.revision,3);assert.ok(Object.hasOwn(p,'__proto__'));assert.equal(JSON.stringify(p.__proto__),r.last);assert.equal(JSON.stringify(p.other),JSON.stringify(JSON.parse(r.originalProfiles).other));assert.equal(r.plainPrototype,true);assert.equal(r.pending,null)});
for(const id of ['__proto__','constructor','toString'])test('quota rollback preserves exact prior registry for imported '+id,async()=>{const r=await harness({count:2,id,imported:true,failKey:'rd_last'}).run();assert.equal(r.same,true);assert.equal(r.registrySame,true);assert.equal(r.plainPrototype,true);assert.deepEqual(r.profileKeys,['other']);assert.equal(r.last,r.originalRaw);assert.equal(r.profiles,r.originalProfiles);assert.equal(r.pending,null);assert.deepEqual(r.history,['prior']);assert.deepEqual(r.redo,['redo'])});
for(const flag of [{missingId:true},{id:''},{id:'   '}])test('legacy unidentified project cannot overwrite a shared Profile key '+JSON.stringify(flag),async()=>{const r=await harness({count:2,imported:true,...flag}).run();assert.equal(r.same,true);assert.equal(r.last,r.originalRaw);assert.equal(r.profiles,r.originalProfiles);assert.equal(r.writes.length,0);assert.equal(r.files.length,0);assert.equal(r.pending,null)});
test('legacy unidentified drawing remains saveable with explicit Save As',async()=>{const r=await harness({count:2,imported:true,missingId:true}).run(true);const p=JSON.parse(r.profiles);assert.equal(r.doc.id,'xcopy-457');assert.equal(r.doc.revision,1);assert.equal(JSON.stringify(p.other),JSON.stringify(JSON.parse(r.originalProfiles).other));assert.equal(JSON.stringify(p[r.doc.id]),r.last);assert.equal(r.pending,null);assert.deepEqual(r.history,[]);assert.deepEqual(r.redo,[])});
