'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const C=global.CableRouting=require('../cable-routing'),R=require('../detail-routing');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const helper=html.match(/function detailRoutingObstacles\(d\)\{[\s\S]*?\n\}/)[0];
const auto=html.match(/function detailAutomaticPath\(d,b\)\{[^\n]+\}/)[0];
const run=new Function('doc','deviceVisibleOnCanvas','CableRouting','DetailRouting','detailSourceBox','d','b',helper+';'+auto+';return detailAutomaticPath(d,b)');
const room=(x,y,w,h,width)=>{const a=[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];return a.map((p,i)=>({a:p,b:a[(i+1)%4],width}))};
const box=d=>({x:d.x-d.w/2,y:d.y-d.h/2,w:d.w,h:d.h});
for(const width of [4,24])test('closed and adjacent rooms: wall width '+width,()=>{
 const walls=[...room(0,0,200,200,width),...room(200,0,200,200,width)];
 const d={id:'panel',kind:'thermostat',x:100,y:100,w:50,h:25};
 const holder={id:'holder',kind:'holder',x:200,y:100,w:400,h:200};
 const doc={walls,devices:[d,holder],cables:[{id:'unchanged',waypoints:[{x:1,y:2}]}]};
 const before=JSON.stringify(doc.cables);
 const route=(target)=>run(doc,()=>true,C,R,box,d,target);
 for(const x of [100,450,100,300]) {
  d.x=x;for(const target of [{x:460,y:90,w:70,h:70},{x:120,y:140,w:40,h:30}]){
   if(x===100&&target.x===120)continue;
   const p=route(target);assert(p&&p.length>=2);
   for(let i=1;i<p.length;i++)assert(p[i].x===p[i-1].x||p[i].y===p[i-1].y);
  }
 }
 d.x=100;const p=route({x:460,y:90,w:70,h:70});
 assert(p.some((q,i)=>i>0&&Math.min(q.x,p[i-1].x)<200&&Math.max(q.x,p[i-1].x)>200),'crosses wall');
 assert.equal(JSON.stringify(doc.cables),before);
});
test('equipment obstacles retained and walls excluded from automatic route arguments',()=>{
 const d={id:'panel',kind:'doorbell',x:0,y:0,w:50,h:25};
 const e={id:'other',kind:'equipment',x:80,y:0,w:20,h:20};
 const doc={devices:[d,e],walls:room(-50,-50,100,100,10)};
 const result=run(doc,()=>true,C,{route:(s,t,walls,obstacles)=>({walls,obstacles})},box,d,{x:150,y:0,w:70,h:70});
 assert.deepEqual(result.walls,[]);assert.equal(result.obstacles.length,1);assert.equal(result.obstacles[0].id,'other');
});
