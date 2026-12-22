'use strict';
// Authored regression cases only; source-only delivery, NOT_RUN.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const c={};vm.createContext(c);for(const file of ['data/svg-library-builtin.js','data/equipment-catalog-builtin.js','cable-routing.js','connection-model.js','equipment-release.js','lighting-model.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);
const eq=c.RoomEquipment,cat=c.EquipmentCatalogBuiltin,lib=c.SvgLibraryBuiltin,lm=c.LightingModel;
const plain=x=>JSON.parse(JSON.stringify(x));
test('CR3R Negin landscape uses reference command order only on explicit untouched stock mount change',()=>{
 const d=eq.defaults().find(x=>x.catalogId==='power-switch-3r'&&x.lightingModel==='negin');
 assert.equal(d.installationDirection,'portrait');
 assert.deepEqual(plain(eq.installationIconPatch(d,'landscape').gangIcons),['rd415-maid','rd415-dnd-tag','rd415-laundry-basket']);
 assert.deepEqual(plain(eq.installationIconPatch({...d,gangIcons:['bulb','do-not-disturb','vacuum']},'landscape')),{});
 const changed={...d,installationDirection:'landscape',...eq.installationIconPatch(d,'landscape')};
 assert.deepEqual(plain(eq.installationIconPatch(changed,'portrait').gangIcons),plain(d.gangIcons));
 assert.ok(eq.searchablePartNumbers(d).includes('CR3R-NE-L'));
 assert.equal(eq.defaults().filter(x=>x.catalogId==='power-switch-3r'&&x.lightingModel==='negin').length,1);
});
test('12L nine lighting symbols, 9R distinct lamps, Atlas updated commands and right universal socket',()=>{
 const get=id=>eq.defaults().find(e=>e.catalogId===id);
 const a=get('rd413-bsp12tl'),b=get('rd413-bsp9tl'),s=get('rd413-8r-at-socket');
 assert.deepEqual(plain(a.gangIcons.slice(0,9)),['rd415-spotlight','rd449-lit-bulb','rd413-bulb','rd413-shade','rd415-dome','rd415-reading','rd415-wall-left','rd415-double-pendant','rd415-chandelier']);
 assert.equal(b.gangIcons[0],'rd415-reading');assert.equal(b.gangIcons[5],'rd415-wall-right');
 assert.equal(s.gangIcons[2],'rd413-power');assert.equal(s.gangIcons[6],'rd415-reading');
 assert.equal(eq.variantFor(s).fixedArtworkAssetId,'rd-glass-atlas-8r-fixed');
 assert.ok(lib.assets['rd415-8r-at-socket-fixed']);
 assert.match(lm.artwork({...s,displayMode:'real'}),/translate\(250 50\)[\s\S]*fill="#d7d4c9"/);
});
test('all V415 SVGs have unique versioned IDs, unchanged old assets and synchronized bundles',()=>{
 assert.deepEqual(plain(cat),JSON.parse(fs.readFileSync('data/equipment-catalog.json','utf8')));
 assert.deepEqual(plain(lib.manifest),JSON.parse(fs.readFileSync('data/svg-library.json','utf8')));
 assert.deepEqual(plain(lib.map),JSON.parse(fs.readFileSync('data/equipment-svg-map.json','utf8')));
 assert.equal(new Set(lib.manifest.symbols.map(x=>x.id)).size,lib.manifest.symbols.length);
 for(const m of lib.manifest.symbols.filter(x=>x.id.startsWith('rd415-'))){assert.equal(fs.readFileSync(m.filePath,'utf8').trim(),lib.assets[m.id].trim());assert.doesNotMatch(lib.assets[m.id],/<image\b/);}
 for(const id of ['rd413-bsp12tl-almas','rd413-bsp9tl-almas','rd413-8r-at-socket-atlas','rd413-8r-almas-landscape'])assert.ok(lib.assets[id]);
 for(const d of eq.defaults().filter(x=>x.catalogId.startsWith('rd413-')))for(const mode of ['iconic','real','code'])assert.ok(lm.artwork({...d,displayMode:mode}).startsWith('<svg'));
});
