'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {extractFunction}=require('./source-harness.cjs');
const c=vm.createContext({});
for(const file of ['data/svg-library-builtin.js','data/equipment-catalog-builtin.js','cable-routing.js','connection-model.js','equipment-release.js','lighting-model.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);
const eq=c.RoomEquipment,plain=x=>JSON.parse(JSON.stringify(x));
test('direct horizontal stock choices preserve existing records and exact product labels',()=>{
 const stock=eq.defaults(),choices=stock.flatMap(eq.paletteChoices);
 for(const [id,model,code,title] of [['power-switch-3r','negin','CR3R-NE-L','پاور سوئیچ سه فرمان نگین'],['power-switch-4r','almas','CR4R-AL-L','پاور سوئیچ چهار فرمان الماس']]){
  const item=stock.find(d=>d.catalogId===id&&d.lightingModel===model),before=plain(item);
  assert.equal(item.installationDirection,'portrait');assert.equal(choices.filter(d=>d.code===code).length,1);
  const p=eq.catalogForPartNumber(item,code);assert.equal(p.name,title);assert.equal(p.paletteName,title);assert.equal(p.installationDirection,'landscape');assert(p.w>p.h);assert.deepEqual(plain(item),before);
  assert.equal(c.LightingModel.canonicalTitle(p),title);
 }
 assert.equal(choices.filter(d=>d.code==='DB-FI-BP').length,1);
 assert.match(extractFunction('toolboxDescriptor'),/dataset\.palettePart/);assert.match(extractFunction('paletteEntries'),/RoomEquipment\.paletteChoices/);
});
test('final 9R retains its catalog identity and has a unique code, 3x3 editable slots and synchronized SVG resources',()=>{
 const stock=eq.defaults().filter(d=>d.code==='9R-SOCKET');assert.equal(stock.length,1);const d=stock[0];
 assert.equal(d.gangCount,9);assert.equal(d.referenceStatus,'CONFIRMED');assert.equal(d.physicalDimensionsStatus,'UNCONFIRMED');
 const v=eq.variantFor(d);assert.equal(v.iconLayout.centers.length,9);assert.equal(new Set(v.iconLayout.centers.map(p=>p[0])).size,3);assert.equal(new Set(v.iconLayout.centers.map(p=>p[1])).size,3);
 assert.equal(d.catalogId,'rd447-al-nine-socket');assert.ok(d.gangIcons.every(i=>i!=='rd447-command-unconfirmed'));
 assert.deepEqual(plain(eq.definitionFor(d).ports),[
  {id:'socket-power-1',name:'برق پریز 1',type:'power',side:'bottom',enabled:false},
  {id:'bus',name:'RS-485',type:'rs485',side:'top',enabled:false},
  {id:'socket-power-2',name:'برق پریز 2',type:'power',side:'bottom',enabled:false}
 ]);
 const lib=c.SvgLibraryBuiltin;assert(eq.validateCatalog(c.EquipmentCatalogBuiltin,lib.assets)!==false);
 assert.deepEqual(plain(lib.manifest),JSON.parse(fs.readFileSync('data/svg-library.json','utf8')));assert.deepEqual(plain(lib.map),JSON.parse(fs.readFileSync('data/equipment-svg-map.json','utf8')));
 assert.deepEqual(plain(c.EquipmentCatalogBuiltin),JSON.parse(fs.readFileSync('data/equipment-catalog.json','utf8')));
 for(const id of [v.assetId,v.fixedArtworkAssetId,'rd447-command-unconfirmed']){const entry=lib.manifest.symbols.find(s=>s.id===id);assert.equal(fs.readFileSync(entry.filePath,'utf8').trim(),lib.assets[id].trim());}
});
test('opening a far-away drawing fits its content rather than retaining old viewport',()=>{
 const src=extractFunction('positionWorkspaceView'),bounds={x:90000,y:-11000,w:4000,h:6000};
 const fit=new Function('bounds',`const svg={getBoundingClientRect:()=>({width:1000,height:700})};let view;const workspacePages=()=>{throw Error('wrong mode')},workspaceContentBounds=()=>bounds;${src};positionWorkspaceView(true,true);return view`);
 const v=fit(bounds);assert(v.x<=bounds.x&&v.y<=bounds.y&&v.x+v.w>=bounds.x+bounds.w&&v.y+v.h>=bounds.y+bounds.h);
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/const candidate=prepareRoomImport\(JSON\.parse[^;]+;applyRoomImport\(candidate,true\);/);
 assert.match(html,/switchLocalRoomProject\(profiles\[b\.dataset\.open\],true\)/);
 for(const name of ['applyRoomImport','switchLocalRoomProject']){
  const transition=extractFunction(name);
  assert.match(transition,/if\(fit\)\{positionWorkspaceView\(true,true\);render\(true\)\}[\s\S]*saveAuto\(true\)/);
 }
});
