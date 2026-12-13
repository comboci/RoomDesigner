'use strict';
// RD-A02 V402-R source regression contracts; current guards exercise durable evidence.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {html,extractFunction}=require('./source-harness.cjs');
test('startup waits for conflict protection and absent-local recovery before first drawing render',()=>{
 assert.match(html,/if\(!recoveryIncomplete&&!await protectCrossStoreStartup\(\)\)return;render\(\)/);
 const gate=extractFunction('protectCrossStoreStartup');
 assert.match(gate,/crossStoreWriteBlocked=true/);
 assert.match(gate,/await offerDivergentSnapshotBackup\(localRaw,stored,meta,gate\)/);
 assert.ok(gate.indexOf('await offerDivergentSnapshotBackup')<gate.indexOf('crossStoreWriteBlocked=false'));
 assert.match(gate,/return false/);
});
test('blocked storage cannot schedule a save or write the current mirror',async()=>{
 for(const name of ['saveAuto','scheduleSave','saveLocal','applyRoomImport','commitPdfPageRecords','captureMirrorWritePermit'])assert.match(extractFunction(name),/safeStorage\.crossStoreWriteBlocked/,name);
 const vm=require('node:vm');
 const start=html.indexOf('let rdLastBlocked=false');
 const end=html.indexOf('function readLocalJSON(',start);
 assert.ok(start>=0&&end>start,'storage scope must exist');
 const values=new Map([['rd_last','old bytes'],['rd_profiles','old profiles']]),writes=[];
 const context=vm.createContext({window:{localStorage:{
  getItem:key=>values.get(key)??null,
  setItem:(key,value)=>{writes.push(['set',key]);values.set(key,value)},
  removeItem:(key)=>{writes.push(['remove',key]);values.delete(key)}
 }}});
 vm.runInContext(['recoveryJournalObserved','recoveryJournalPending'].map(extractFunction).join('\n')+'\n'+html.slice(start,end),context);
 const mirror=vm.runInNewContext(extractFunction('mirrorOperation')+';mirrorOperation',{
  mirrorDb:Promise.resolve({transaction(){assert.fail('write without current permission must not even open a transaction')}})
 });
 assert.equal(await mirror('readwrite','new'),'blocked');
 assert.equal(await mirror('readwrite','new','last',1,()=>false),'blocked');
 assert.equal(vm.runInContext("safeStorage.crossStoreWriteBlocked=true;safeStorage.setItem('rd_last','new')",context),false);
 assert.equal(vm.runInContext("safeStorage.setItem('rd_profiles','new')",context),false);
 assert.equal(vm.runInContext("safeStorage.removeItem('rd_last')",context),false);
 assert.equal(vm.runInContext("safeStorage.removeItem('rd_profiles')",context),false);
 assert.equal(vm.runInContext("safeStorage.getItem('rd_last')",context),'old bytes');
 assert.equal(values.get('rd_profiles'),'old profiles');
 assert.deepEqual(writes,[]);
 assert.equal(vm.runInContext("safeStorage.crossStoreWriteBlocked=false;safeStorage.setItem('rd_last','new')",context),true);
 assert.equal(values.get('rd_last'),'new');
});
test('conflict review only resolves after confirmed export and fresh recheck',()=>{
 const review=extractFunction('offerDivergentSnapshotBackup');
 assert.match(review,/outcome!==true&&outcome!=='requested'/);
 assert.match(review,/if\(!confirm\(/);
 assert.match(review,/if\(!unchanged\(after\)\|\|!verifiedLocal\(\)\|\|keys\.some/);
 assert.ok(review.indexOf('const after=await')<review.indexOf('notice.remove();resolve()'));
 assert.doesNotMatch(review,/safeStorage\.(?:setItem|removeItem)\(/);
});

test('read error and failed absent-local recovery do not silently enable fresh editor',()=>{
 const gate=extractFunction('protectCrossStoreStartup');
 assert.match(gate,/if\(!snapshot&&await mirrorDb\)throw Error/);
 assert.match(gate,/if\(!await recoverMirrorOnStartup\(snapshot,false\)\)/);
 assert.match(gate,/await offerDivergentSnapshotBackup\(null,stored,meta,gate,'fresh'\)/);
 assert.ok(gate.indexOf("await offerDivergentSnapshotBackup(null")<gate.indexOf('crossStoreWriteBlocked=false'));
 const review=extractFunction('offerDivergentSnapshotBackup');
 assert.match(review,/selectedForDisplay:selectionMode/);
});
test('migration archive export includes each raw retained snapshot',()=>{
 const code=extractFunction('offerMigrationArchive');
 assert.match(code,/RoomStorageSafety\.migrationArchiveEntries/);
 assert.match(code,/JSON\.stringify\(\{format:1,local,preservedMirror,archives,mirrorArchives,localArchivesReadFailed,mirrorArchivesReadFailed\}/);
 assert.doesNotMatch(code,/button\.remove\(/);
});

test('migration and journal preflight protects mirror bytes before startup mutations',()=>{
 const marker=html.indexOf("if(migrationRequired||pending)");
 assert.ok(marker>=0&&html.indexOf("await preserveMirrorForMigration(undefined,pending?",marker)<html.indexOf("RoomEquipment.migrateStorage(migrationStorage)",marker));
 assert.match(html,/else if\(startupHadProjectData&&typeof indexedDB!=='undefined'\)throw Error/);
 const connection=html.indexOf("if(migrationStorage&&migrationStorage.getItem('rd_connection_model')!==RoomConnections.version)");
 const preserve=html.indexOf('if(startupHadProjectData)RoomStorageSafety.preserveMigration',connection);
 const direct=html.indexOf('!importDurableValues(migrationValues)||recoveryJournalPending()',connection);
 const write=html.indexOf('RoomConnections.migrateStorage({',connection);
 assert.ok(connection>=0&&connection<preserve&&preserve<direct&&direct<write,'retain archive and verify durable state before migration');
 const recovery=extractFunction('recoverMirrorOnStartup');
 const archived=recovery.indexOf("await preserveMirrorForMigration(snapshot,'mirror-document-migration')");
 const connections=recovery.indexOf('RoomConnections.resetDocument(recovered,inheritCurrent)');
 const catalog=recovery.indexOf('RoomEquipment.cleanDocument(recovered,catalog)');
 assert.ok(archived>=0&&archived<connections&&archived<catalog,'preserve prior mirror before either migration');
 assert.match(extractFunction('protectCrossStoreStartup'),/await preserveMirrorForMigration\(snapshot,'unclassified-startup-mirror'\)/);
});
test('mirror-only migration archives can be exported and incomplete reads are disclosed',()=>{
 const code=extractFunction('offerMigrationArchive');
 assert.match(code,/hasMirror=await hasMirrorMigrationArchives\(\)/);
 assert.match(extractFunction('hasMirrorMigrationArchives'),/\.openKeyCursor\(\)/);
 assert.match(extractFunction('protectCrossStoreStartup'),/preserveMirrorForMigration\(snapshot,'orphan-mirror-metadata'\)/);
 assert.match(code,/mirrorArchivesReadFailed=mirrorArchives===null/);
 assert.match(code,/if\(\(localArchivesReadFailed\|\|mirrorArchivesReadFailed\)&&!confirm/);
 assert.match(extractFunction('preserveMirrorForMigration'),/store\.add\(/);
 assert.doesNotMatch(extractFunction('preserveMirrorForMigration'),/store\.put\(/);
});
