'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {model}=require('./model-harness.cjs');
const {RoomEquipment:R,LightingModel:L,SvgLibraryBuiltin:S}=model();
const legacy=new Set(['nsp-db-bp-negin','nsp-db-bl-negin','nsp-db-al-p','nsp-db-al-l','nsp-db-mp-negin']);
const doors=R.defaults().filter(d=>d.kind==='doorbell');
test('published catalog retains eleven doorbells',()=>assert.equal(doors.length,11));
for(const d of doors)test('PA-FINAL structured regions and stable font '+d.code,()=>{
 const v=R.variantFor(d),raw=S.assets[v.assetId],config={...d,displayMode:'real',roomNumber:'789',roomNumberColor:'#123456',roomNumberFontSize:12,gangIconColors:['#234567','#345678','#456789']};
 const out=L.artwork(config);
 assert.notEqual(out,raw);
 assert.equal((out.match(/data-doorbell-command="/g)||[]).length,3);
 assert.equal((out.match(/id="rd-room-number"/g)||[]).length,1);
 assert.equal((out.match(/data-doorbell-legacy-region="/g)||[]).length,legacy.has(v.assetId)?4:0);
 assert.equal(out,L.artwork({...config,w:50,h:25}));
 assert.equal(out,L.artwork(JSON.parse(JSON.stringify(config))));
 for(const ink of [config.roomNumberColor,...config.gangIconColors])assert(out.includes(ink));
 if(legacy.has(v.assetId)){
  const mark=out.indexOf('<rect data-doorbell-legacy-region="0"');
  // No fixed artwork is replaced by the reconstructed base.
  assert(mark>0);assert(out.slice(0,mark).includes(raw.match(/<svg\b[^>]*>/)[0]));
  const originalTags=[...raw.matchAll(/<path\b[^>]*>/g)].map(m=>m[0]);
  assert(originalTags.every(tag=>out.slice(0,mark).includes(tag)));
 }
});
test('4L retains factory background and four commands',()=>{
 const d=R.defaults().find(d=>d.catalogId==='rd413-tmp7sec-4l'),v=R.variantFor(d);
 const fixed=S.assets[v.fixedArtworkAssetId],out=L.artwork({...d,displayMode:'real',gangIconColors:['#123456','#234567','#345678','#456789']});
 assert(out.includes('fill="#080a0f"'));assert(out.includes(fixed.slice(fixed.indexOf('>')+1,fixed.lastIndexOf('</svg>')).trim()));
 assert.equal((out.match(/data-doorbell-command="/g)||[]).length,4);
});
