/* Shared semantic lighting/request panels: independent icons and model references; no physical ports yet. */
(function(global){
'use strict';
const counts=global.EquipmentCatalogBuiltin.entries.filter(t=>t.kind==='lighting-switch').map(t=>t.gangCount);
const entryForCount=n=>global.EquipmentCatalogBuiltin.entries.find(t=>t.kind==='lighting-switch'&&t.gangCount===n);
const standardSize=(d,mode)=>{const entry=global.RoomEquipment.definitionFor(d),v=resolve(d),size={...v.displaySizes[mode]};if(mode==='real'&&v.realAspectRatio)size.h=size.w/v.realAspectRatio;if(mode==='iconic'&&v.iconLayout)size.h=size.w*v.iconLayout.height/v.iconLayout.width;return size};
const icons=global.EquipmentCatalogBuiltin.icons;
const iconId=id=>global.EquipmentCatalogBuiltin.iconAliases?.[id]||id;
const isIcon=id=>icons.some(icon=>icon.id===iconId(id));
const iconChoices=d=>icons.filter(icon=>!icon.productIds||icon.productIds.includes(global.RoomEquipment.definitionFor(d)?.catalogId));
const modes=['code','iconic','real'];
const modesFor=d=>global.RoomEquipment?.typeFor(d)?.displayModes||modes;
const defaultModeFor=d=>global.RoomEquipment?.typeFor(d)?.defaultDisplayMode||'iconic';
const models=global.EquipmentCatalogBuiltin.models;
const modelsFor=d=>global.RoomEquipment.modelsFor({...d,kind:d.kind||'lighting-switch'});
const variant=(n,model)=>global.RoomEquipment.variantFor({kind:'lighting-switch',gangCount:n},model);
const resolve=d=>global.RoomEquipment.variantFor({...d,kind:d.kind||'lighting-switch'},d.lightingModel);
// The neutral artwork supplies the controls. The chosen face adds the frame independently.
function realArtworkVariant(d){
 const board=global.RoomEquipment.boardFor(d);
 if(d.boardId===board?.id&&board?.faceMount==='single-panel')return global.RoomEquipment.variantFor(d,'negin');
 return resolve(d);
}
function faceDecoration(d,[x,y,w,h]){
 const face=global.RoomEquipment.faceStyleFor(d);
 if(!face||(face.sections===1&&global.RoomEquipment.boardFor(d).faceMount==='factory'))return '';
 const stroke=Math.min(w,h)*face.frameWidth/100,inset=stroke/2;
 const frame='<rect x="'+(x+inset)+'" y="'+(y+inset)+'" width="'+(w-stroke)+'" height="'+(h-stroke)+'" fill="none" stroke="'+face.frameColor+'" stroke-width="'+stroke+'"/>';
 if(face.sections===1)return frame;
 const separators=[1/3,2/3].map(part=>w>=h
  ?'M'+(x+w*part)+' '+(y+inset)+'V'+(y+h-inset)
  :'M'+(x+inset)+' '+(y+h*part)+'H'+(x+w-inset)).join(' ');
 return frame+'<path d="'+separators+'" fill="none" stroke="'+face.frameColor+'" stroke-width="'+stroke+'"/>';
}
const unitName=d=>global.RoomEquipment.typeFor(d)?.controlLabel||'پل';
function canonicalTitle(d){const style=global.RoomEquipment.faceStyleFor(d),resolved=resolve(d),entry=global.RoomEquipment.definitionFor({...d,kind:d.kind||'lighting-switch'}),directions=global.RoomEquipment.orientationsFor({...d,kind:d.kind||'lighting-switch'});if(style&&entry?.board?.faceMount==='single-panel')return entry.name+' - '+style.name;if(resolved?.paletteTitle)return resolved.paletteTitle;return (entry?.name||'کلید')+(global.RoomEquipment.typeFor(d)?.titleIncludesModel===false?'':' - '+resolved.modelName)+(directions.length>1?' - '+directions.find(o=>o.id===resolved.orientation).name:'')}
function displayName(d){return d.name??canonicalTitle(d)}
const appearanceKeys=['borderColor','borderWidth','borderVisible','backgroundColor','backgroundVisible','codeColor'];
function appearanceModePatch(d,mode){const current=d.displayMode||'iconic',appearanceByMode={...(d.appearanceByMode||{}),[current]:Object.fromEntries(appearanceKeys.filter(key=>d[key]!=null).map(key=>[key,d[key]]))},defaults={borderColor:'#000000',borderWidth:2,borderVisible:true,backgroundColor:mode==='code'?'#ffffff':global.RoomEquipment.definitionFor(d)?.iconicBackgroundColor||'#000000',backgroundVisible:true,codeColor:'#000000'};return {...defaults,...Object.fromEntries(appearanceKeys.filter(key=>appearanceByMode[mode]?.[key]!=null).map(key=>[key,appearanceByMode[mode][key]])),appearanceByMode}}

let resolveAsset=id=>global.SvgLibraryBuiltin?.assets[id];
const setAssetResolver=resolver=>{resolveAsset=resolver};
const isSwitch=d=>global.RoomEquipment?.typeFor(d)?.renderer==='panel'||['lighting-switch','request-switch'].includes(d?.kind);
const color=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(value||'')?value:fallback;
function borderPolicy(d){
 const style=global.RoomEquipment.faceStyleFor(d);
 if(style&&(style.sections===3||global.RoomEquipment.boardFor(d).faceMount!=='factory'))
  return {color:style.frameColor,width:style.frameWidth,visibility:'always',editable:false};
 return models.find(m=>m.id===resolve(d)?.modelId)?.iconicBorder||{color:'#000000',width:2,visibility:'without-background',editable:true};
}
function configuration(d,palettePreview=false){
 const count=global.RoomEquipment?.typeFor(d)?.iconEditor===false?0:global.RoomEquipment?.familyFor(d)?.controlCount??(counts.includes(d.gangCount)?d.gangCount:1),iconColor=color(d.iconColor,'#ffffff'),resolved=resolve({...d,gangCount:count}),lightingModel=resolved.modelId,displayMode=(palettePreview?modes:modesFor(d)).includes(d.displayMode)?d.displayMode:defaultModeFor(d),border=displayMode==='iconic'?borderPolicy(d):null;
 const textFields=global.RoomEquipment.typeFor(d)?.fields||[],fieldFontSize=f=>{const label=resolved.iconLayout?.labels?.find(l=>l.fieldId===f.id),face=resolved.iconLayout,scale=face?Math.min((d.w||resolved.displaySizes.iconic.w)/face.width,(d.h||resolved.displaySizes.iconic.h)/face.height):1;return Number.isFinite(d[f.fontSizeField])&&d[f.fontSizeField]>=f.minFontSize&&d[f.fontSizeField]<=f.maxFontSize?Math.round(d[f.fontSizeField]):Math.max(1,Math.round(label?.fontSize*scale||12))};
 return {...Object.fromEntries(textFields.filter(f=>f.type==='text').flatMap(f=>[[f.id,d[f.id]??f.defaultValue??''],...(f.colorField?[[f.colorField,color(d[f.colorField],f.defaultColor||'#ffffff')]]:[]),...(f.fontSizeField?[[f.fontSizeField,fieldFontSize(f)]]:[])])),lightingModel,orientation:resolved.orientation,installationDirection:resolved.installationDirection,showCode:d.showCode!==false,codeFontSize:Number.isFinite(d.codeFontSize)&&d.codeFontSize>=1&&d.codeFontSize<=200?Math.round(d.codeFontSize):7,codeColor:color(d.codeColor,'#000000'),displayMode,code:resolved.code,realAssetId:resolved.assetId,faceLayoutVersion:2,gangCount:count,gangIcons:Array.from({length:count},(_,i)=>isIcon(d.gangIcons?.[i])?iconId(d.gangIcons[i]):'bulb'),borderWidth:border?border.width:Number.isFinite(d.borderWidth)&&d.borderWidth>=.1&&d.borderWidth<=100?d.borderWidth:2,borderVisible:border?border.visibility==='always'||d.backgroundVisible===false:d.borderVisible!==false,backgroundVisible:d.backgroundVisible!==false,borderColor:border?border.visibility==='always'?border.color:color(d.autoOutlineColor,'#000000'):color(d.borderColor,'#000000'),backgroundColor:color(d.backgroundColor,displayMode==='code'?'#ffffff':global.RoomEquipment.definitionFor(d)?.iconicBackgroundColor||'#000000'),iconColor,gangIconColors:Array.from({length:count},(_,i)=>color(d.gangIconColors?.[i],iconColor))};
}
function borderControls(d){const c=configuration(d);return {visibility:c.displayMode==='code',color:c.displayMode==='code'||c.displayMode==='iconic'&&borderPolicy(d).visibility!=='always'&&!c.backgroundVisible,width:c.displayMode==='code'}}
// Effective inspector state is distinct from the saved preference for another display mode.
function appearanceState(d){const c=configuration(d),code=c.displayMode==='code',iconic=c.displayMode==='iconic',border=borderControls(d);return {
 borderVisible:{applicable:code||iconic&&c.borderVisible,checked:(code||iconic)&&c.borderVisible,editable:border.visibility},
 backgroundVisible:{applicable:code||iconic,checked:(code||iconic)&&c.backgroundVisible,editable:code||iconic},
 showCode:{applicable:code,checked:code&&c.showCode,editable:code},
 detailViewEnabled:{applicable:code,checked:code&&d.detailView?.enabled===true,editable:code}
};}
// Centers normalized from the face bounds (not the padded artboard) of the supplied NSP SVGs.
const faceRatio=698.1099853515625/343.6600036621094;
const faceSize=(count,definition=entryForCount(count))=>definition?.iconLayout?{width:definition.iconLayout.width,height:definition.iconLayout.height}:({width:count===8?100*faceRatio:100,height:100});
const centers={
 1:[[50,50]],2:[[29.07,50],[71.51,50]],3:[[24.42,52.61],[50,52.61],[75.58,52.61]],
 4:[[30.61,32.46],[72.46,32.46],[30.61,68.01],[72.46,68.01]],
 6:[[31.71,26.53],[68.97,26.53],[31.71,51.30],[68.97,51.30],[31.71,74.83],[68.97,74.83]],
 // Four gangs on the left, then four on the right, each group ordered by row.
 8:[[30.90,32.09],[72.97,32.09],[30.90,66.22],[72.97,66.22],[131.05,32.09],[173.27,32.09],[131.05,66.22],[173.27,66.22]]
};
function layout(count,definition=entryForCount(count)){const config=definition?.iconLayout,size=config?.iconSize||20;return (config?.centers||centers[count]||centers[1]).map(([x,y])=>({x:x-size/2,y:y-size/2,width:size,height:size}));}
function ensureLayout(doc){let changed=false;for(const d of doc.devices||[]){if(!isSwitch(d))continue;const defaultInk=global.RoomEquipment.definitionFor(d)?.iconicBackgroundColor;if(defaultInk&&d.iconicAppearanceVersion!==1){if(d.displayMode==='iconic'&&(!d.backgroundColor||d.backgroundColor.toLowerCase()==='#000000'))d.backgroundColor=defaultInk;if(d.appearanceByMode?.iconic?.backgroundColor?.toLowerCase()==='#000000')d.appearanceByMode.iconic.backgroundColor=defaultInk;d.iconicAppearanceVersion=1;changed=true}if(d.faceLayoutVersion===2)continue;if(d.gangCount===8&&Math.abs(d.w/d.h-1)<.01)d.w=d.h*faceRatio;d.faceLayoutVersion=2;changed=true;}return changed;}
function iconSvg(id,ink='#ffffff'){const svg=(resolveAsset((icons.find(x=>x.id===iconId(id))||icons[0]).assetId)||'').replace(/#111111/g,color(ink,'#ffffff'));return svg.replace('viewBox="0 0 64 64"','viewBox="4 1 56 62"');}
// The factory 4L artwork contains four stock left-side icons after the fixed thermostat group.
function editableThermostatLighting(d){return global.RoomEquipment.definitionFor(d)?.catalogId==='rd413-tmp7sec-4l'&&resolve(d)?.modelId==='almas'}
// Split the SVG root into complete direct children, including nested SVGs.
function svgParts(raw){
 const root=raw.match(/<svg\b[^>]*>/i);if(!root)return null;
 const close=raw.lastIndexOf('</svg>');if(close<root.index+root[0].length)return null;
 const body=raw.slice(root.index+root[0].length,close),children=[];let depth=0,start=0;
 for(const m of body.matchAll(/<!--[\s\S]*?-->|<\?[^>]*\?>|<\/?[A-Za-z][^>]*>/g)){
  const tag=m[0];if(tag.startsWith('<!--')||tag.startsWith('<?'))continue;
  if(tag.startsWith('</')){if(--depth===0)children.push(body.slice(start,m.index+tag.length));}
  else {if(depth===0)start=m.index;if(!tag.endsWith('/>'))depth++;else if(depth===0)children.push(tag);}
 }
 const box=root[0].match(/viewBox="([^"]+)"/i)?.[1]?.trim().split(/[ ,]+/).map(Number);
 return depth===0&&box?.length===4&&box.every(Number.isFinite)&&box[2]>0&&box[3]>0?{open:root[0],children,box}:null;
}
function svgAttr(tag,key){return tag.match(new RegExp('(?:^|\\s)'+key+'="([^"]*)"'))?.[1]}
function dynamicIcon(id,ink,i,cx,cy,size,attribute='data-doorbell-command'){
 const svg=iconSvg(id,ink),p=svgParts(svg);if(!p)return '';
 return '<svg '+attribute+'="'+i+'" x="'+(cx-size/2)+'" y="'+(cy-size/2)+'" width="'+size+'" height="'+size+'" viewBox="'+p.box.join(' ')+'">'+p.children.join('')+'</svg>';
}
function combinedThermostatRealArtwork(d,config,variant,raw){
 const fixed=svgParts(resolveAsset(variant.fixedArtworkAssetId)||''),factory=svgParts(raw),layout=variant.iconLayout;
 if(!fixed||!factory||!layout||layout.centers.length!==4)return raw;
 const background=factory.children.filter(s=>/^<rect\b/.test(s)&&Number(svgAttr(s,'width'))===factory.box[2]&&Number(svgAttr(s,'height'))===factory.box[3]);
 const glyphs=config.gangIcons.map((id,i)=>dynamicIcon(id,config.gangIconColors[i],i,...layout.centers[i],layout.iconSize)).join('');
 return factory.open+background.join('')+fixed.children.join('')+glyphs+'</svg>';
}
function editableDoorbell(d){return d?.kind==='doorbell'&&!!resolve(d)?.fixedArtworkAssetId&&!!resolve(d)?.iconLayout}
function stableRoomFont(d,variant,label){
 const size=variant.displaySizes.iconic,layout=variant.iconLayout,scale=Math.min(size.w/layout.width,size.h/layout.height);
 return Number.isFinite(d.roomNumberFontSize)?d.roomNumberFontSize/scale:label.fontSize;
}
// Verified direct-child positions in the published structured factory assets.
// Match the number and command geometry too, so unrelated nodes are never removed.
const doorbellStructuredSlots={
 'nsp-db-az-p':{count:8,number:4,commands:[5,6,7]},
 'nsp-db-az-l':{count:8,number:4,commands:[5,6,7]},
 'rd-glass-db-ne-l':{count:8,number:7,commands:[4,5,6]},
 'nsp-db-ne-s':{count:6,number:2,commands:[3,4,5]},
 'nsp-db-ml-negin':{count:7,number:6,commands:[3,4,5]},
 'rd449-doorbell-fi-bp-firoozeh':{count:7,number:6,commands:[3,4,5]}
};
// Coordinates measured from the editable paths, not estimated from the font box.
// Padding is restricted to the editable face region; fixed logos, marks and bars are outside.
const doorbellLegacyRegions={
 'nsp-db-bp-negin':{box:[252.48,100.78,489.44,750.98],ink:'#000000',regions:[[343,706,416,779],[469,705,533,779],[582,706,659,779],[337,186,656,337]]},
 'nsp-db-bl-negin':{box:[127.75,201.43,827.25,509.72],ink:'#000000',regions:[[201,546,278,625],[344,548,411,633],[470,547,549,626],[199,271,555,447]]},
 'nsp-db-al-p':{box:[339.69,162,344.08,657],ink:'#000000',regions:[[417,717,465,765],[492,718,537,766],[571,719,614,764],[486,219,538,445]]},
 'nsp-db-al-l':{box:[139.41,314.42,772.6,377.39],ink:'#000000',regions:[[792,389,831,430],[790,479,833,527],[790,575,833,617],[217,433,537,572]]},
 'nsp-db-mp-negin':{box:[260.85,134,493.6,691],ink:'#000000',regions:[[375,673,438,740],[477,674,538,743],[579,673,639,740],[347,237,669,381]]}
};
function doorbellRealArtwork(d,config,variant,raw){
 const layout=variant.iconLayout,label=layout?.labels?.find(p=>p.fieldId==='roomNumber'),factory=svgParts(raw);
 if(!factory||!label||layout.centers.length!==config.gangCount)return raw;
 const entry=global.RoomEquipment.definitionFor(d),stock=variant.defaultValues.gangIcons||entry.gangIcons||[],stockNumber=String(variant.defaultValues.roomNumber??entry.roomNumber??label.text);
 const changed=String(config.roomNumber)!==stockNumber||config.roomNumberColor!=='#ffffff'||Number.isFinite(d.roomNumberFontSize)||config.gangIcons.some((id,i)=>id!==stock[i])||config.gangIconColors.some(c=>c!=='#ffffff');
 if(!changed)return raw;
 const [ox,oy,w,h]=factory.box,sx=w/layout.width,sy=h/layout.height;
 const points=layout.centers.map(([x,y])=>[ox+x*sx,oy+y*sy]),size=layout.iconSize*Math.min(sx,sy);
 const number=String(config.roomNumber??'').replace(/[^0-9۰-۹٠-٩]/g,'').slice(0,8),font=stableRoomFont(d,variant,label)*sy,x=ox+label.x*sx,y=oy+label.y*sy;
 const numberBody=label.flow==='vertical'?Array.from(number).map((ch,i)=>'<tspan x="'+x+'" dy="'+(i?label.lineHeight*font/label.fontSize:0)+'">'+ch+'</tspan>').join(''):number;
 const text='<text id="rd-room-number" x="'+x+'" y="'+y+'" text-anchor="middle" font-family="Arial,sans-serif" font-size="'+font+'" font-weight="'+(label.fontWeight||'normal')+'" fill="'+config.roomNumberColor+'">'+numberBody+'</text>';
 const glyphs=config.gangIcons.map((id,i)=>dynamicIcon(id,config.gangIconColors[i],i,...points[i],size));
 const slots=doorbellStructuredSlots[variant.assetId];
 if(slots&&factory.children.length===slots.count){
  const n=slots.number,indices=slots.commands;
  const numberNode=factory.children[n],numberOK=/^<text\b/.test(numberNode)&&(/id="rd-room-number"/.test(numberNode)||numberNode.replace(/<[^>]+>/g,'').trim()===stockNumber);
  const commandsOK=indices.every((index,i)=>{
   const s=factory.children[index],tag=s.slice(0,s.indexOf('>')+1),[cx,cy]=points[i];
   if(/^<svg\b/.test(tag)){const a=Number(svgAttr(tag,'x')),b=Number(svgAttr(tag,'y')),u=Number(svgAttr(tag,'width')),v=Number(svgAttr(tag,'height'));return [a,b,u,v].every(Number.isFinite)&&Math.abs(a+u/2-cx)<size*.25&&Math.abs(b+v/2-cy)<size*.25;}
   const m=tag.match(/transform="translate\(([-.0-9]+)[ ,]+([-.0-9]+)\) scale\(([-.0-9]+)\)"/);
   return /^<g\b/.test(tag)&&m&&Math.abs(+m[1]+32*+m[3]-cx)<size*.25&&Math.abs(+m[2]+32*+m[3]-cy)<size*.25;
  });
  if(numberOK&&commandsOK)return factory.open+factory.children.map((s,i)=>i===n?text:indices.includes(i)?glyphs[indices.indexOf(i)]:s).join('')+'</svg>';
 }
 // Legacy compound paths retain their original contents outside these explicit
 // replacement regions. A changed asset viewBox invalidates the region contract.
 const spec=doorbellLegacyRegions[variant.assetId];
 if(!spec||!spec.box.every((v,i)=>Math.abs(v-factory.box[i])<.001))return raw;
 const covers=spec.regions.map(([x1,y1,x2,y2],i)=>'<rect data-doorbell-legacy-region="'+i+'" x="'+x1+'" y="'+y1+'" width="'+(x2-x1)+'" height="'+(y2-y1)+'" fill="'+spec.ink+'"/>').join('');
 return factory.open+factory.children.join('')+covers+glyphs.join('')+text+'</svg>';
}
// Each slot names the factory elements it replaces and gives its center and
// size in the factory viewBox. Slot order follows the instance gang arrays.
// A path is a dot-separated child index. A terminal range covers siblings.
const productDetailSlots={
 "nsp-18l-atlas":[["4",155.0,135.2,72.1],["5",343.0,135.2,72.1],["6",155.0,252.2,72.1],["7",343.0,252.2,72.1],["8",155.0,373.2,72.1],["9",343.0,373.2,72.1],["10",640.0,135.2,72.1],["11",828.0,135.2,72.1],["12",640.0,252.2,72.1],["13",828.0,252.2,72.1],["14",640.0,373.2,72.1],["15",828.0,373.2,72.1],["16",1097.0,135.2,72.1],["17",1285.0,135.2,72.1],["18",1097.0,252.2,72.1],["19",1285.0,252.2,72.1],["20",1097.0,373.2,72.1],["21",1285.0,373.2,72.1]],
 "nsp-18l-atlas-portrait":[["4",359.0,157.2,72.1],["5",359.0,345.2,72.1],["6",242.0,157.2,72.1],["7",242.0,345.2,72.1],["8",121.0,157.2,72.1],["9",121.0,345.2,72.1],["10",359.0,642.2,72.1],["11",359.0,830.2,72.1],["12",242.0,642.2,72.1],["13",242.0,830.2,72.1],["14",121.0,642.2,72.1],["15",121.0,830.2,72.1],["16",359.0,1099.2,72.1],["17",359.0,1287.2,72.1],["18",242.0,1099.2,72.1],["19",242.0,1287.2,72.1],["20",121.0,1099.2,72.1],["21",121.0,1287.2,72.1]],
 "nsp-1l":[["2-10",528.9,464.4,75.7]],
 "nsp-1l-azin":[["3.0",530.3,464.1,71.1]],
 "nsp-2l":[["11-20 22-29 38-39",440.4,465.9,68.1],["1-10 30-37 40-41",632.2,465.9,68.1]],
 "nsp-2l-azin":[["3.0",441.8,463.2,53.8],["3.1",620.6,464.9,55.2]],
 "nsp-2r":[["2-11 16-22 27-30",420.1,473.7,74.8],["12-15 23-26",648.8,473.7,65.5]],
 "nsp-2r-azin":[["3.0",421.1,472.2,69.7],["3.1",634.5,474.6,61.0]],
 "nsp-3l":[["6-8 13",420.9,472.3,65.2],["2-4 9 11-12",535.0,472.3,79.6],["5 10",649.1,472.3,65.2]],
 "nsp-3l-azin":[["3.0",422.5,473.3,68.3],["3.1",535.1,476.3,73.8],["3.2",643.4,476.7,64.9]],
 "nsp-3r":[["9-24 32-35",420.8,474.6,74.6],["5-8 25-26 29-30",534.9,474.6,64.6],["2-4 27-28 31",649.0,474.6,73.3]],
 "nsp-3r-azin":[["3.0",419.4,472.2,69.7],["3.1",526.3,474.6,61.0],["3.2",635.4,473.5,72.8]],
 "nsp-4l":[["6-14 19-25",444.7,388.5,65.4],["4-5 15-16",630.0,388.2,65.0],["3 18",444.5,536.5,59.7],["2 17",630.0,536.5,65.2]],
 "nsp-4l-azin":[["3.0",444.6,390.3,64.1],["3.1",623.5,393.3,59.7],["3.2",444.6,545.5,59.5],["3.3",622.6,542.4,58.4]],
 "nsp-4r":[["31-44 62 70",429.3,388.2,64.4],["2-7 45-47 63-64",614.1,387.6,65.7],["18-30 48-55 65",428.6,539.3,67.6],["8-17 56-61 66-69",614.6,540.1,75.2]],
 "nsp-4r-azin":[["3.0",435.1,394.6,62.4],["3.1",611.4,391.0,70.7],["3.2",436.5,541.2,66.5],["3.3",613.2,537.5,69.7]],
 "nsp-6l":[["6-13 37-38 46-51",451.4,364.9,55.9],["24-33 39-41 52-58",614.4,363.9,62.7],["14-23 42-43 59-66",454.1,470.8,66.5],["2-3 67-68",614.9,466.1,63.3],["4-5 44 69",454.9,567.3,55.9],["34-35 45 70",619.8,567.3,55.9]],
 "nsp-6l-azin":[["3.0",450.3,369.9,53.8],["3.1",605.7,371.6,59.1],["3.2",453.1,471.7,61.9],["3.3",605.7,467.7,59.1],["3.4",453.2,565.4,58.4],["3.5",610.5,565.4,58.4]],
 "nsp-6r-01":[["2-3 27 38",452.9,338.0,71.2],["4-7 25-26 36-37",616.4,338.0,71.2],["10-12 30 39-40",452.9,452.1,73.3],["8-9 28-29",616.4,452.1,65.8],["13-14 35 47",452.9,580.8,69.2],["15-24 31-34 41-46",616.4,580.8,77.7]],
 "nsp-6r-azin":[["3.0",457.4,354.5,66.5],["3.1",614.0,350.2,70.7],["3.2",459.1,456.3,65.0],["3.3",605.7,455.9,64.2],["3.4",452.1,577.9,65.0],["3.5",607.0,573.7,66.5]],
 "nsp-7l":[["2.0",364.0,145.3,88.8],["2.1",192.0,368.8,86.7],["2.2",535.2,359.2,100.1],["2.3",194.4,555.9,94.8],["2.4",534.0,556.7,92.1],["2.5",192.6,748.8,91.2],["2.6",535.7,752.9,106.1]],
 "nsp-7l-azin":[["3.0",343.0,189.3,88.8],["3.1",179.0,404.8,86.7],["3.2",508.2,395.2,100.1],["3.3",181.4,586.9,94.8],["3.4",507.0,589.7,92.1],["3.5",179.6,783.8,91.2],["3.6",496.7,787.9,106.1]],
 "nsp-8l":[["27-28 63-64",278.0,464.0,51.5],["12-19 50-51 66-70",422.3,468.2,44.3],["25 65",276.2,581.3,52.2],["29 71",421.0,582.4,49.8],["30-38 72-80",621.8,464.0,54.8],["39-48 81-90",766.6,464.0,54.8],["20-24 52-54 91-92",620.7,580.4,51.6],["1-11 55-62 93-95",766.1,580.5,54.9]],
 "nsp-8l-portrait":[["1.1",233.4,107.1,51.5],["1.2",229.2,251.4,44.3],["1.3",116.1,105.3,52.2],["1.4",115.0,250.2,49.8],["1.5",233.4,450.9,54.8],["1.6",233.4,595.7,54.8],["1.7",117.0,449.9,51.6],["1.8",116.9,595.2,54.9]],
 "nsp-8r-almas":[["27-28 63-64",278.0,464.0,51.5],["12-19 50-51 66-70",422.3,468.2,44.3],["30-38 72-80",621.8,464.0,54.8],["39-48 81-90",766.6,464.0,54.8],["25 65",276.2,581.3,52.2],["29 71",421.0,582.4,49.8],["20-24 52-54 91-92",620.7,580.4,51.6],["1-11 55-62 93-95",766.1,580.5,54.9]],
 "nsp-8r-almas-portrait":[["1.1",233.4,107.1,51.5],["1.2",229.2,251.4,44.3],["1.5",233.4,450.9,54.8],["1.6",233.4,595.7,54.8],["1.3",116.1,105.3,52.2],["1.4",115.0,250.2,49.8],["1.7",117.0,449.9,51.6],["1.8",116.9,595.2,54.9]],
 "nsp-8r-azin":[["3.0",244.0,232.3,136.6],["3.2",718.0,235.0,126.6],["3.3",117.0,512.6,98.0],["3.4",246.2,512.0,91.0],["3.5",371.0,515.1,86.8],["3.6",590.4,513.3,81.9],["3.7",717.4,511.4,83.3],["3.8",848.3,512.6,83.3]],
 "nsp-8r-negin":[["2.0",244.0,232.3,136.6],["2.2",718.0,235.0,126.6],["2.3",117.0,512.6,98.0],["2.4",246.2,512.0,91.0],["2.5",371.0,515.1,86.8],["2.6",590.4,513.3,81.9],["2.7",717.4,511.4,83.3],["2.8",848.3,512.6,83.3]],
 "nsp-bsp-6r-almas-socket-bottom-real":[["3",128.9,357.3,73.5],["4",130.0,167.2,70.8],["5",251.0,355.5,78.0],["6",251.0,166.1,74.1],["7",375.0,360.0,56.4],["8",374.5,165.0,70.8]],
 "nsp-bsp-6r-almas-socket-left-real":[["3",650.9,130.3,73.5],["4",844.0,132.2,70.8],["5",652.0,249.5,78.0],["6",844.0,252.1,74.1],["7",652.0,378.0,56.4],["8",843.5,375.0,70.8]],
 "nsp-bsp-6r-almas-socket-right-real":[["3",355.9,365.3,73.5],["4",165.0,367.2,70.8],["5",357.0,242.5,78.0],["6",165.0,245.1,74.1],["7",357.0,123.0,56.4],["8",164.5,120.0,70.8]],
 "nsp-bsp-6r-almas-socket-top-real":[["3",363.9,652.3,73.5],["4",365.0,846.2,70.8],["5",244.0,650.5,78.0],["6",244.0,845.1,74.1],["7",120.0,655.0,56.4],["8",119.5,844.0,70.8]],
 "nsp-cr-3r-3l-atlas-real":[["7",622.0,272.5,76.3],["8",740.0,271.2,86.5],["9",865.0,272.5,80.9],["10",1134.5,270.1,72.7],["11",1249.4,271.9,79.5],["12",1381.3,271.3,81.9]],
 "nsp-cr3r-almas-real":[["109-184 207-215 230-232",290.0,481.7,67.2],["7-19 185-195 205-206 216-223 233-237",375.9,481.3,67.7],["20-108 196-204 224-229 238-243",463.6,481.3,69.2]],
 "nsp-cr3r-azin-landscape":[["1.17-26 1.29-34 1.46-49",798.4,198.1,78.8],["1.1-6 1.35-37 1.50",794.7,349.5,81.0],["1.7-15 1.38-45 1.51",794.7,492.6,80.2]],
 "nsp-cr3r-azin-portrait":[["1.106-172 1.174-182 1.207-215 1.231-233",198.1,826.7,79.7],["1.4-16 1.183-193 1.205-206 1.216-223 1.234-238",337.6,826.2,80.3],["1.17-105 1.194-201 1.204 1.224-229 1.239-244",488.9,826.1,82.2]],
 "nsp-cr3r-negin-landscape":[["17-26 29-34 46-49",775.0,381.8,58.6],["1-6 35-37 50",772.2,493.2,59.6],["7-15 38-45 51",772.3,598.6,59.0]],
 "nsp-cr3r-negin-portrait":[["106-172 174-182 207-215 231-233",412.1,675.5,52.9],["4-16 183-193 205-206 216-223 234-238",505.6,675.2,53.3],["17-105 194-201 204 224-229 239-244",607.1,675.1,54.6]],
 "nsp-cr4r-almas-landscape-real":[["1.0.0-9 1.1.1-5 1.1.24-27",410.2,452.9,46.4],["1.0.21-30 1.1.11-18 1.1.29-30",408.4,537.0,51.0],["1.0.10-14 1.1.0 1.1.20-23",310.4,452.5,48.7],["1.0.15-20 1.1.6-10 1.1.28",310.5,536.1,52.8]],
 "nsp-cr4r-almas-portrait-real":[["1.0.2-11 1.0.23-27 1.0.45-46 1.1.20-21",479.3,612.7,45.9],["1.0.28-38 1.0.47-51 1.1.0-19",564.2,612.6,48.4],["1.0.12-16 1.0.39 1.1.22-25",480.7,708.3,46.2],["1.0.17-22 1.0.40-44 1.1.26",563.2,707.1,50.1]],
 "rd-glass-2l-b":[["2",31.0,52.2,16.5],["3",69.0,52.2,16.5]],
 "rd-glass-8r-b":[["2",20.0,19.7,11.8],["3",41.0,20.8,9.7],["4",20.0,47.4,10.5],["5",41.0,47.4,10.5],["6",20.0,73.7,9.2],["7",41.0,74.4,10.1],["8",20.0,100.8,10.1],["9",41.0,101.0,7.7]],
 "rd-glass-9r-socket":[["5",225.0,27.2,12.8],["6",249.0,26.6,15.0],["7",273.1,26.7,14.1],["8",225.0,49.0,13.8],["9",249.0,49.6,11.8],["10",273.0,49.0,13.8],["11",225.0,72.8,12.8],["12",249.0,72.6,11.8],["13",273.0,74.0,12.3]],
 "rd-glass-atlas-12r":[["3",35.0,26.0,9.8],["4",65.0,27.0,12.3],["5",95.0,26.6,13.4],["6",35.0,50.6,13.4],["7",65.0,49.6,11.8],["8",95.0,50.6,13.4],["9",35.0,74.3,15.8],["10",65.0,73.8,12.8],["11",95.0,73.0,13.8],["12",139.0,73.0,8.3],["13",165.5,73.0,9.4],["14",193.0,73.0,8.3]],
 "rd-glass-atlas-8r":[["2",34.0,31.0,11.2],["3",76.0,31.6,15.3],["4",137.0,30.6,13.4],["5",180.0,32.2,14.0],["6",34.0,68.6,15.3],["7",76.0,68.6,15.3],["8",137.0,67.7,14.6],["9",180.0,66.8,15.8]],
 "rd-glass-cr3r-1l":[["5",133.0,46.1,13.2],["6",201.0,45.2,13.7],["7",222.0,44.5,16.1],["8",243.1,44.6,15.1]],
 "rd413-curtain-negin":[["1",29.0,50.8,21.3],["2",71.0,50.8,21.3]],
 "rd449-8r-almas-landscape":[["1",31.0,32.5,15.5],["2",72.0,34.3,16.2],["3",128.0,33.7,17.6],["4",169.0,33.7,17.6],["5",31.0,67.0,12.9],["6",72.0,67.1,15.2],["7",127.7,66.7,17.5],["8",168.9,66.1,18.5]],
 "rd449-al-four-socket-almas":[["3",132.0,29.8,20.2],["4",169.0,32.6,15.7],["5",132.0,68.8,23.0],["6",169.2,70.3,18.2]],
 "rd449-bsp12tl-almas":[["2",27.0,24.6,14.2],["3",55.0,23.5,16.4],["4",83.0,24.1,12.8],["5",27.0,50.0,10.9],["6",55.0,51.1,13.6],["7",83.0,49.8,14.2],["8",26.9,76.2,13.9],["9",55.0,74.9,15.3],["10",83.0,75.1,17.5],["11",118.0,77.5,12.1],["12",144.0,76.6,13.0],["13",170.0,76.5,12.1]],
 "rd449-bsp9tl-almas":[["2",27.0,26.7,16.8],["3",55.0,26.4,19.5],["4",83.0,27.1,15.2],["5",27.0,74.0,12.9],["6",55.0,72.9,20.8],["7",83.1,74.3,16.5],["8",118.0,76.6,14.4],["9",144.0,75.5,15.5],["10",170.0,75.4,14.4]],
 "rd449-tmp7sec-3r-almas":[["20",22.0,49.3,19.3],["21",51.7,49.7,19.3],["22",82.3,50.3,21.5]],
};
function editableIcons(d){
 if(!isSwitch(d)||global.RoomEquipment.typeFor(d)?.iconEditor===false)return false;
 const config=configuration(d);
 return config.gangCount>0&&(config.displayMode==='iconic'||editableThermostatLighting(d)||editableDoorbell(d)||
  config.displayMode==='code'&&productDetailSlots[realArtworkVariant(d)?.assetId]?.length===config.gangCount);
}
function artworkSlotNodes(root,paths){
 return paths.split(' ').flatMap(path=>{
  const indices=path.split('.'),[first,last=first]=indices.pop().split('-').map(Number);
  const parent=indices.reduce((node,i)=>node?.children[i],root);
  return Array.from({length:last-first+1},(_,i)=>parent?.children[first+i]);
 });
}
const configuredDetailCache=new Map();
function detailArtwork(d){
 const real={...d,displayMode:'real'},config=configuration(real),variant=realArtworkVariant(real);
 const raw=artwork(real),slots=productDetailSlots[variant.assetId];
 if(!slots||slots.length!==config.gangCount)return raw;
 const key=JSON.stringify([variant.assetId,raw,config.gangIcons,config.gangIconColors]);
 if(configuredDetailCache.has(key))return configuredDetailCache.get(key);
 const factoryRaw=global.SvgLibraryBuiltin.assets[variant.assetId];
 const root=global.SvgEngine.parse(raw).documentElement;
 const factory=raw===factoryRaw?root:global.SvgEngine.parse(factoryRaw).documentElement;
 if(root.getAttribute('viewBox')!==factory.getAttribute('viewBox'))return raw;
 const commands=slots.map(([paths,x,y,size],i)=>({
  nodes:artworkSlotNodes(root,paths),
  reference:artworkSlotNodes(factory,paths),
  glyph:dynamicIcon(config.gangIcons[i],config.gangIconColors[i],i,x,y,size,'data-detail-command')
 }));
 // An edited asset with different slot geometry cannot safely use factory indices.
 if(commands.some(({nodes,reference,glyph})=>!glyph||nodes.some((node,i)=>!node||!reference[i]?.isEqualNode(node))))return raw;
 for(const {nodes,glyph} of commands){
  nodes.forEach(node=>node.remove());
  const replacement=global.SvgEngine.parse('<svg xmlns="http://www.w3.org/2000/svg">'+glyph+'</svg>').documentElement.firstElementChild;
  root.appendChild(replacement);
 }
 const result=new global.XMLSerializer().serializeToString(root);
 if(configuredDetailCache.size>=64)configuredDetailCache.clear();
 configuredDetailCache.set(key,result);
 return result;
}
function artwork(d,palettePreview=false){
 const config=configuration(d,palettePreview);if(config.displayMode==='real'){const variant=realArtworkVariant(d),raw=resolveAsset(variant.assetId)||'';if(editableThermostatLighting(d))return combinedThermostatRealArtwork(d,config,variant,raw);if(editableDoorbell(d))return doorbellRealArtwork(d,config,variant,raw);if(!variant.dynamicRoomNumber)return raw;const number=String(config.roomNumber??'201').replace(/[^0-9۰-۹٠-٩]/g,'').slice(0,8);return raw.replace(/(<text\b[^>]*\bid="rd-room-number"[^>]*>)[^<]*(<\/text>)/,(_,open,close)=>open+number+close);}const definition=global.RoomEquipment.definitionFor({...d,kind:d.kind||'lighting-switch'}),resolvedDefinition={...definition,iconLayout:resolve(d).iconLayout},face=faceSize(config.gangCount,resolvedDefinition),width=Number.isFinite(d.w)&&d.w>0?d.w:face.width,height=Number.isFinite(d.h)&&d.h>0?d.h:face.height,sx=width/face.width,sy=height/face.height,scale=Math.min(sx,sy),positions=layout(config.gangCount,resolvedDefinition);
 const decoration=config.displayMode==='iconic'?faceDecoration(d,[0,0,width,height]):'';
 const stroke=!decoration&&config.borderVisible?Math.min(config.borderWidth*scale,width,height):0,inset=stroke/2;
 const artworkVariant=realArtworkVariant(d),fixedAsset=artworkVariant.fixedArtworkAssetId&&resolveAsset(artworkVariant.fixedArtworkAssetId),fixed=fixedAsset?fixedAsset.replace(/#111111/g,config.iconColor):null;
 const template=artworkVariant.iconicAssetId&&resolveAsset(artworkVariant.iconicAssetId),symbol=template?template.replace(/#111111/g,config.iconColor):null;
 // Match the actual object bounds while keeping each icon's aspect ratio intact.
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'"><rect x="'+inset+'" y="'+inset+'" width="'+(width-stroke)+'" height="'+(height-stroke)+'" fill="'+(config.backgroundVisible?config.backgroundColor:'none')+'" stroke="'+(config.borderVisible?config.borderColor:'none')+'" stroke-width="'+stroke+'"/>'+(config.displayMode==='iconic'&&fixed?'<svg x="0" y="0" width="'+width+'" height="'+height+'" viewBox="'+fixed.match(/viewBox="([^"]+)"/)[1]+'">'+fixed.slice(fixed.indexOf('>')+1,fixed.lastIndexOf('</svg>'))+'</svg>':'')+(config.displayMode==='code'?(config.showCode?'<text x="'+width/2+'" y="'+height/2+'" dominant-baseline="central" text-anchor="middle" font-family="Arial,sans-serif" font-size="'+config.codeFontSize+'" fill="'+config.codeColor+'">'+config.code+'</text>':''):symbol?'<svg x="0" y="0" width="'+width+'" height="'+height+'" viewBox="0 0 100 100">'+symbol.slice(symbol.indexOf('>')+1,symbol.lastIndexOf('</svg>'))+'</svg>':config.gangIcons.map((id,i)=>{const svg=iconSvg(id,config.gangIconColors[i]),p=positions[i],size=p.width*scale,x=(p.x+p.width/2)*sx-size/2,y=(p.y+p.height/2)*sy-size/2;return '<svg x="'+x+'" y="'+y+'" width="'+size+'" height="'+size+'" viewBox="4 1 56 62">'+svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>'))+'</svg>'}).join(''))+(config.displayMode==='iconic'?(resolvedDefinition?.iconLayout?.labels||[]).map(label=>{const field=(global.RoomEquipment.typeFor(d)?.fields||[]).find(f=>f.id===label.fieldId),fontSize=field?.fontSizeField?config[field.fontSizeField]:label.fontSize*scale,fontScale=fontSize/(label.fontSize*scale),value=String(label.fieldId?config[label.fieldId]??label.text:label.text),escape=value=>String(value).replace(/[<>&]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'}[c])),ink=label.fieldId?config[(global.RoomEquipment.typeFor(d)?.fields||[]).find(f=>f.id===label.fieldId)?.colorField]||config.iconColor:config.iconColor,content=label.flow==='vertical'?Array.from(value).map((letter,i)=>'<tspan x="'+label.x*sx+'" dy="'+(i?label.lineHeight*sy*fontScale:0)+'">'+escape(letter)+'</tspan>').join(''):escape(value);return '<text x="'+label.x*sx+'" y="'+label.y*sy+'" text-anchor="middle" font-family="Arial,sans-serif" font-weight="'+(label.fontWeight||'normal')+'" font-size="'+fontSize+'" fill="'+ink+'">'+content+'</text>'}).join(''):'')+decoration+'</svg>';
}

function paletteArtwork(d){return artwork({...d,displayMode:'iconic',backgroundVisible:false,borderVisible:true,borderWidth:2,borderColor:'#e1edf5',autoOutlineColor:'#e1edf5',iconColor:'#e1edf5',gangIconColors:Array(d.gangCount||0).fill('#e1edf5')},true)}

global.LightingModel={detailArtwork,editableIcons,editableDoorbell,editableThermostatLighting,paletteArtwork,counts,unitName,standardSize,borderPolicy,borderControls,appearanceState,icons,iconId,isIcon,iconChoices,modes,modesFor,models,modelsFor,displayName,canonicalTitle,appearanceModePatch,variant,setAssetResolver,isSwitch,configuration,realArtworkVariant,faceDecoration,layout,faceSize,faceRatio,ensureLayout,iconSvg,artwork};
})(globalThis);
