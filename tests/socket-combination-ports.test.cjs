'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const test=require('node:test'),assert=require('node:assert/strict');
const {model,plain,root}=require('./model-harness.cjs');
const {extractFunction}=require('./source-harness.cjs');

const catalogId='rd413-socket-combination';
const expectedRoles=[
 ['socket-power-1','power'],['socket-power-2','power'],
 ['socket-network','ethernet'],['socket-telephone','telephone']
];
function harness(){
 const c=model();let sequence=0;
 c.uid=()=>'new-socket-port-'+(++sequence);c.saveCalls=0;c.checkpoints=0;c.prompts=[];c.notifications=[];
 c.types=c.RoomConnections.normalizeTypes({});
 c.doc={schema:'room-designer/v0.3',connectionModel:'physical-connections-1',devices:[],cables:[],walls:[]};
 c.normalizeCableGeometry=()=>false;c.lockedResizeRatio=()=>null;
 c.scheduleSave=()=>{c.saveCalls++};c.checkpoint=()=>{c.checkpoints++};
 c.notify=text=>c.notifications.push(text);
 c.device=id=>c.doc.devices.find(d=>d.id===id);
 c.deviceVisibleOnCanvas=d=>!!d;c.canCreateInActiveLayer=()=>true;c.allowDocumentGrowth=()=>true;
 c.setTool=()=>{};c.routePoints=[];c.previewPoint=null;c.start=null;
 c.confirm=message=>{c.prompts.push(message);return false};
 // Routing and browser layout have separate integration tests; do not mock the
 // compatibility decision, port lookup, type naming or restoration under test.
 c.compactEditedPolyline=points=>points;
 for(const file of ['svg-engine.js','polyline-editor.js'])
  vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
 for(const name of ['integerAngle','configurablePorts','devicePortDefinitions','matchingDevicePort','portsForDisplay',
  'restoreEquipmentConnectionPorts','devicePortsVisible','portTypeDescription','cableTypeName','resolvedCableColor',
  'portInfo','finishCable','validateRoomDocument','fixedDevicePortFields','devicePortFields'])
  vm.runInContext(extractFunction(name),c,{filename:'index.html#'+name});
 c.newPortDefaults={type:'telephone',side:'bottom'};
 c.clean=value=>String(value??'');c.deskIcon=()=>'<svg></svg>';
 return c;
}
function placed(c,id=catalogId,patch={}){
 const t=c.RoomEquipment.defaults().find(t=>t.catalogId===id);
 assert.ok(t,'catalog family must exist: '+id);
 return {...plain(t),id:'placed-'+id,x:240,y:310,layerId:'main',...patch};
}
function oldPanel(c,canonical=true){
 const definitions=plain(c.RoomEquipment.definitionFor(placed(c)).ports).filter(p=>p.id!=='socket-telephone');
 return placed(c,catalogId,{name:'Saved guest-room panel',rotation:37,flipX:true,portsVisible:true,
  ports:definitions.map((p,i)=>({
   id:'saved-port-'+i,...(canonical?{catalogPortId:p.id}:{}),
   name:p.name,type:p.type,side:['left','right','top'][i],installerNote:'keep-'+i
  }))
 });
}
function connectedDocument(c,panel){
 const sink={id:'sink',kind:'custom',name:'Existing endpoints',x:700,y:310,w:90,h:120,
  ports:panel.ports.map((p,i)=>({id:'sink-port-'+i,name:p.name,type:p.type,side:'left'}))};
 c.doc={schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:c.RoomEquipment.release,
  id:'saved-socket-document',name:'Existing drawing',devices:[panel,sink],walls:[],
  cables:panel.ports.map((p,i)=>({id:'saved-cable-'+i,name:'Existing wire '+i,type:p.type,
   a:{dev:panel.id,port:p.id},b:{dev:sink.id,port:'sink-port-'+i},
   waypoints:[{x:430+i*10,y:180+i*20}],cableGeometryVersion:1}))
 };
 return c.doc;
}

test('socket combination keeps its original three role IDs and adds one independent telephone role',()=>{
 const c=harness(),disk=JSON.parse(fs.readFileSync(path.join(root,'data/equipment-catalog.json'),'utf8'));
 assert.deepEqual(plain(c.EquipmentCatalogBuiltin),disk);
 assert.equal(c.RoomEquipment.validateCatalog(disk,c.SvgLibraryBuiltin.assets),true);
 const e=disk.entries.find(e=>e.catalogId===catalogId);
 assert.deepEqual(e.ports.map(p=>[p.id,p.type]),expectedRoles);
 assert.deepEqual(e.ports.at(-1),{id:'socket-telephone',name:'تلفن',type:'telephone',side:'bottom',enabled:false});
 assert.equal(new Set(e.ports.map(p=>p.id)).size,4);
 assert.equal(e.ports.filter(p=>p.type==='rs485').length,0,'passive sockets must not acquire a control bus');
 assert.equal(e.physicalDimensionsStatus,'UNCONFIRMED');
 const stock=c.RoomEquipment.defaults().filter(t=>t.catalogId===catalogId);
 assert.equal(stock.length,1);assert.deepEqual(plain(stock[0].ports),[],'visibility still follows the user toggle');
});

