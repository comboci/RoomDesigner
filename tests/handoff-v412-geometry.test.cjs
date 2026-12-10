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
