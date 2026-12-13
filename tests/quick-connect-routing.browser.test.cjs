'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const origin='https://roomdesigner.test';
const plan={schema:'room-designer/v0.3',equipmentRelease:'lighting-equipment-1',connectionModel:'physical-connections-1',id:'quick',name:'Quick test',devices:[
 {id:'a',kind:'custom',category:'equipment',equipmentRelease:'lighting-equipment-1',layerId:'main',name:'Fixture A',x:240,y:400,w:120,h:80,ports:[{id:'pa',name:'Bus',type:'rs485_power',side:'top'}]},
 {id:'b',kind:'custom',category:'equipment',equipmentRelease:'lighting-equipment-1',layerId:'main',name:'Fixture B',x:640,y:200,w:120,h:80,ports:[{id:'pb',name:'Bus',type:'rs485_power',side:'top'}]}
],cables:[],walls:[],layers:[{id:'main',name:'Main',visible:true}],activeLayer:'main'};
function markup(){
 const html=fs.readFileSync('index.html','utf8');
 const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1];
 const at=main.lastIndexOf('})();');
 // Observe the actual document, cable endpoints, and final rendered route.
 return html.replace(main,main.slice(0,at)+`window.routeAudit={read(){
  const c=doc.cables[0];
  return {tool,start,cable:c&&structuredClone(c),count:doc.cables.length,
   endpoints:[portInfo(device('a'),'pa'),portInfo(device('b'),'pb')].map(({x,y})=>({x,y})),
   points:c?cableDisplayPoints(c,portInfo(device(c.a.dev),c.a.port),portInfo(device(c.b.dev),c.b.port)):null};
 }};`+main.slice(at));
}
async function run(browser,seed,exercise){
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 try{
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
  const html=markup();
  await page.route(origin+'/**',route=>{
   const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);
   if(!relative)return route.fulfill({contentType:'text/html',body:html});
   const file=path.resolve(relative);
   if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
   const contentType=relative.endsWith('.js')?'application/javascript':relative.endsWith('.css')?'text/css':relative.endsWith('.json')?'application/json':'image/svg+xml';
   return route.fulfill({contentType,body:fs.readFileSync(file)});
  });
  await page.addInitScript(seed=>{
   if(localStorage.getItem('quick-fixture'))return;
   const data={rd_active_user:'Tester',rd_storage_reset_physical_v1:'done',rd_equipment_release:'lighting-equipment-1',
    rd_connection_model:'physical-connections-1',rd_last:JSON.stringify(seed),'quick-fixture':'1'};
   for(const [key,value] of Object.entries(data))localStorage.setItem(key,value);
  },seed);
  await page.goto(origin+'/');await page.waitForFunction(()=>window.__roomStartupReady&&window.routeAudit);
  const read=()=>page.evaluate(()=>routeAudit.read());
  const a=page.locator('#drawing [data-port="pa"]'),b=page.locator('#drawing [data-port="pb"]');
  await exercise({page,a,b,read});
  assert.deepEqual(errors,[]);
 }finally{await context.close()}
}
function assertCable(state){
 const {cable,points,endpoints}=state;
 assert.equal(state.count,1);assert.equal(state.tool,'select');
 assert.deepEqual(cable.a,{dev:'a',port:'pa'});assert.deepEqual(cable.b,{dev:'b',port:'pb'});
 assert.equal(cable.cableGeometryVersion,1);
 assert.equal(Object.hasOwn(cable,'routeMode'),false,'new cables store geometry, not retired route mode');
 assert.deepEqual([points[0],points.at(-1)],endpoints);
}
(async()=>{
 const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});
 try{
  await run(browser,plan,async({a,b,read})=>{
   assert.equal((await read()).tool,'select');await a.click();assert.equal((await read()).start.dev,'a');
   await b.click();const s=await read();assertCable(s);assert.deepEqual(s.points,s.endpoints);assert.deepEqual(s.cable.waypoints,[]);
   console.log('PASS Quick Connect: default uses a straight editable cable between the selected endpoints.');
  });
  await run(browser,plan,async({page,a,b,read})=>{
   await a.click();const box=await b.boundingBox();await page.keyboard.down('Shift');
   await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
   const preview=page.locator('#drawing > path[stroke-dasharray="6 5"]');
   await preview.waitFor();
   const previewPath=await preview.getAttribute('d');
   await b.click({modifiers:['Shift']});await page.keyboard.up('Shift');
   const s=await read();assertCable(s);assert.ok(s.points.length>=3);
   for(let i=1;i<s.points.length;i++)assert.ok(s.points[i-1].x===s.points[i].x||s.points[i-1].y===s.points[i].y,'Shift creates axis-aligned segments');
   assert.equal(previewPath,'M'+s.points.map(p=>p.x+' '+p.y).join(' L'),'live Shift preview and committed geometry must agree');
   assert.deepEqual(s.cable.waypoints,s.points.slice(1,-1));
   await page.getByRole('button',{name:'Undo',exact:true}).click();assert.equal((await read()).count,0);
   await page.getByRole('button',{name:'Redo',exact:true}).click();assert.deepEqual((await read()).points,s.points);
   let settled=false;
   for(let i=0;i<80&&!settled;i++){
    settled=await page.evaluate(async()=>{
     const db=await RoomStorageSafety.openExistingRecoveryDb(indexedDB);if(!db)return false;
     try{
      const data=await new Promise((resolve,reject)=>{
       const tx=db.transaction('backups','readonly'),store=tx.objectStore('backups');
       const record=store.get('last'),metadata=store.get('last-meta');
       tx.oncomplete=()=>resolve({raw:record.result,meta:metadata.result});tx.onerror=tx.onabort=()=>reject(tx.error);
      });
      return data.meta!=null&&typeof data.raw==='string'&&data.raw===localStorage.getItem('rd_last')&&JSON.parse(data.raw).cables.length===1;
     }finally{db.close()}
    });
    if(!settled)await new Promise(resolve=>setTimeout(resolve,80));
   }
   assert.equal(settled,true,'expected paired durable document bytes before reload');
   await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.routeAudit);assert.deepEqual((await read()).points,s.points);
   console.log('PASS Quick Connect: Shift preview equals committed right-angle route; Undo, Redo and reload preserve it.');
  });
  const middle=structuredClone(plan);
  middle.devices[0].y=300;middle.devices[0].ports[0].side='right';middle.devices[1].y=300;middle.devices[1].ports[0].side='left';
  middle.devices.push({id:'middle',kind:'column',name:'Drawing symbol',x:440,y:300,w:100,h:160,ports:[]});
  await run(browser,middle,async({a,b,read})=>{
   await a.click();await b.click();const s=await read();assertCable(s);assert.deepEqual(s.points,s.endpoints);
   console.log('PASS Quick Connect: a drawing symbol along an explicit straight route does not silently reroute it.');
  });
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