test('telephone is a distinct sixth type with its own label, cable name and default color',()=>{
 const c=harness(),types=plain(c.RoomConnections.types());
 assert.deepEqual(Object.keys(types),['power','rs485','do','di','ethernet','telephone']);
 assert.deepEqual(types.telephone,{name:'Telephone',color:'#9333EA'});
 assert.notEqual(types.telephone.color,types.ethernet.color);
 assert.equal(c.portTypeDescription('telephone'),'تلفن (Telephone)');
 assert.equal(c.cableTypeName('telephone'),'کابل تلفن');
 assert.equal(c.resolvedCableColor({type:'telephone'}),'#9333EA');
 assert.equal(c.resolvedCableColor({type:'telephone',color:'#123456'}),'#123456','a per-cable color remains authoritative');
 const input={ethernet:{name:'Legacy LAN',color:'#123456'},rs232:{name:'RS232',color:'#456789'}},before=JSON.stringify(input);
 const normalized=c.RoomConnections.normalizeTypes(input);
 assert.equal(JSON.stringify(input),before);assert.deepEqual(plain(normalized.rs232),input.rs232);
 assert.equal(normalized.telephone.name,'Telephone');assert.equal(normalized.ethernet.name,'Ethernet');
});

test('telephone does not change the physical model marker or trigger the destructive legacy migration path',()=>{
 const c=harness(),panel=oldPanel(c),doc=connectedDocument(c,panel),before=JSON.stringify(doc);
 assert.equal(c.RoomConnections.version,'physical-connections-1','this is an additive type, not a document-model reset');
 assert.equal(JSON.stringify(c.RoomConnections.resetDocument(doc)),before);
 assert.equal(JSON.stringify(doc),before);
 const seed={rd_connection_model:'physical-connections-1',rd_last:before,rd_profiles:JSON.stringify({saved:doc}),
  rd_shortcuts:JSON.stringify([{id:'shortcut',data:doc}]),rd_types:JSON.stringify({ethernet:{name:'Ethernet',color:'#2563EB'}})};
 const values=new Map(Object.entries(seed)),writes=[];
 const storage={getItem:key=>values.get(key)??null,setItem(key,value){writes.push(key);values.set(key,String(value))},removeItem(key){writes.push(key);values.delete(key)}};
 assert.equal(c.RoomConnections.migrateStorage(storage),false);
 assert.deepEqual(writes,[]);assert.deepEqual(Object.fromEntries(values),seed);
});

test('existing power and network ports, custom sides, cables and archived revisions survive telephone restoration',()=>{
 const c=harness(),panel=oldPanel(c),doc=connectedDocument(c,panel);
 const oldPorts=plain(panel.ports),oldCables=JSON.stringify(doc.cables);
 doc.revisions=[{number:1,snapshot:plain(doc)}];
 const archived=JSON.stringify(doc.revisions),identity=JSON.stringify([panel.id,panel.name,panel.code,panel.rotation,panel.flipX,panel.gangIcons,panel.realAssetId]);
 c.restoreEquipmentConnectionPorts(true);
 assert.equal(panel.ports.length,4);assert.deepEqual(plain(panel.ports.slice(0,3)),oldPorts);
 assert.equal(panel.ports[3].catalogPortId,'socket-telephone');assert.equal(panel.ports[3].type,'telephone');
 assert.ok(!oldPorts.some(p=>p.id===panel.ports[3].id));
 assert.equal(JSON.stringify(doc.cables),oldCables);assert.equal(JSON.stringify(doc.revisions),archived);
 assert.equal(JSON.stringify([panel.id,panel.name,panel.code,panel.rotation,panel.flipX,panel.gangIcons,panel.realAssetId]),identity);
 assert.doesNotThrow(()=>c.validateRoomDocument(doc));
 const once=JSON.stringify(doc);c.restoreEquipmentConnectionPorts(true);
 assert.equal(JSON.stringify(doc),once);assert.equal(c.saveCalls,0);
});

