'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const c={};vm.createContext(c);for(const file of ['data/svg-library-builtin.js','data/equipment-catalog-builtin.js','cable-routing.js','connection-model.js','equipment-release.js','lighting-model.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);
const catalog=c.EquipmentCatalogBuiltin,eq=c.RoomEquipment,lm=c.LightingModel,library=c.SvgLibraryBuiltin;
const added=catalog.entries.filter(e=>e.catalogId.startsWith('rd413-'));
test('V413 stock products are unique and have synchronized offline vector artwork',()=>{
 assert.equal(added.length,10);assert.equal(added.reduce((n,e)=>n+e.variants.length,0),11);
 assert.deepEqual(JSON.parse(JSON.stringify(catalog)),JSON.parse(fs.readFileSync('data/equipment-catalog.json','utf8')));
 assert.deepEqual(JSON.parse(JSON.stringify(library.manifest)),JSON.parse(fs.readFileSync('data/svg-library.json','utf8')));
 for(const e of added)for(const d of eq.defaults().filter(t=>t.catalogId===e.catalogId)){
  const v=eq.variantFor(d);assert.ok(v.assetId);assert.ok(library.assets[v.assetId]);assert.ok(!/<image\b/.test(library.assets[v.assetId]));
  const m=library.manifest.symbols.find(s=>s.id===v.assetId);assert.equal(fs.readFileSync(m.filePath,'utf8').trim(),library.assets[v.assetId].trim());
  for(const displayMode of ['iconic','real','code'])assert.ok(lm.artwork({...d,displayMode}).startsWith('<svg'));
  assert.equal(d.gangCount,e.gangCount);assert.equal(d.gangIcons.length,e.gangCount);
 }
});
test('existing mounting families are not duplicated; exact handoff part numbers are direction-specific',()=>{
 const p=eq.defaults().find(t=>t.catalogId==='power-switch-3r'&&t.lightingModel==='negin');
 assert.equal(eq.variantFor({...p,installationDirection:'landscape'}).code,'CR3R-NE-L');assert.equal(eq.variantFor({...p,installationDirection:'portrait'}).code,'CR3R-NE');
 const a=eq.defaults().find(t=>t.catalogId==='request-8r'&&t.lightingModel==='almas');
 assert.equal(a.code,'8R-AL-L');assert.equal(eq.toolboxSectionFor(a),'combined-products');assert.equal(eq.variantFor({...a,installationDirection:'portrait'}).assetId,'nsp-8r-almas-portrait');
 assert.equal(eq.defaults().filter(t=>t.catalogId==='request-8r').length,3);
});
test('pending codes are not commercial codes; no unconfirmed bus or telephone pinout is implied',()=>{
 const pending=added.filter(e=>e.partNumberPending);assert.equal(pending.length,3);
 for(const e of pending){assert.equal(e.partNumber,undefined);assert.equal(eq.variantFor(e).code,'کد تأیید نشده')}
 const socket=added.find(e=>e.catalogId==='rd413-socket-combination');assert.deepEqual(Array.from(socket.ports,p=>p.type),['power','power','ethernet']);assert.ok(socket.ports.every(p=>p.enabled===false));
 assert.ok(added.every(e=>e.physicalDimensionsStatus==='UNCONFIRMED'));
});
test('Firoozeh room-number is dynamic in both artwork modes',()=>{
 const d=eq.defaults().find(t=>t.code==='DB-FI-BP');assert.equal(d.roomNumber,'201');
 assert.ok(lm.artwork({...d,roomNumber:'427',displayMode:'iconic'}).includes('>427</text>'));
 assert.ok(lm.artwork({...d,roomNumber:'427',displayMode:'real'}).includes('>427</text>'));
});
