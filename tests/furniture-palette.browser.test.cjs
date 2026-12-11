'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.join(__dirname,'..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)),p=path.resolve(root,f);if(!p.startsWith(root+path.sep)){res.writeHead(404).end();return}
try{res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(f)?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'}).end(fs.readFileSync(p));}catch{res.end()}});
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
b=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});console.log(b.version());
for(const mobile of [false,true]){
 const ctx=await b.newContext(mobile?{viewport:{width:450,height:850},hasTouch:true,isMobile:true}:{viewport:{width:1440,height:1000}}),errors=[];
 await ctx.addInitScript(()=>{if(localStorage.getItem('rd_active_user'))return;localStorage.setItem('rd_active_user','Synthetic Audit');localStorage.setItem('rd_storage_reset_physical_v1','done')});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
 const ready=()=>p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
 await p.goto(url);await ready();
 const raw=()=>p.evaluate(()=>localStorage.getItem('rd_last'));
 const read=async()=>JSON.parse(await raw()).devices;
 for(const [i,[kind,w,h]] of [['single_bed',78,125],['double_bed',135,120],['bedside_table',45,45]].entries()){
  if(mobile){await p.locator('#addBtn').tap();await p.locator('[data-mobile-tab=architecture]').tap();await p.locator('[data-act=planLibrary]').tap();await p.locator('[data-plan-symbol='+kind+']').tap();}
  else{const panel=p.locator('#deskLeft [data-section=furniture]');if(await panel.getAttribute('open')===null)await panel.locator('summary').click();const btn=panel.locator('[data-desk-symbol='+kind+']');assert.equal(await btn.count(),1,kind+' must be available exactly once in the desktop Furniture section');await btn.click();}
  await p.waitForFunction(n=>JSON.parse(localStorage.getItem('rd_last')??'null')?.devices?.length===n,i+1);
  const d=(await read()).at(-1);assert.deepEqual([d.kind,d.w,d.h],[kind,w,h]);if(kind==='bedside_table')assert.match(d.svgAssetId,/^local-svg-[a-f0-9]+$/);else assert.equal(d.svgAssetId,kind);assert.ok(await p.locator('#drawing [data-id='+JSON.stringify(d.id)+'] image').count(),kind+' renders SVG artwork');
 }
 const expected=await read();assert.equal(new Set(expected.map(x=>x.id)).size,3);
 await p.reload();await ready();assert.deepEqual(await read(),expected);assert.deepEqual(errors,[]);await ctx.close();
 console.log('PASS '+(mobile?'Chromium mobile touch layout':'Chromium desktop')+' — single bed, double bed and bedside table placed and reloaded');
}
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
