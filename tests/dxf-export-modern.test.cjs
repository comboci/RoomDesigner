'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {modernize}=require('../assets/dxf-export-modern.js');
const E=require('../dxf-engine.js');
const source=(records,names=['0','دیوار'])=>['0','SECTION','2','TABLES',
  ...names.flatMap(n=>['0','LAYER','2',n,'70',0,'62',1,'6','CONTINUOUS']),
  '0','ENDSEC','0','SECTION','2','BLOCKS','0','ENDSEC','0','SECTION','2','ENTITIES',
  ...records,'0','ENDSEC','0','EOF',''].join('\n');
const line=['0','LINE','8','دیوار','62',5,'10',0,'20',0,'30',0,'11',30,'21',10,'31',0];
test('modern writer supplies UTF-8 header, centimeter units and writable geometry',()=>{
 const f=modernize(source(line)),p=E.parse(f);
 assert.match(f,/\$ACADVER\n1\nAC1021\n/);
 assert.equal(p.unitCode,5);assert.equal(p.segments.length,1);assert.equal(p.segments[0].entityAci,5);
 assert.equal(p.layers[0].name,'دیوار');assert.deepEqual(E.bounds(p.segments),{x:0,y:-10,w:30,h:10});
});
test('modern writer rejects duplicate symbols and unresolved entities rather than discarding them',()=>{
 assert.throws(()=>modernize(source(line,['0','A-WALL','a-wall','دیوار'])),/duplicate layers/);
 assert.throws(()=>modernize(source(line,['0'])),/Unresolved entity layer/);
 assert.throws(()=>modernize(source(['0','INSERT','8','0','2','missing','10','0','20','0'])),/Unresolved INSERT/);
});
