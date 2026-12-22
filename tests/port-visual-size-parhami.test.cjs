'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const code=html.slice(html.indexOf('function validPortVisualSize('),html.indexOf('function portVisualSizeField('));
const api=new Function('RoomComposite',code+';return {validPortVisualSize,portHandleRadius,portHitRadius}')({portFrame:()=>({w:25,h:45})});
test('small equipment, override and hit target',()=>{
 const p={id:'p',side:'top'},d={kind:'electric-strike',w:25,h:45,ports:[p]};
 assert.equal(api.portHandleRadius(d,p),2);assert.equal(api.portHitRadius(d,p),6);
 p.visualSize=3;assert.equal(api.portHandleRadius(d,p),1.5);assert.equal(api.portHitRadius(d,p),6);
 assert.equal(JSON.parse(JSON.stringify(d)).ports[0].visualSize,3);
 assert(!api.validPortVisualSize(0));assert(!api.validPortVisualSize(17));assert(!api.validPortVisualSize('4'));
});
test('dense ports and component frames',()=>{
 const p={id:'a',side:'top',visualSize:16},q={id:'b',side:'top'},d={w:12,h:30,ports:[p,q]};
 assert(api.portHandleRadius(d,p)<=3);assert(api.portHitRadius(d,p)<=3);
 const cabinet={kind:'composite-cabinet',w:150,h:100,ports:[{...p,componentId:'1',visualSize:undefined},{...q,componentId:'2'}]};
 assert.equal(api.portHandleRadius(cabinet,cabinet.ports[0]),2);
});
