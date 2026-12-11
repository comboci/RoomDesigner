'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.join(__dirname,'..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)),p=path.resolve(root,f);if(!p.startsWith(root+path.sep)){res.writeHead(404).end();return}
try{res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(f)?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'}).end(fs.readFileSync(p));}catch{res.end()}});
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
b=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});console.log(b.version());
for(const lock of ["layer","object","none"]){
 const locked=lock!=="none";
 const ctx=await b.newContext({viewport:{width:1440,height:1000}}),errors=[];
 const fixture={id:'door-audit',schema:'room-designer/v0.3',name:'Door Audit',connectionModel:'physical-connections-1',equipmentRelease:'lighting-equipment-1',devices:[{id:'door',name:'Door',kind:'door',x:360,y:310,w:90,h:86,ports:[],layerId:'door-layer',attachedWallId:'w2',doorGeometryVersion:2,locked:lock==='object'}],walls:[{id:'w1',shapeId:'wall',a:{x:140,y:330},b:{x:310,y:330},generalShape:'line',width:4,layerId:'main'},{id:'w2',shapeId:'wall',a:{x:310,y:330},b:{x:490,y:330},generalShape:'line',width:4,layerId:'main'}],cables:[],layers:[{id:'main',name:'Main',visible:true,locked:false},{id:'door-layer',name:'Doors',visible:true,locked:lock==='layer'}],activeLayer:'main'};
 await ctx.addInitScript(f=>{if(localStorage.getItem('rd_active_user'))return;for(const [k,v] of Object.entries({rd_active_user:'Synthetic Audit',rd_storage_reset_physical_v1:'done',rd_connection_model:f.connectionModel,rd_equipment_release:f.equipmentRelease,rd_last:JSON.stringify(f)}))localStorage.setItem(k,v)},fixture);
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
 const ready=()=>p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
 await p.goto(url);await ready();
 const raw=()=>p.evaluate(()=>localStorage.getItem('rd_last'));
 const read=async()=>{const f=JSON.parse(await raw());return {wall:f.walls.map(w=>[w.id,w.a,w.b]),door:f.devices.map(d=>[d.id,d.x,d.y,d.attachedWallId])}};
 const mirror=()=>p.evaluate(async()=>{const r=indexedDB.open('room-designer-recovery',1);const db=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=no});try{const x=db.transaction('backups').objectStore('backups').get('last');return await new Promise((ok,no)=>{x.onsuccess=()=>ok(x.result);x.onerror=no})}finally{db.close()}});
 const initial=await read();assert.equal(initial.door[0][3],'w2');
 await p.locator('[data-tree-kind=wall][data-tree-id=wall]').click();
 const center=p.locator('[data-line-node="1"]');const count=await center.count();
 if(count){
  await center.click({button:'right'});
  const remove=p.locator('[data-context-action="removeLineBend"]');
  if(await remove.count())await remove.click();else await p.keyboard.press('Escape');
 }
 await p.waitForTimeout(650);
 const observed=await read();console.log(JSON.stringify({lock,count,initial,observed}));
 if(locked){assert.deepEqual(observed,initial,'removing a bend must not detach a door belonging to a locked layer');assert.equal(count,0);}
 else{assert.equal(count,1);assert.equal(observed.wall.length,1);assert.equal(await mirror(),await raw());
  await p.keyboard.press('Control+z');await p.waitForTimeout(650);assert.deepEqual(await read(),initial);}
 const final=await read();await p.reload();await ready();assert.deepEqual(await read(),final);assert.deepEqual(errors,[]);await ctx.close();
}
console.log('PASS locked attached-door protection and unlocked edit control, persistence and Undo');
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
