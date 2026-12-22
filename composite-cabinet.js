(function(global){
 'use strict';
 const kind='composite-cabinet',slotSize=80,maxSlots=3;
 const faces=Object.freeze({
  'azin-plus':{name:'آذین پلاس',color:'#bd833d',width:3},
  almas:{name:'الماس',color:'#ffffff',width:1},
  atlas:{name:'اطلس',color:'#ffffff',width:1}
 });
 const isCabinet=d=>d?.kind===kind;
 function eligible(item){
  const entry=global.RoomEquipment.definitionFor(item);
  if(!entry)return false;
  const compact=entry.board?.faceMount==='single-panel'&&['lighting-switch','request-switch','thermostat'].includes(entry.kind);
  return (compact||entry.toolboxSection==='sockets')&&item.w<=slotSize&&item.h<=slotSize;
 }
 const capacityOK=n=>Number.isSafeInteger(n)&&n>=1&&n<=maxSlots;
 const slots=d=>d.composite.capacity;
 const slotOffset=(d,i)=>(i+.5)*d.w/slots(d)-d.w/2;
 function localPoint(d,point){
  const a=(Number(d.rotation)||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=point.x-d.x,y=point.y-d.y;
  return {x:(x*c+y*s)*(d.flipX?-1:1),y:(y*c-x*s)*(d.flipY?-1:1)};
 }
 function insertionIndex(d,x){return Math.max(0,Math.min(d.composite.parts.length,Math.floor((x+d.w/2)*slots(d)/d.w)))}
 function portFrame(d,p){
  const i=d.composite.parts.findIndex(part=>part.id===p.componentId);
  return i<0?null:{x:d.x+slotOffset(d,i),y:d.y,w:d.w/slots(d),h:d.h};
 }
 function valid(d){
  const c=d.composite;
  if(!c||c.version!==1||!Object.hasOwn(faces,c.face)||!capacityOK(c.capacity)||
   !Array.isArray(c.parts)||c.parts.length>c.capacity||!Array.isArray(d.ports))return false;
  const parts=new Map();
  for(const p of c.parts){
   if(!p||typeof p.id!=='string'||!p.id||parts.has(p.id)||!Number.isFinite(p.w)||!Number.isFinite(p.h)||p.w<=0||p.h<=0||
    !eligible(p)||global.RoomEquipment.boardFor(p)?.id!==p.boardId||!global.RoomEquipment.faceStylesFor(p).some(f=>f.id===p.faceStyleId))return false;
   parts.set(p.id,p);
  }
  const seen=new Set();
  for(const p of d.ports){
   if(!p)return false;
   const part=parts.get(p.componentId),role=part&&global.RoomEquipment.definitionFor(part)?.ports.find(port=>port.id===p.catalogPortId);
   if(!role||p.type!==role.type)return false;
   const key=JSON.stringify([p.componentId,p.catalogPortId]);if(seen.has(key))return false;seen.add(key);
  }
  return seen.size===[...parts.values()].reduce((sum,p)=>sum+global.RoomEquipment.definitionFor(p).ports.length,0);
 }
 function renewPartIds(d,makeId){
  if(!isCabinet(d))return;
  const ids=new Map();
  for(const part of d.composite.parts){
   const id=makeId();ids.set(part.id,id);part.id=id;
  }
  for(const port of d.ports)port.componentId=ids.get(port.componentId);
 }
 global.RoomComposite=Object.freeze({kind,slotSize,maxSlots,faces,isCabinet,eligible,capacityOK,slots,slotOffset,localPoint,insertionIndex,portFrame,valid,renewPartIds});
})(globalThis);
