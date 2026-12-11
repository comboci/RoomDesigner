'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),DXF=require('../dxf-engine.js'),F=require('./dxf-space-array-fixture.cjs');
const coords=x=>[x.a.x,x.a.y,x.b.x,x.b.y].map(n=>Math.round(n*1e8)/1e8+0);
const anchors=rows=>rows.map(coords).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
test('model geometry and same-layer paper borders remain distinct',()=>{
 const p=DXF.parse(F.mixed()); assert.equal(p.warnings['PAPER SPACE'],2);
 assert.deepEqual(DXF.bounds(DXF.select(p,['A-WALL'])),{x:0,y:-3200,w:6000,h:3200});
 assert.equal(p.segments.length,2);
});
test('paper compound child records are skipped without contaminating model or block definitions',()=>{
 const p=DXF.parse(F.file([
  F.poly([[900,900],[1000,900],[1000,1000]],1),
  F.insert('ROOM',800,800,{space:1,attrs:true}),[0,'ATTRIB',8,'A-WALL',1,'paper label'],[0,'SEQEND'],
  F.poly([[0,0],[20,0],[20,30]],0),
  F.insert('LAB',100,200)
 ],[F.room,F.block('LAB',0,0,F.line(0,0,10,0,'0',1))]));
 assert.deepEqual(p.warnings,{'PAPER SPACE':2});
 assert.deepEqual(anchors(p.segments),[[0,0,20,0],[20,0,20,-30],[100,-200,110,-200]]);
 assert.throws(()=>DXF.parse(F.file([F.line(0,0,20,0,'A-WALL',1)])),/Paper Space/);
});
test('scaled, rotated 2×2 array changes block geometry, not column and row spacing',()=>{
 const p=DXF.parse(F.scaled());assert.deepEqual(p.warnings,{});
 assert.deepEqual(anchors(p.segments),[[-50,-300,-50,-320],[-50,-200,-50,-220],[100,-300,100,-320],[100,-200,100,-220]]);
});
test('unit-scale, single and translated/scaled nested-parent controls',()=>{
 const unit=DXF.parse(F.file([F.insert('ROOM',100,200,{...F.params,sx:1,sy:1})],[F.room]));
 assert.deepEqual(anchors(unit.segments),[[-50,-300,-50,-310],[-50,-200,-50,-210],[100,-300,100,-310],[100,-200,100,-210]]);
 const single=DXF.parse(F.file([F.insert('ROOM',100,200,{...F.params,cols:1,rows:1})],[F.room]));
 assert.deepEqual(anchors(single.segments),[[100,-200,100,-220]]);
 const outer=F.block('OUTER',0,0,F.insert('ROOM',100,200,{...F.params,layer:'0'}));
 const nested=DXF.parse(F.file([F.insert('OUTER',500,1000,{sx:3,sy:2})],[F.room,outer]));
 assert.deepEqual(anchors(nested.segments),[[350,-1600,350,-1640],[350,-1400,350,-1440],[800,-1600,800,-1640],[800,-1400,800,-1440]]);
});

test('block references ignore case, preserve definition names and keep recursion protection',()=>{
 const room=F.block('GuestRoom',0,0,F.line(0,0,500,0,'0'));
 const floor=F.block('Floor',0,0,F.insert('GUESTROOM',1000,200),F.insert('fLOOr',0,0));
 const parsed=DXF.parse(F.file([F.line(0,0,0,100),F.insert('floor',0,0),F.insert('Unlisted',0,0)],[room,floor]));
 assert.equal(parsed.segments.length,2);
 assert.deepEqual(parsed.segments[1].blockNames,['Floor','GuestRoom']);
 assert.deepEqual(parsed.segments[1].a,{x:1000,y:-200});
 assert.equal(parsed.warnings['RECURSIVE BLOCK'],1);
 assert.equal(parsed.warnings['MISSING BLOCK'],1);
});

test('colliding block definitions of different case are not resolved arbitrarily',()=>{
 const first=F.block('GuestRoom',0,0,F.line(0,0,500,0,'0'));
 const second=F.block('GUESTROOM',0,0,F.line(0,0,800,0,'0'));
 const parsed=DXF.parse(F.file([F.line(0,0,0,100),F.insert('GuestRoom',1000,200)],[first,second]));
 assert.equal(parsed.segments.length,1);
 assert.equal(parsed.warnings['AMBIGUOUS BLOCK'],1);
});
