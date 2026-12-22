'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const c=vm.createContext({});
for(const file of ['data/svg-library-builtin.js','data/equipment-catalog-builtin.js','cable-routing.js','connection-model.js','equipment-release.js','lighting-model.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);
const eq=c.RoomEquipment,lib=c.SvgLibraryBuiltin,cat=c.EquipmentCatalogBuiltin,lm=c.LightingModel,plain=x=>JSON.parse(JSON.stringify(x)),stock=eq.defaults().flatMap(eq.paletteChoices),get=code=>stock.find(x=>x.code===code),byId=id=>stock.find(x=>x.catalogId===id);
test('V449 8R Almas arrow direction matches its reference and standalone curtain is preserved',()=>{
 const d=get('8R-AL-L'),v=eq.variantFor(d);
 assert.deepEqual(plain(d.gangIcons.slice(1,4)),['rd415-dome','rd449-curtain-split-inward','rd449-curtain-full-outward']);
 assert.deepEqual(plain(v.iconLayout.centers.slice(0,4)),[[31,33],[72,33],[128,33],[169,33]]);
 assert.deepEqual(plain(byId('rd413-curtain').gangIcons),['rd413-open','rd413-close']);
 assert.match(lib.assets['rd449-curtain-split-inward'],/M10 53H21/);assert.match(lib.assets['rd449-curtain-full-outward'],/M21 53H10/);
});
test('V449 LCD and right control group aligned, both Seven Segment digits retained',()=>{
 for(const sku of ['BSP12TL-AL-L','BSP9TL-AL-L']){
  const d=get(sku),v=eq.variantFor(d);assert.deepEqual(plain(v.iconLayout.centers.slice(-3)).map(p=>p[0]),[118,144,170]);
  assert.match(lib.assets[v.fixedArtworkAssetId],/x="130.5"/);assert.match(lib.assets[v.assetId],/x="130.5"/);assert.equal(d.gangIcons[1],'rd449-lit-bulb');
 }
 for(const sku of ['TMP7sec-4L-AL','TMP7sec-3R-AL']){
  const v=eq.variantFor(get(sku));for(const id of [v.assetId,v.fixedArtworkAssetId]){const s=lib.assets[id];assert.match(s,/M8 32H56 M19 26A13 13/);assert.match(s,/M34 36C46 37/);assert.equal((s.match(/<line /g)||[]).length,14)}
 }
});
test('V449 dynamic room number, traced logo and matching service icons',()=>{
 const d=get('DB-FI-BP');assert.deepEqual(plain(d.gangIcons),['rd415-maid','rd413-bell','rd415-dnd-tag']);
 for(const mode of ['real','iconic']){const raw=lm.artwork({...d,roomNumber:'427',displayMode:mode});assert.match(raw,/>427<\/text>/);assert.match(raw,/translate\(21.3 45.5\) scale\(0.225\)/)}
 assert.equal(eq.variantFor(d).dynamicRoomNumber,true);
});
test('V449 Atlas spacing and four-key universal socket, final 9R keeps its original catalog identity',()=>{
 const a=get('8R-AT-L'),f=byId('rd413-al-four-socket');assert.deepEqual(plain(eq.variantFor(a).iconLayout.centers.slice(0,4)),[[34,31],[76,31],[137,31],[180,31]]);
 assert.equal(f.gangIcons[0],'rd449-power-outline');assert.equal(f.partNumberPending,true);assert.match(lib.assets[eq.variantFor(f).fixedArtworkAssetId],/M54 31H60V35/);assert.equal(get('9R-SOCKET').catalogId,'rd447-al-nine-socket');
});
test('V449 bundles synchronized, old vectors retained, all 15 models render three modes',()=>{
 assert.equal(eq.validateCatalog(cat,lib.assets),true);assert.deepEqual(plain(cat),JSON.parse(fs.readFileSync('data/equipment-catalog.json','utf8')));assert.deepEqual(plain(lib.manifest),JSON.parse(fs.readFileSync('data/svg-library.json','utf8')));assert.deepEqual(plain(lib.map),JSON.parse(fs.readFileSync('data/equipment-svg-map.json','utf8')));
 for(const s of lib.manifest.symbols.filter(s=>s.id.startsWith('rd449-'))){assert.equal(lib.assets[s.id].trim(),fs.readFileSync(s.filePath,'utf8').trim());assert.doesNotMatch(lib.assets[s.id],/<image\b/);}
 for(const id of ['rd415-8r-almas-landscape','rd413-doorbell-fi-bp-firoozeh','rd415-bsp12tl-almas','rd415-bsp9tl-almas','rd415-tmp7sec-4l-almas','rd415-tmp7sec-3r-almas','rd415-8r-at-socket-atlas','rd415-al-four-socket-almas'])assert.ok(lib.assets[id]);
 const p=stock.filter(d=>['SOS-NE','SOS-AZ','CR3R-NE-L','8R-AL-L','BSP12TL-AL-L','BSP9TL-AL-L','TMP7sec-4L-AL','TMP7sec-3R-AL','DB-FI-BP','8R-AT-L','CR4R-AL-L','9R-SOCKET'].includes(d.code)||['rd413-curtain','rd413-al-four-socket','rd413-socket-combination'].includes(d.catalogId));assert.equal(p.length,15);for(const d of p)for(const mode of ['real','iconic','code'])assert.ok(lm.artwork({...d,displayMode:mode}).startsWith('<svg'));
});
