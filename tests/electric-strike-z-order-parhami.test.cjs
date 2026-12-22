'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const code=['defaultDeviceZIndex','deviceZIndex','devicesByZIndex'].map(n=>html.split('\n').find(l=>l.startsWith('function '+n+'('))).join('\n');
function api(devices){return new Function('doc','LightingModel','deviceVisibleOnCanvas',code+';return {deviceZIndex,devicesByZIndex}')({devices},{isSwitch:d=>d.kind==='thermostat'},d=>!d.hidden)}
test('strike above door in both insertion orders and all installation rotations',()=>{
 for(const rotation of [0,90,180,270]){
 const door={id:'door',kind:'door'},strike={id:'strike',kind:'electric-strike',rotation,ports:[{id:'do-1',type:'do'}]};
 for(const devices of [[door,strike],[strike,door]]){
 const before=JSON.stringify(devices),a=api(devices);
 assert.equal(a.deviceZIndex(strike),80);assert.equal(a.deviceZIndex(door),40);
 assert.deepEqual(a.devicesByZIndex().map(d=>d.id),['door','strike']);
 assert.equal(a.devicesByZIndex().at(-1).id,'strike');
 assert.equal(JSON.stringify(devices),before);
 }
 }
});
test('explicit Z-index and hidden layers remain authoritative after JSON round trip',()=>{
 const devices=JSON.parse(JSON.stringify([{id:'door',kind:'door'},{id:'strike',kind:'electric-strike',zIndex:0},{id:'hidden',kind:'electric-strike',hidden:true},{id:'bell',kind:'doorbell'},{id:'image',kind:'image'}]));
 const a=api(devices);assert.equal(a.deviceZIndex(devices[1]),0);
 assert.deepEqual(a.devicesByZIndex().map(d=>d.id),['image','strike','door','bell']);
 devices[1].zIndex=300;assert.equal(a.devicesByZIndex().at(-1).id,'strike');
});
