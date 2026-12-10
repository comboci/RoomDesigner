'use strict';
// Authored regression cases only; source delivery policy prohibits execution.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {extractFunction}=require('./source-harness.cjs');
const c=vm.createContext({});
for(const file of ['data/svg-library-builtin.js','data/equipment-catalog-builtin.js','cable-routing.js','connection-model.js','equipment-release.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);
const eq=c.RoomEquipment,connections=c.RoomConnections,plain=x=>JSON.parse(JSON.stringify(x));
test('current user-defined custom equipment survives catalog refresh; unmarked retired stock does not',()=>{
 const custom={kind:'custom',category:'equipment',equipmentRelease:eq.release,name:'My custom',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><line x1="0" y1="0" x2="10" y2="10"/></svg>',ports:[{name:'DO',type:'do',side:'top'}]};
 const retired={kind:'custom',category:'equipment',name:'Retired',ports:[]};
 for(const items of [eq.cleanCatalog([custom,retired]),connections.resetCatalog([custom,retired])]){
  assert.deepEqual(plain(items.find(x=>x.name===custom.name)),custom);assert(!items.some(x=>x.name===retired.name));
 }
 assert(eq.isArchitecture({kind:'bedside_table'}));
 assert.match(extractFunction('addDevice'),/RoomEquipment\.isCurrentCustom\(t\)/);
});
test('exact horizontal part number produces horizontal copy and never mutates stock',()=>{
 const stock=eq.defaults().find(x=>x.catalogId==='power-switch-3r'&&x.lightingModel==='negin'),before=plain(stock);
 const placed=eq.catalogForPartNumber(stock,' cr3r-ne-l ');
 assert.notEqual(placed,stock);assert.equal(placed.installationDirection,'landscape');assert.equal(placed.code,'CR3R-NE-L');assert(placed.w>placed.h);
 assert.deepEqual(plain(placed.gangIcons),['rd415-maid','rd415-dnd-tag','rd415-laundry-basket']);
 assert.deepEqual(plain(stock),before);assert.equal(eq.catalogForPartNumber(stock,'CR3R-NE'),stock);assert.equal(eq.catalogForPartNumber(stock,'CR3R'),stock);
 assert.match(extractFunction('insertToolboxItem'),/tool\.partNumberQuery/);
});
test('keyboard preview uses all visible routes and decorated strands',()=>{
 const source=extractFunction('previewKeyboardNudge');
 assert.match(source,/visibleCableRoutes\(\)/);assert.match(source,/wireJumpPaths\(routes\)/);
 assert.match(source,/jump\.paths\.get\(c\.id\)\|\|points/);
 assert.match(source,/renderCableStrands\(c,drawn\)/);
 assert.match(extractFunction('buildDXF'),/cableStrandSegments\(c,drawn\)/);
});
test('DXF sampling overflow and path conversion failure cannot silently return an incomplete file',()=>{
 const source=extractFunction('buildDXF');
 assert.match(source,/pathData\.length>500000\)throw Error/);
 assert.match(source,/catch\(e\)\{throw Error\('DXF: SVG path conversion failed/);
 assert.match(source,/walk\(root,parseTransform\(root\.getAttribute\('transform'\)\)\);if\(count>250000\)throw Error/);
 assert.match(extractFunction('downloadDXF'),/try\{output=buildDXF\(\)\}catch\(error\)\{[^}]*return false/);
});
