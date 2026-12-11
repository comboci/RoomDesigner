'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.join(__dirname,'..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)),p=path.resolve(root,f);if(!p.startsWith(root+path.sep)){res.writeHead(404).end();return}
try{res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(f)?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.json')?'application/json':'application/octet-stream'}).end(fs.readFileSync(p))}catch{res.end()}});
const sizes=[100],trials=1;
function fixture(n){const devices=Array.from({length:n},(_,i)=>({id:'sd-'+i,kind:'custom',name:'Synthetic '+i,category:'equipment',equipmentRelease:'lighting-equipment-1',x:100+(i%40)*85,y:180+Math.floor(i/40)*85,w:40,h:32,ports:[],svgAssetId:'qa-bench-symbol'})),walls=Array.from({length:n},(_,i)=>({id:'sw-'+i,a:{x:80+(i%40)*85,y:130+Math.floor(i/40)*85},b:{x:100+(i%40)*85,y:130+Math.floor(i/40)*85},width:5}));
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path d="M1 1L12 21L39 4" fill="none" stroke="#1b4dd1"/></svg>';
 return {drafts:{symbols:[{id:'qa-bench-symbol',name:'Synthetic',category:'custom',viewBox:'0 0 40 40',version:1}],assets:{'qa-bench-symbol':svg},map:{}},data:{schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'lighting-equipment-1',id:'benchmark-'+n,name:'Benchmark '+n,devices,cables:[],walls,layers:[{id:'main',name:'Main',visible:true}],activeLayer:'main'}}}

const {performance}=require('node:perf_hooks');const {createHash}=require('node:crypto');
const med=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
let browser;try{browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});const rows=[];
for(const n of sizes){
 const f=fixture(n);const samples=[];
 for(let i=0;i<trials;i++){
  const ctx=await browser.newContext({viewport:{width:1440,height:1000}}); const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await ctx.addInitScript(seed=>{const parser=DOMParser.prototype.parseFromString;window.parseCount=0;DOMParser.prototype.parseFromString=function(...args){window.parseCount++;return Reflect.apply(parser,this,args)};
  if(localStorage.getItem('benchmark-fixture'))return;
   for(const [k,v] of Object.entries({rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'lighting-equipment-1',rd_active_user:'Synthetic QA',rd_last:JSON.stringify(seed.data),rd_svg_drafts:JSON.stringify(seed.drafts)}))localStorage.setItem(k,v);
   localStorage.setItem('benchmark-fixture','1');
  },f);
  await p.goto(url);await p.waitForFunction(()=>window.__roomStartupReady);
  const cdp=await ctx.newCDPSession(p);await cdp.send('Performance.enable');const getMetrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
  const pt=await p.locator('#canvas').evaluate(svg=>new DOMPoint(100,180).matrixTransform(svg.getScreenCTM()).toJSON());
  const get=()=>p.evaluate(()=>localStorage.getItem('rd_last'));const doc=JSON.parse(await get());assert.equal(doc.devices.length,n);assert.equal(doc.walls.length,n);
  const measure=async(kind)=>p.evaluate(kind=>{window.stageMs=null;document.addEventListener(kind==='menu'?'contextmenu':'click',function on(e){
    if(kind==='rotate'&&!e.target.closest?.('[data-context-rotation="90"]'))return;
    if(kind==='menu'&&!e.target.closest?.('#canvas'))return;
    document.removeEventListener(kind==='menu'?'contextmenu':'click',on,true);
    const start=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>window.stageMs=performance.now()-start));
  },true)},kind);
  const measureResult=async()=>{await p.waitForFunction(()=>window.stageMs!==null);return p.evaluate(()=>window.stageMs)};
  const before=await getMetrics();await measure('menu');
  await p.mouse.click(pt.x,pt.y,{button:'right'});
  const menuMs=await measureResult(),afterMenu=await getMetrics();
  assert.equal(await p.locator('#rdObjectContextMenu').count(),1);
  await p.locator('[data-context-action="rotation"]').hover({timeout:4000});
  await measure('rotate');await p.evaluate(()=>{window.parseCount=0});const beforeRotate=await getMetrics();
  await p.locator('[data-context-rotation="90"]').click({timeout:4000});
  const rotateMs=await measureResult(),afterRotate=await getMetrics();
  assert.equal(await p.locator('#rdObjectContextMenu').count(),0);
  const witness=await p.evaluate(()=>({parses:window.parseCount,art:[...document.querySelectorAll('#drawing [data-kind="device"] image')].map(e=>[...e.attributes].map(a=>[a.name,a.value]))}));
  const artHash=createHash('sha256').update(JSON.stringify(witness.art)).digest('hex');
  console.log(JSON.stringify({n,parses:witness.parses,artHash}));
  assert.ok(witness.parses<n/2,'shared artwork should not be parsed twice per instance');
  const clickDone=performance.now();
  const matches=()=>p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')).devices[0].rotation===90,undefined,{timeout:10000});
  await matches();const lsDone=performance.now();
  await p.waitForFunction(async()=>await new Promise(resolve=>{const r=indexedDB.open('room-designer-recovery',1);r.onerror=()=>resolve(false);r.onsuccess=()=>{const db=r.result;if(!db.objectStoreNames.contains('backups')){db.close();resolve(false);return}const tx=db.transaction('backups','readonly'),g=tx.objectStore('backups').get('last');g.onsuccess=()=>resolve(g.result===localStorage.getItem('rd_last'));g.onerror=()=>resolve(false);tx.oncomplete=()=>db.close()}}),undefined,{timeout:10000});
  const done=performance.now(),after=await getMetrics();const raw=await get(); const saved=JSON.parse(raw);
  assert.equal(saved.devices.length,n);assert.equal(saved.walls.length,n);assert.equal(saved.devices[0].id,'sd-0');assert.equal(witness.art.length,n);
  if(n>1)assert.equal(Number(saved.devices[1].rotation)||0,0);
  await p.reload();await p.waitForFunction(()=>window.__roomStartupReady);assert.equal(await get(),raw);assert.deepEqual(errors,[]);
  samples.push({menuMs,rotateMs,artHash,parses:witness.parses,menuTaskMs:(afterMenu.TaskDuration-before.TaskDuration)*1000,rotateTaskMs:(afterRotate.TaskDuration-beforeRotate.TaskDuration)*1000,clickToLocalMs:lsDone-clickDone,clickToMirrorMs:done-clickDone,rendererTaskMs:(after.TaskDuration-before.TaskDuration)*1000,jsHeapBytes:after.JSHeapUsedSize,rawBytes:Buffer.byteLength(raw)});
  await ctx.close();
 }
 rows.push({devices:n,walls:n,samples,medians:Object.fromEntries(Object.keys(samples[0]).map(k=>[k,med(samples.map(s=>s[k]))]))});console.log(JSON.stringify(rows.at(-1)));
}
}finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
