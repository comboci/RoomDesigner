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
function combinedThermostatRealArtwork(d,config,variant,raw){
 const fixed=resolveAsset(variant.fixedArtworkAssetId)||'',layout=variant.iconLayout;
 if(!fixed||!layout||layout.centers.length!==4)return raw;
 const fixedBody=fixed.slice(fixed.indexOf('>')+1,fixed.lastIndexOf('</svg>'));
 const start=raw.indexOf(fixedBody);
 // Fail closed on a different asset revision rather than painting duplicate controls.
 if(start<0||!raw.includes('</svg>'))return raw;
 const icons=config.gangIcons.map((id,i)=>{
  const svg=iconSvg(id,config.gangIconColors[i]),[cx,cy]=layout.centers[i],size=layout.iconSize;
  const vb=svg.match(/viewBox="([^"]+)"/)?.[1]||'4 1 56 62';
  return '<svg x="'+(cx-size/2)+'" y="'+(cy-size/2)+'" width="'+size+'" height="'+size+'" viewBox="'+vb+'">'+svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>'))+'</svg>';
 }).join('');
 return raw.slice(0,start)+fixedBody+icons+'</svg>';
}
function editableDoorbell(d){return d?.kind==='doorbell'&&!!resolve(d)?.fixedArtworkAssetId&&!!resolve(d)?.iconLayout}
function doorbellRealArtwork(d,config,variant,raw){
 const layout=variant.iconLayout,fixed=resolveAsset(variant.fixedArtworkAssetId)||'',label=layout?.labels?.find(p=>p.fieldId==='roomNumber');
 if(!fixed||!label||layout.centers.length!==config.gangCount)return raw;
 const entry=global.RoomEquipment.definitionFor(d),stock=variant.defaultValues.gangIcons||entry.gangIcons||[],stockNumber=String(variant.defaultValues.roomNumber??entry.roomNumber??label.text);
 const changed=String(config.roomNumber)!==stockNumber||config.roomNumberColor!=='#ffffff'||Number.isFinite(d.roomNumberFontSize)||config.gangIcons.some((id,i)=>id!==stock[i])||config.gangIconColors.some(c=>c!=='#ffffff');
 if(!changed)return raw;
 const w=layout.width,h=layout.height,body=fixed.slice(fixed.indexOf('>')+1,fixed.lastIndexOf('</svg>')),vb=fixed.match(/viewBox="([^"]+)"/)?.[1];
 if(!vb)return raw;
 // The catalog's fixed assets omit stock room digits and replaceable commands.
 // Recompose against the real glass dimensions, keeping logos independent of user icon colors.
 const azin=variant.modelId==='azin',plus=variant.faceStyleId==='azin-plus';
 const background=azin?'<rect width="'+w+'" height="'+h+'" fill="#e9ca16"/><rect x="'+(w*16/(w>100?978:683))+'" y="'+(h*14/(w>100?683:978))+'" width="'+(w*(1-32/(w>100?978:683)))+'" height="'+(h*(1-28/(w>100?683:978)))+'" fill="#020208"/>':'<rect width="'+w+'" height="'+h+'" fill="#080a0f"/>';
 const fixedInk=body.replace(/#111111/gi,'#f0f0f0');
 const glyphs=config.gangIcons.map((id,i)=>{
  const svg=iconSvg(id,config.gangIconColors[i]),[cx,cy]=layout.centers[i],size=layout.iconSize,view=svg.match(/viewBox="([^"]+)"/)?.[1]||'4 1 56 62';
  return '<svg data-doorbell-command="'+i+'" x="'+(cx-size/2)+'" y="'+(cy-size/2)+'" width="'+size+'" height="'+size+'" viewBox="'+view+'">'+svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>'))+'</svg>';
 }).join('');
 const number=String(config.roomNumber??'').replace(/[^0-9۰-۹٠-٩]/g,'').slice(0,8),fontScale=Number.isFinite(d.roomNumberFontSize)?config.roomNumberFontSize/Math.max(1,Math.round(label.fontSize*Math.min((d.w||variant.displaySizes.real.w)/w,(d.h||variant.displaySizes.real.h)/h))):1,fontSize=label.fontSize*fontScale;
 const numberBody=label.flow==='vertical'?Array.from(number).map((ch,i)=>'<tspan x="'+label.x+'" dy="'+(i?label.lineHeight*fontScale:0)+'">'+ch+'</tspan>').join(''):number;
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'">'+background+'<svg x="0" y="0" width="'+w+'" height="'+h+'" viewBox="'+vb+'" preserveAspectRatio="none">'+fixedInk+'</svg>'+glyphs+'<text id="rd-room-number" x="'+label.x+'" y="'+label.y+'" text-anchor="middle" font-family="Arial,sans-serif" font-size="'+fontSize+'" font-weight="'+(label.fontWeight||'normal')+'" fill="'+config.roomNumberColor+'">'+numberBody+'</text></svg>';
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

global.LightingModel={editableDoorbell,editableThermostatLighting,paletteArtwork,counts,unitName,standardSize,borderPolicy,borderControls,appearanceState,icons,iconId,isIcon,iconChoices,modes,modesFor,models,modelsFor,displayName,canonicalTitle,appearanceModePatch,variant,setAssetResolver,isSwitch,configuration,realArtworkVariant,faceDecoration,layout,faceSize,faceRatio,ensureLayout,iconSvg,artwork};
})(globalThis);
