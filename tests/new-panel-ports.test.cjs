'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const test=require('node:test'),assert=require('node:assert/strict');
const {model,plain,root}=require('./model-harness.cjs');
const {extractFunction}=require('./source-harness.cjs');

// Exact controller families confirmed by the new-panel handoff follow-up.
// The passive socket combination is deliberately absent from this list.
const controllerIds=[
 'rd413-sos','rd413-curtain','rd413-bsp12tl','rd413-bsp9tl',
 'rd413-tmp7sec-4l','rd413-tmp7sec-3r','rd413-doorbell-fi-bp',
 'rd413-8r-at-socket','rd413-al-four-socket','rd447-al-nine-socket'
];
const mixedIds=new Set(['rd413-8r-at-socket','rd413-al-four-socket','rd447-al-nine-socket']);

function harness(){
 const c=model();let nextId=0;
 c.doc={devices:[],cables:[],walls:[]};c.saveCalls=0;
 c.uid=()=>'generated-port-'+(++nextId);
 // These concerns are exercised by the browser test; keep this fixture focused
 // on the actual editor's port-resolution and restoration functions.
 c.normalizeCableGeometry=()=>false;c.lockedResizeRatio=()=>null;
 c.scheduleSave=()=>{c.saveCalls++};
 for(const name of ['integerAngle','configurablePorts','devicePortDefinitions','matchingDevicePort','portsForDisplay','restoreEquipmentConnectionPorts'])
  vm.runInContext(extractFunction(name),c,{filename:'index.html#'+name});
 return c;
}
function placed(c,catalogId='rd413-curtain',patch={}){
 const t=c.RoomEquipment.defaults().find(t=>t.catalogId===catalogId);
 assert.ok(t,'missing catalog family '+catalogId);
 return {...plain(t),id:'placed-'+catalogId,x:120,y:220,layerId:'main',...patch};
}
function busDefinition(c,d){return c.devicePortDefinitions(d).find(p=>p.id==='bus')}
function graph(c,d){
 const sink={id:'sink',kind:'custom',name:'Existing sink',x:700,y:220,w:80,h:50,ports:[{id:'sink-bus',name:'RS-485',type:'rs485',side:'left'}]};
 c.doc={devices:[d,sink],cables:[{id:'existing-cable',type:'rs485',a:{dev:d.id,port:d.ports[0].id},b:{dev:sink.id,port:'sink-bus'},waypoints:[{x:350,y:180}],cableGeometryVersion:1}],walls:[]};
 return JSON.stringify(c.doc.cables);
}

test('all ten confirmed controller families and eleven palette variants expose one standard bus',()=>{
 const c=harness(),disk=JSON.parse(fs.readFileSync(path.join(root,'data/equipment-catalog.json'),'utf8'));
 assert.deepEqual(plain(c.EquipmentCatalogBuiltin),disk,'offline and published catalog must agree');
 const entries=disk.entries.filter(e=>controllerIds.includes(e.catalogId));
 assert.equal(entries.length,10);
 const palette=c.RoomEquipment.defaults().filter(e=>controllerIds.includes(e.catalogId));
 assert.equal(palette.length,11,'SOS has two models; other repaired families have one variant');
 assert.equal(new Set(palette.map(e=>e.paletteVariantId)).size,11);
 for(const entry of entries){
  const buses=entry.ports.filter(p=>p.type==='rs485');
  assert.deepEqual(buses,[{id:'bus',name:'RS-485',type:'rs485',side:'top',enabled:false}],entry.catalogId);
  assert.deepEqual(entry.ports.filter(p=>p.type!=='rs485').map(p=>[p.id,p.type,p.side]),
   entry.catalogId==='rd447-al-nine-socket'?[['socket-power-1','power','bottom'],['socket-power-2','power','bottom']]:
   mixedIds.has(entry.catalogId)?[['socket-power-1','power','bottom']]:[],entry.catalogId);
 }
 for(const t of palette){
  assert.deepEqual(plain(t.ports),[],'placing a product preserves the existing hidden-port default');
  assert.equal(c.devicePortDefinitions(t).filter(p=>p.type==='rs485').length,1,t.paletteVariantId);
 }
 const passive=disk.entries.find(e=>e.catalogId==='rd413-socket-combination');
 assert.deepEqual(passive.ports.map(p=>[p.id,p.type]),[
  ['socket-power-1','power'],['socket-power-2','power'],['socket-network','ethernet'],['socket-telephone','telephone']
 ],'a passive socket assembly must not acquire an invented RS-485 bus');
 assert.deepEqual(disk.entries.find(e=>e.catalogId==='electrical-panel').ports,[]);
});

