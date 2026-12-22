/* One writer per origin; preserve pre-migration bytes before changing legacy data. */
(function(global){
 'use strict';
 const archiveKey='rd_preserved_migration_v325';
 async function acquireWriter(locks){
  if(!locks?.request)return {ok:false,reason:'unsupported'};
  return new Promise(resolve=>{
   try{
    locks.request('room-designer-storage-writer',{mode:'exclusive',ifAvailable:true},lock=>{
     if(!lock){resolve({ok:false,reason:'busy'});return}
     return new Promise(release=>resolve({ok:true,release}));
    }).catch(()=>resolve({ok:false,reason:'unavailable'}));
   }catch(_){resolve({ok:false,reason:'unavailable'})}
  });
 }
 function isMigrationArchiveKey(key){return key===archiveKey||typeof key==='string'&&key.startsWith(archiveKey+':')}
 function migrationArchiveEntries(storage){
  const entries=[];
  for(let i=0;i<storage.length;i++){const key=storage.key(i);if(isMigrationArchiveKey(key))entries.push({key,raw:storage.getItem(key)})}
  return entries.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0)
 }
 function validatedArchive(raw){
  const saved=JSON.parse(raw);
  if(!saved||saved.format!==1||!saved.values||typeof saved.values!=='object'||Array.isArray(saved.values)||!Object.keys(saved.values).length||Object.entries(saved.values).some(([key,value])=>!key.startsWith('rd_')||isMigrationArchiveKey(key)||(value!==null&&typeof value!=='string')))throw Error('بسته حفاظت مهاجرت نامعتبر است');
  return saved
 }
 function sameValues(a,b){
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&a[k]===b[k])
 }
 function preserveMigration(storage,equipmentRelease,connectionVersion,force=false){
  if(!force&&storage.getItem('rd_equipment_release')===equipmentRelease&&storage.getItem('rd_connection_model')===connectionVersion)return false;
  // Never include earlier archives in a new archive or overwrite original bytes.
  const existing=migrationArchiveEntries(storage).map(entry=>({...entry,saved:validatedArchive(entry.raw)}));
  const values={};
  for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith('rd_')&&!isMigrationArchiveKey(key))values[key]=storage.getItem(key)}
  if(!Object.keys(values).length||existing.some(entry=>sameValues(entry.saved.values,values)))return false;
  let key=archiveKey;
  if(storage.getItem(key)!==null){let index=1;do{key=archiveKey+':'+index++}while(storage.getItem(key)!==null)}
  const raw=JSON.stringify({format:1,createdAt:new Date().toISOString(),target:{equipmentRelease,connectionVersion},values});
  if(storage.setItem(key,raw)===false||storage.getItem(key)!==raw)throw Error('فضای کافی برای حفاظت داده‌های پیش از مهاجرت وجود ندارد');
  return true;
 }
 // V406: canonical committed workspace checkpoint and recoverable restore projection.
 const workspaceKeys=Object.freeze(['rd_active_user','rd_catalog','rd_connection_model','rd_equipment_release','rd_last','rd_profiles','rd_save_generation','rd_shortcuts','rd_svg_drafts','rd_toolbox_order_v133','rd_types','rd_users','rd_workspace_dock_v1']);
 const workspaceMarker='rd_workspace_restore_pending_v406',workspaceCommitKey='workspace-commit-v1',workspaceIntentKey='workspace-restore-intent-v1',workspaceReceiptKey='workspace-restore-receipt-v1';
 const workspaceCharLimit=12000000,workspaceIntentLimit=48000000;
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 function workspaceChecksum(raw){let h=2166136261;for(let i=0;i<raw.length;i++)h=Math.imul(h^raw.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,'0')}
 function orderedWorkspaceValues(values){
  if(!object(values)||Object.keys(values).length!==workspaceKeys.length||workspaceKeys.some(k=>!Object.prototype.hasOwnProperty.call(values,k)||values[k]!==null&&typeof values[k]!=='string'))throw Error('ساختار کلیدهای فضای کاری معتبر نیست');
  const ordered=Object.fromEntries(workspaceKeys.map(k=>[k,values[k]]));
  if(Object.values(ordered).reduce((n,v)=>n+(v?.length||0),0)>workspaceCharLimit)throw Error('حجم فضای کاری از سقف حفاظت نسخه بیشتر است');
  return ordered
 }
 function workspaceLegacyPending(storage){
  return ['rd_pending_import','rd_pending_revision','rd_recovery_hold_v469'].some(k=>storage.getItem(k)!==null)
 }
 function assertWorkspaceMarker(storage,expected){
  if(storage.getItem(workspaceMarker)!==expected||workspaceLegacyPending(storage))throw Error('نشانگر یا Journal بازیابی تغییر کرد')
 }
 function captureWorkspace(storage){
  if(workspaceLegacyPending(storage)||storage.getItem(workspaceMarker)!==null)throw Error('ابتدا بازیابی معلق را تعیین تکلیف کنید');
  return orderedWorkspaceValues(Object.fromEntries(workspaceKeys.map(k=>[k,storage.getItem(k)])))
 }
 function makeWorkspaceRecord(values,id,createdAt=new Date().toISOString()){
  if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(id)||typeof createdAt!=='string'||createdAt.length>64)throw Error('شناسه پشتیبان معتبر نیست');
  const normalized=orderedWorkspaceValues(values),raw=JSON.stringify(normalized);
  return {format:'roomdesigner-workspace/v1',id,createdAt,values:normalized,length:raw.length,checksum:workspaceChecksum(raw)}
 }
 function validateWorkspaceRecord(record){
  if(!object(record)||record.format!=='roomdesigner-workspace/v1')throw Error('فرمت پشتیبان فضای کاری معتبر نیست');
  const checked=makeWorkspaceRecord(record.values,record.id,record.createdAt);
  if(record.length!==checked.length||record.checksum!==checked.checksum)throw Error('طول یا checksum پشتیبان معتبر نیست');
  return checked
 }
 function workspaceEqual(a,b){return !!a&&!!b&&workspaceKeys.every(k=>Object.prototype.hasOwnProperty.call(a,k)&&Object.prototype.hasOwnProperty.call(b,k)&&a[k]===b[k])}
 function exactJson(a,b){try{return serializeRawRecoveryRecord(a)===serializeRawRecoveryRecord(b)}catch(_){return false}}
 // A normal open may create the schema, but must not write recovery payloads.
 function openRecoveryDb(idb){
  if(!idb)return Promise.resolve(null);
  return new Promise(resolve=>{
   let settled=false;
   const finish=db=>{if(settled){db?.close();return}settled=true;resolve(db)};
   try{
    const req=idb.open('room-designer-recovery',1);
    req.onupgradeneeded=()=>{try{if(settled){req.transaction.abort();return}if(!req.result.objectStoreNames.contains('backups'))req.result.createObjectStore('backups')}catch(_){try{req.transaction.abort()}catch(_){}finish(null)}};
    req.onblocked=()=>finish(null);req.onerror=()=>finish(null);
    req.onsuccess=()=>{const db=req.result;if(!db.objectStoreNames.contains('backups')){db.close();finish(null);return}finish(db)}
   }catch(_){finish(null)}
  })
 }
 function ensureLegacyMirrorArchive(db,storage){
  if(!storage)return Promise.reject(Error('LocalStorage در دسترس نیست'));
  return workspaceTransaction(db,'readwrite',[workspaceIntentKey,'preserved-before-v325','last','last-meta'],(d,store)=>{
   if(storage.getItem('rd_recovery_hold_v469')!==null||storage.getItem(workspaceMarker)!==null||d[workspaceIntentKey]!==null)throw Error('مرجع بازیابی پیش از ثبت آرشیو قدیمی تغییر کرده است');
   if(d['preserved-before-v325']===null)store.add({mirror:d.last,mirrorMeta:d['last-meta']},'preserved-before-v325');
   return true
  })
 }
 // All read/compare/write callbacks run inside the same IDB transaction.
 function workspaceTransaction(db,mode,keys,action){
  if(!db)return Promise.reject(Error('IndexedDB در دسترس نیست'));
  return new Promise((resolve,reject)=>{
   let tx,result,failed;
   try{
    tx=db.transaction('backups',mode);const store=tx.objectStore('backups'),data={};
    tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(failed||tx.error||Error('تراکنش بازیابی لغو شد'));tx.onerror=()=>{};
    const abort=error=>{failed=error;try{tx.abort()}catch(_){reject(error)}};
    if(!keys.length){try{result=action(data,store,abort)}catch(error){abort(error)}return}
    let remaining=keys.length;
    for(const key of keys){
     const req=store.get(key);
     req.onsuccess=()=>{data[key]=req.result??null;if(--remaining===0){try{result=action(data,store,abort)}catch(error){abort(error)}}};
    }
   }catch(error){try{tx?.abort()}catch(_){}reject(error)}
  })
 }
 function readWorkspaceControl(db){
  return workspaceTransaction(db,'readonly',[workspaceIntentKey,workspaceReceiptKey],d=>({intent:d[workspaceIntentKey],receipt:d[workspaceReceiptKey]}))
 }
 function readWorkspaceAuthority(db){
  return workspaceTransaction(db,'readonly',[workspaceCommitKey,workspaceIntentKey,workspaceReceiptKey,'last','last-meta'],d=>({checkpoint:d[workspaceCommitKey],intent:d[workspaceIntentKey],receipt:d[workspaceReceiptKey],mirror:d.last,mirrorMeta:d['last-meta']}))
 }
 function writeWorkspaceCheckpoint(db,record,expected){
  const next=validateWorkspaceRecord(record);
  return workspaceTransaction(db,'readwrite',[workspaceCommitKey,workspaceIntentKey,workspaceReceiptKey,'last','last-meta'],(d,store)=>{
   if(d[workspaceIntentKey]!==null||!exactJson(d[workspaceReceiptKey],expected.receipt)||!exactJson(d[workspaceCommitKey],expected.checkpoint)||!exactJson(d.last,expected.mirror)||!exactJson(d['last-meta'],expected.mirrorMeta)||next.values.rd_last!==d.last)throw Error('نسخه آینه یا مرجع فضای کاری تغییر کرده است');
   const old=d[workspaceCommitKey];
   if(old!==null){const valid=validateWorkspaceRecord(old);if(workspaceEqual(valid.values,next.values))return valid;store.add(valid,'workspace-checkpoint-history-v406:'+next.id)}
   store.put(next,workspaceCommitKey);return next
  })
 }
 // A new restore must leave room for both permitted directions. Preflight
 // known evidence before writing prepare:ID; repeat with the actual IDB
 // snapshot in the staging transaction. This is a text budget, not quota.
 function makeNewWorkspaceIntent(before,target,authority,id){
  if(!authority||!['checkpoint','mirror','mirrorMeta','receipt'].every(k=>Object.hasOwn(authority,k))||authority.receipt?.id===id)throw Error('مرجع پیشین یا شناسه بازیابی نامعتبر است');
  serializeRawRecoveryRecord(authority.receipt);
  const intent={format:1,id,direction:'restore',before,target,priorCheckpoint:authority.checkpoint,priorMirror:authority.mirror,priorMirrorMeta:authority.mirrorMeta};
  const rollbackGrowth='rollback'.length-'restore'.length;
  if(serializeRawRecoveryRecord(intent).length+rollbackGrowth>workspaceIntentLimit)throw Error('حجم عملیات بازیابی و امکان برگشت بیش از بودجه امن است؛ از فایل‌های مستقل استفاده کنید');
  return intent
 }
 function stageWorkspaceRestore(db,beforeRecord,targetRecord,expected,id,storage=null){
  const before=validateWorkspaceRecord(beforeRecord),target=validateWorkspaceRecord(targetRecord);
  if(target.values.rd_last===null||typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(id))return Promise.reject(Error('هدف بازیابی یا شناسه نامعتبر است'));
  return workspaceTransaction(db,'readwrite',[workspaceCommitKey,workspaceIntentKey,workspaceReceiptKey,'last','last-meta','workspace-restore-history-v406:'+id],(d,store)=>{
   if(d[workspaceIntentKey]!==null||!exactJson(d[workspaceReceiptKey],expected.receipt)||d[workspaceReceiptKey]?.id===id||d['workspace-restore-history-v406:'+id]!==null||!exactJson(d[workspaceCommitKey],expected.checkpoint)||!exactJson(d.last,expected.mirror)||!exactJson(d['last-meta'],expected.mirrorMeta))throw Error('وضعیت IndexedDB یا شناسه بازیابی هنگام آماده‌سازی تغییر کرد');
   if(storage){assertWorkspaceMarker(storage,workspacePrepareMarker(id));if(!workspaceKeys.every(k=>storage.getItem(k)===before.values[k]))throw Error('داده محلی هنگام ثبت Journal تغییر کرد')}
   const intent=makeNewWorkspaceIntent(before,target,{checkpoint:d[workspaceCommitKey],mirror:d.last,mirrorMeta:d['last-meta'],receipt:d[workspaceReceiptKey]},id);
   store.add(intent,workspaceIntentKey);return intent
  })
 }
 // The pre-stage marker closes the V406 gap between durable IDB intent and the first local projection.
 function workspacePrepareMarker(id){return 'prepare:'+id}
 function isWorkspacePrepareMarker(marker){return typeof marker==='string'&&/^prepare:[a-zA-Z0-9_-]{1,128}$/.test(marker)}
 async function beginWorkspaceRestore(db,storage,beforeRecord,targetRecord,expected,id){
  const before=validateWorkspaceRecord(beforeRecord),target=validateWorkspaceRecord(targetRecord);
  if(!db||!storage||target.values.rd_last===null||typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw Error('آماده‌سازی بازیابی ممکن نیست');
  if(!workspaceEqual(captureWorkspace(storage),before.values))throw Error('داده محلی قبل از آماده‌سازی تغییر کرد');
  makeNewWorkspaceIntent(before,target,expected,id);
  const marker=workspacePrepareMarker(id);
  if(storage.setItem(workspaceMarker,marker)===false||storage.getItem(workspaceMarker)!==marker)throw Error('نشانگر اولیه بازیابی ثبت نشد');
  // On any uncertain failure retain the marker; startup will inspect the durable IDB intent.
  return stageWorkspaceRestore(db,before,target,expected,id,storage)
 }
 function validateWorkspaceIntent(intent){
  if(!object(intent)||intent.format!==1||typeof intent.id!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(intent.id)||!['restore','rollback'].includes(intent.direction))throw Error('Journal فضای کاری معتبر نیست');
  validateWorkspaceRecord(intent.before);const target=validateWorkspaceRecord(intent.target);
  if(!['priorCheckpoint','priorMirror','priorMirrorMeta'].every(k=>Object.hasOwn(intent,k)))throw Error('مرجع پیشین Journal ناقص است');
  if(target.values.rd_last===null||serializeRawRecoveryRecord(intent).length>workspaceIntentLimit)throw Error('Journal فضای کاری خارج از محدوده است');
  return intent
 }
 function applyWorkspaceProjection(storage,intent){
  validateWorkspaceIntent(intent);
  if(workspaceLegacyPending(storage))throw Error('Journal قدیمی یا قفل بررسی با بازیابی فضای کاری تداخل دارد');
  const marker=storage.getItem(workspaceMarker);
  if(marker!==null&&marker!==intent.id&&marker!==workspacePrepareMarker(intent.id))throw Error('شناسه بازیابی محلی متفاوت است');
  const observed=Object.fromEntries(workspaceKeys.map(k=>[k,storage.getItem(k)]));
  for(const key of workspaceKeys){const value=observed[key];if(value!==intent.before.values[key]&&value!==intent.target.values[key])throw Error('داده خارج از عملیات بازیابی تغییر کرده: '+key)}
  if(marker!==intent.id&&(storage.setItem(workspaceMarker,intent.id)===false||storage.getItem(workspaceMarker)!==intent.id))throw Error('ثبت نشانگر بازیابی محلی ناموفق بود');
  assertWorkspaceMarker(storage,intent.id);
  const chosen=(intent.direction==='rollback'?intent.before:intent.target).values;
  // With the full durable before/target intent retained, apply removals and
  // non-growing replacements before growth. This minimizes logical text peak;
  // it cannot predict browser quota accounting or guarantee capacity.
  const textSize=(k,v)=>v===null?0:k.length+v.length;
  const delta=k=>textSize(k,chosen[k])-textSize(k,observed[k]);
  const order=[...workspaceKeys.filter(k=>delta(k)<0),...workspaceKeys.filter(k=>delta(k)===0),...workspaceKeys.filter(k=>delta(k)>0)];
  for(const key of order){
   assertWorkspaceMarker(storage,intent.id);
   const current=storage.getItem(key);
   if(current!==observed[key])throw Error('داده هنگام برنامه‌ریزی بازیابی تغییر کرده: '+key);
   if(current===chosen[key])continue;
   if((chosen[key]===null?storage.removeItem(key):storage.setItem(key,chosen[key]))===false||storage.getItem(key)!==chosen[key])throw Error('ذخیره بازیابی ناموفق بود: '+key)
  }
  assertWorkspaceMarker(storage,intent.id);
  if(!workspaceKeys.every(k=>storage.getItem(k)===chosen[k]))throw Error('تطبیق نهایی فضای کاری ناموفق بود');
  return chosen
 }
 // Read-only quota escalation plan: prove pending authority and report only
 // logical managed-key growth. Never infer writable capacity from these values.
 async function inspectPendingWorkspaceCapacity(db,storage){
  const authority=await readWorkspaceAuthority(db);
  const review=captureWorkspaceRollbackReview(storage,authority),intent=authority.intent;
  const chosen=(intent.direction==='rollback'?intent.before:intent.target).values;
  const size=(k,v)=>v===null?0:k.length+v.length;
  let shrink=0,growth=0,unchanged=0;
  for(const key of workspaceKeys){
   const delta=size(key,chosen[key])-size(key,review.values[key]);
   if(delta<0)shrink-=delta;else if(delta>0)growth+=delta;
   if(review.values[key]===chosen[key])unchanged++
  }
  if(!await compareRecoveryHoldAuthority(db,authority))throw Error('مرجع بازیابی هنگام بررسی ظرفیت تغییر کرد');
  const current=captureWorkspaceRollbackReview(storage,authority);
  if(current.marker!==review.marker||!workspaceKeys.every(k=>current.values[k]===review.values[k]))throw Error('داده محلی هنگام بررسی ظرفیت تغییر کرد');
  return {id:intent.id,direction:intent.direction,marker:review.marker,shrinkChars:shrink,growthChars:growth,netChars:growth-shrink,unchangedKeys:unchanged,managedKeys:workspaceKeys.length}
 }
 function finishWorkspaceRestore(db,intent,storage,marker,receipt){
  validateWorkspaceIntent(intent);
  const historyKey='workspace-restore-history-v406:'+intent.id;
  let phase='authority-check';
  return workspaceTransaction(db,'readwrite',[workspaceCommitKey,workspaceIntentKey,workspaceReceiptKey,historyKey,'last','last-meta'],(d,store,abort)=>{
   // The existing authority must still exactly match the durable intent.
   if(!exactJson(d[workspaceIntentKey],intent)||!exactJson(d[workspaceReceiptKey],receipt)||d[workspaceReceiptKey]?.id===intent.id||d[historyKey]!==null||!exactJson(d[workspaceCommitKey],intent.priorCheckpoint)||!exactJson(d.last,intent.priorMirror)||!exactJson(d['last-meta'],intent.priorMirrorMeta))throw Error('Journal یا آینه هم‌زمان تغییر کرده؛ عملیات متوقف شد');
   assertWorkspaceMarker(storage,marker);
   if(!workspaceKeys.every(k=>{const v=storage.getItem(k);return v===intent.before.values[k]||v===intent.target.values[k]}))throw Error('داده خارج از عملیات بازیابی تغییر کرده است');
   // Stage all final IDB requests first. A failed request must not begin a
   // new local projection. Transaction-level commit failure can still occur
   // after projection; the pending intent/marker then remain the recovery proof.
   phase='idb-final-requests';
   store.delete(workspaceIntentKey);
   store.add(intent,historyKey);
   if(intent.direction==='restore'){
    const raw=intent.target.values.rd_last;
    if(!exactJson(d[workspaceCommitKey],intent.target))store.put(intent.target,workspaceCommitKey);
    if(d.last!==raw)store.put(raw,'last');
    store.put({format:2,length:raw.length,checksum:workspaceChecksum(raw),savedAt:Date.now(),generation:null,receiptVersion:1,primaryObservation:'matched',workspaceRestoreId:intent.id},'last-meta')
   }
   // For rollback the prior checkpoint/mirror/meta have already been proven
   // equal. Never rewrite or delete those unchanged records just to roll back.
   const lastRequest=store.put({format:1,id:intent.id,direction:intent.direction,completedAt:new Date().toISOString()},workspaceReceiptKey);
   lastRequest.onsuccess=()=>{
    try{
     assertWorkspaceMarker(storage,marker);
     phase='local-projection';
     const chosen=applyWorkspaceProjection(storage,intent);
     assertWorkspaceMarker(storage,intent.id);
     if(!workspaceKeys.every(k=>storage.getItem(k)===chosen[k]))throw Error('داده محلی قبل از Commit نهایی تغییر کرد');
     phase='idb-final-commit'
    }catch(error){abort(error)}
   };
   return true
  }).catch(error=>{
   // Diagnostic only: do not retry, clear evidence or infer available quota.
   const quota=error?.name==='QuotaExceededError';
   const detail=String(error?.message||error);
   const failure=new Error(detail+' [workspace restore: '+phase+(quota?'; quota exceeded':'')+']',{cause:error});
   failure.name=error?.name||'Error';failure.workspaceRestorePhase=phase;failure.quotaExceeded=quota;
   throw failure
  })
 }
 function clearWorkspaceMarker(storage,expected){
  assertWorkspaceMarker(storage,expected);
  if(storage.removeItem(workspaceMarker)===false||storage.getItem(workspaceMarker)!==null||workspaceLegacyPending(storage))throw Error('پاک‌سازی نشانگر بازیابی ناموفق بود')
 }
 // A receipt ID alone cannot prove that the projected workspace remains the committed one.
 function verifyCompletedWorkspaceRestore(db,storage,marker,clear=false){
  const historyKey='workspace-restore-history-v406:'+marker;
  return workspaceTransaction(db,'readonly',[workspaceIntentKey,workspaceReceiptKey,historyKey,workspaceCommitKey,'last','last-meta'],d=>{
   const receipt=d[workspaceReceiptKey],intent=d[historyKey];
   if(d[workspaceIntentKey]!==null||!receipt||receipt.format!==1||receipt.id!==marker||!intent||intent.id!==marker||receipt.direction!==intent.direction)throw Error('رسید و آرشیو نهایی بازیابی قابل تطبیق نیست');
   validateWorkspaceIntent(intent);
   const chosen=(intent.direction==='rollback'?intent.before:intent.target).values;
   if(storage.getItem(workspaceMarker)!==marker||workspaceLegacyPending(storage)||!workspaceKeys.every(k=>storage.getItem(k)===chosen[k]))throw Error('داده محلی پس از Commit بازیابی تغییر کرده است');
   if(intent.direction==='rollback'){
    if(!exactJson(d[workspaceCommitKey],intent.priorCheckpoint)||!exactJson(d.last,intent.priorMirror)||!exactJson(d['last-meta'],intent.priorMirrorMeta))throw Error('مرجع قبلی بازیابی قابل تطبیق نیست')
   }else{
    const meta=d['last-meta'],raw=intent.target.values.rd_last;
    if(!exactJson(d[workspaceCommitKey],intent.target)||d.last!==raw||meta?.workspaceRestoreId!==marker||meta.format!==2||meta.length!==raw.length||meta.checksum!==workspaceChecksum(raw))throw Error('مرجع نهایی بازیابی قابل تطبیق نیست')
   }
   if(clear)clearWorkspaceMarker(storage,marker);
   return chosen
  })
 }
 async function resumeWorkspaceRestore(db,storage){
  const marker=storage?storage.getItem(workspaceMarker):null;
  if(!db)throw Error('مرجع IndexedDB برای اثبات وضعیت بازیابی فضای کاری در دسترس نیست');
  if(!storage)throw Error('LocalStorage برای اثبات وضعیت بازیابی فضای کاری در دسترس نیست');
  if(storage.getItem('rd_recovery_hold_v469')!==null)throw Error('قفل مستقل بررسی بازیابی فعال است');
  const {intent,receipt}=await readWorkspaceControl(db);
  if(storage&&(storage.getItem(workspaceMarker)!==marker||storage.getItem('rd_recovery_hold_v469')!==null))throw Error('نشانگر یا قفل بازیابی هنگام خواندن IndexedDB تغییر کرد');
  if(intent===null){
   if(marker!==null){
    if(isWorkspacePrepareMarker(marker)){
     // Only an uncommitted prepare marker can be cleared without a final receipt.
     // The projection always replaces prepare:ID with ID before changing managed keys.
     await workspaceTransaction(db,'readonly',[workspaceIntentKey,workspaceReceiptKey,'workspace-restore-history-v406:'+marker.slice(8)],d=>{
      if(d[workspaceIntentKey]!==null||!exactJson(d[workspaceReceiptKey],receipt)||d[workspaceReceiptKey]?.id===marker.slice(8)||d['workspace-restore-history-v406:'+marker.slice(8)]!==null||workspaceLegacyPending(storage))throw Error('وضعیت آماده‌سازی بازیابی نامشخص است');
      clearWorkspaceMarker(storage,marker);return true
     })
    }else{
     await verifyCompletedWorkspaceRestore(db,storage,marker,true)
    }
   }
   return false
  }
  if(!storage)throw Error('LocalStorage برای تکمیل بازیابی در دسترس نیست');
  validateWorkspaceIntent(intent);
  await finishWorkspaceRestore(db,intent,storage,marker,receipt);
  await verifyCompletedWorkspaceRestore(db,storage,intent.id,true);
  return true
 }
 // Review only the pending transaction and directly observed managed values;
 // all existing archives remain untouched. Re-open the exact external file
 // before changing the requested direction of an interrupted operation.
 function captureWorkspaceRollbackReview(storage,authority){
  if(!storage||!authority||!authority.intent)throw Error('Journal یا مرجع بازیابی معلق موجود نیست');
  const intent=validateWorkspaceIntent(authority.intent);
  if(!Object.hasOwn(authority,'receipt')||authority.receipt?.id===intent.id||!exactJson(authority.checkpoint,intent.priorCheckpoint)||!exactJson(authority.mirror,intent.priorMirror)||!exactJson(authority.mirrorMeta,intent.priorMirrorMeta))throw Error('مرجع پیشین بازیابی تغییر کرده است');
  if(workspaceLegacyPending(storage))throw Error('Journal یا قفل بررسی مستقل فعال است');
  const marker=storage.getItem(workspaceMarker);
  if(marker!==null&&marker!==intent.id&&marker!==workspacePrepareMarker(intent.id))throw Error('نشانگر محلی با Journal یکسان نیست');
  const values=Object.fromEntries(workspaceKeys.map(k=>[k,storage.getItem(k)]));
  if(!workspaceKeys.every(k=>values[k]===intent.before.values[k]||values[k]===intent.target.values[k]))throw Error('داده مستقل خارج از Journal وجود دارد');
  assertWorkspaceMarker(storage,marker);
  if(!workspaceKeys.every(k=>storage.getItem(k)===values[k]))throw Error('داده محلی حین ثبت شواهد تغییر کرد');
  return {format:'roomdesigner-workspace-rollback-review/v1',marker,values,authority}
 }
 // v2 external evidence is losslessly reconstructible: the current prior
 // authority equals the full intent's prior fields; each observed local
 // value is exactly one of its before/target values. Avoid duplicating
 // these potentially large strings. No digest-only proof or archive write.
 function makeWorkspaceRollbackReviewBundle(review){
  const hasFields=(v,keys)=>object(v)&&Reflect.ownKeys(v).length===keys.length&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  if(!hasFields(review,['format','marker','values','authority'])||review.format!=='roomdesigner-workspace-rollback-review/v1'||!hasFields(review.authority,['checkpoint','intent','receipt','mirror','mirrorMeta'])||!hasFields(review.values,workspaceKeys))throw Error('شواهد برگشت کامل نیست');
  const authority=review.authority,intent=validateWorkspaceIntent(authority.intent);
  if(authority.receipt?.id===intent.id||!exactJson(authority.checkpoint,intent.priorCheckpoint)||!exactJson(authority.mirror,intent.priorMirror)||!exactJson(authority.mirrorMeta,intent.priorMirrorMeta))throw Error('مرجع پیشین شواهد برگشت یکسان نیست');
  const marker=review.marker;
  if(marker!==null&&marker!==intent.id&&marker!==workspacePrepareMarker(intent.id))throw Error('نشانگر شواهد برگشت نامعتبر است');
  const localValueSources=Object.fromEntries(workspaceKeys.map(key=>{
   const value=review.values[key];
   if(value===intent.before.values[key])return [key,'before'];
   if(value===intent.target.values[key])return [key,'target'];
   throw Error('داده محلی خارج از شواهد برگشت است: '+key)
  }));
  const raw=serializeRawRecoveryRecord({format:'roomdesigner-workspace-rollback-review/v2',marker,intent,receipt:authority.receipt,localValueSources});
  if(raw.length>64000000)throw Error('حجم بررسی برگشت از سقف امن بیشتر است؛ رکوردها را جداگانه صادر کنید');
  return raw
 }
 function requestWorkspaceRollback(db,storage,review,reopenedRaw){
  let expected;
  try{
   if(typeof reopenedRaw!=='string'||reopenedRaw!==makeWorkspaceRollbackReviewBundle(review))throw Error('فایل بازخوانی‌شده با شواهد برگشت یکسان نیست');
   expected=validateWorkspaceIntent(review.authority.intent)
  }catch(error){return Promise.reject(error)}
  const historyKey='workspace-restore-history-v406:'+expected.id;
  return workspaceTransaction(db,'readwrite',[workspaceCommitKey,workspaceIntentKey,workspaceReceiptKey,historyKey,'last','last-meta'],(d,store)=>{
   if(d[historyKey]!==null)throw Error('آرشیو همین عملیات از پیش وجود دارد');
   const current={checkpoint:d[workspaceCommitKey],intent:d[workspaceIntentKey],receipt:d[workspaceReceiptKey],mirror:d.last,mirrorMeta:d['last-meta']};
   if(makeWorkspaceRollbackReviewBundle(captureWorkspaceRollbackReview(storage,current))!==reopenedRaw)throw Error('مرجع یا داده محلی پس از خروجی تغییر کرده است');
   if(expected.direction==='rollback')return expected;
   // A legacy intent may fit restore but not the one-character-longer
   // rollback direction. Never replace a valid intent with an invalid one.
   const next={...expected,direction:'rollback'};validateWorkspaceIntent(next);store.put(next,workspaceIntentKey);return next
  })
 }
 function workspaceHistoryKey(key){return typeof key==='string'&&/^workspace-(checkpoint|restore)-history-v406:[a-zA-Z0-9_-]{1,128}$/.test(key)}
 function readWorkspaceHistory(db,limit=32000000,keysOnly=false){
  if(!db)return Promise.reject(Error('IndexedDB در دسترس نیست'));
  return new Promise((resolve,reject)=>{
   let tx;
   try{
    tx=db.transaction('backups','readonly');const entries=[],store=tx.objectStore('backups'),req=store.openKeyCursor();let total=0;
    tx.oncomplete=()=>resolve(entries);tx.onabort=()=>reject(tx.error||Error('خواندن آرشیو ناموفق بود'));tx.onerror=()=>{};
    req.onsuccess=()=>{try{
     const cursor=req.result;if(!cursor)return;
     if(workspaceHistoryKey(cursor.key)){
      if(entries.length>=10000)throw Error('تعداد آرشیوها بیش از سقف امن است');
      if(keysOnly)entries.push(cursor.key);
      else{
       const key=cursor.key,read=store.get(key);
       read.onsuccess=()=>{try{const entry={key,value:read.result};total+=JSON.stringify(entry).length;if(total>limit)throw Error('حجم مجموع آرشیوها بیش از سقف امن است؛ هر مورد را جداگانه صادر کنید');entries.push(entry);cursor.continue()}catch(error){try{tx.abort()}catch(_){}reject(error)}};
       return
      }
     }
     cursor.continue()
    }catch(error){try{tx.abort()}catch(_){}reject(error)}};
   }catch(error){try{tx?.abort()}catch(_){}reject(error)}
  })
 }
 function readWorkspaceHistoryEntry(db,key){
  if(!workspaceHistoryKey(key))return Promise.reject(Error('شناسه آرشیو نامعتبر است'));
  return workspaceTransaction(db,'readonly',[key],d=>d[key])
 }
 function removeExportedWorkspaceHistory(db,key,expected,guard){
  if(!workspaceHistoryKey(key)||expected==null||typeof guard!=='function'||!guard())return Promise.reject(Error('آرشیو قابل پاک‌سازی نیست'));
  return workspaceTransaction(db,'readwrite',[key,workspaceIntentKey,workspaceReceiptKey],(d,store)=>{
   if(!guard()||d[workspaceIntentKey]!==null||d[key]===null||!exactJson(d[key],expected))throw Error('بازیابی معلق است یا آرشیو تغییر کرده است');
   // Keep the last receipt's proof while it may still be needed for crash recovery.
   if(d[workspaceReceiptKey]&&key==='workspace-restore-history-v406:'+d[workspaceReceiptKey].id)throw Error('آرشیو آخرین رسید بازیابی محافظت شده است');
   store.delete(key);return true
  })
 }
 // A durable review hold is never projected or silently cleared.
 function captureRecoveryHoldValues(storage){
  if(!storage)throw Error('LocalStorage در دسترس نیست');
  const list=()=>{
   const keys=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(typeof key==='string'&&key.startsWith('rd_'))keys.push(key)}
   keys.sort();if(new Set(keys).size!==keys.length)throw Error('فهرست داده محلی تغییر کرد');return keys
  };
  const keys=list(),values=Object.fromEntries(keys.map(k=>[k,storage.getItem(k)]));
  const current=list();
  if(current.length!==keys.length||keys.some((k,i)=>k!==current[i]||typeof values[k]!=='string'||storage.getItem(k)!==values[k])||storage.getItem('rd_recovery_hold_v469')!==(values.rd_recovery_hold_v469??null))throw Error('داده محلی حین ثبت شواهد تغییر کرد');
  return values
 }
 // Compare one cloned authority record at a time in a single readonly transaction.
 // No asynchronous file reads inside the transaction; exact comparison is synchronous.
 function compareRecoveryHoldAuthority(db,expected){
  if(!db)return Promise.reject(Error('IndexedDB در دسترس نیست'));
  return new Promise((resolve,reject)=>{
   let tx,failed,match=true;
   try{
    tx=db.transaction('backups','readonly');const store=tx.objectStore('backups');
    const entries=[['checkpoint',workspaceCommitKey],['intent',workspaceIntentKey],['receipt',workspaceReceiptKey],['mirror','last'],['mirrorMeta','last-meta']];
    let index=0;
    tx.oncomplete=()=>resolve(match&&index===entries.length);tx.onabort=()=>reject(failed||tx.error||Error('تراکنش بررسی لغو شد'));tx.onerror=()=>{};
    const next=()=>{
     if(index===entries.length||!match)return;
     const [name,key]=entries[index++],req=store.get(key);
     req.onsuccess=()=>{
      try{
       const a=recoveryJsonSegments(expected[name]),b=recoveryJsonSegments(req.result??null);
       // Token boundaries are deterministic for the same JSON data.
       try{for(;;){const x=a.next(),y=b.next();if(x.done!==y.done||x.value!==y.value){match=false;break}if(x.done)break}}
       finally{a.return();b.return()}
       next()
      }catch(error){failed=error;tx.abort()}
     }
    };next()
   }catch(error){try{tx?.abort()}catch(_){}reject(error)}
  })
 }
 function makeRecoveryHoldReviewBundle(values,authority){
  if(typeof values?.rd_recovery_hold_v469!=='string'||!authority||!Object.hasOwn(authority,'intent'))throw Error('قفل یا مرجع بازیابی قابل بررسی نیست');
  const raw=serializeRawRecoveryRecord({format:'roomdesigner-recovery-hold-review/v2',values,authority});
  if(raw.length>64000000)throw Error('حجم بررسی بیش از سقف امن است؛ داده‌ها را جداگانه صادر کنید');
  return raw
 }
 function canArchiveCommittedRevisionHold(values,authority){
  if(authority?.intent!==null||values[workspaceMarker]!=null||values.rd_pending_import!=null)return false;
  const raw=values.rd_pending_revision,local=values.rd_last,profiles=values.rd_profiles;
  if(typeof raw!=='string'||typeof local!=='string'||typeof profiles!=='string'||authority.mirror!==local)return false;
  const meta=authority.mirrorMeta,checksum=workspaceChecksum(local);
  if(meta?.length!==local.length||meta.checksum!==checksum)return false;
  try{
   const marker=JSON.parse(values.rd_recovery_hold_v469),journal=JSON.parse(raw);
   if(marker?.format!==1||marker.reason!=='revision-retirement-uncertain'||marker.evidence!==null||journal?.format!==2)return false;
   const twoKeys=rows=>Array.isArray(rows)&&rows.length===2&&rows.every(row=>Array.isArray(row)&&row.length===2)&&new Set(rows.map(row=>row[0])).size===2&&rows.some(row=>row[0]==='rd_last')&&rows.some(row=>row[0]==='rd_profiles');
   if(!twoKeys(journal.expected)||!twoKeys(journal.previous)||!journal.previous.every(([,value])=>value===null||typeof value==='string'))return false;
   const expected=new Map(journal.expected);
   if(expected.get('rd_last')!==checksum||expected.get('rd_profiles')!==workspaceChecksum(profiles))return false;
   const drawing=JSON.parse(local),registry=JSON.parse(profiles);
   return typeof drawing?.id==='string'&&Number.isSafeInteger(drawing.revision)&&drawing.revision>0&&Array.isArray(drawing.revisions)&&drawing.revisions.filter(row=>row?.number===drawing.revision).length===1&&registry&&Object.hasOwn(registry,drawing.id)&&exactJson(registry[drawing.id],drawing);
  }catch(_){return false}
 }
 // Preserve the committed journal without making a second LocalStorage copy.
 async function archiveCommittedRevision(db,journal,payload,stillOwned,retire){
  const key='revision-commit:'+journal.length+':'+workspaceChecksum(journal);
  const archive={format:1,journal};
  const keys=[workspaceIntentKey,'last','last-meta',key];
  const verify=d=>{
   if(!stillOwned()||d[workspaceIntentKey]!==null||d.last!==payload||
      d['last-meta']?.length!==payload.length||d['last-meta'].checksum!==workspaceChecksum(payload)){
    throw Error('مرجع Revision پیش از ثبت آرشیو تغییر کرده است');
   }
  };
  await workspaceTransaction(db,'readwrite',keys,(d,store)=>{
   verify(d);
   if(d[key]===null)store.add(archive,key);
   else if(!exactJson(d[key],archive))throw Error('آرشیو موجود با Journal یکسان نیست');
  });
  return workspaceTransaction(db,'readonly',keys,d=>{
   verify(d);
   if(!exactJson(d[key],archive)||!retire())throw Error('بازخوانی آرشیو یا پاک‌سازی Journal تأیید نشد');
  })
 }
 async function archiveCommittedRevisionHoldAfterReview(db,storage,values,authority,reopenedRaw){
  if(!canArchiveCommittedRevisionHold(values,authority)||makeRecoveryHoldReviewBundle(values,authority)!==reopenedRaw)throw Error('ثبت کامل Revision یا بسته بازخوانی‌شده تأیید نشد');
  const raw=values.rd_pending_revision;
  const archiveKey='revision-retirement-v487:'+raw.length+':'+workspaceChecksum(raw);
  const archive={format:1,journal:raw,hold:values.rd_recovery_hold_v469};
  const keys=[workspaceCommitKey,workspaceIntentKey,workspaceReceiptKey,'last','last-meta',archiveKey];
  const verify=d=>{
   const current={checkpoint:d[workspaceCommitKey],intent:d[workspaceIntentKey],receipt:d[workspaceReceiptKey],mirror:d.last,mirrorMeta:d['last-meta']};
   if(makeRecoveryHoldReviewBundle(captureRecoveryHoldValues(storage),current)!==reopenedRaw)throw Error('شواهد بازیابی پس از خروجی تغییر کرده‌اند');
  };
  await workspaceTransaction(db,'readwrite',keys,(d,store)=>{
   verify(d);
   if(d[archiveKey]===null)store.add(archive,archiveKey);
   else if(!exactJson(d[archiveKey],archive))throw Error('آرشیو موجود با شواهد Revision یکسان نیست');
  });
  return workspaceTransaction(db,'readonly',keys,d=>{
   verify(d);
   if(!exactJson(d[archiveKey],archive))throw Error('بازخوانی آرشیو Revision تأیید نشد');
   if(storage.removeItem('rd_pending_revision')===false||storage.getItem('rd_pending_revision')!==null)throw Error('تعیین تکلیف پایدار Revision تأیید نشد');
   if(storage.removeItem('rd_recovery_hold_v469')===false||storage.getItem('rd_recovery_hold_v469')!==null)throw Error('رفع پایدار قفل تأیید نشد؛ آرشیو Revision محفوظ است');
   return true
  })
 }
 // Read-only multipart evidence. Each part binds its section, key and ordinal.
 // Unsupported structured-clone values still fail closed; this is not release authorization.
 // JSON.stringify on bounded string slices preserves native escaping.
 // Never split a valid surrogate pair at a slice boundary.
 function* recoveryStringJsonSegments(value){
  yield '"';
  for(let start=0;start<value.length;){
   let end=Math.min(start+65536,value.length);
   if(end<value.length&&value.charCodeAt(end-1)>=0xd800&&value.charCodeAt(end-1)<=0xdbff&&value.charCodeAt(end)>=0xdc00&&value.charCodeAt(end)<=0xdfff)end--;
   yield JSON.stringify(value.slice(start,end)).slice(1,-1);start=end
  }
  yield '"'
 }
 // Stream only inert JSON data. Reject accessors, custom serialization and cycles.
 function* recoveryJsonSegments(root){
  const ancestors=new Set(),stack=[];let value=root;
  for(;;){
   if(typeof value==='string')yield* recoveryStringJsonSegments(value);
   else if(value===null||typeof value==='boolean'||typeof value==='number')yield serializeRawRecoveryRecord(value);
   else{
    if(typeof value!=='object'||ancestors.has(value)||'toJSON' in value)throw Error('نوع داده خام با JSON بدون اتلاف قابل خروجی نیست');
    const array=Array.isArray(value),keys=Object.keys(value);
    if(Reflect.ownKeys(value).length!==keys.length+(array?1:0))throw Error('ویژگی غیرقابل نمایش در JSON');
    if(array){
     if(keys.length!==value.length||keys.some((k,i)=>k!==String(i)))throw Error('آرایه غیرقابل نمایش بدون اتلاف در JSON')
    }else{
     const proto=Object.getPrototypeOf(value);
     if(Object.prototype.toString.call(value)!=='[object Object]'||(proto!==null&&Object.getPrototypeOf(proto)!==null))throw Error('شیء غیرقابل نمایش بدون اتلاف در JSON')
    }
    ancestors.add(value);stack.push({value,array,keys,index:0});yield array?'[':'{'
   }
   let next=false;
   while(stack.length){
    const frame=stack[stack.length-1];
    if(frame.index===frame.keys.length){yield frame.array?']':'}';ancestors.delete(frame.value);stack.pop();continue}
    const index=frame.index++,key=frame.keys[index],descriptor=Object.getOwnPropertyDescriptor(frame.value,key);
    if(!descriptor||!Object.hasOwn(descriptor,'value'))throw Error('ویژگی پویا در شواهد بازیابی مجاز نیست');
    if(index)yield ',';
    if(!frame.array){yield* recoveryStringJsonSegments(key);yield ':'}
    value=descriptor.value;next=true;break
   }
   if(!next)return
  }
 }
 function* recoveryJsonParts(value,size){
  let pending='';
  for(const segment of recoveryJsonSegments(value)){
   let offset=0;
   while(offset<segment.length){
    const take=Math.min(size-pending.length,segment.length-offset);
    pending+=segment.slice(offset,offset+take);offset+=take;
    if(pending.length===size){yield pending;pending=''}
   }
  }
  if(pending.length)yield pending
 }
 function* iterateRecoveryHoldReviewParts(values,authority){
  if(typeof values?.rd_recovery_hold_v469!=='string'||!authority||!Object.hasOwn(authority,'intent'))throw Error('قفل یا مرجع بازیابی قابل بررسی نیست');
  for(const [section,record] of [['local',values],['authority',authority]]){
   for(const key of Object.keys(record).sort()){
    const value=record[key],size=1000000;
    let length=0;for(const segment of recoveryJsonSegments(value))length+=segment.length;
    const count=Math.ceil(length/size);let index=0;
    for(const data of recoveryJsonParts(value,size))yield serializeRawRecoveryRecord({format:'roomdesigner-recovery-hold-part/v1',section,key,index:index++,count,data})
   }
  }
 }
 // Compatibility API for small callers; large UI paths use the iterator.
 function makeRecoveryHoldReviewParts(values,authority){return Array.from(iterateRecoveryHoldReviewParts(values,authority))}
 function verifyRecoveryHoldReviewParts(values,authority,reopenedParts){
  if(!Array.isArray(reopenedParts))return false;
  let i=0;for(const part of iterateRecoveryHoldReviewParts(values,authority)){if(reopenedParts[i++]!==part)return false}
  return i===reopenedParts.length
 }
 async function verifyRecoveryHoldReviewPartReader(values,authority,count,readPart){
  if(!Number.isSafeInteger(count)||count<1||typeof readPart!=='function')return false;
  let i=0;for(const part of iterateRecoveryHoldReviewParts(values,authority)){if(i>=count||await readPart(i++)!==part)return false}
  return i===count
 }
 function releaseRecoveryHoldAfterReview(db,storage,expected,authority,reopenedRaw){
  const key='rd_recovery_hold_v469';
  try{if(typeof reopenedRaw!=='string'||reopenedRaw!==makeRecoveryHoldReviewBundle(expected,authority))throw Error('فایل بازخوانی‌شده با شواهد بررسی یکسان نیست')}catch(error){return Promise.reject(error)}
  return workspaceTransaction(db,'readonly',[workspaceCommitKey,workspaceIntentKey,workspaceReceiptKey,'last','last-meta'],d=>{
   const current={checkpoint:d[workspaceCommitKey],intent:d[workspaceIntentKey],receipt:d[workspaceReceiptKey],mirror:d.last,mirrorMeta:d['last-meta']};
   if(makeRecoveryHoldReviewBundle(captureRecoveryHoldValues(storage),current)!==reopenedRaw)throw Error('شواهد بازیابی پس از خروجی تغییر کرده‌اند');
   if(storage.removeItem(key)===false||storage.getItem(key)!==null)throw Error('رفع پایدار قفل تأیید نشد');
   return true
  })
 }
 // V411: independent read-only recovery access, including before editor initialization.
 function openExistingRecoveryDb(idb){
  if(!idb)return Promise.resolve(null);
  return new Promise(resolve=>{
   let settled=false;
   const finish=db=>{if(settled){db?.close();return}settled=true;resolve(db)};
   try{
    const req=idb.open('room-designer-recovery');
    // An absent database must not be created just to export raw recovery data.
    req.onupgradeneeded=()=>{try{req.transaction.abort()}catch(_){}finish(null)};
    req.onerror=()=>finish(null);req.onblocked=()=>finish(null);
    req.onsuccess=()=>{const db=req.result;if(!db.objectStoreNames.contains('backups')){db.close();finish(null);return}finish(db)};
   }catch(_){finish(null)}
  })
 }
 async function listRawRecoveryRecords(storage,db){
  const records=[];let localReadFailed=!storage,indexedReadFailed=!db;
  if(storage)try{
   for(let i=0;i<storage.length;i++){const key=storage.key(i);if(typeof key==='string'&&key.startsWith('rd_'))records.push({store:'local',key})}
  }catch(_){localReadFailed=true}
  if(db)try{
   const keys=await new Promise((resolve,reject)=>{
    try{
     const tx=db.transaction('backups','readonly'),out=[],req=tx.objectStore('backups').openKeyCursor();
     tx.oncomplete=()=>resolve(out);tx.onabort=()=>reject(tx.error||Error('خواندن فهرست ناموفق بود'));tx.onerror=()=>{};
     req.onsuccess=()=>{try{const cursor=req.result;if(!cursor)return;if(typeof cursor.key==='string')out.push(cursor.key);cursor.continue()}catch(error){try{tx.abort()}catch(_){}reject(error)}};
    }catch(error){reject(error)}
   });
   for(const key of keys)records.push({store:'mirror',key})
  }catch(_){indexedReadFailed=true}
  records.sort((a,b)=>a.store===b.store?(a.key<b.key?-1:a.key>b.key?1:0):a.store<b.store?-1:1);
  return {records,localReadFailed,indexedReadFailed}
 }
 function readRawRecoveryRecord(storage,db,descriptor){
  if(!descriptor||typeof descriptor.key!=='string'||!descriptor.key)return Promise.reject(Error('شناسه داده بازیابی نامعتبر است'));
  const {store,key}=descriptor;
  if(store==='local'&&key.startsWith('rd_')){
   try{if(!storage)throw Error('LocalStorage در دسترس نیست');const value=storage.getItem(key);if(value===null)throw Error('رکورد دیگر موجود نیست');return Promise.resolve({store,key,value})}catch(error){return Promise.reject(error)}
  }
  if(store!=='mirror'||!db)return Promise.reject(Error('منبع داده در دسترس نیست'));
  return new Promise((resolve,reject)=>{
   try{
    const tx=db.transaction('backups','readonly'),req=tx.objectStore('backups').get(key);let value;
    req.onsuccess=()=>{value=req.result};
    tx.oncomplete=()=>value===undefined?reject(Error('رکورد دیگر موجود نیست')):resolve({store,key,value});
    tx.onabort=()=>reject(tx.error||Error('خواندن داده خام ناموفق بود'));tx.onerror=()=>{};
   }catch(error){reject(error)}
  })
 }
 // Capacity is observational. Do not write, prune or estimate success from quota.
 async function inspectRecoveryCapacity(storage,db,estimate=null){
  const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;
  let localTextBytes=null,localRecordCount=null,indexedRecordCount=null;
  if(storage)try{
   let count=0,total=0;const limit=10000;
   if(storage.length>limit)throw Error('record limit');
   for(let i=0;i<storage.length;i++){const key=storage.key(i);if(typeof key!=='string')throw Error('key unavailable');if(!key.startsWith('rd_'))continue;const value=storage.getItem(key);if(typeof value!=='string')throw Error('record unavailable');count++;total+=(key.length+value.length)*2}
   localTextBytes=total;localRecordCount=count
  }catch(_){}
  if(db)try{
   indexedRecordCount=await new Promise((resolve,reject)=>{
    try{const tx=db.transaction('backups','readonly'),req=tx.objectStore('backups').count();let count=null;
     req.onsuccess=()=>{count=req.result};tx.oncomplete=()=>resolve(count);tx.onabort=()=>reject(tx.error||Error('count failed'));tx.onerror=()=>{}
    }catch(error){reject(error)}
   })
  }catch(_){}
  return {quotaBytes:finite(estimate?.quota),usageBytes:finite(estimate?.usage),localTextBytes,localRecordCount,indexedRecordCount}
 }
 // Refuse lossy JSON conversion of unexpected structured-clone values.
 function serializeRawRecoveryRecord(record){
  return JSON.stringify(record,function(key,value){
   const original=this[key],kind=typeof original;
   if(original===null||kind==='string'||kind==='boolean'||kind==='number'&&Number.isFinite(original)&&!Object.is(original,-0))return value;
   if(kind==='object'&&value===original){
    const keys=Object.keys(original);
    if(Reflect.ownKeys(original).length!==keys.length+(Array.isArray(original)?1:0))throw Error('ویژگی غیرقابل نمایش در JSON');
    if(Array.isArray(original)){if(keys.length!==original.length||keys.some((k,i)=>k!==String(i)))throw Error('آرایه غیرقابل نمایش بدون اتلاف در JSON');return value}
    if(Object.prototype.toString.call(original)==='[object Object]')return value
   }
   throw Error('نوع داده خام با JSON بدون اتلاف قابل خروجی نیست')
  })
 }
 // The caller must validate both drawing schemas and bind the mirror metadata first.
 // Compare canonical full records with exactly one known UI preference normalized.
 function sameCanonicalDrawingExceptActiveLayer(localRaw,mirrorRaw){
  if(typeof localRaw!=='string'||typeof mirrorRaw!=='string'||localRaw===mirrorRaw)return false;
  try{
   const a=JSON.parse(localRaw),b=JSON.parse(mirrorRaw);
   const sound=(d,raw)=>object(d)&&JSON.stringify(d)===raw&&
     Object.hasOwn(d,'activeLayer')&&typeof d.activeLayer==='string'&&d.activeLayer!==''&&
     Array.isArray(d.layers)&&d.layers.filter(layer=>object(layer)&&layer.id===d.activeLayer).length===1;
   if(!sound(a,localRaw)||!sound(b,mirrorRaw)||a.activeLayer===b.activeLayer)return false;
   a.activeLayer=b.activeLayer;
   return JSON.stringify(a)===mirrorRaw;
  }catch(_){return false}
 }
 global.RoomStorageSafety=Object.freeze({sameCanonicalDrawingExceptActiveLayer,openRecoveryDb,ensureLegacyMirrorArchive,inspectRecoveryCapacity,inspectPendingWorkspaceCapacity,iterateRecoveryHoldReviewParts,verifyRecoveryHoldReviewPartReader,makeRecoveryHoldReviewParts,verifyRecoveryHoldReviewParts,makeRecoveryHoldReviewBundle,captureRecoveryHoldValues,compareRecoveryHoldAuthority,releaseRecoveryHoldAfterReview,serializeRawRecoveryRecord,openExistingRecoveryDb,listRawRecoveryRecords,readRawRecoveryRecord,acquireWriter,preserveMigration,migrationArchiveEntries,archiveKey,workspaceKeys,workspaceMarker,workspaceCharLimit,workspaceChecksum,captureWorkspace,makeWorkspaceRecord,validateWorkspaceRecord,workspaceEqual,readWorkspaceControl,readWorkspaceAuthority,writeWorkspaceCheckpoint,stageWorkspaceRestore,beginWorkspaceRestore,applyWorkspaceProjection,resumeWorkspaceRestore,captureWorkspaceRollbackReview,makeWorkspaceRollbackReviewBundle,requestWorkspaceRollback,readWorkspaceHistory,readWorkspaceHistoryEntry,removeExportedWorkspaceHistory,archiveCommittedRevision,canArchiveCommittedRevisionHold,archiveCommittedRevisionHoldAfterReview});
})(globalThis);
