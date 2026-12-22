'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),context=vm.createContext({});
for(const file of ['data/svg-library-builtin.js','data/equipment-catalog-builtin.js','cable-routing.js','connection-model.js','equipment-release.js','lighting-model.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
const eq=context.RoomEquipment,plain=value=>JSON.parse(JSON.stringify(value));
const stock=id=>plain(eq.defaults().find(item=>item.catalogId===id));
const socketFamilies=['rd413-al-four-socket','rd447-al-nine-socket'];
const socketPorts=[['socket-power-1','power'],['bus','rs485']];
const portsFor=id=>id==='rd447-al-nine-socket'?[...socketPorts,['socket-power-2','power']]:socketPorts;
function resolveWithoutMutation(device,id,ports){
 const before=plain(device),entry=eq.definitionFor(device);
 assert.equal(entry?.catalogId,id);
 if(ports)assert.deepEqual(Array.from(entry.ports,port=>[port.id,port.type]),ports);
 assert.deepEqual(device,before);
 return entry;
}

test('all current catalog IDs retain their exact family without changing instances',()=>{
 for(const device of eq.defaults().map(plain))resolveWithoutMutation(device,device.catalogId);
 const d=stock('rd413-al-four-socket');
 d.paletteVariantId='rd413-tmp7sec-4l/almas/landscape';
 d.code='TMP7sec-4L-AL';
 resolveWithoutMutation(d,'rd413-al-four-socket',socketPorts);
});

test('socket panels with deleted catalogId retain the family recorded in their palette identity',()=>{
 for(const id of socketFamilies){
  const d=stock(id);delete d.catalogId;d.name='نام سفارشی';
  d.ports=[{id:'saved-port',catalogPortId:'socket-power-1',name:'Custom socket',type:'power',side:'left'}];
  resolveWithoutMutation(d,id,portsFor(id));
  assert.equal(eq.variantFor(d).assetId,d.realAssetId);
 }
});

test('known artwork recovers each socket panel when catalog and palette IDs are absent',()=>{
 for(const id of socketFamilies){
  const original=stock(id),fixed=eq.variantFor(original).fixedArtworkAssetId;
  const legacy=id==='rd447-al-nine-socket'?[{svgAssetId:'rd447-al-nine-socket-fixed'}]:[];
  for(const reference of [{realAssetId:original.realAssetId},{svgAssetId:fixed},...legacy]){
   assert.ok(Object.values(reference)[0]);
   const d={kind:original.kind,gangCount:original.gangCount,name:'Keep artwork',ports:[],...reference};
   resolveWithoutMutation(d,id,portsFor(id));
  }
 }
});

test('exact product codes and part numbers distinguish legacy combined and doorbell families',()=>{
 for(const [kind,gangCount,code,id] of [
  ['combined-panel',9,'9R-AL-L','rd447-al-nine-socket'],
  ['combined-panel',9,'9R-SOCKET','rd447-al-nine-socket'],
  ['combined-panel',9,'BSP9TL-AL-L','rd413-bsp9tl'],
  ['combined-panel',4,'TMP7sec-4L-AL','rd413-tmp7sec-4l'],
  ['doorbell',3,'DB-L-AL','doorbell-l'],
  ['doorbell',3,'DB-FI-BP','rd413-doorbell-fi-bp'],
  ['power-switch',3,'CR3R-NE-L','power-switch-3r']
 ])for(const key of ['code','partNumber'])resolveWithoutMutation({kind,gangCount,[key]:code,name:'Keep name',ports:[]},id);
});

test('ambiguous, invalid and conflicting identities do not acquire a different product definition',()=>{
 const four=stock('rd413-al-four-socket');
 for(const d of [
  {kind:'combined-panel',gangCount:4},
  {kind:'combined-panel',gangCount:9},
  {kind:'doorbell',gangCount:3},
  {kind:'combined-panel',gangCount:4,code:'کد تأیید نشده'},
  {kind:'combined-panel',gangCount:9,code:'UNKNOWN',realAssetId:'unrecognized-artwork'},
  {kind:'combined-panel',gangCount:4,paletteVariantId:'rd413-al-four-socket/unknown/landscape'},
  {kind:'combined-panel',gangCount:9,catalogId:'unknown-family',code:'9R-AL-L'},
  {kind:'combined-panel',gangCount:4,code:'TMP7sec-4L-AL',realAssetId:four.realAssetId}
 ]){
  Object.assign(d,{name:'Original name',ports:[{id:'original-port',name:'Original',type:'power',side:'bottom'}],gangIcons:['bulb']});
  resolveWithoutMutation(d,undefined);
 }
});

test('valid palette identity takes precedence over stale code or artwork hints',()=>{
 const d=stock('rd413-al-four-socket'),other=stock('rd413-tmp7sec-4l');delete d.catalogId;
 d.code=other.code;d.realAssetId=other.realAssetId;
 resolveWithoutMutation(d,'rd413-al-four-socket',socketPorts);
});

test('established unique lighting and power families retain legacy gang-count resolution',()=>{
 for(const [kind,gangCount,id] of [['lighting-switch',1,'lighting-1l'],['lighting-switch',8,'lighting-8l'],['request-switch',2,'request-2r'],['power-switch',3,'power-switch-3r'],['power-switch',4,'power-switch-4r']]){
  resolveWithoutMutation({kind,gangCount,name:'Legacy',ports:[]},id,[['bus','rs485']]);
 }
 const edited={...stock('lighting-1l'),gangCount:8};
 resolveWithoutMutation(edited,'lighting-8l',[['bus','rs485']]);
 assert.deepEqual(Array.from(eq.modelsFor(edited),model=>model.id),['negin']);
});

test('installation normalization retains a recovered palette family when catalogId is absent',()=>{
 const d=stock('lighting-18l');delete d.catalogId;delete d.installationDirection;
 Object.assign(d,{orientation:'portrait',paletteVariantId:'lighting-18l/atlas/portrait',name:'Keep name'});
 resolveWithoutMutation(d,'lighting-18l',[['bus','rs485']]);
 assert.equal(eq.normalizeInstallation(d),true);
 assert.equal(d.paletteVariantId,'lighting-18l/atlas/landscape');
 assert.equal(d.installationDirection,'portrait');
 assert.equal(d.name,'Keep name');assert.equal(d.catalogId,undefined);
 resolveWithoutMutation(d,'lighting-18l',[['bus','rs485']]);
 assert.equal(eq.normalizeInstallation(d),false);
});
