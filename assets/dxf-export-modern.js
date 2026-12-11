(function(global){
'use strict';
// Build a standalone AC1021 document for the bounded RoomDesigner export subset.
// DXF R2007 is UTF-8 even when the legacy code-page header is ANSI_1252.
function modernize(dxf) {
  const values=dxf.trimEnd().split('\n');
  if(values.length%2)throw Error('Malformed group pairs');
  const sections=new Map();let records=null,record=null;
  for(let i=0;i<values.length;i+=2){
    const c=Number(values[i]),v=values[i+1];
    if(c===0&&v==='SECTION'){
      if(values[i+2]!=='2')throw Error('Malformed section');
      const kind=values[i+3];if(sections.has(kind))throw Error('Duplicate section');
      records=[];sections.set(kind,records);record=null;i+=2;continue;
    }
    if(c===0&&v==='ENDSEC'){records=null;record=null;continue}
    if(records&&c===0){record={type:v,pairs:[]};records.push(record);continue}
    if(record)record.pairs.push(c,v);
  }
  const get=(r,code)=>{for(let i=0;i<r.pairs.length;i+=2)if(r.pairs[i]===code)return r.pairs[i+1];};
  const layers=(sections.get('TABLES')||[]).filter(r=>r.type==='LAYER');
  const layerSet=new Set(layers.map(r=>get(r,2)));
  if(!layerSet.has('0')||layers.some(r=>!get(r,2))||new Set(layers.map(r=>get(r,2).toUpperCase())).size!==layers.length)throw Error('Missing/duplicate layers');
  const defs=new Map();let current=null;
  for(const r of sections.get('BLOCKS')||[]){
    if(r.type==='BLOCK'){const name=get(r,2);if(current||!name||defs.has(name))throw Error('Invalid block');current={begin:r,entities:[]};defs.set(name,current);}
    else if(r.type==='ENDBLK'){if(!current)throw Error('Unexpected ENDBLK');current=null;}
    else if(current)current.entities.push(r);else throw Error('Orphan block entity');
  }
  if(current)throw Error('Unclosed block');
  let next=256;const handle=()=> (next++).toString(16).toUpperCase();
  const model='*Model_Space',paper='*Paper_Space';
  const blockIds=new Map([model,paper,...defs.keys()].map(n=>[n,handle()]));
  const tableIds=new Map(['VPORT','LTYPE','LAYER','STYLE','VIEW','UCS','APPID','BLOCK_RECORD'].map(n=>[n,handle()]));
  const modelLayout=handle(),paperLayout=handle(),root=handle(),layoutDict=handle(),groupDict=handle();
  const lines=[];
  const emit=(...pairs)=>{for(const x of pairs)lines.push(String(x))};
  const section=(name,body)=>{emit(0,'SECTION',2,name);body();emit(0,'ENDSEC')};
  const table=(name,n,body)=>{emit(0,'TABLE',2,name,5,tableIds.get(name),330,0,100,'AcDbSymbolTable',70,n);body();emit(0,'ENDTAB')};
  const sym=(name,sub,...rest)=>emit(0,name,5,handle(),330,tableIds.get(name),100,'AcDbSymbolTableRecord',100,sub,...rest);
  const object=(name,id,owner,sub,...rest)=>emit(0,name,5,id,330,owner,100,sub,...rest);
  const entity=(r,owner)=>{
    const l=get(r,8);if(!layerSet.has(l))throw Error('Unresolved entity layer');
    emit(0,r.type,5,handle(),330,owner,100,'AcDbEntity',8,l);
    const color=get(r,62);if(color!=null)emit(62,color);
    const rest=[];for(let i=0;i<r.pairs.length;i+=2)if(r.pairs[i]!==8&&r.pairs[i]!==62)rest.push(r.pairs[i],r.pairs[i+1]);
    if(r.type==='LINE')emit(100,'AcDbLine',...rest);
    else if(r.type==='INSERT'){if(!defs.has(get(r,2)))throw Error('Unresolved INSERT');emit(100,'AcDbBlockReference',...rest);}
    else if(r.type==='TEXT'){
      const c=new Map();for(let i=0;i<rest.length;i+=2)c.set(rest[i],rest[i+1]);
      const first=[10,20,30,40,1,50,41,51,7,71,72,11,21,31].flatMap(k=>c.has(k)?[k,c.get(k)]:[]);
      if(first.length!==rest.length)throw Error('Unsupported TEXT field');
      emit(100,'AcDbText',...first,100,'AcDbText',73,0);
    }else throw Error('Unsupported output entity '+r.type);
  };
  section('HEADER',()=>emit(9,'$ACADVER',1,'AC1021',9,'$DWGCODEPAGE',3,'ANSI_1252',9,'$INSUNITS',70,5,9,'$MEASUREMENT',70,1,9,'$HANDSEED',5,'HANDSEED_PLACEHOLDER'));
  section('CLASSES',()=>{});
  section('TABLES',()=>{
    table('VPORT',1,()=>sym('VPORT','AcDbViewportTableRecord',2,'*Active',70,0,10,0,20,0,11,1,21,1,12,0,22,0,16,0,26,0,36,1,40,100,41,1));
    table('LTYPE',3,()=>{for(const name of ['ByBlock','ByLayer','Continuous'])sym('LTYPE','AcDbLinetypeTableRecord',2,name,70,0,3,'',72,65,73,0,40,0)});
    table('LAYER',layers.length,()=>{for(const r of layers)sym('LAYER','AcDbLayerTableRecord',...r.pairs,370,-3)});
    table('STYLE',1,()=>sym('STYLE','AcDbTextStyleTableRecord',2,'Standard',70,0,40,0,41,1,50,0,71,0,42,2.5,3,'txt',4,''));
    table('VIEW',0,()=>{});table('UCS',0,()=>{});
    table('APPID',1,()=>sym('APPID','AcDbRegAppTableRecord',2,'ACAD',70,0));
    table('BLOCK_RECORD',blockIds.size,()=>{
      for(const [name,id] of blockIds)object('BLOCK_RECORD',id,tableIds.get('BLOCK_RECORD'),'AcDbSymbolTableRecord',100,'AcDbBlockTableRecord',2,name,340,name===model?modelLayout:name===paper?paperLayout:'0',70,0,280,1,281,0);
    });
  });
  section('BLOCKS',()=>{
    for(const [name,id]of blockIds){
      emit(0,'BLOCK',5,handle(),330,id,100,'AcDbEntity',8,0,100,'AcDbBlockBegin',2,name,70,0,10,0,20,0,30,0,3,name,1,'');
      for(const r of defs.get(name)?.entities||[])entity(r,id);
      emit(0,'ENDBLK',5,handle(),330,id,100,'AcDbEntity',8,0,100,'AcDbBlockEnd');
    }
  });
  section('ENTITIES',()=>{for(const r of sections.get('ENTITIES')||[])entity(r,blockIds.get(model))});
  section('OBJECTS',()=>{
    object('DICTIONARY',root,0,'AcDbDictionary',281,1,3,'ACAD_LAYOUT',350,layoutDict,3,'ACAD_GROUP',350,groupDict);
    object('DICTIONARY',layoutDict,root,'AcDbDictionary',281,1,3,'Model',350,modelLayout,3,'Layout1',350,paperLayout);
    object('DICTIONARY',groupDict,root,'AcDbDictionary',281,1);
    const layout=(name,id,idx,block)=>object('LAYOUT',id,layoutDict,'AcDbPlotSettings',1,'',4,'A4',40,0,41,0,42,0,43,0,44,297,45,210,46,0,47,0,48,0,49,0,140,0,141,0,142,1,143,1,70,idx?0:1024,72,1,73,0,74,5,7,'',75,16,76,0,77,2,78,300,147,1,148,0,149,0,100,'AcDbLayout',1,name,70,1,71,idx,10,0,20,0,11,297,21,210,12,0,22,0,32,0,14,0,24,0,34,0,15,0,25,0,35,0,146,0,13,0,23,0,33,0,16,1,26,0,36,0,17,0,27,1,37,0,76,0,330,block);
    layout('Model',modelLayout,0,blockIds.get(model));layout('Layout1',paperLayout,1,blockIds.get(paper));
  });
  emit(0,'EOF');lines[lines.indexOf('HANDSEED_PLACEHOLDER')]=handle();return lines.join('\n')+'\n';
}

const api={modernize};global.RoomModernDxf=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