test('legacy network identity is not reclassified as telephone based on a name, and a saved telephone UUID is reused',()=>{
 const c=harness(),panel=oldPanel(c,false);
 panel.ports[2].name='تلفن روی کابل قدیمی'; // An ambiguous old label is not hardware evidence.
 panel.ports.push({id:'saved-telephone-uuid',name:'Private phone label',type:'telephone',side:'right'});
 connectedDocument(c,panel);
 const before=JSON.stringify(panel),cables=JSON.stringify(c.doc.cables),output=c.portsForDisplay(panel);
 assert.equal(JSON.stringify(panel),before,'preparing a patch must preserve the undo source');
 assert.equal(output.length,4);
 assert.equal(output[2].id,'saved-port-2');assert.equal(output[2].type,'ethernet');assert.equal(output[2].catalogPortId,'socket-network');
 assert.equal(output[3].id,'saved-telephone-uuid');assert.equal(output[3].type,'telephone');assert.equal(output[3].catalogPortId,'socket-telephone');
 assert.equal(output[3].name,'Private phone label');assert.equal(output[3].side,'right');
 c.restoreEquipmentConnectionPorts(true);
 assert.equal(panel.ports.length,4);assert.equal(JSON.stringify(c.doc.cables),cables);
 assert.equal(panel.ports[2].type,'ethernet');assert.equal(panel.ports[3].id,'saved-telephone-uuid');
});

test('visible empty panels gain four ports, hidden empty panels stay empty, and hiding existing wiring preserves links',()=>{
 for(const visible of [true,false,undefined]){
  const c=harness(),panel=placed(c,catalogId,{ports:[]});
  if(visible!==undefined)panel.portsVisible=visible;
  c.doc.devices=[panel];c.restoreEquipmentConnectionPorts(true);
  assert.equal(panel.ports.length,visible===true?4:0);
 }
 const c=harness(),panel=oldPanel(c);panel.portsVisible=false;
 connectedDocument(c,panel);const cables=JSON.stringify(c.doc.cables);
 c.restoreEquipmentConnectionPorts(true);
 assert.equal(panel.ports.length,4);assert.equal(panel.portsVisible,false);
 assert.equal(c.devicePortsVisible(panel),false);assert.equal(JSON.stringify(c.doc.cables),cables);
});

test('configurable electrical panels offer and validate telephone without admitting unsupported types',()=>{
 const c=harness(),panel=placed(c,'electrical-panel',{ports:[{
  id:'configured-phone',catalogPortId:'custom-phone',name:'PABX telephone',type:'telephone',side:'right'
 }]});
 c.doc.devices=[panel];
 assert.doesNotThrow(()=>c.validateRoomDocument(c.doc));
 const fields=c.devicePortFields(panel,false);
 assert.match(fields,/<option value="telephone" selected>تلفن \(Telephone\)<\/option>/);
 const bad=plain(c.doc);bad.devices[0].ports[0].type='unregistered-physical-type';
 assert.throws(()=>c.validateRoomDocument(bad),/پورت قابل تعریف/);
});

test('cancelling a telephone mismatch leaves every existing graph and history boundary unchanged',()=>{
 for(const other of ['power','rs485','do','di','ethernet'])for(const reverse of [false,true]){
  const c=harness(),sourceType=reverse?other:'telephone',targetType=reverse?'telephone':other;
  const point=(id,type,x)=>({id,kind:'custom',name:id,x,y:200,w:80,h:50,ports:[{id:id+'-port',name:type,type,side:'top'}]});
  c.doc.devices=[point('source',sourceType,200),point('target',targetType,600)];
  c.start={dev:'source',port:'source-port',type:sourceType};
  const before=JSON.stringify(c.doc),startBefore=JSON.stringify(c.start);
  assert.equal(c.finishCable({dev:'target',port:'target-port',type:targetType}),false);
  assert.equal(c.prompts.length,1);assert.match(c.prompts[0],/ناسازگار/);
  assert.equal(JSON.stringify(c.doc),before);assert.equal(JSON.stringify(c.start),startBefore);
  assert.equal(c.checkpoints,0);assert.equal(c.saveCalls,0);
 }
});

test('telephone-to-telephone wiring retains both endpoint IDs and needs no incompatibility override',()=>{
 const c=harness(),point=id=>({id,kind:'custom',name:id,x:id==='source'?200:600,y:200,w:80,h:50,
  ports:[{id:id+'-phone',name:'Telephone',type:'telephone',side:'top'}]});
 c.doc.devices=[point('source'),point('target')];
 c.start={dev:'source',port:'source-phone',type:'telephone'};
 assert.equal(c.finishCable({dev:'target',port:'target-phone',type:'telephone'}),true);
 assert.equal(c.prompts.length,0);assert.equal(c.doc.cables.length,1);
 const wire=c.doc.cables[0];
 assert.equal(wire.type,'telephone');assert.equal(wire.name,'کابل تلفن');
 assert.deepEqual(plain(wire.a),{dev:'source',port:'source-phone'});
 assert.deepEqual(plain(wire.b),{dev:'target',port:'target-phone'});
 assert.equal(c.checkpoints,1);assert.equal(c.saveCalls,1);
 assert.doesNotThrow(()=>c.validateRoomDocument(c.doc));
});
