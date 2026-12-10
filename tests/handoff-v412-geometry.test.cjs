'use strict';
// Authored only: owner is responsible for running tests and runtime acceptance.
const test=require('node:test'),assert=require('node:assert/strict');
const {doorGeometry,visibleWallSegments,wireJumpPaths}=require('../drawing-geometry.js');
const route=(id,points)=>({c:{id,width:2},points:points.map(([x,y])=>({x,y}))});
test('independent proper crossing decorates only the later route and never mutates the graph',()=>{
 const routes=[route('a',[[0,50],[100,50]]),route('b',[[50,0],[50,100]])],before=JSON.stringify(routes);
 const r=wireJumpPaths(routes);assert.equal(r.limited,false);assert.equal(r.paths.has('a'),false);
 const p=r.paths.get('b');assert(p.length>2);assert(p.some(q=>q.x>50));assert.deepEqual(p[0],routes[1].points[0]);assert.deepEqual(p.at(-1),routes[1].points.at(-1));assert.equal(JSON.stringify(routes),before);
});
test('shared endpoints and collinear overlaps do not create jumps',()=>{
 assert.equal(wireJumpPaths([route('a',[[0,0],[50,0]]),route('b',[[50,0],[50,50]])]).paths.size,0);
 assert.equal(wireJumpPaths([route('a',[[0,0],[100,0]]),route('b',[[30,0],[70,0]])]).paths.size,0);
});
test('multiple crossings recompute and disappear when a crossing cable is removed',()=>{
 const a=route('a',[[20,0],[20,100]]),b=route('b',[[80,0],[80,100]]),c=route('c',[[0,50],[100,50]]);
 assert.equal(wireJumpPaths([a,b,c]).paths.get('c').length,36);
 assert.equal(wireJumpPaths([a,c]).paths.get('c').length,19);
 assert.equal(wireJumpPaths([c]).paths.size,0);
});
test('native door arc has the same hinge, swing endpoints and opening used by the canvas',()=>{
 const d={x:100,y:100,w:80,h:80,rotation:0};const g=doorGeometry(d);
 assert.equal(g.hinge.x,64);assert.equal(g.hinge.y,131);
 assert(Math.abs(g.arc[0].x-g.hinge.x)<1e-8);
 assert(Math.abs(g.arc[0].y-(g.hinge.y-g.leaf))<1e-8);
 assert(Math.abs(g.arc.at(-1).x-(g.hinge.x+g.rx))<1e-8);
 assert(Math.abs(g.arc.at(-1).y-g.hinge.y)<1e-8);
});
test('attached door removes only the masked interval of a wall',()=>{
 const d={x:100,y:100,w:80,h:80,rotation:0},g=doorGeometry(d),w={a:{x:0,y:g.hinge.y},b:{x:200,y:g.hinge.y}};
 const segments=visibleWallSegments(w,[d]);assert.equal(segments.length,2);
 assert(Math.abs(segments[0][1].x-g.mask.x)<1e-8);assert(Math.abs(segments[1][0].x-g.mask.x-g.mask.w)<1e-8);
 assert.deepEqual(visibleWallSegments(w,[]),[[w.a,w.b]]);
});
test('a crossing at an interior bend produces a single jump on the later cable',()=>{
 const a=route('a',[[0,0],[100,0]]),b=route('b',[[20,-60],[50,0],[80,40]]);
 for(const [earlier,later] of [[a,b],[b,a]]){
  const before=JSON.stringify([earlier,later]),{paths,limited}=wireJumpPaths([earlier,later]);
  assert.equal(limited,false);assert.equal(paths.size,1);
  const p=paths.get(later.c.id);assert.ok(p);assert.equal(p.length,19);
  assert.deepEqual(p[0],later.points[0]);assert.deepEqual(p.at(-1),later.points.at(-1));
  assert.equal(p.some(q=>q.x===50&&q.y===0),false);
  assert.equal(JSON.stringify([earlier,later]),before);
 }
});
test('two internal vertices cross only when their adjacent rays alternate',()=>{
 const a=route('a',[[0,-10],[50,0],[100,-10]]),b=route('b',[[35,-50],[50,0],[64,60]]),
  touch=route('t',[[30,-55],[50,0],[75,-50]]),ended=route('e',[[50,65],[50,0]]);
 assert.equal(wireJumpPaths([a,b]).paths.get('b')?.length,19);
 for(const other of [touch,ended])assert.equal(wireJumpPaths([a,other]).paths.size,0);
});
