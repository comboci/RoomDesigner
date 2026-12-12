'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const slice=(a,b)=>{const start=html.indexOf(a),end=html.indexOf(b,start+a.length);assert.ok(start>=0&&end>start);return html.slice(start,end)};
const source=slice('function mirrorChecksum(','// V404-R:')+slice('function normalizeSvgReferences(','function equipmentSvgType(');
const A='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
const B='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="3"/></svg>';
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture({deny=false,inline=true,missing=false,pending=false,local={}}={}){
 const doc={id:'room',devices:[inline?{id:'d',svg:A,svgOriginal:B}:{id:'d',svgAssetId:'stock'}],cables:[],walls:[],revisions:[{number:1,snapshot:{devices:[{id:'old',svg:B,svgAssetId:'historical-stale'}],cables:[],walls:[]}}]};
 if(missing)doc.devices.push({id:'missing',svgAssetId:'not-installed'});
 const svgDrafts={assets:{...local},symbols:Object.keys(local).map(id=>({id,name:id,category:'custom'})),map:{}};
 if(pending)svgDrafts.referenceSavePending=true;
 const types={ethernet:{name:'Ethernet',color:'#123456'}},catalog=[{name:'Custom',ports:[],...(inline?{svg:A}:{svgAssetId:'stock'})}];
 const stock={stock:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0L10 10"/></svg>'},writes=[],storage=new Map([['rd_svg_drafts',JSON.stringify(svgDrafts)]]),notices=[];
 const ctx=vm.createContext({structuredClone,doc,types,catalog,svgDrafts,svgLibrary:{assets:stock},SvgLibraryBuiltin:{assets:stock},EquipmentCatalogBuiltin:{iconAliases:{}},svgArtwork:v=>typeof v==='string'&&v.startsWith('<svg ')&&!v.includes('<script')?v:null,SvgEngine:{parse:()=>({documentElement:{getAttribute:()=> '0 0 10 10'}})},libraryEntries:()=>svgDrafts.symbols,libraryAsset:id=>svgDrafts.assets[id]||stock[id],notify:m=>notices.push(m),safeStorage:{getItem:k=>storage.get(k)??null,setItem(k,v){writes.push(k);if(deny)return false;storage.set(k,v);return true}}});
 vm.runInContext(source,ctx);
 const before=()=>JSON.stringify({doc,types,catalog,svgDrafts,stored:storage.get('rd_svg_drafts')});
 return {ctx,before,writes,doc,catalog,svgDrafts};
}
test('export succeeds without storage writes when SVG persistence is unavailable',()=>{
 const h=fixture({deny:true}),before=h.before();const e=h.ctx.buildPortableRoomEnvelope();
 assert.equal(h.before(),before);assert.equal(h.writes.length,0);assert.equal(e.format,'roomdesigner-portable/v1');
 assert.equal(e.assets.svg.length,2);assert.equal(e.assets.svg.find(a=>a.id===e.doc.devices[0].svgAssetId).svg,A);assert.equal(e.assets.svg.find(a=>a.id===e.doc.devices[0].svgOriginalAssetId).svg,B);
});
test('successful export does not mutate live document, catalog, or draft registry',()=>{
 const h=fixture(),before=h.before(),e=h.ctx.buildPortableRoomEnvelope();assert.equal(h.before(),before);assert.equal(h.writes.length,0);assert.equal(e.doc.devices[0].svg,undefined);assert.equal(e.doc.devices[0].svgAssetId,e.catalog[0].svgAssetId);assert.equal(e.doc.revisions[0].snapshot.devices[0].svg,B);
 e.doc.devices[0].id='changed';e.types.ethernet.name='changed';assert.equal(h.before(),before);
});
test('missing asset fails closed without mutating original data or writing SVG registry',()=>{
 const h=fixture({missing:true}),before=h.before();assert.throws(()=>h.ctx.buildPortableRoomEnvelope(),/پیدا نشد/);assert.equal(h.before(),before);assert.equal(h.writes.length,0);
});
test('uncommitted draft registry does not force persistence during export',()=>{
 const h=fixture({deny:true,pending:true,inline:false}),before=h.before();const e=h.ctx.buildPortableRoomEnvelope();assert.equal(h.before(),before);assert.equal(h.writes.length,0);assert.equal(e.assets.svg[0].id,'stock');
});
test('portable package stages detached assets and preserves historical inline SVG in a clean destination',()=>{
 const h=fixture({deny:true}),e=copy(h.ctx.buildPortableRoomEnvelope());const dest=fixture({inline:false});const drafts=copy(dest.svgDrafts),before=dest.before();
 dest.ctx.stagePortableRoomSvg(e,e.doc,e.catalog,drafts,dest.ctx.roomSvgReferenceIds(e.doc,e.catalog));
 assert.equal(drafts.assets[e.doc.devices[0].svgAssetId],A);assert.equal(drafts.assets[e.doc.devices[0].svgOriginalAssetId],B);assert.equal(e.doc.revisions[0].snapshot.devices[0].svg,B);assert.equal(dest.before(),before);assert.equal(dest.writes.length,0);
});
test('destination asset ID collision remaps references without replacing destination artwork',()=>{
 const h=fixture({deny:true}),e=copy(h.ctx.buildPortableRoomEnvelope()),id=e.doc.devices[0].svgAssetId;const dest=fixture({inline:false,local:{[id]:B}}),drafts=copy(dest.svgDrafts),before=dest.before();
 dest.ctx.stagePortableRoomSvg(e,e.doc,e.catalog,drafts,dest.ctx.roomSvgReferenceIds(e.doc,e.catalog));
 assert.notEqual(e.doc.devices[0].svgAssetId,id);assert.equal(drafts.assets[id],B);assert.equal(drafts.assets[e.doc.devices[0].svgAssetId],A);assert.equal(e.doc.devices[0].svgAssetId,e.catalog[0].svgAssetId);assert.equal(dest.before(),before);
});
test('read-only export retains an already referenced stock asset',()=>{
 const h=fixture({deny:true,inline:false}),before=h.before(),e=h.ctx.buildPortableRoomEnvelope();assert.equal(e.assets.svg[0].id,'stock');assert.equal(h.before(),before);assert.equal(h.writes.length,0);
});
