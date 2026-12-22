'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j)};
const shift=new Function(slice('function shiftedDetailView(','function clipboardSelection(')+';return shiftedDetailView')();
const valid=new Function(slice('function validDetailWaypoints(','function detailManualWaypoints(')+';return validDetailWaypoints')();
test('PA-AUD-001 copied detail positions and manual bends translate without mutating originals',()=>{
 const d={id:'a',detailView:{enabled:true,x:100,y:200,routeWaypoints:[{x:10,y:20}]}},before=JSON.stringify(d);
 assert.deepEqual(shift(d,30,30),{enabled:true,x:130,y:230,routeWaypoints:[{x:40,y:50}]});
 assert.equal(JSON.stringify(d),before);
 assert.deepEqual(shift({id:'b'},35,35,{x:2,y:3}),{x:37,y:38});
 assert.equal(shift({},30,30),undefined);
 assert(html.includes('shiftedDetailView(x,shift,shift,src.productDetailPositions?.[x.id])'));
 assert(html.includes('shiftedDetailView(d,35,35,doc.productDetailPositions?.[d.id])'));
});
test('PA-AUD-005 reject malformed and excessive manual waypoints',()=>{
 assert(valid([]));assert(valid([{x:1,y:2}]));
 for(const p of [null,{},[{x:NaN,y:0}],[{x:'1',y:0}],[null],Array(10001).fill({x:1,y:2})])assert(!valid(p));
 assert(html.includes('!validDetailWaypoints(v.detailView.routeWaypoints)'));
});
test('PA-AUD-009 lock guard checks cabinet changes and layer locks',()=>{
 const d={id:'cab',w:160,composite:{capacity:2,parts:[{id:'p1'},{id:'p2'}]},ports:[{id:'a',componentId:'p1'}]};
 const c={locked:true,a:{dev:'cab',port:'a'},b:{dev:'other',port:'b'}},doc={cables:[c]};
 const portInfo=(d,id)=>{const p=d.ports.find(p=>p.id===id);if(!p)return null;const i=d.composite.parts.findIndex(q=>q.id===p.componentId);return i<0?null:{x:(i+.5)*d.w/d.composite.capacity-d.w/2,y:0}};
 const guard=new Function('doc','layerLocked','portInfo',slice('function portListMovesLockedCable(','function devicePortDefinitions(')+';return devicePatchMovesLockedCable')(doc,c=>!!c.layerLock,portInfo);
 assert(guard(d,{composite:{...d.composite,parts:[...d.composite.parts].reverse()}}));
 assert(guard(d,{w:240,composite:{...d.composite,capacity:3}}));
 assert(guard(d,{ports:[]}));assert(!guard(d,{composite:{...d.composite,face:'atlas'}}));
 c.locked=false;assert(!guard(d,{ports:[]}));c.layerLock=true;assert(guard(d,{ports:[]}));
 assert(html.includes('devicePatchMovesLockedCable(target,patch)'));
 assert.equal((html.match(/devicePatchMovesLockedCable\(d,patch\)/g)||[]).length,4);
});
