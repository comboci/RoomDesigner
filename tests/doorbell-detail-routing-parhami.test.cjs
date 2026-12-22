'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {model}=require('./model-harness.cjs');
const C=global.CableRouting=require('../cable-routing'),R=require('../detail-routing');
const {RoomEquipment,LightingModel}=model();
const models=RoomEquipment.defaults().filter(d=>d.kind==='doorbell');
test('all eleven doorbell variants covered',()=>assert.equal(models.length,11));
const rect=(b,id)=>({id,minX:b.x,maxX:b.x+b.w,minY:b.y,maxY:b.y+b.h});
for(const d of models)test('doorbell leader '+d.code,()=>{
 const real=LightingModel.standardSize(d,'real'),w=real.w*1.4,h=real.h*1.4;
 const code=LightingModel.standardSize(d,'code');
 for(const rotation of [0,90]) {
  const s={x:0,y:0,w:rotation?code.h:code.w,h:rotation?code.w:code.h};
  for(const gap of [3,40]) {
   const t={x:s.w+gap,y:0.00001,w,h};
   const obstacles=gap===3?[{id:'upper',minX:-10,maxX:s.w+1,minY:-20,maxY:1},{id:'lower',minX:-10,maxX:s.w+1,minY:s.h-1,maxY:s.h+20}]:[{id:'block',minX:s.w+6,maxX:s.w+20,minY:0,maxY:s.h+5}];
   const p=R.route(s,t,[],obstacles);
   assert(p&&p.length>=2);
   for(let i=1;i<p.length;i++){
    assert(p[i].x===p[i-1].x||p[i].y===p[i-1].y,'orthogonal');
    assert(!C.segmentBlocked(p[i-1],p[i],[rect(s,'s'),rect(t,'t'),...obstacles]));
   }
  }
 }
 const via={x:100,y:120};assert(R.fallback({x:0,y:0,w:50,h:25},{x:150,y:0,w,h},[via]).some(p=>p.x===via.x&&p.y===via.y));
});
