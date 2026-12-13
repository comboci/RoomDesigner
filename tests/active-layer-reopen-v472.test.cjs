'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
require('../storage-safety.js');
const equivalent=RoomStorageSafety.sameCanonicalDrawingExceptActiveLayer;
const raw=(activeLayer,patch={})=>JSON.stringify({id:'drawing',activeLayer,layers:[{id:'main',visible:true},{id:'cad',visible:true}],walls:[{a:{x:1,y:2},b:{x:10,y:15}}],devices:[],cables:[],...patch});
test('only two known active-layer values in otherwise canonical equal drawing bytes compare equivalent',()=>{
 assert.equal(equivalent(raw('main'),raw('cad')),true);
 assert.equal(equivalent(raw('cad'),raw('main')),true);
 assert.equal(equivalent(raw('main'),raw('main')),false);
});
test('geometry, visibility, document identity and revision differences are never preference-only',()=>{
 for(const patch of [
  {id:'other-drawing'},
  {layers:[{id:'main',visible:true},{id:'cad',visible:false}]},
  {walls:[{a:{x:1,y:2},b:{x:11,y:15}}]},
  {revision:2},
  {canvasColorMode:true}
 ])assert.equal(equivalent(raw('main'),raw('cad',patch)),false);
});
test('legacy noncanonical, missing, duplicate and invalid layer evidence may not qualify',()=>{
 assert.equal(equivalent(raw('main'),raw('cad')+' '),false);
 assert.equal(equivalent(raw('main'),raw('missing')),false);
 assert.equal(equivalent(raw('main'),raw(undefined)),false);
 assert.equal(equivalent(raw('main'),'{broken'),false);
 const layers=[{id:'main'},{id:'cad'},{id:'cad'}];
 assert.equal(equivalent(raw('main',{layers}),raw('cad',{layers})),false);
});
