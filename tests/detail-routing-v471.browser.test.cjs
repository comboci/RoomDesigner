'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.join(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');
  html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},get catalog(){return catalog},addDevice,render};"+main.slice(at));
  await page.route('https://roomdesigner.test/**',route=>{
   const relative=new URL(route.request().url()).pathname.slice(1);
   if(!relative)return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
   const file=path.resolve(root,relative);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
   const contentType=({'.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream';
   return route.fulfill({contentType,path:file});
  });
  await page.addInitScript(()=>{for(const [k,v] of Object.entries({rd_active_user:'Tester',rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260'}))localStorage.setItem(k,v)});
  await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.audit&&window.__roomStartupReady);
  const id=await page.evaluate(()=>{
   audit.addDevice(audit.catalog.findIndex(d=>d.catalogId==='lighting-1l'));
   const d=audit.doc.devices.at(-1);
   Object.assign(d,{x:200,y:200,w:50,h:50,displayMode:'code',detailViewEnabled:true,detailView:{enabled:true,x:380,y:171,w:100,h:58}});
   audit.render();return d.id;
  });
  const image=page.locator('[data-detail-drag='+JSON.stringify(id)+']'),leader=page.locator('[data-detail-arrow-hit='+JSON.stringify(id)+']'),blocked=page.locator('[data-detail-route-blocked='+JSON.stringify(id)+']');
  assert.equal(await image.count(),1);
  assert.equal(await leader.count(),1);
  assert.equal(await blocked.count(),0);
  await page.evaluate(()=>{
   audit.doc.walls=[{id:'detour',a:{x:300,y:150},b:{x:300,y:250},width:8,layerId:'main'}];audit.render()
  });
  let d=await leader.getAttribute('d');
  assert(d.split('L').length>2,'the actual rendered route must detour');
  const points=d.slice(1).split('L').map(p=>{const [x,y]=p.split(' ').map(Number);return{x,y}});
  assert.equal(await page.evaluate(p=>p.slice(1).every((b,i)=>!CableRouting.segmentBlocked(p[i],b,[{id:'wall',minX:296,maxX:304,minY:146,maxY:254}])),points),true);
  await page.evaluate(()=>{
   audit.doc.walls=[{id:'enclosure',a:{x:199,y:199},b:{x:201,y:201},width:100,layerId:'main'}];audit.render()
  });
  assert.equal(await leader.count(),0,'no straight fallback or invisible hit target is allowed');
  assert.equal(await image.count(),1,'only the unsafe arrow disappears');
  assert.match(await blocked.textContent(),/مسدود/);
  await page.evaluate(()=>{audit.doc.walls=[];audit.render()});
  assert.equal(await blocked.count(),0);
  assert.equal(await leader.count(),1);
  assert.deepEqual(errors,[]);
  console.log('PASS: actual rendered leader detours, impossible leader is omitted with status, removing obstacle restores the leader.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
