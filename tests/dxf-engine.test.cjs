'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('../dxf-engine.js');
function dxf(entities,{unit=5,layers='',blocks=''}={}){return `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n${unit}\n0\nENDSEC\n0\nSECTION\n2\nTABLES\n${layers}0\nENDSEC\n0\nSECTION\n2\nBLOCKS\n${blocks}0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${entities}0\nENDSEC\n0\nEOF\n`}
const line=(l='walls',x=0,y=0,X=100,Y=200)=>`0\nLINE\n8\n${l}\n10\n${x}\n20\n${y}\n11\n${X}\n21\n${Y}\n`;
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('ASCII line, cm unit, source layer and DXF Y axis survive',()=>{const p=E.parse(dxf(line()));assert.equal(p.segments.length,1);assert.deepEqual(p.segments[0].a,{x:0,y:-0});assert.deepEqual(p.segments[0].b,{x:100,y:-200});assert.equal(p.unit.factor,1);assert.equal(p.layers[0].name,'walls')});
for(const [unit,factor]of [[1,2.54],[2,30.48],[4,.1],[5,1],[6,100],[14,10]])test('unit '+unit,()=>assert.equal(E.parse(dxf(line(),{unit})).unit.factor,factor));
test('unknown unit remains unresolved rather than guessing',()=>assert.equal(E.parse(dxf(line(),{unit:0})).unit,null));
test('off/frozen layer metadata is retained for the selection UI',()=>{const p=E.parse(dxf(line('off')+line('frozen'),{layers:'0\nLAYER\n2\noff\n62\n-3\n70\n0\n0\nLAYER\n2\nfrozen\n62\n7\n70\n1\n'}));assert.equal(p.layers[0].off,true);assert.equal(p.layers[1].frozen,true)});
test('closed LWPOLYLINE retains one source shape identity',()=>{const p=E.parse(dxf('0\nLWPOLYLINE\n8\ndoors\n70\n1\n10\n0\n20\n0\n10\n100\n20\n0\n10\n100\n20\n100\n'));assert.equal(p.segments.length,3);assert.equal(new Set(p.segments.map(s=>s.shapeId)).size,1)});
test('two-vertex closed bulged polyline yields two semicircles, not one straight chord',()=>{const p=E.parse(dxf('0\nLWPOLYLINE\n70\n1\n10\n0\n20\n0\n42\n1\n10\n100\n20\n0\n42\n1\n'));assert(p.segments.length>=70);const b=E.bounds(p.segments);near(b.w,100);near(b.h,100)});
test('classic POLYLINE VERTEX SEQEND closes correctly',()=>{const p=E.parse(dxf('0\nPOLYLINE\n8\nwalls\n70\n1\n0\nVERTEX\n10\n0\n20\n0\n0\nVERTEX\n10\n5\n20\n0\n0\nVERTEX\n10\n5\n20\n5\n0\nSEQEND\n'));assert.equal(p.segments.length,3);assert.equal(p.layers[0].name,'walls')});
test('ARC wraps through zero and CIRCLE is sampled with finite endpoints',()=>{const p=E.parse(dxf('0\nARC\n10\n0\n20\n0\n40\n10\n50\n350\n51\n10\n0\nCIRCLE\n10\n100\n20\n100\n40\n10\n'));assert(p.segments.length>=76);assert(p.segments.every(s=>[s.a.x,s.a.y,s.b.x,s.b.y].every(Number.isFinite)))});
test('ELLIPSE uses its major axis and ratio',()=>{const p=E.parse(dxf('0\nELLIPSE\n10\n0\n20\n0\n11\n10\n21\n0\n40\n0.5\n'));const b=E.bounds(p.segments);near(b.w,20);near(b.h,10)});
test('INSERT respects base point, translation, rotation, scale and inherited layer 0',()=>{const blocks='0\nBLOCK\n2\nb\n10\n10\n20\n20\n'+line('0',10,20,11,20)+'0\nENDBLK\n';const p=E.parse(dxf('0\nINSERT\n2\nb\n8\ndoors\n10\n100\n20\n200\n41\n2\n42\n3\n50\n90\n',{blocks}));near(p.segments[0].a.x,100);near(p.segments[0].a.y,-200);near(p.segments[0].b.x,100);near(p.segments[0].b.y,-202);assert.equal(p.segments[0].layer,'doors')});
test('nested block instances have distinct identities and bounded recursion',()=>{const blocks='0\nBLOCK\n2\nb\n'+line('0')+'0\nINSERT\n2\nb\n0\nENDBLK\n';const p=E.parse(dxf('0\nINSERT\n2\nb\n0\nINSERT\n2\nb\n10\n1000\n',{blocks}));assert.equal(p.segments.length,2);assert.notEqual(p.segments[0].shapeId,p.segments[1].shapeId);assert.equal(p.warnings['RECURSIVE BLOCK'],2)});
test('unsupported entities are counted and not disguised as successful geometry',()=>{const p=E.parse(dxf(line()+'0\nTEXT\n1\nHello\n0\nHATCH\n'));assert.equal(p.warnings.TEXT,1);assert.equal(p.warnings.HATCH,1)});
test('clipping intersects exact line endpoints without drawing new connections',()=>{const s={a:{x:-10,y:5},b:{x:20,y:5},layer:'a',shapeId:'s'},c=E.clip(s,{x:0,y:0,w:10,h:10});assert.deepEqual(c.a,{x:0,y:5});assert.deepEqual(c.b,{x:10,y:5});assert.equal(E.clip({...s,a:{x:-10,y:20},b:{x:20,y:20}},{x:0,y:0,w:10,h:10}),null)});
test('selection filters layers before clipping and does not mutate parsed source',()=>{const p=E.parse(dxf(line('walls',-10,-5,20,-5)+line('furniture',0,0,5,5))),before=JSON.stringify(p);const c=E.select(p,['walls'],{x:0,y:0,w:10,h:10});assert.equal(c.length,1);near(c[0].a.x,0);near(c[0].b.x,10);assert.equal(JSON.stringify(p),before)});
test('binary, incomplete and malformed inputs are rejected',()=>{for(const source of ['AutoCAD Binary DXF\0abc',dxf(line()).replace('0\nEOF\n',''),'0\nSECTION\n2\nENTITIES\nBAD\nX\n0\nEOF\n'])assert.throws(()=>E.parse(source))});
test('nonfinite coordinates and unsupported tilted OCS are reported',()=>{const p=E.parse(dxf(line()+line('bad',NaN,0,Infinity,0)+'0\nCIRCLE\n40\n10\n210\n1\n220\n0\n230\n0\n'));assert.equal(p.segments.length,1);assert.equal(p.warnings['INVALID GEOMETRY'],1);assert.equal(p.warnings['NON-XY OCS'],1)});
test('negative XY OCS mirrors curved/polyline X correctly',()=>{const p=E.parse(dxf('0\nLWPOLYLINE\n230\n-1\n10\n10\n20\n0\n10\n20\n20\n0\n'));near(p.segments[0].a.x,-10);near(p.segments[0].b.x,-20)});

