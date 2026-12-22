/* Remove retired equipment while retaining current equipment and architecture. */
(function(global){
 'use strict';
 const release='lighting-equipment-1';
 const architecture=new Set(['door','window','custom-architecture','bed','single_bed','bedside_table','double_bed','sliding_door','circle','toilet','television','sofa','armchair','table','desk','wardrobe','washbasin','shower','bathtub','kitchen_sink','cooktop','refrigerator','dining_chair','dressing_table','round_table','square_table','lamp','column','stairs']);
 const isArchitecture=d=>d.kind==='image'||d.category==='general'||d.category==='architecture'||architecture.has(d.kind);
 function defaults(items=[]){return global.EquipmentCatalogBuiltin.entries.flatMap(entry=>entry.variants.flatMap(variant=>(variant.orientationIds||[entry.orientation]).map(orientation=>{const t={...entry,lightingModel:variant.modelId,orientation,installationDirection:variant.defaultInstallationDirection||variant.installationDirectionIds?.[0]||null,category:'equipment',equipmentRelease:release,connectionModel:global.RoomConnections.version,ports:[],gangIcons:[...(entry.gangIcons||[])],gangIconColors:[...(entry.gangIconColors||[])]},resolved=variantFor(t),model=global.EquipmentCatalogBuiltin.models.find(m=>m.id===variant.modelId),direction=global.EquipmentCatalogBuiltin.orientations.find(o=>o.id===orientation),size={...(resolved.displaySizes?.[t.displayMode||'iconic']||{w:entry.w||50,h:entry.h||50})};if(t.displayMode==='real'&&resolved.realAspectRatio)size.h=size.w/resolved.realAspectRatio;else if(resolved.iconLayout)size.h=size.w*resolved.iconLayout.height/resolved.iconLayout.width;return {...t,...resolved.defaultValues,gangIcons:[...(resolved.defaultValues.gangIcons||t.gangIcons)],...size,paletteOrder:resolved.paletteOrder,name:resolved.paletteTitle||entry.name,nameVersion:2,code:resolved.code,realAssetId:resolved.assetId,paletteVariantId:entry.catalogId+'/'+variant.modelId+'/'+orientation,paletteName:resolved.paletteTitle||(entry.name+(typeFor(entry)?.titleIncludesModel===false?'':' - '+model.name)+((variant.orientationIds||[]).length>1?' - '+direction.name:''))}}))).map(t=>{const saved=items.find(p=>p?.paletteVariantId===t.paletteVariantId&&validPortDefaults(p.portDefaults));return saved?{...t,portDefaults:saved.portDefaults.map(p=>({...p}))}:t})}

 function validPortDefaults(ports){return Array.isArray(ports)&&ports.length<=128&&ports.every(p=>p&&typeof p.id==='string'&&p.id.length>0&&p.id.length<=200&&typeof p.name==='string'&&p.name.trim().length>0&&p.name.length<=100&&['power','rs485','do','di','ethernet','telephone'].includes(p.type)&&['top','bottom','left','right'].includes(p.side))&&new Set(ports.map(p=>p.id)).size===ports.length;}
 function appendMissingDefaults(items){return global.RoomConnections.resetCatalog(cleanCatalog(items))}
 // Preserve explicit user-defined current equipment, not retired stock.
 function isCurrentCustom(t){return !!t&&t.kind==='custom'&&t.category==='equipment'&&!t.catalogId&&t.equipmentRelease===release}
 function cleanCatalog(items){return [...defaults(items||[]),...(items||[]).filter(t=>isArchitecture(t)||isCurrentCustom(t)||t.category==='loads'||t.kind==='electric-strike'&&t.category==='actuators')]}
 function cleanDocument(input,oldCatalog=[]){
  const d=JSON.parse(JSON.stringify(input));
  const architectureNames=new Set(oldCatalog.filter(isArchitecture).map(x=>x.name));
  function clean(s){
   if(!s||!Array.isArray(s.devices)||!Array.isArray(s.cables))throw Error('ساختار نقشه برای مهاجرت معتبر نیست');
   // Preserve active legacy objects and wiring; catalog retirement is not document deletion.

   s.equipmentRelease=release;
   if(s.revisions!=null){
    // Historical records are evidence, not active equipment. Validate shape without rewriting them.
    const checkHistory=entry=>{
     if(!entry||!Array.isArray(entry.devices)||!Array.isArray(entry.cables))throw Error('Revision نامعتبر است');
     if(entry.revisions!=null){if(!Array.isArray(entry.revisions))throw Error('Revision نامعتبر است');for(const r of entry.revisions)checkHistory(r?.snapshot)}
    };
    if(!Array.isArray(s.revisions))throw Error('Revision نامعتبر است');
    for(const r of s.revisions)checkHistory(r?.snapshot);
   }
  }
  clean(d);return d;
 }
 function migrationState(storage){const keys=['rd_last','rd_profiles','rd_catalog','rd_shortcuts','rd_svg_drafts','rd_toolbox_order_v133','rd_types','rd_users','rd_active_user'];return Object.fromEntries(keys.map(k=>[k,storage.getItem(k)]))}
 function migrateStorage(storage){
  if(storage.getItem('rd_equipment_release')===release)return false;
  const originalRelease=storage.getItem('rd_equipment_release'),original=migrationState(storage),parse=(key,fallback)=>original[key]===null?fallback:JSON.parse(original[key]);
  const oldCatalog=parse('rd_catalog',[]);if(!Array.isArray(oldCatalog))throw Error('کتابخانه محلی نامعتبر است');
  const writes=new Map([['rd_catalog',JSON.stringify(cleanCatalog(oldCatalog))]]);
  if(original.rd_last!==null)writes.set('rd_last',JSON.stringify(cleanDocument(parse('rd_last'),oldCatalog)));
  if(original.rd_profiles!==null){const profiles=parse('rd_profiles');if(!profiles||typeof profiles!=='object'||Array.isArray(profiles))throw Error('پروژه‌های محلی نامعتبرند');for(const key of Object.keys(profiles))profiles[key]=cleanDocument(profiles[key],oldCatalog);writes.set('rd_profiles',JSON.stringify(profiles))}
  if(original.rd_shortcuts!==null){const shortcuts=parse('rd_shortcuts');if(!Array.isArray(shortcuts))throw Error('شورتکات‌ها نامعتبرند');const next=shortcuts.map(x=>({...x,data:cleanDocument(x.data,oldCatalog)})).filter(x=>x.data.devices.length||(x.data.walls||[]).length||x.data.cables.length);writes.set('rd_shortcuts',JSON.stringify(next))}
  if(original.rd_toolbox_order_v133!==null){let order;try{order=parse('rd_toolbox_order_v133')}catch{}if(order&&typeof order==='object'&&!Array.isArray(order)&&order.items&&typeof order.items==='object'&&!Array.isArray(order.items)){delete order.items.equipment;writes.set('rd_toolbox_order_v133',JSON.stringify(order))}}
  const applied=[];
  const write=(key,value)=>{
   const ok=value===null?storage.removeItem(key):storage.setItem(key,value);
   if(ok===false||storage.getItem(key)!==value)throw Error('ذخیره مهاجرت ناموفق بود: '+key);
  };
  try{for(const [key,value]of writes){applied.push(key);write(key,value)}
   applied.push('rd_equipment_release');write('rd_equipment_release',release);
  }catch(error){
   const failed=[];
   for(const key of applied.reverse()){
    try{write(key,key==='rd_equipment_release'?originalRelease:original[key])}catch{failed.push(key)}
   }
   throw Error(error.message+(failed.length?'؛ بازیابی از پشتیبان لازم است: '+failed.join(', '):''))
  }
  return Object.values(original).some(x=>x!==null);
 }
 function validateCatalog(catalog,assets){
  if(catalog.schemaVersion!==2||!Array.isArray(catalog.models)||!Array.isArray(catalog.equipmentTypes)||!Array.isArray(catalog.entries))throw Error('Invalid equipment schema');
  const unique=items=>{const ids=new Set();for(const x of items){if(!x.id||ids.has(x.id))throw Error('Duplicate/missing catalog ID');ids.add(x.id)}return ids},models=unique(catalog.models),types=unique(catalog.equipmentTypes),entries=new Set();
  if(!Array.isArray(catalog.icons))throw Error('Invalid icon registry');unique(catalog.icons);for(const icon of catalog.icons)if(typeof icon.name!=='string'||typeof icon.assetId!=='string'||assets&&!assets[icon.assetId])throw Error('Invalid icon reference');
  for(const [oldId,id]of Object.entries(catalog.iconAliases||{}))if(!oldId||!catalog.icons.some(i=>i.id===id))throw Error('Invalid icon alias');
  const installationIds=unique(catalog.installationDirections||[]);for(const direction of catalog.installationDirections||[])if(typeof direction.name!=='string'||![0,90,180,270].includes(direction.rotation))throw Error('Invalid installation direction');
  if(!Array.isArray(catalog.faceStyles)||!Array.isArray(catalog.faceMounts))throw Error('Invalid product appearance registry');
  const faces=unique(catalog.faceStyles),mounts=unique(catalog.faceMounts),boards=new Set();
  for(const face of catalog.faceStyles)if(typeof face.name!=='string'||!/^#[0-9a-f]{6}$/i.test(face.frameColor)||!(face.frameWidth>0)||![1,3].includes(face.sections))throw Error('Invalid product appearance');
  for(const mount of catalog.faceMounts)if(!Array.isArray(mount.faceStyleIds)||!mount.faceStyleIds.includes(mount.defaultFaceStyleId)||mount.faceStyleIds.some(id=>!faces.has(id)))throw Error('Invalid appearance mount');
  const orientationIds=unique(catalog.orientations||[]);for(const o of catalog.orientations||[])if(typeof o.name!=='string'||typeof o.codeSuffix!=='string'||!o.codeSuffix)throw Error('Invalid orientation');
  for(const m of catalog.models)if(typeof m.name!=='string'||typeof m.codeSuffix!=='string'||!m.codeSuffix)throw Error('Invalid model definition');
  for(const model of catalog.models){const b=model.iconicBorder;if(b&&(!/^#[0-9a-f]{6}$/i.test(b.color)||!Number.isFinite(b.width)||b.width<=0||!['always','optional','without-background'].includes(b.visibility)||b.editable!=null&&typeof b.editable!=='boolean'))throw Error('Invalid iconic border policy')}
  for(const type of catalog.equipmentTypes){if(type.titleIncludesModel!=null&&typeof type.titleIncludesModel!=='boolean')throw Error('Invalid title policy');if(type.displayModes&&(!Array.isArray(type.displayModes)||!type.displayModes.length||new Set(type.displayModes).size!==type.displayModes.length||type.displayModes.some(m=>!['code','iconic','real'].includes(m))||!type.displayModes.includes(type.defaultDisplayMode)))throw Error('Invalid display modes')}
  for(const type of catalog.equipmentTypes)if(!models.has(type.defaultModelId)||typeof type.modelField!=='string'||!Array.isArray(type.fields))throw Error('Invalid type definition');
  for(const e of catalog.entries){if(entries.has(e.catalogId)||!e.catalogId||!types.has(e.typeId)||!Array.isArray(e.variants)||!e.variants.length)throw Error('Invalid product definition');entries.add(e.catalogId);
   if(e.requiresCatalogIdentity!=null&&typeof e.requiresCatalogIdentity!=='boolean'||e.legacyAssetIds!=null&&(!Array.isArray(e.legacyAssetIds)||e.legacyAssetIds.some(id=>typeof id!=='string'||assets&&!assets[id])))throw Error('Invalid legacy product identity');
   if(e.board){
    const {id,name,faceMount}=e.board;
    const mount=catalog.faceMounts.find(m=>m.id===faceMount);
    if(typeof id!=='string'||!id||boards.has(id)||typeof name!=='string'||!name||faceMount!=='factory'&&!mounts.has(faceMount)
     ||e.variants.some(v=>!faces.has(v.faceStyleId)||mount&&!mount.faceStyleIds.includes(v.faceStyleId)))throw Error('Invalid board or appearance preset');
    boards.add(id);
   }
   if(e.omitPartNumber!=null&&(typeof e.omitPartNumber!=='boolean'||e.omitPartNumber&&(e.partNumber!=null||e.partNumberPending||e.variants.some(v=>v.partNumber!=null||Object.values(v.installationProperties||{}).some(p=>p.partNumber!=null)))))throw Error('Invalid omitted part number');
   if(e.partNumberPending!=null&&typeof e.partNumberPending!=='boolean'||e.partNumberPending&&e.partNumber!=null)throw Error('Invalid pending part number');if(e.portPolicy!=null&&!['fixed','configurable'].includes(e.portPolicy))throw Error('Invalid port policy');if(!Array.isArray(e.ports)||new Set(e.ports.map(p=>p.id)).size!==e.ports.length||e.ports.some(p=>typeof p.id!=='string'||!p.id||typeof p.name!=='string'||!['power','rs485','do','di','ethernet','telephone'].includes(p.type)||!['left','right','top','bottom'].includes(p.side)||p.enabled!=null&&typeof p.enabled!=='boolean'))throw Error('Invalid catalog ports');if(e.iconicBackgroundColor!=null&&!/^#[0-9a-f]{6}$/i.test(e.iconicBackgroundColor))throw Error('Invalid iconic background');if(e.partNumber!=null&&(typeof e.partNumber!=='string'||!/^[-A-Za-z0-9]{1,100}$/.test(e.partNumber)))throw Error('Invalid part number');if(e.fixedArtworkAssetId&&(typeof e.fixedArtworkAssetId!=='string'||assets&&!assets[e.fixedArtworkAssetId]))throw Error('Invalid fixed artwork reference');if(e.iconicAssetId&&(typeof e.iconicAssetId!=='string'||assets&&!assets[e.iconicAssetId]))throw Error('Invalid iconic asset');if(e.displaySizes)for(const mode of ['code','iconic','real']){const size=e.displaySizes[mode];if(!size||![size.w,size.h].every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid display size')}
   if(e.iconLayout){const l=e.iconLayout;if(![l.width,l.height,l.iconSize].every(n=>Number.isFinite(n)&&n>0)||!Array.isArray(l.centers)||l.centers.length!==e.gangCount||!l.centers.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))throw Error('Invalid icon layout');if(l.labels&&(!Array.isArray(l.labels)||!l.labels.every(label=>typeof label.text==='string'&&[label.x,label.y,label.fontSize].every(Number.isFinite)&&label.fontSize>0)))throw Error('Invalid icon layout labels')}
   if(e.subtypeId){const subtype=catalog.equipmentTypes.find(t=>t.id===e.typeId).subtypes?.find(s=>s.id===e.subtypeId);if(!subtype||subtype.controlCount!==e.gangCount)throw Error('Invalid product subtype');if(catalog.entries.some(other=>other!==e&&other.typeId===e.typeId&&other.subtypeId===e.subtypeId))throw Error('Duplicate product family')}
   const seen=new Set();for(const v of e.variants){if(!models.has(v.modelId)||seen.has(v.modelId)||typeof v.realAssetId!=='string'||assets&&!assets[v.realAssetId])throw Error('Invalid product model/asset');seen.add(v.modelId);if(v.partNumber!=null&&!/^[-A-Za-z0-9]{1,100}$/.test(v.partNumber))throw Error('Invalid variant part number');if(v.dynamicRoomNumber!=null&&typeof v.dynamicRoomNumber!=='boolean')throw Error('Invalid dynamic room number');if(v.fixedArtworkAssetId&&(typeof v.fixedArtworkAssetId!=='string'||assets&&!assets[v.fixedArtworkAssetId]))throw Error('Invalid fixed artwork reference');if(v.iconLayout){const l=v.iconLayout;if(![l.width,l.height,l.iconSize].every(n=>Number.isFinite(n)&&n>0)||l.centers?.length!==e.gangCount||!l.centers.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))throw Error('Invalid model icon layout');if(l.labels&&(!Array.isArray(l.labels)||l.labels.some(x=>typeof x.text!=='string'||![x.x,x.y,x.fontSize].every(Number.isFinite)||x.fontSize<=0||x.flow!=null&&x.flow!=='vertical'||x.flow==='vertical'&&(!Number.isFinite(x.lineHeight)||x.lineHeight<=0))))throw Error('Invalid model labels')}if(v.defaultValues){const fields=catalog.equipmentTypes.find(t=>t.id===e.typeId).fields;if(typeof v.defaultValues!=='object'||Array.isArray(v.defaultValues)||Object.keys(v.defaultValues).some(k=>k!=='gangIcons'&&!fields.some(f=>f.id===k&&f.type==='text')))throw Error('Invalid model defaults');if(v.defaultValues.gangIcons&&(!Array.isArray(v.defaultValues.gangIcons)||v.defaultValues.gangIcons.length!==e.gangCount||v.defaultValues.gangIcons.some(id=>!catalog.icons.some(i=>i.id===id))))throw Error('Invalid default icons');for(const f of fields)if(f.type==='text'&&v.defaultValues[f.id]!=null&&(typeof v.defaultValues[f.id]!=='string'||v.defaultValues[f.id].length>f.maxLength||f.pattern==='digits'&&!/^[0-9۰-۹٠-٩]*$/.test(v.defaultValues[f.id])))throw Error('Invalid default text')}if(v.orientationIds&&(!Array.isArray(v.orientationIds)||!v.orientationIds.length||new Set(v.orientationIds).size!==v.orientationIds.length||v.orientationIds.some(id=>!orientationIds.has(id))))throw Error('Invalid model orientations');for(const [id,o]of Object.entries(v.orientationProperties||{})){if(!v.orientationIds?.includes(id)||o.realAspectRatio!=null&&(!Number.isFinite(o.realAspectRatio)||o.realAspectRatio<=0))throw Error('Invalid orientation properties');if(o.iconLayout){const l=o.iconLayout;if(![l.width,l.height,l.iconSize].every(n=>Number.isFinite(n)&&n>0)||l.centers?.length!==e.gangCount||!l.centers.every(p=>p.length===2&&p.every(Number.isFinite)))throw Error('Invalid oriented layout')}if(o.displaySizes)for(const mode of ['code','iconic','real'])if(!o.displaySizes[mode]||![o.displaySizes[mode].w,o.displaySizes[mode].h].every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid oriented sizes')}if(v.installationDirectionIds){const ids=v.installationDirectionIds;if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!installationIds.has(id))||!ids.includes(v.defaultInstallationDirection))throw Error('Invalid installation choices');for(const id of ids){const asset=v.installationAssets?.[id];if(typeof asset!=='string'||assets&&!assets[asset])throw Error('Missing installation asset')}for(const [id,props]of Object.entries(v.installationProperties||{})){if(!ids.includes(id)||!props||typeof props!=='object'||props.realAspectRatio!=null&&(!Number.isFinite(props.realAspectRatio)||props.realAspectRatio<=0))throw Error('Invalid installation properties');if(props.partNumber!=null&&!/^[-A-Za-z0-9]{1,100}$/.test(props.partNumber))throw Error('Invalid installation part number');if(props.defaultValues?.gangIcons&&(!Array.isArray(props.defaultValues.gangIcons)||props.defaultValues.gangIcons.length!==e.gangCount||props.defaultValues.gangIcons.some(id=>!catalog.icons.some(i=>i.id===id))))throw Error('Invalid installation default icons');if(props.fixedArtworkAssetId&&(typeof props.fixedArtworkAssetId!=='string'||assets&&!assets[props.fixedArtworkAssetId]))throw Error('Invalid installation fixed artwork');if(props.iconLayout){const l=props.iconLayout;if(![l.width,l.height,l.iconSize].every(n=>Number.isFinite(n)&&n>0)||l.centers?.length!==e.gangCount||!l.centers.every(p=>p.length===2&&p.every(Number.isFinite)))throw Error('Invalid installation layout')}if(props.displaySizes)for(const mode of ['code','iconic','real'])if(!props.displaySizes[mode]||![props.displaySizes[mode].w,props.displaySizes[mode].h].every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid installation sizes')}}for(const [id,asset]of Object.entries(v.orientationAssets||{}))if(!v.orientationIds?.includes(id)||typeof asset!=='string'||assets&&!assets[asset])throw Error('Invalid orientation asset')}}return true;
 }
 validateCatalog(global.EquipmentCatalogBuiltin,global.SvgLibraryBuiltin?.assets);
 // Generic catalog relations: availability belongs to each product, never to image filenames.
 function definitionFor(d){
  if(!d||typeof d!=='object')return;
  const catalog=global.EquipmentCatalogBuiltin,entries=catalog.entries;
  const exact=entries.find(t=>t.catalogId===d.catalogId&&t.kind===d.kind&&(d.gangCount==null||t.gangCount===d.gangCount));if(exact)return exact;
  const candidates=entries.filter(t=>t.kind===d.kind&&t.gangCount===d.gangCount),only=items=>items.length===1?items[0]:undefined;
  // Retain established count edits, but never choose the first of several families.
  const legacyFallback=()=>only(candidates.filter(t=>!t.requiresCatalogIdentity));
  if(d.catalogId)return legacyFallback();
  const compatible=entries.filter(t=>t.kind===d.kind&&(d.gangCount==null||t.gangCount===d.gangCount));if(!compatible.length)return;
  const palette=typeof d.paletteVariantId==='string'?d.paletteVariantId.split('/'):[];
  if(palette.length===3){
   const entry=compatible.find(t=>t.catalogId===palette[0]),variant=entry?.variants.find(v=>v.modelId===palette[1]);
   if(variant&&[...(variant.orientationIds||[entry.orientation]),...(variant.installationDirectionIds||[])].includes(palette[2]))return entry;
  }
  const codes=new Set([d.code,d.partNumber].filter(v=>typeof v==='string'&&/^[-A-Za-z0-9]{1,100}$/.test(v)));
  const assetFields=p=>[p?.realAssetId,p?.assetId,p?.svgAssetId,p?.svgType,p?.fixedArtworkAssetId,p?.iconicAssetId];
  const assets=new Set(assetFields(d).filter(v=>typeof v==='string'&&v));
  const matches=compatible.filter(entry=>{
   const records=[entry,...entry.variants.flatMap(v=>[v,...Object.values(v.orientationProperties||{}),...Object.values(v.installationProperties||{})])];
   const artwork=records.flatMap(assetFields).concat(entry.legacyAssetIds||[],entry.variants.flatMap(v=>[...Object.values(v.orientationAssets||{}),...Object.values(v.installationAssets||{})]));
   if(assets.size&&artwork.some(id=>assets.has(id)))return true;
   if(!codes.size||entry.partNumberPending)return false;
   if(codes.has(entry.code)||codes.has(entry.partNumber))return true;
   const type=catalog.equipmentTypes.find(t=>t.id===entry.typeId);if(!type)return false;
   // Resolve codes from explicit entries so this lookup cannot recurse through a missing identity.
   return entry.variants.some(v=>(v.orientationIds||[entry.orientation]).some(orientation=>(v.installationDirectionIds||[null]).some(installationDirection=>codes.has(variantFor({...entry,[type.modelField]:v.modelId,orientation,installationDirection})?.code))));
  });
  // Conflicting known artwork/codes remain unresolved; the saved object is never rewritten here.
  return matches.length?only(matches):legacyFallback();
 }
 function typeFor(d){const entry=definitionFor(d);return global.EquipmentCatalogBuiltin.equipmentTypes.find(t=>t.id===entry?.typeId)}
 function familyFor(d){const entry=definitionFor(d),type=typeFor(d);return type?.subtypes?.find(s=>s.id===entry?.subtypeId)||null}
 // A technical board owns its ports and control count. A face never selects another board.
 function boardFor(d){return definitionFor(d)?.board||null}
 function faceStylesFor(d){
  const board=boardFor(d);if(!board)return [];
  const catalog=global.EquipmentCatalogBuiltin,mount=catalog.faceMounts.find(m=>m.id===board.faceMount);
  const ids=mount?.faceStyleIds||[variantFor(d)?.faceStyleId];
  return ids.map(id=>catalog.faceStyles.find(face=>face.id===id)).filter(Boolean);
 }
 function faceStyleFor(d){
  const board=boardFor(d);if(!board||d.boardId!==board.id)return null;
  const choices=faceStylesFor(d);
  return choices.find(face=>face.id===d.faceStyleId)||choices.find(face=>face.id===initialFaceStyle(d))||null;
 }
 function initialFaceStyle(d){
  const board=boardFor(d);if(!board)return null;
  const preset=variantFor(d)?.faceStyleId;
  const mount=global.EquipmentCatalogBuiltin.faceMounts.find(m=>m.id===board.faceMount);
  return !mount||mount.faceStyleIds.includes(preset)?preset:mount.defaultFaceStyleId;
 }
 function newProductModels(d){
  const board=boardFor(d);
  return board?{boardId:board.id,faceStyleId:initialFaceStyle(d)}:{};
 }
 function toolboxSectionFor(d){return definitionFor(d)?.toolboxSection||variantFor(d)?.toolboxSection||typeFor(d)?.toolboxSection||null}
 function toolboxBoardFor(d){
  return ['lighting-switch','request-switch','thermostat'].includes(d.kind)?boardFor(d):null;
 }
 function toolboxDefaultFace(d){
  const board=toolboxBoardFor(d);
  return global.EquipmentCatalogBuiltin.faceMounts.find(m=>m.id===board?.faceMount)?.defaultFaceStyleId||null;
 }
 function modelsFor(d){const entry=definitionFor(d);return (entry?.variants||[]).map(v=>global.EquipmentCatalogBuiltin.models.find(m=>m.id===v.modelId)).filter(Boolean)}
 function rotateInstallationLayout(layout,rotation){if(!layout)return layout;const angle=((rotation%360)+360)%360;if(!angle)return layout;const point=([x,y])=>angle===90?[layout.height-y,x]:angle===180?[layout.width-x,layout.height-y]:[y,layout.width-x];return {...layout,width:angle===180?layout.width:layout.height,height:angle===180?layout.height:layout.width,centers:layout.centers.map(point),...(layout.labels?{labels:layout.labels.map(l=>{const [x,y]=point([l.x,l.y]);return {...l,x,y}})}:{})}}
 function variantFor(d,requested){
  const entry=definitionFor(d),type=typeFor(d);if(!entry||!type)return null;
  const modelId=requested||d[type.modelField]||type.defaultModelId,variant=entry.variants.find(v=>v.modelId===modelId)||entry.variants.find(v=>v.modelId===type.defaultModelId)||entry.variants[0],model=global.EquipmentCatalogBuiltin.models.find(m=>m.id===variant.modelId);
  const allowed=variant.orientationIds||[],orientation=allowed.includes(d.orientation)?d.orientation:allowed[0]||null,oriented=variant.orientationProperties?.[orientation]||{},direction=global.EquipmentCatalogBuiltin.orientations?.find(o=>o.id===orientation);
  const mounts=variant.installationDirectionIds||[],requestedMount=d.installationDirection??(mounts.includes(d.orientation)?d.orientation:null),installationDirection=mounts.includes(requestedMount)?requestedMount:variant.defaultInstallationDirection||mounts[0]||null,mount=global.EquipmentCatalogBuiltin.installationDirections?.find(x=>x.id===installationDirection),mounted=variant.installationProperties?.[installationDirection]||{},quarter=mount?.rotation%180===90;
  const baseLayout=oriented.iconLayout||variant.iconLayout||entry.iconLayout,baseSizes=oriented.displaySizes||variant.displaySizes||entry.displaySizes,baseRatio=oriented.realAspectRatio||variant.realAspectRatio;
  return {modelId:model.id,modelName:model.name,faceStyleId:variant.faceStyleId,paletteTitle:mounted.paletteTitle||variant.paletteTitle,directPalette:mounted.directPalette===true,orientation,installationDirection,installationRotation:mount?.rotation||0,code:entry.omitPartNumber?'':entry.partNumberPending?'کد تأیید نشده':mounted.partNumber||variant.partNumber||entry.partNumber||(entry.code+'-'+(allowed.length>1?direction.codeSuffix+'-':'')+model.codeSuffix),realAssetCropped:variant.realAssetCropped??entry.realAssetCropped,assetId:variant.installationAssets?.[installationDirection]||variant.orientationAssets?.[orientation]||variant.realAssetId,iconicAssetId:variant.iconicAssetId||entry.iconicAssetId,fixedArtworkAssetId:mounted.fixedArtworkAssetId||variant.fixedArtworkAssetId||entry.fixedArtworkAssetId,defaultValues:{...(variant.defaultValues||{}),...(mounted.defaultValues||{})},toolboxSection:mounted.toolboxSection||variant.toolboxSection,dynamicRoomNumber:variant.dynamicRoomNumber===true,paletteOrder:variant.paletteOrder??entry.paletteOrder,realAspectRatio:mounted.realAspectRatio||(quarter&&baseRatio?1/baseRatio:baseRatio),iconLayout:mounted.iconLayout||rotateInstallationLayout(baseLayout,mount?.rotation||0),displaySizes:mounted.displaySizes||(quarter&&baseSizes?Object.fromEntries(Object.entries(baseSizes).map(([key,size])=>[key,key==='code'?size:{w:size.h,h:size.w}])):baseSizes),fields:{...(type.defaults||{}),...(entry.fields||{}),...(variant.fields||{})}}
 }
 function installationDirectionsFor(d){const entry=definitionFor(d),resolved=variantFor(d);if(!entry||!resolved)return [];const variant=entry.variants.find(v=>v.modelId===resolved.modelId);return (variant.installationDirectionIds||[]).map(id=>global.EquipmentCatalogBuiltin.installationDirections.find(m=>m.id===id))}
 function normalizeInstallation(d){const resolved=variantFor(d);if(!resolved?.installationDirection)return false;let changed=false;for(const [key,value]of Object.entries({installationDirection:resolved.installationDirection,orientation:resolved.orientation,...(d.paletteVariantId?{paletteVariantId:(d.catalogId||definitionFor(d)?.catalogId)+'/'+resolved.modelId+'/'+resolved.orientation}:{})})){if(d[key]!==value){d[key]=value;changed=true}}return changed}

 function orientationsFor(d,requestedModel){const entry=definitionFor(d),resolved=variantFor(d,requestedModel);if(!entry||!resolved)return [];return (entry.variants.find(v=>v.modelId===resolved.modelId).orientationIds||[]).map(id=>global.EquipmentCatalogBuiltin.orientations.find(o=>o.id===id))}
 // A deliberate installation change may replace only an untouched stock icon list.
 // Never silently migrate saved/customized icons on load.
 function installationIconPatch(d,requestedDirection){
  const entry=definitionFor(d),old=variantFor(d),next=variantFor({...d,installationDirection:requestedDirection});
  if(!entry||!old||!next||old.installationDirection===next.installationDirection||!Array.isArray(d.gangIcons))return {};
  const before=old.defaultValues.gangIcons||entry.gangIcons||[],after=next.defaultValues.gangIcons||entry.gangIcons||[];
  if(before.length!==after.length||d.gangIcons.length!==before.length||!before.every((id,i)=>id===d.gangIcons[i])||before.every((id,i)=>id===after[i]))return {};
  return {gangIcons:after.slice()};
 }
 function searchablePartNumbers(d){
  const resolved=variantFor(d);if(!resolved)return [];
  return [...new Set([resolved.code,...installationDirectionsFor(d).map(m=>variantFor({...d,installationDirection:m.id})?.code)].filter(Boolean))];
 }
 // A unique full alternate mounting code selects a copy of the stock template.
 function catalogForPartNumber(d,query){
  if(!d)return d;const q=String(query||'').trim().toLowerCase();if(!q)return d;const current=variantFor(d);
  if(!current||String(current.code).toLowerCase()===q)return d;
  const matches=installationDirectionsFor(d).map(m=>variantFor({...d,installationDirection:m.id})).filter(v=>v&&String(v.code).toLowerCase()===q);
  if(matches.length!==1)return d;const next=matches[0],mode=d.displayMode||'iconic',size={...(next.displaySizes?.[mode]||{w:d.w,h:d.h})};
  if(mode==='real'&&next.realAspectRatio)size.h=size.w/next.realAspectRatio;else if(mode==='iconic'&&next.iconLayout)size.h=size.w*next.iconLayout.height/next.iconLayout.width;
  return {...d,...installationIconPatch(d,next.installationDirection),...size,name:next.paletteTitle||d.name,paletteName:next.paletteTitle||d.paletteName,installationDirection:next.installationDirection,code:next.code,realAssetId:next.assetId};
 }
 // Expose only explicitly requested mounting codes as additional palette cards; never duplicate stock records.
 function paletteChoices(d){if(!d)return [];const current=variantFor(d);if(!current)return [d];const extra=installationDirectionsFor(d).map(m=>variantFor({...d,installationDirection:m.id})).filter(v=>v?.directPalette&&v.code!==current.code).map(v=>catalogForPartNumber(d,v.code)).filter(v=>v!==d);return [d,...extra]}
 global.RoomEquipment={release,validPortDefaults,paletteChoices,validateCatalog,definitionFor,typeFor,familyFor,boardFor,faceStylesFor,faceStyleFor,newProductModels,toolboxSectionFor,toolboxBoardFor,toolboxDefaultFace,modelsFor,orientationsFor,installationDirectionsFor,normalizeInstallation,rotateInstallationLayout,variantFor,installationIconPatch,searchablePartNumbers,catalogForPartNumber,isCurrentCustom,defaults,appendMissingDefaults,cleanCatalog,cleanDocument,migrateStorage,isArchitecture};
})(globalThis);
