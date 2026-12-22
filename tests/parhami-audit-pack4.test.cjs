'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j)};
test('PA-AUD-010 includes nested cabinet and revision artwork references',()=>{
 const api=new Function(slice('function visitRoomArtworkOwners(','function buildPortableRoomEnvelope(')+';return {visitRoomArtworkOwners,roomSvgReferenceIds}')();
 const part={svgAssetId:'local-a',svgOriginalAssetId:'local-b'},old={svgAssetId:'old-part'},doc={devices:[{composite:{parts:[part]}}],revisions:[{snapshot:{devices:[{composite:{parts:[old]}}]}}]};
 assert.deepEqual([...api.roomSvgReferenceIds(doc)].sort(),['local-a','local-b','old-part']);
 api.visitRoomArtworkOwners(doc,[],item=>{if(item.svgAssetId==='local-a')item.svgAssetId='portable-a'});
 assert.equal(part.svgAssetId,'portable-a');assert(html.includes('visitRoomArtworkOwners(importedDoc,importedCatalog,replace)'));
});
test('PA-AUD-011 maps registered RGB to nearest R12 ACI',()=>{
 const f=new Function(slice('function portColorAci(','function buildDXF(')+';return portColorAci')();
 assert.equal(f('#ff0000'),1);assert.equal(f('#0f0'),3);assert.equal(f('#0000ff'),5);assert.equal(f('#00ffff'),4);assert.equal(f('invalid',30),30);
 assert.notEqual(f('#ff0000'),f('#0000ff'));assert(html.includes('portColorAci(types[type]?.color,'));
});
