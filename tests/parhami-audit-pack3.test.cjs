'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j)};
test('PA-AUD-006 disabling detail does not change mode or geometry',()=>{
 const patch=new Function('isElectricStrikeDetail','LightingModel','storedDetailPosition','productDetailEnabled','detailViewBox','placeDetailView',slice('function productDetailPatch(','function initializeProductFace(')+';return productDetailPatch')(()=>false,{appearanceModePatch:()=>{throw Error('unexpected mode change')}},d=>d.detailView,()=>false,()=>({x:1,y:2}),()=>({x:1,y:2}));
 for(const displayMode of ['real','iconic','code']){
  const d={displayMode,w:50,h:25,detailView:{x:10,y:20,enabled:true,routeWaypoints:[{x:3,y:4}]}};
  assert.deepEqual(patch(d,false),{detailView:{...d.detailView,enabled:false}});
 }
 assert.deepEqual(patch({displayMode:'real'},false),{});
});
test('PA-AUD-007 DXF exports detail artwork for every visible detail owner',()=>{
 const code=slice('// Export annotation leaders','const jumpRoutes');
 assert(code.includes('for(const d of doc.devices.filter(detailViewVisible))'));
 assert(!code.includes('if(isElectricStrikeDetail(d)||'));
 assert(code.includes('detailViewArtwork(d).raw'));
 assert(html.includes("artworkOverride!=null?'stretch':deviceSvgMode(d)"));
 const calls=[];
 const run=new Function('doc','detailViewVisible','detailViewBox','detailAutomaticPath','detailLeaderPath','detailManualWaypoints','detailViewArtwork','svgGeometry','coloredLayer','layerName','line','detailArrowHead',code);
 run({devices:[{kind:'lighting-switch'},{kind:'request-switch'},{kind:'thermostat'},{kind:'doorbell'},{kind:'electric-strike'},{kind:'hidden'}]},d=>d.kind!=='hidden',()=>({x:1,y:2,w:30,h:40}),()=>null,()=>null,()=>[],d=>({raw:d.kind}),(d,layer,raw)=>calls.push({d,layer,raw}),(n)=>n,()=> 'RD_main',()=>{},()=>{});
 assert.equal(calls.length,5);assert(calls.every(c=>c.raw===c.d.kind&&c.layer.endsWith('_DETAIL_ARTWORK')));
});
test('PA-AUD-008 dense ports remain below actual same-side spacing',()=>{
 const api=new Function('RoomComposite',slice('function validPortVisualSize(','function portVisualSizeField(')+';return {portHandleRadius,portHitRadius}')({portFrame:()=>({w:12,h:30})});
 for(const n of [2,8,32,128]){
  const d={w:12,h:30,ports:Array.from({length:n},(_,i)=>({id:String(i),side:'top',visualSize:16}))};
  const gap=Math.min(16,(12-Math.min(8,12/2))/(n-1));
  assert(api.portHandleRadius(d,d.ports[0])*2<gap);
  assert(api.portHitRadius(d,d.ports[0])*2<gap);
 }
 const p={id:'a',side:'top'},d={w:25,h:45,ports:[p]};
 assert.equal(api.portHandleRadius(d,p),2);assert.equal(api.portHitRadius(d,p),6);
});