test('visible empty or missing port arrays are repaired for every variant without changing its identity or appearance',()=>{
 const c=harness(),palette=c.RoomEquipment.defaults().filter(e=>controllerIds.includes(e.catalogId));
 for(const t of palette)for(const missing of [false,true]){
  const d={...plain(t),id:'placed-'+t.paletteVariantId,x:120,y:220,portsVisible:true,portSides:{bus:'right'}};
  if(missing)delete d.ports;
  const appearance=JSON.stringify([d.id,d.name,d.code,d.gangIcons,d.gangIconColors,d.realAssetId,d.lightingModel,d.orientation,d.w,d.h,d.x,d.y]);
  c.doc={devices:[d],cables:[],walls:[]};
  c.restoreEquipmentConnectionPorts(true);
  const definitions=c.devicePortDefinitions(d);
  assert.equal(d.ports.length,definitions.length,t.paletteVariantId);
  assert.deepEqual(d.ports.map(p=>p.catalogPortId).sort(),definitions.map(p=>p.id).sort());
  assert.equal(d.ports.find(p=>p.catalogPortId==='bus').side,'right');
  assert.equal(new Set(d.ports.map(p=>p.id)).size,d.ports.length);
  assert.equal(JSON.stringify([d.id,d.name,d.code,d.gangIcons,d.gangIconColors,d.realAssetId,d.lightingModel,d.orientation,d.w,d.h,d.x,d.y]),appearance);
  const once=JSON.stringify(c.doc);c.restoreEquipmentConnectionPorts(true);
  assert.equal(JSON.stringify(c.doc),once,'a second restoration must not add or replace ports');
 }
 assert.equal(c.saveCalls,0,'staged rendering must not schedule an autosave');
});

test('empty arrays remain unmaterialized when port visibility was never enabled or was explicitly disabled',()=>{
 const c=harness();
 for(const visible of [undefined,false]){
  const d=placed(c,'rd413-bsp12tl',{ports:[]});
  if(visible!==undefined)d.portsVisible=visible;
  c.doc={devices:[d],cables:[],walls:[]};c.restoreEquipmentConnectionPorts(true);
  assert.deepEqual(plain(d.ports),[]);
 }
});

test('a unique legacy UUID bus is reused and canonicalized without mutating the materialization input',()=>{
 const c=harness(),legacy={id:'existing-uuid',name:'RS-485',type:'rs485',side:'left',note:'retain per-instance metadata'};
 const d=placed(c,'rd413-curtain',{ports:[legacy],portsVisible:true}),before=JSON.stringify(d);
 const output=c.portsForDisplay(d);
 assert.equal(JSON.stringify(d),before,'preparing a live property patch must not mutate the undo source');
 assert.equal(output.length,1);assert.equal(output[0].id,legacy.id);
 assert.equal(output[0].catalogPortId,'bus');assert.equal(output[0].side,'left');
 assert.equal(output[0].note,legacy.note);
 assert.notEqual(output[0],legacy,'adding canonical metadata must use a detached port object');
 const cableBefore=graph(c,d);c.restoreEquipmentConnectionPorts(true);
 assert.equal(d.ports.length,1);assert.equal(d.ports[0].id,'existing-uuid');
 assert.equal(d.ports[0].catalogPortId,'bus');assert.equal(d.ports[0].side,'left');
 assert.equal(JSON.stringify(c.doc.cables),cableBefore);
 const once=JSON.stringify(c.doc);c.restoreEquipmentConnectionPorts(true);
 assert.equal(JSON.stringify(c.doc),once);
});

