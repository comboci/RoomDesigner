'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.join(__dirname,'..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)),p=path.resolve(root,f);if(!p.startsWith(root+path.sep)){res.writeHead(404).end();return}
try{res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(f)?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'}).end(fs.readFileSync(p));}catch{res.end()}});
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
b=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});console.log(b.version());
for(const angle of [120,90]){
 const ctx=await b.newContext({viewport:{width:450,height:850},hasTouch:true,isMobile:true}),errors=[];
 const fixture={id:'door-rotation-audit',schema:'room-designer/v0.3',name:'Door Rotation Audit',connectionModel:'physical-connections-1',equipmentRelease:'lighting-equipment-1',devices:[{id:'door',name:'در',kind:'door',x:190,y:250,w:140,h:138.5,ports:[],layerId:'main',doorGeometryVersion:2,rotation:angle-90}],walls:[{id:'w1',a:{x:350,y:110},b:{x:350,y:460},width:5,layerId:'main'}],cables:[],layers:[{id:'main',name:'Main',visible:true,locked:false}],activeLayer:'main'};
 await ctx.addInitScript(f=>{if(localStorage.getItem('rd_active_user'))return;for(const [k,v] of Object.entries({rd_active_user:'Synthetic Audit',rd_storage_reset_physical_v1:'done',rd_connection_model:f.connectionModel,rd_equipment_release:f.equipmentRelease,rd_last:JSON.stringify(f)}))localStorage.setItem(k,v)},fixture);
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
 const ready=()=>p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
 await p.goto(url);await ready();
 const raw=()=>p.evaluate(()=>localStorage.getItem('rd_last'));
 const read=async()=>JSON.parse(await raw()).devices[0];
 assert.notEqual((await read()).doorOrientationManual,true);
 const mirror=()=>p.evaluate(async()=>{const r=indexedDB.open('room-designer-recovery',1);const db=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=no});try{const x=db.transaction('backups').objectStore('backups').get('last');return await new Promise((ok,no)=>{x.onsuccess=()=>ok(x.result);x.onerror=no})}finally{db.close()}});
 const pt=async(x,y)=>p.evaluate(([x,y])=>{const m=document.getElementById('canvas').getScreenCTM();return {x:m.a*x+m.e,y:m.d*y+m.f}},[x,y]);
 const cdp=await ctx.newCDPSession(p);
 const touch=(type,q)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:q?[q]:[]});
 const center=await pt(190,250);await p.touchscreen.tap(center.x,center.y);
 // Do not turn the second press into the application's double-tap gesture.
 await p.waitForTimeout(450);
 await touch('touchStart',await pt(190,250));
 await p.locator('#mobileHoldActions [data-quick=right]').waitFor();
 await touch('touchEnd');
 await p.locator('#mobileHoldActions [data-quick=right]').tap();
 await p.waitForFunction(a=>JSON.parse(localStorage.getItem('rd_last')).devices[0].rotation===a,angle);
 const edited=await read();
 const start=await pt(edited.x,edited.y),end=await pt(353,250);
 await touch('touchStart',start);for(let i=1;i<=10;i++)await touch('touchMove',{x:start.x+(end.x-start.x)*i/10,y:start.y+(end.y-start.y)*i/10});await touch('touchEnd');
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')).devices[0].x>300);
 const moved=await read();console.log(JSON.stringify({angle,edited,moved}));
 assert.equal(moved.rotation,angle);
 assert.equal(moved.doorOrientationManual,true);
 assert.equal(moved.attachedWallId??null,angle===90?'w1':null);
 if(angle===90)assert.ok(Math.abs((moved.x-(moved.h/2-9))-350)<0.001);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')).devices[0].x<250);
 const undo=await read();assert.equal(undo.rotation,angle);assert.equal(undo.doorOrientationManual,true);
 await p.keyboard.press('Control+Shift+z');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')).devices[0].x>300);
 for(let i=0;i<20&&(await mirror())!==(await raw());i++)await p.waitForTimeout(100);
 assert.equal(await mirror(),await raw());
 await p.reload();await ready();assert.deepEqual(await read(),moved);assert.deepEqual(errors,[]);await ctx.close();
}
console.log('PASS actual quick rotation and real drag, 120° incompatible and 90° compatible, undo/redo and mirror-reload');
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
