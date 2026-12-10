'use strict';
// Authored regression cases only; NOT_RUN under source-only delivery policy.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {extractFunction}=require('./source-harness.cjs');
const {JSDOM}=require('jsdom');
const DXF=require('../dxf-engine.js');
const window=new JSDOM('').window;
const ctx=vm.createContext({DOMParser:window.DOMParser});
vm.runInContext(fs.readFileSync('svg-engine.js','utf8'),ctx);
const engine=ctx.SvgEngine;
const node=attrs=>({getAttribute:k=>attrs[k]??null,hasAttribute:k=>Object.hasOwn(attrs,k)});
const map=(v,x,y)=>[v.tx+x*v.sx,v.ty+y*v.sy];
test('nested viewport respects offset, viewBox origin and default meet',()=>{
 const v=engine.nestedViewport(node({x:'20',y:'10',width:'40',height:'20',viewBox:'4 1 56 62'}),200,100);
 assert.ok(Math.abs(map(v,32,32)[0]-40)<1e-8);
 assert.ok(Math.abs(map(v,32,32)[1]-20)<1e-8);
 assert.equal(v.sx,v.sy);assert.ok(v.clip);
});
test('percentage, nonuniform scaling, slice alignment and zero-size handling',()=>{
 const v=engine.nestedViewport(node({x:'25%',y:'10%',width:'50%',height:'40%',viewBox:'10 20 20 10',preserveAspectRatio:'none'}),200,100);
 assert.deepEqual(map(v,10,20),[50,10]);assert.deepEqual(map(v,30,30),[150,50]);
 const s=engine.nestedViewport(node({width:'50',height:'20',viewBox:'0 0 10 10',preserveAspectRatio:'xMaxYMin slice'}),100,100);
 assert.equal(s.sx,5);assert.equal(s.ty,0);assert.equal(s.clip[3],4);
 assert.equal(engine.nestedViewport(node({width:'0'}),100,100),null);
 assert.equal(engine.nestedViewport(node({overflow:'visible'}),100,100).clip,null);
});
// Minimal affine matrices used solely for an isolated buildDXF source fixture.
class Matrix{
 constructor(m=[1,0,0,1,0,0]){[this.a,this.b,this.c,this.d,this.e,this.f]=m}
 multiply(n){const m=this;return new Matrix([m.a*n.a+m.c*n.b,m.b*n.a+m.d*n.b,m.a*n.c+m.c*n.d,m.b*n.c+m.d*n.d,m.a*n.e+m.c*n.f+m.e,m.b*n.e+m.d*n.f+m.f])}
 translate(x=0,y=0){return this.multiply(new Matrix([1,0,0,1,x,y]))}
 scale(x=1,y=x){return this.multiply(new Matrix([x,0,0,y,0,0]))}
 inverse(){const {a,b,c,d,e,f}=this,k=a*d-b*c;return new Matrix([d/k,-b/k,-c/k,a/k,(c*f-d*e)/k,(b*e-a*f)/k])}
}
class Point{constructor(x,y){this.x=x;this.y=y}matrixTransform(m){return new Point(m.a*this.x+m.c*this.y+m.e,m.b*this.x+m.d*this.y+m.f)}}
test('DXF block preserves separate nested icon positions, clipping and rotated world geometry',()=>{
 const raw='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><svg x="20" y="10" width="40" height="20" viewBox="0 0 10 10" preserveAspectRatio="none"><line x1="-5" y1="5" x2="15" y2="5"/></svg><svg x="120" y="60" width="40" height="20" viewBox="0 0 10 10" preserveAspectRatio="none"><line x1="0" y1="5" x2="10" y2="5"/></svg></svg>';
 const d={id:'fixture',kind:'custom',x:200,y:100,w:200,h:100,rotation:90,ports:[],showLabel:false};
 const c=vm.createContext({doc:{devices:[d],walls:[],cables:[]},RoomDrawingGeometry:require('../drawing-geometry.js'),SvgEngine:engine,DOMMatrix:Matrix,DOMPoint:Point,DOMParser:window.DOMParser,document:window.document,deviceOutlinePoints:()=>[],deviceVisibleOnCanvas:()=>true,effectiveArtwork:()=>raw,mirrorReadableArtworkText:r=>r,deviceSvgMode:()=> 'fit',console});
 vm.runInContext(extractFunction('buildDXF'),c);
 const out=c.buildDXF(),segments=DXF.parse(out).segments;
 assert.equal(segments.length,2);assert.equal((out.match(/\n0\nINSERT\n/g)||[]).length,1);
 const close=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<1e-7;
 for(const [a,b] of [[{x:230,y:20},{x:230,y:60}],[{x:180,y:120},{x:180,y:160}]])assert.ok(segments.some(s=>close(s.a,a)&&close(s.b,b)||close(s.a,b)&&close(s.b,a)));
});
