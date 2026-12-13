'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(process.env.RD_SOURCE||path.join(__dirname,'..','index.html'),'utf8');
const range=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return src.slice(i,j)};
const checksumCode=range('function mirrorChecksum(','// V404-R:');
const checksum=new Function(checksumCode+';return mirrorChecksum')();
const validator=range('function recoveryJournalPending()','function nextRoomRevisionNumber(');
const startup=range('let recoveryIncomplete=false;',"const pendingImport=readLocalJSON('rd_pending_import'");
const json=JSON.stringify;
const row=n=>({number:n,at:'2026-12-12',snapshot:{devices:[{id:'d',svg:'<svg>R'+n+'</svg>'}],imageAssets:{picture:{data:'data:image/png;base64,AAAA'+n}}}});
const drawing=(id,rev)=>({id,name:'Saved '+id,date:'2026-12-12',devices:[],walls:[],cables:[],revision:rev,revisions:Array.from({length:rev},(_,i)=>row(i+1))});
function execute({old,current,committed,registry,oldRegistry,format=2,profileRaw,expectedLast}){
 const raw=json(current),profiles=profileRaw??json(registry),expectedProfiles=json(registry),previousProfiles=json(oldRegistry);
 const intent={format,previous:[['rd_last',json(old)],['rd_profiles',previousProfiles]],...(format===2?{expected:[['rd_last',expectedLast??checksum(json(committed))],['rd_profiles',checksum(expectedProfiles)]]}:{})};
 const data=new Map([['rd_last',raw],['rd_profiles',profiles],['rd_pending_revision',json(intent)]]),writes=[],notices=[];
 const run=new Function('data','writes','notices',[
  'let recoveryWritesBlocked=false,manualSaveFailed=false;const fallbackStore=new Map();',
  "const safeStorage={getItem:k=>data.get(k)??null,setItem(k,v){writes.push([k,v]);data.set(k,String(v));return true},removeItem(k){writes.push([k,null]);data.delete(k);return true}};",
  "const window={localStorage:safeStorage};const notify=m=>notices.push(m),readLocalJSON=(key,fallback,validate)=>{try{const v=JSON.parse(safeStorage.getItem(key));return validate(v)?v:fallback}catch(_){return fallback}};",
  "const validateRoomDocument=v=>{if(!v||typeof v.id!=='string'||!Array.isArray(v.devices)||!Array.isArray(v.cables))throw Error('invalid');return v};",
  checksumCode,validator,startup,'return {recoveryIncomplete,manualSaveFailed};'
 ].join('\n'));
 const state=run(data,writes,notices);return {data,writes,notices,state,raw,profiles,intent:json(intent)};
}
function ordinary(){const old=drawing('room',2),committed=drawing('room',3);return {old,committed,current:structuredClone(committed),registry:{room:committed},oldRegistry:{room:old}}}
function copy(){const old=drawing('room',3),committed=drawing('copy',1);return {old,committed,current:structuredClone(old),registry:{room:old,copy:committed},oldRegistry:{room:old}}}
function retain(r){assert.equal(r.data.get('rd_pending_revision'),r.intent);assert.equal(r.data.get('rd_last'),r.raw);assert.equal(r.data.get('rd_profiles'),r.profiles);assert.deepEqual(r.writes,[]);assert.equal(r.state.recoveryIncomplete,true)}
function clear(r){
 assert.equal(r.data.has('rd_pending_revision'),false);assert.equal(r.data.has('rd_recovery_hold_v469'),false);
 assert.equal(r.data.get('rd_last'),r.raw);assert.equal(r.data.get('rd_profiles'),r.profiles);
 assert.equal(r.writes.length,3,'stage recovery evidence before retiring the exact journal');
 const [stage,retire,release]=r.writes;
 assert.equal(stage[0],'rd_recovery_hold_v469');
 const hold=JSON.parse(stage[1]);assert.equal(hold.format,1);assert.equal(hold.reason,'journal-retirement');
 assert.equal(hold.key,'rd_pending_revision');assert.equal(hold.raw,r.intent);
 assert.deepEqual(retire,['rd_pending_revision',null]);assert.deepEqual(release,['rd_recovery_hold_v469',null]);
 assert.equal(r.state.recoveryIncomplete,false)
}
test('Save As interrupted after Profile write cannot use old project record as commit proof',()=>retain(execute(copy())));
test('unrelated saved project cannot prove pending ordinary Revision commit',()=>{const f=ordinary(),other=drawing('other',3);f.current=structuredClone(other);f.registry.other=other;f.oldRegistry.other=other;retain(execute(f))});
test('modified older historical SVG cannot be hidden behind unchanged latest revision',()=>{const f=ordinary();f.current.name='Later';f.current.revisions[0].snapshot.devices[0].svg='<svg>changed</svg>';retain(execute(f))});
test('modified older historical image cannot be hidden behind unchanged latest revision',()=>{const f=ordinary();f.current.name='Later';f.current.revisions[0].snapshot.imageAssets.picture.data='data:image/png;base64,BBBB';retain(execute(f))});
test('truncated historical ledger cannot prove continuation',()=>{const f=ordinary();f.current.name='Later';f.current.revisions.shift();retain(execute(f))});
test('same project but wrong expected payload checksum is not proof',()=>{const f=ordinary();f.current.name='Later';f.expectedLast='00000000';retain(execute(f))});
test('duplicate latest Revision does not prove continuation',()=>{const f=ordinary();f.current.name='Later';f.current.revisions.push(structuredClone(f.current.revisions.at(-1)));retain(execute(f))});
test('valid later ordinary edit preserves full ledger and retires matching journal',()=>{const f=ordinary();f.current.name='Later';f.current.devices.push({id:'later'});clear(execute(f))});
test('valid later Save As edit binds to new project and keeps old Profile',()=>{const f=copy();f.current=structuredClone(f.committed);f.current.name='Later copy';clear(execute(f))});
test('exact committed Revision checksums retain established startup path',()=>clear(execute(ordinary())));
test('legacy Revision journal remains non-destructive',()=>{const f=ordinary();f.format=1;retain(execute(f))});
test('unexpected Profile registry retains journal even with exact committed current',()=>{const f=ordinary();f.profileRaw=json({room:f.old});retain(execute(f))});
