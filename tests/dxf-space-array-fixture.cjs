'use strict';
const line=(x,y,x2,y2,layer='A-WALL',space)=>[0,'LINE',8,layer,...(space===undefined?[]:[67,space,410,space===1?'Layout1':'Model']),10,x,20,y,11,x2,21,y2];
const block=(name,x,y,...objects)=>[0,'BLOCK',8,'0',2,name,70,0,10,x,20,y,...objects.flat(),0,'ENDBLK'];
const insert=(name,x,y,{sx=1,sy=1,angle=0,cols=1,rows=1,dx=0,dy=0,layer='A-DOOR',space,attrs=false}={})=>
 [0,'INSERT',8,layer,2,name,...(space===undefined?[]:[67,space]),10,x,20,y,41,sx,42,sy,50,angle,70,cols,71,rows,44,dx,45,dy,...(attrs?[66,1]:[])];
const poly=(points,space)=>[0,'POLYLINE',8,'A-WALL',66,1,...(space===undefined?[]:[67,space]),...points.flatMap(([x,y])=>[0,'VERTEX',8,'A-WALL',10,x,20,y]),0,'SEQEND'];
const file=(entities,blocks=[])=>[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,5,0,'ENDSEC',0,'SECTION',2,'BLOCKS',...blocks.flat(),0,'ENDSEC',0,'SECTION',2,'ENTITIES',...entities.flat(),0,'ENDSEC',0,'EOF',''].join('\n');
const room=block('ROOM',10,20,line(10,20,20,20,'0'));
const params={sx:2,sy:3,angle:90,cols:2,rows:2,dx:100,dy:150};
const mixed=()=>file([line(0,0,6000,0,'A-WALL',0),line(6000,0,6000,3200),
 line(-500,-400,7000,-400,'A-WALL',1),line(7000,-400,7000,3700,'A-WALL',1)]);
const scaled=()=>file([insert('ROOM',100,200,params)],[room]);
module.exports={line,block,insert,poly,file,room,params,mixed,scaled};
