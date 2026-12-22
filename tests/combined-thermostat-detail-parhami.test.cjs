'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {model}=require('./model-harness.cjs');
const {RoomEquipment,LightingModel,SvgLibraryBuiltin}=model();
test('4L real artwork replaces only four left controls; 3R remains unchanged',()=>{
 const d=RoomEquipment.defaults().find(d=>d.catalogId==='rd413-tmp7sec-4l');
 assert(d);assert(LightingModel.editableThermostatLighting(d));
 const variant=RoomEquipment.variantFor(d),fixed=SvgLibraryBuiltin.assets[variant.fixedArtworkAssetId];
 const body=fixed.slice(fixed.indexOf('>')+1,fixed.lastIndexOf('</svg>'));
 const before=LightingModel.artwork({...d,displayMode:'real'});
 const edited={...d,gangIcons:['bulb','pendant','spot','rd413-ceiling'],gangIconColors:['#123456','#234567','#345678','#456789']};
 const after=LightingModel.artwork({...edited,displayMode:'real'});
 assert.notEqual(after,before);assert(after.includes(body.trim()));assert(before.includes(body.trim()));assert(after.includes('fill="#080a0f"'));
 for(const color of edited.gangIconColors)assert(after.includes(color));
 assert.equal((after.match(/data-doorbell-command="/g)||[]).length,4);
 const other=RoomEquipment.defaults().find(d=>d.catalogId==='rd413-tmp7sec-3r');
 assert(!LightingModel.editableThermostatLighting(other));
 assert.equal(LightingModel.artwork({...other,displayMode:'real'}),LightingModel.artwork({...other,displayMode:'real',gangIcons:['bulb','bulb','bulb']}));
});