test('canonical instance IDs and catalog IDs retain existing labels, sides and cable references',()=>{
 for(const legacy of [
  {id:'bus',name:'Installer label',type:'rs485',side:'bottom'},
  {id:'instance-bus',catalogPortId:'bus',name:'Installer label',type:'rs485',side:'left'}
 ]){
  const c=harness(),d=placed(c,'rd413-doorbell-fi-bp',{ports:[{...legacy}],portsVisible:true}),before=JSON.stringify(d);
  const output=c.portsForDisplay(d);
  assert.equal(JSON.stringify(d),before);assert.equal(output.length,1);
  assert.equal(output[0].id,legacy.id);assert.equal(output[0].catalogPortId,'bus');
  assert.equal(output[0].name,legacy.name);assert.equal(output[0].side,legacy.side);
  const cables=graph(c,d);c.restoreEquipmentConnectionPorts(true);
  assert.equal(d.ports.length,1);assert.equal(d.ports[0].id,legacy.id);
  assert.equal(JSON.stringify(c.doc.cables),cables);
 }
});

test('ambiguous legacy buses are preserved, never merged or silently assigned to an existing cable',()=>{
 const c=harness(),old=[
  {id:'bus-one',name:'RS-485',type:'rs485',side:'left'},
  {id:'bus-two',name:'RS-485',type:'rs485',side:'right'}
 ],d=placed(c,'rd413-curtain',{ports:plain(old),portsVisible:true});
 assert.equal(c.matchingDevicePort(d,busDefinition(c,d)),undefined);
 const before=JSON.stringify(d),output=c.portsForDisplay(d);
 assert.equal(JSON.stringify(d),before);assert.equal(output.length,3);
 assert.deepEqual(plain(output.slice(0,2)),old);
 assert.equal(output[2].catalogPortId,'bus');
 assert.ok(!old.some(p=>p.id===output[2].id));
 const cables=graph(c,d);c.restoreEquipmentConnectionPorts(true);
 assert.deepEqual(plain(d.ports.slice(0,2)),old);
 assert.equal(JSON.stringify(c.doc.cables),cables);
 const once=JSON.stringify(c.doc);c.restoreEquipmentConnectionPorts(true);
 assert.equal(JSON.stringify(c.doc),once);
});

test('one unidentified legacy power port cannot represent both independent socket power definitions',()=>{
 const c=harness(),old={id:'legacy-feed',name:'Installer feed',type:'power',side:'left'};
 const d=placed(c,'rd413-socket-combination',{ports:[{...old}],portsVisible:true}),before=JSON.stringify(d);
 const output=c.portsForDisplay(d);
 assert.equal(JSON.stringify(d),before);
 assert.equal(output.length,5,'keep legacy feed plus two distinct catalog power ports, Ethernet and telephone');
 assert.deepEqual(plain(output[0]),old);
 const first=output.find(p=>p.catalogPortId==='socket-power-1'),second=output.find(p=>p.catalogPortId==='socket-power-2');
 assert.ok(first&&second);assert.notEqual(first.id,second.id);
 assert.notEqual(first.id,old.id);assert.notEqual(second.id,old.id);
});

test('legacy multiport hardware resolves exact unique names without mapping several definitions to one instance',()=>{
 const c=harness(),d=placed(c,'power-terminal',{portsVisible:true});
 const definitions=plain(c.devicePortDefinitions(d));
 d.ports=definitions.map((p,i)=>({id:'legacy-terminal-'+i,name:p.name,type:p.type,side:i%2?'left':'right'}));
 const before=JSON.stringify(d),output=c.portsForDisplay(d);
 assert.equal(JSON.stringify(d),before);
 assert.equal(output.length,7);
 assert.equal(new Set(output.map(p=>p.catalogPortId)).size,7);
 for(let i=0;i<output.length;i++){
  assert.equal(output[i].id,'legacy-terminal-'+i);
  assert.equal(output[i].side,i%2?'left':'right');
  assert.equal(output[i].catalogPortId,definitions[i].id);
 }
});
