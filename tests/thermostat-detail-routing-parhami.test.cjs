'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {model}=require('./model-harness.cjs');
const CableRouting=global.CableRouting=require('../cable-routing');
const R=require('../detail-routing');
const {RoomEquipment,LightingModel}=model();
const models=RoomEquipment.defaults().filter(d=>d.kind==='thermostat');
const reported=['TMP-O-NE','TMP-O-AZ','TMP-7S-NE','TMP-7S-AZ','TMP-7SEG','TMP-F-NE','TMP-F-AZ'];
test('thermostat reported catalog variants and metal trim are present',()=>{
 for(const code of reported)assert(models.some(d=>d.code===code),code);
 assert.equal(models.find(d=>d.code==='TMP-7SEG').lightingModel,'metal-trim');
});
function check(source,target,obstacles,label){
 const route=R.route(source,target,[],obstacles);
 assert(route&&route.length>=2,label);
 const box=(b,id)=>({id,minX:b.x,maxX:b.x+b.w,minY:b.y,maxY:b.y+b.h});
 const rects=[box(source,'source'),box(target,'target'),...obstacles.map((r,i)=>({...r,id:'o'+i}))];
 for(let i=1;i<route.length;i++){
  const a=route[i-1],b=route[i];
  assert([a.x,a.y,b.x,b.y].every(Number.isFinite),label);
  assert(Math.hypot(a.x-b.x,a.y-b.y)>.001,label);
  assert(!CableRouting.segmentBlocked(a,b,rects),label+' intersects an obstacle');
 }
 return route;
}
function rotateBox(b){
 return {x:-b.y-b.h,y:b.x,w:b.h,h:b.w};
}
function rotateRect(r){
 return {minX:-r.maxY,maxX:-r.minY,minY:r.minX,maxY:r.maxX};
}
for(const d of models)test('thermostat leaders in all display modes: '+d.code,()=>{
 const real=LightingModel.standardSize(d,'real'),w=real.w*1.4,h=real.h*1.4;
 for(const mode of ['code','real','iconic']){
  const source={x:0,y:0,...LightingModel.standardSize(d,mode)};
  const sw=source.w,sh=source.h;
  check(source,{x:sw+40,y:0,w,h},[],d.code+' '+mode+' clear');
  const target={x:sw+40,y:-h/2+sh/2,w,h};
  const dense=[{minX:sw+6,maxX:sw+25,minY:-30,maxY:sh+8},{minX:sw+30,maxX:sw+39,minY:sh+11,maxY:sh+55}];
  check(source,target,dense,d.code+' '+mode+' crowded');
  // All source sides are blocked except a 0.3-unit opening adjacent to one corner.
  // Before the fix the 2% inset discarded the midpoint of that opening.
  const slit=[{minX:-20,maxX:1,minY:-20,maxY:sh+20},{minX:-2,maxX:sw+1,minY:-20,maxY:.1},{minX:-2,maxX:sw+1,minY:sh-1,maxY:sh+20},{minX:sw-.1,maxX:sw+22,minY:.4,maxY:sh+20}];
  const route=check(source,target,slit,d.code+' '+mode+' corner opening');
  assert(route[0].x===sw&&route[0].y>.1&&route[0].y<.4,d.code+' '+mode+' corner anchor');
  check(rotateBox(source),rotateBox(target),slit.map(rotateRect),d.code+' '+mode+' rotated opening');
 }
});
