'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),safety=fs.readFileSync(path.join(__dirname,'..','storage-safety.js'),'utf8');
const start=src.indexOf('function parseWorkspaceData('),end=src.indexOf('async function exportWorkspacePackage(',start);
assert.ok(start>=0&&end>start);
const RoomStorageSafety=new Function('globalThis',safety+'\nreturn globalThis.RoomStorageSafety')({});
const api=new Function('RoomStorageSafety','structuredClone',[
 "const RoomConnections={version:'current'},RoomEquipment={release:'current'},defaults={},EquipmentCatalogBuiltin={iconAliases:{}},svgLibrary={assets:{}},SvgLibraryBuiltin={assets:{}};",
 "const svgArtwork=()=>true,roomSvgReferenceIds=()=>[],prepareRoomImport=x=>({doc:structuredClone(x.doc)});",
 src.slice(start,end),
 "return {parseWorkspaceData,validateWorkspaceRestoreTarget}"
].join('\n'))(RoomStorageSafety,structuredClone);
const drawing=id=>({id,name:'Project',connectionModel:'current',devices:[],cables:[],walls:[],revisions:[{number:1,snapshot:{devices:[],cables:[],walls:[]}}]});
function record(profiles,active=drawing('active')){
 const values=Object.fromEntries(RoomStorageSafety.workspaceKeys.map(k=>[k,null]));
 Object.assign(values,{rd_connection_model:'current',rd_equipment_release:'current',rd_last:JSON.stringify(active),rd_profiles:JSON.stringify(profiles)});
 return RoomStorageSafety.makeWorkspaceRecord(values,'workspace-test','2026-12-12T00:00:00Z')
}
for(const id of ['room','__proto__','prototype','constructor','toString'])test('workspace recovery accepts own Profile identity '+id,()=>{
 const profiles={[id]:drawing(id)},input=record(profiles),raw=input.values.rd_profiles;
 const decoded=api.validateWorkspaceRestoreTarget(input);
 assert.equal(decoded.summary.profiles,1);assert.equal(decoded.record.values.rd_profiles,raw);
 const parsed=api.parseWorkspaceData(raw,{},'profiles',true);
 assert.ok(Object.hasOwn(parsed,id));assert.equal(parsed[id].id,id);assert.equal(Object.getPrototypeOf(parsed),Object.prototype);
 assert.equal(Object.prototype.polluted,undefined)
});
for(const key of ['__proto__','prototype','constructor'])test('workspace recovery rejects unsafe nested field '+key,()=>{
 const d=drawing('room');d.revisions[0].snapshot.extra={[key]:{polluted:true}};
 assert.throws(()=>api.validateWorkspaceRestoreTarget(record({room:d})),/ساختار داده/);
 assert.equal(Object.prototype.polluted,undefined)
});
for(const key of ['__proto__','prototype','constructor'])test('non-registry parse still rejects unsafe root key '+key,()=>{
 assert.throws(()=>api.parseWorkspaceData(JSON.stringify({[key]:{polluted:true}}),{},'other'),/ساختار داده/);
 assert.equal(Object.prototype.polluted,undefined)
});
test('workspace identity mismatch still rejected',()=>assert.throws(()=>api.validateWorkspaceRestoreTarget(record({room:drawing('other')})),/شناسه/));
test('unsafe active drawing field still rejected',()=>{
 const d=drawing('active');d.extra=JSON.parse('{"__proto__":{"polluted":true}}');
 assert.throws(()=>api.validateWorkspaceRestoreTarget(record({},d)),/ساختار داده/)
});
test('malformed registry array rejected',()=>assert.throws(()=>api.validateWorkspaceRestoreTarget(record([]))));
test('absent registry retains valid empty registry',()=>{
 const input=record({});input.values.rd_profiles=null;
 const valid=RoomStorageSafety.makeWorkspaceRecord(input.values,'empty-registry','2026-12-12T00:00:00Z');
 assert.equal(api.validateWorkspaceRestoreTarget(valid).summary.profiles,0)
});
