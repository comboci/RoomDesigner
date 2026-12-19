'use strict';
const vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const {model,plain}=require('./model-harness.cjs');
const {extractFunction}=require('./source-harness.cjs');
function harness(){
 const c=model();let seq=0;c.uid=()=> 'tv-port-'+(++seq);
 c.doc={schema:'room-designer/v0.3',connectionModel:'physical-connections-1',devices:[],walls:[],cables:[]};
 c.normalizeCableGeometry=()=>false;c.lockedResizeRatio=()=>null;c.scheduleSave=()=>{};
 for(const name of ['integerAngle','configurablePorts','devicePortDefinitions','matchingDevicePort','portsForDisplay','restoreEquipmentConnectionPorts','devicePortsVisible'])
  vm.runInContext(extractFunction(name),c,{filename:'index.html#'+name});
 return c;
}
const tv=()=>({id:'tv',kind:'television',category:'architecture',name:'TV',x:100,y:100,w:100,h:55,rotation:30,ports:[],svg:'original'});
test('TV port definition and additive restoration preserve artwork, geometry and hide legacy port initially',()=>{
 const c=harness(),d=tv();c.doc.devices=[d];const before=plain(d);
 assert.deepEqual(plain(c.devicePortDefinitions(d)).map(p=>[p.id,p.type,p.side]),[['tv-network','ethernet','bottom']]);
 c.restoreEquipmentConnectionPorts(true);assert.equal(d.ports.length,1);assert.equal(d.ports[0].catalogPortId,'tv-network');assert.equal(d.portsVisible,false);
 for(const k of ['name','x','y','w','h','rotation','svg'])assert.equal(d[k],before[k]);
 const saved=plain(d.ports);c.restoreEquipmentConnectionPorts(true);assert.deepEqual(plain(d.ports),saved);
});
test('existing Ethernet endpoint is reused, and unrelated object is unchanged',()=>{
 const c=harness(),d=tv(),other={...tv(),id:'bed',kind:'bed',ports:[]};d.ports=[{id:'saved-lan',type:'ethernet',name:'LAN',side:'left'}];c.doc.devices=[d,other];c.doc.cables=[{id:'wire',type:'ethernet',a:{dev:'tv',port:'saved-lan'},b:{dev:'sink',port:'sink-port'}}];const cables=plain(c.doc.cables);
 c.restoreEquipmentConnectionPorts(true);assert.equal(d.ports.length,1);assert.equal(d.ports[0].id,'saved-lan');assert.equal(d.ports[0].side,'left');assert.equal(d.ports[0].catalogPortId,'tv-network');assert.deepEqual(plain(c.doc.cables),cables);assert.equal(other.ports.length,0);
});
