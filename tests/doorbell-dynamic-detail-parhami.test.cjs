'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {model}=require('./model-harness.cjs');
const {RoomEquipment,LightingModel}=model();
const models=RoomEquipment.defaults().filter(d=>d.kind==='doorbell');
test('all eleven doorbell models are covered',()=>assert.equal(models.length,11));
for(const d of models)test('independent dynamic doorbell artwork: '+d.code,()=>{
 assert(LightingModel.editableDoorbell(d));
 const a={...d,displayMode:'real',roomNumber:'102',roomNumberColor:'#123456',roomNumberFontSize:12,gangIcons:['bulb','doorbell-bell','cleaning'],gangIconColors:['#234567','#345678','#456789']};
 const b={...a,roomNumber:'789',gangIcons:['pendant','doorbell-bell','cleaning']};
 const first=LightingModel.artwork(a),second=LightingModel.artwork(b);
 assert.notEqual(first,second);assert.equal(LightingModel.artwork(a),first);
 assert.equal((first.match(/id="rd-room-number"/g)||[]).length,1);
 assert.equal((first.match(/data-doorbell-command="/g)||[]).length,3);
 for(const c of [a.roomNumberColor,...a.gangIconColors])assert(first.includes(c));
 assert.equal(LightingModel.artwork(JSON.parse(JSON.stringify(a))),first);
});