test('cropped disconnected contours receive separate editable shape identities',()=>{const parsed={segments:[{a:{x:0,y:5},b:{x:20,y:5},layer:'a',shapeId:'poly'},{a:{x:20,y:5},b:{x:20,y:8},layer:'a',shapeId:'poly'},{a:{x:20,y:8},b:{x:0,y:8},layer:'a',shapeId:'poly'}]};const selected=E.select(parsed,['a'],{x:0,y:0,w:10,h:10});assert.equal(selected.length,2);assert.notEqual(selected[0].shapeId,selected[1].shapeId)});
test('mesh polylines are reported rather than joined into false room outlines',()=>{const p=E.parse(dxf(line()+'0\nPOLYLINE\n70\n64\n0\nVERTEX\n10\n0\n20\n0\n0\nVERTEX\n10\n5\n20\n10\n0\nSEQEND\n'));assert.equal(p.segments.length,1);assert.equal(p.warnings['POLYLINE MESH'],1)});


test('explicit LINE ACI survives crop, special and invalid ACI do not become overrides',()=>{
 const colors=[1,255,0,256,-3,257,2.5];
 const source=dxf(colors.map((c,i)=>line('walls',-20,-i,20,-i)+'62\n'+c+'\n').join(''));
 const parsed=E.parse(source),selected=E.select(parsed,['walls'],{x:-10,y:-1,w:20,h:10});
 assert.deepEqual(parsed.segments.map(s=>s.entityAci),[1,255,undefined,undefined,undefined,undefined,undefined]);
 assert.deepEqual(selected.map(s=>s.entityAci),parsed.segments.map(s=>s.entityAci));
 assert(selected.every(s=>s.a.x===-10&&s.b.x===10));
});
