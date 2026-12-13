'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function sources(root){
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const slice=(a,b)=>{const start=html.indexOf(a),end=html.indexOf(b,start+a.length);assert.ok(start>=0&&end>start);return html.slice(start,end)};
 return {engine:fs.readFileSync(path.join(root,'svg-engine.js'),'utf8'),code:slice('function mirrorChecksum(','// V404-R:')+slice('const safeStorage = {','\n\nrecoveryWritesBlocked=')+'\n'+slice('function normalizeSvgReferences(','function equipmentSvgType(')};
}
function browserScenario({code,mode,bundle,simulated=false}){
 // A separate DOM-only mode is useful on runners that cannot navigate to a storage origin.
 let storage;
 if(simulated){const data=new Map();storage={get length(){return data.size},getItem:k=>data.get(k)??null,setItem(k,v){const n=String(v);let total=k.length+n.length;for(const [key,value]of data)if(key!==k)total+=key.length+value.length;if(total>5*1024*1024)throw new DOMException('simulated capacity','QuotaExceededError');data.set(k,n)},removeItem:k=>data.delete(k)}}
 else storage=window.localStorage;
 const run=new Function('mode','bundle','window','localStorage',`
 const original='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/><title>'+ 'X'.repeat(100000)+'</title></svg>';
 const second='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="3"/></svg>';
 const doc={id:'RD451',devices:[{id:'d',svg:original,svgOriginal:second}],cables:[],walls:[],revisions:[{number:1,snapshot:{devices:[{id:'historic',svg:second}],cables:[],walls:[]}}]};
 const types={},catalog=[{name:'Custom',ports:[],svg:original}],svgDrafts={assets:{},symbols:[],map:{}};
 const svgLibrary={assets:{}},SvgLibraryBuiltin={assets:{}},EquipmentCatalogBuiltin={iconAliases:{}};
 const fallbackStore=new Map(),volatileStorageKeys=new Set(),invalidLocalData=new Set();let rdLastBlocked=false,recoveryWritesBlocked=false;
 const svgArtwork=raw=>SvgEngine.sanitize(raw),libraryEntries=()=>svgDrafts.symbols,libraryAsset=id=>svgDrafts.assets[id],notify=()=>{};
 `+code+`
 const check=(v,m)=>{if(!v)throw Error(m)};
 if(mode==='fresh'){
  check(localStorage.length===0,'destination origin not fresh');const incoming=JSON.parse(bundle),drafts=structuredClone(svgDrafts);
  stagePortableRoomSvg(incoming,incoming.doc,incoming.catalog,drafts,roomSvgReferenceIds(incoming.doc,incoming.catalog));
  check(drafts.assets[incoming.doc.devices[0].svgAssetId]===svgArtwork(original),'missing detached original art');
  check(drafts.assets[incoming.doc.devices[0].svgOriginalAssetId]===svgArtwork(second),'missing original asset');
  check(incoming.doc.revisions[0].snapshot.devices[0].svg===second,'historical inline SVG changed');
  check(localStorage.length===0,'preflight wrote destination storage');return {ok:true,assets:Object.keys(drafts.assets).length};
 }
 const before=JSON.stringify({doc,catalog,types,svgDrafts});localStorage.setItem('rd_svg_drafts',JSON.stringify(svgDrafts));const raw=localStorage.getItem('rd_svg_drafts');
 let quota=false;
 if(mode==='quota'){
  let n=0;for(const size of [1048576,65536,1024,16]){for(let i=0;i<100;i++){try{localStorage.setItem('fill-'+n++,'Z'.repeat(size))}catch(e){if(e.name!=='QuotaExceededError')throw e;quota=true;break}}}
  check(quota,'real quota was not reached');check(safeStorage.setItem('rd_svg_drafts',raw+'X'.repeat(100000))===false,'real SVG registry write did not fail');
 }else if(mode==='blocked'){
  safeStorage.crossStoreWriteBlocked=true;
  check(safeStorage.canMutate('rd_svg_drafts')===false,'storage guard was not active');
 }
 let writes=0;const actualSet=safeStorage.setItem.bind(safeStorage);safeStorage.setItem=(...args)=>{writes++;return actualSet(...args)};
 const envelope=buildPortableRoomEnvelope();
 check(writes===0,'export tried to write storage');check(before===JSON.stringify({doc,catalog,types,svgDrafts}),'export changed live state');check(localStorage.getItem('rd_svg_drafts')===raw,'export modified durable registry');
 check(envelope.assets.svg.length===2,'wrong portable asset count');check(envelope.doc.devices[0].svgAssetId===envelope.catalog[0].svgAssetId,'duplicate artwork reference');
 return {ok:true,quota,writes,bundle:JSON.stringify(envelope)};
 `);return run(mode,bundle,{localStorage:storage},storage);
}
module.exports={sources,browserScenario};
async function main(){
 const {chromium}=require('playwright'),src=sources(path.join(__dirname,'..')),browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});
 try{
  async function scenario(mode,bundle){const context=await browser.newContext();try{const page=await context.newPage();await page.route('https://roomdesigner.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Scoped NRD test</title>'}));await page.goto('https://roomdesigner.test/');await page.addScriptTag({content:src.engine});return await page.evaluate(browserScenario,{code:src.code,mode,bundle})}finally{await context.close()}}
  const quota=await scenario('quota');assert.equal(quota.ok,true);assert.equal(quota.quota,true);assert.equal(quota.writes,0);
  const blocked=await scenario('blocked');assert.equal(blocked.ok,true);assert.equal(blocked.writes,0);
  const fresh=await scenario('fresh',quota.bundle);assert.equal(fresh.ok,true);assert.equal(fresh.assets,2);
  console.log('V451 scoped Chromium: real quota, blocked storage, fresh-context SVG staging PASS');
 }finally{await browser.close()}
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
