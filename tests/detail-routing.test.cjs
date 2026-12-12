'use strict';const {test}=require('node:test'),assert=require('node:assert/strict');global.CableRouting=require('../cable-routing');const R=require('../detail-routing');
test('detail leader detours around wall instead of crossing it',()=>{const source={x:0,y:40,w:20,h:20},target={x:180,y:40,w:20,h:20},wall={a:{x:100,y:0},b:{x:100,y:100}};const path=R.route(source,target,[wall]);assert(path&&path.length>2);for(let i=1;i<path.length;i++)assert(!CableRouting.segmentBlocked(path[i-1],path[i],[{minX:98,maxX:102,minY:-2,maxY:102}]))});
test('bounded route failure returns null, never a crossing straight fallback',()=>{const walls=Array.from({length:1002},(_,i)=>({a:{x:50+i*.01,y:-100},b:{x:50+i*.01,y:200}}));assert.equal(R.route({x:0,y:40,w:20,h:20},{x:180,y:40,w:20,h:20},walls),null)});
test('a direct unobstructed route keeps its straight segment',()=>{
 const path=R.route({x:0,y:40,w:20,h:20},{x:180,y:40,w:20,h:20},[]);
 assert.equal(path.length,2);
});
test('a blocker around the entire source suppresses a fallback from its endpoints',()=>{
 const source={x:0,y:40,w:20,h:20},target={x:180,y:40,w:20,h:20};
 assert.equal(R.route(source,target,[],[{x:-25,y:10,w:70,h:80}]),null);
});
test('merged straight paths and endpoint leads cannot cross a device obstacle',()=>{
 const source={x:0,y:40,w:20,h:20},target={x:180,y:40,w:20,h:20};
 const obstacle={id:'equipment',minX:27,maxX:55,minY:31,maxY:70};
 const path=R.route(source,target,[],[obstacle]);assert(path&&path.length>2);
 for(let i=1;i<path.length;i++)assert(!CableRouting.segmentBlocked(path[i-1],path[i],[obstacle]));
});
