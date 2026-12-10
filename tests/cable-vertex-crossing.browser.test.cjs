'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const html=fs.readFileSync('index.html','utf8');
  const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');
  const instrumented=html.replace(main,main.slice(0,at)+"window.vertexAudit={get doc(){return doc},render,visibleCableRoutes,positionWorkspaceView,buildDXF,printMenu};"+main.slice(at));
  await page.route('https://roomdesigner.test/**',route=>{
   const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);
   if(!relative)return route.fulfill({contentType:'text/html',body:instrumented});
   const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
   return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});
  });
  const point=(id,x,y,side)=>({id,name:id,kind:'custom',x,y,w:20,h:20,ports:[{id:'p',side,type:'rs485_power',name:'Bus'}]});
  const cable=(id,a,b,waypoints=[])=>({id,name:id,type:'rs485',width:2,strandCount:0,cableGeometryVersion:1,waypoints,a:{dev:a,port:'p'},b:{dev:b,port:'p'}});
  const doc={schema:'room-designer/v0.3',id:'vertex-audit',name:'Vertex witness',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',devices:[point('a',100,300,'right'),point('b',650,300,'left'),point('c',310,150,'bottom'),point('d',440,450,'top')],walls:[],cables:[cable('under','a','b'),cable('over','c','d',[{x:370,y:300}])]};
  await page.addInitScript(doc=>{for(const [k,v] of Object.entries({rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_last:JSON.stringify(doc)}))localStorage.setItem(k,v)},doc);
  await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.vertexAudit);
  const witness=await page.evaluate(fixture=>{
   const {doc,render,visibleCableRoutes,positionWorkspaceView,buildDXF}=vertexAudit;doc.devices=fixture.devices;doc.cables=fixture.cables;doc.walls=[];
   const before=JSON.stringify(doc.cables);
   positionWorkspaceView(true);render();
   const centerline=id=>document.querySelector(`#drawing g[data-kind="cable"][data-id="${id}"] > path:not([opacity])`).getAttribute('d');
   if(visibleCableRoutes().length!==2)throw new Error(JSON.stringify({cables:doc.cables,routes:visibleCableRoutes(),layers:doc.layers}));
   const dxf=buildDXF(),wireLayerCount=[...dxf.matchAll(/0\nLINE\n8\n([^\n]*CABLE[^\n]*RS485[^\n]*)\n/gi)].length;
   return {before,after:JSON.stringify(doc.cables),routes:visibleCableRoutes().map(r=>r.points),under:centerline('under'),over:centerline('over'),wireLayerCount,dxf};
  },doc);
  assert.equal(witness.routes.length,2);
  assert.deepEqual(witness.routes[0],[{x:110,y:300},{x:640,y:300}]);
  assert.deepEqual(witness.routes[1],[{x:310,y:160},{x:370,y:300},{x:440,y:440}]);
  assert.equal(witness.after,witness.before);
  assert.equal(witness.under.split(' L').length,2);
  assert.equal(witness.over.split(' L').length,19);
  assert.ok(!witness.over.includes('L370 300'));
  if(process.env.WIRE_VERTEX_EVIDENCE){fs.writeFileSync(process.env.WIRE_VERTEX_EVIDENCE+'.dxf',witness.dxf);await page.screenshot({path:process.env.WIRE_VERTEX_EVIDENCE+'.png'});}
  assert.equal(witness.wireLayerCount,19);
  await page.evaluate(()=>{window.showSaveFilePicker=undefined;vertexAudit.printMenu();});
  await page.locator('#pdfArea').selectOption('all');
  const downloaded=page.waitForEvent('download');
  await page.locator('[data-act="savePdf"]').click();
  const pdf=await downloaded;
  const bytes=fs.readFileSync(await pdf.path());
  assert.equal(bytes.subarray(0,8).toString(),'%PDF-1.4');
  assert.match(bytes.toString('latin1'),/\/Count 1\b/);
  if(process.env.WIRE_VERTEX_EVIDENCE)await pdf.saveAs(process.env.WIRE_VERTEX_EVIDENCE+'.pdf');
  assert.deepEqual(errors,[]);
  console.log('PASS: interior waypoint crossing decorates Canvas and DXF geometry without modifying the original cable records; app PDF download generated.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
