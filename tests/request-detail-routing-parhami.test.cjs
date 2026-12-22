'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {model,root}=require('./model-harness.cjs');
const fs=require('node:fs'),path=require('node:path');
const CableRouting=global.CableRouting=require('../cable-routing');
const R=require('../detail-routing');
const {RoomEquipment,LightingModel}=model();
const models=RoomEquipment.defaults().filter(d=>d.kind==='request-switch');
const reported=['2R-NE','2R-AZ','3R-NE','3R-AZ','4R-NE','4R-AZ','6R-NE','6R-AZ','8R-NE','8R-AZ','SOS-NE','SOS-AZ'];
test('all reported request switch variants are in the regression matrix',()=>{
 for(const code of reported)assert(models.some(d=>d.code===code),code);
});
const boxRect=(b,id)=>({id,minX:b.x,maxX:b.x+b.w,minY:b.y,maxY:b.y+b.h});
for(const d of models)test('request detail routing: '+d.code,()=>{
 const source={x:0,y:0,...LightingModel.standardSize(d,'code')};
 const real=LightingModel.standardSize(d,'real'),w=real.w*1.4,h=real.h*1.4;
 const empty={x:source.w+24,y:-(h-source.h)/2,w,h};
 const close={x:source.w+3,y:-(h-source.h)/2+1.7,w,h};
 const crowded={x:source.w+42,y:-h/3,w,h};
 const tight=[{minX:-40,maxX:1,minY:-40,maxY:source.h+40},{minX:-2,maxX:source.w+1,minY:-40,maxY:1},{minX:-2,maxX:source.w+1,minY:source.h-1,maxY:source.h+40}];
 // Keep the source's right edge available, but force a short lead through the narrow gap.
 const dense=[{minX:source.w+6,maxX:source.w+25,minY:-30,maxY:source.h+8},{minX:source.w+30,maxX:source.w+39,minY:source.h+11,maxY:source.h+55}];
 for(const [label,target,obstacles] of [['empty',empty,[]],['close',close,tight],['crowded',crowded,dense]]){
  const route=R.route(source,target,[],obstacles);
  assert(route&&route.length>=2,d.code+' '+label);
  const rects=[boxRect(source,'s'),boxRect(target,'t'),...obstacles.map((r,i)=>({...r,id:'o'+i}))];
  for(let i=1;i<route.length;i++){
   const a=route[i-1],b=route[i];
   assert([a.x,a.y,b.x,b.y].every(Number.isFinite),label);
   assert(Math.hypot(a.x-b.x,a.y-b.y)>.001,label);
   assert(!CableRouting.segmentBlocked(a,b,rects),d.code+' '+label+' intersects an obstacle');
  }
 }
});
test('request leaders ignore architectural background but retain visible equipment obstacles',()=>{
 const source=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const helper=source.match(/function detailRoutingObstacles\(d\)\{[\s\S]*?\n\}/)[0];
 const auto=source.match(/function detailAutomaticPath\(d,b\)\{[^\n]+\}/)[0];
 const devices=['request-switch','holder','image','door','hidden','equipment'].map((kind,i)=>({id:kind,kind,x:i*100,y:0,w:20,h:20}));
 const doc={devices,walls:[{a:{x:0,y:0},b:{x:100,y:100}}]};
 const run=new Function('doc','deviceVisibleOnCanvas','CableRouting','DetailRouting','detailSourceBox',helper+';'+auto+';return detailAutomaticPath(doc.devices[0],{})');
 const result=run(doc,d=>d.kind!=='hidden',CableRouting,{route:(s,t,walls,obstacles)=>({walls,obstacles})},d=>d);
 assert.equal(result.walls.length,0);assert.equal(result.obstacles.length,1);assert.equal(result.obstacles[0].id,'equipment');
});
test('large obstacle sets preserve the route search budget and manual fallback remains editable',()=>{
 const walls=Array.from({length:1002},(_,i)=>({a:{x:50+i*.01,y:-100},b:{x:50+i*.01,y:200}}));
 const source={x:0,y:40,w:20,h:20},target={x:180,y:40,w:20,h:20},via={x:99,y:120};
 assert.equal(R.route(source,target,walls),null);
 assert(R.fallback(source,target,[via]).some(p=>p.x===via.x&&p.y===via.y));
});
