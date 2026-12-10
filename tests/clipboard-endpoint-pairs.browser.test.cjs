'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const dev=(id,port,x)=>({id,name:id,kind:'custom',x,y:200,w:80,h:50,portsVisible:true,ports:[{id:port,name:'Bus',type:'rs485',side:'bottom'}],layerId:'main'});
const fixture={schema:'room-designer/v0.3',connectionModel:'physical-connections-1',id:'endpoint-pairs',name:'Endpoint fixture',devices:[dev('room:input','out',210),dev('room','input:out',370),dev('sink','port',530)],walls:[],cables:[{id:'wire-1',name:'first',a:{dev:'room:input',port:'out'},b:{dev:'sink',port:'port'},type:'rs485',waypoints:[{x:340,y:325}],cableGeometryVersion:1},{id:'wire-2',name:'second',a:{dev:'room',port:'input:out'},b:{dev:'sink',port:'port'},type:'rs485',waypoints:[],cableGeometryVersion:1}],layers:[{id:'main',name:'Main',visible:true}],activeLayer:'main'};
const server=http.createServer((req,res)=>{
 const rel=new URL(req.url,'http://127.0.0.1').pathname, file=path.resolve(root,'.'+(rel==='/'?'/index.html':rel));
 if(!file.startsWith(root+path.sep)){res.writeHead(404).end();return}
 try{
 let body=fs.readFileSync(file);
 if(rel==='/')body=body.toString().replace('})();</script></body></html>','window.endpointAudit={get doc(){return doc}};})();</script></body></html>');
 res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
 }catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
 browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
 page.setDefaultTimeout(7500);page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 await page.addInitScript(()=>{if(!localStorage.getItem('rd_active_user')){localStorage.setItem('rd_active_user','Regression');localStorage.setItem('rd_users','["Regression"]')}});
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForFunction(()=>window.__roomStartupReady&&window.endpointAudit);
 await page.locator('#fileInput').setInputFiles({name:'endpoints.nrd',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
 await page.waitForFunction(()=>window.endpointAudit.doc.id==='endpoint-pairs').catch(async e=>{console.log('IMPORT',await page.evaluate(()=>({id:window.endpointAudit?.doc.id,toast:document.querySelector('#toast').innerText,sheet:document.querySelector('#sheet').innerText.slice(0,320)})));throw e});
 const state=()=>page.evaluate(()=>window.endpointAudit.doc);
 const before=await state();
 assert.deepEqual(before.cables.map(c=>[c.a,c.b]),fixture.cables.map(c=>[c.a,c.b]));
 await page.locator('summary').filter({hasText:/^ویرایش$/}).click();
 await page.locator('.desktop-nav [data-desk-command="selectAll"]').click();
 await page.locator('.desktop-clipboard [data-clip="copy"]').click();
 const paste=page.locator('.desktop-clipboard [data-clip="paste"]');
 const pasteEnabledAfterCopy=await paste.isEnabled();
 console.log('Paste enabled immediately after Copy:',pasteEnabledAfterCopy);
 assert.equal(pasteEnabledAfterCopy,true,'toolbar Paste must enable as soon as Copy finishes');
 await paste.click();
 await page.waitForFunction(()=>window.endpointAudit.doc.devices.length===6);
 const pasted=await state();
 const checkGraph=current=>{
  assert.equal(current.cables.length,4);
  assert.deepEqual(current.cables.slice(0,2).map(c=>[c.a,c.b,c.waypoints]),before.cables.map(c=>[c.a,c.b,c.waypoints]));
  const [copyA,copyB,copySink]=current.devices.slice(3);
  assert.equal(new Set(current.devices.map(d=>d.id)).size,6);
  assert.deepEqual([copyA.name,copyB.name,copySink.name],['room:input','room','sink']);
  assert.deepEqual(current.cables.slice(2).map(c=>[c.a.dev,c.b.dev]),[[copyA.id,copySink.id],[copyB.id,copySink.id]]);
  for(const [i,d] of [copyA,copyB].entries()){
   const c=current.cables[i+2];
   assert.ok(d.ports.some(p=>p.id===c.a.port),'copied source port must belong to copied source device');
   assert.ok(copySink.ports.some(p=>p.id===c.b.port),'copied destination port must belong to copied destination');
  }
  assert.deepEqual(current.cables[2].waypoints,[{x:370,y:355}]);
 };
 console.log('PASTE',JSON.stringify({portsOwned:pasted.cables.slice(2).map(c=>pasted.devices.find(d=>d.id===c.a.dev).ports.some(p=>p.id===c.a.port)),originalCables:pasted.cables.slice(0,2).length}));
 checkGraph(pasted);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('rd_last')).cables.length===4);
 await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.endpointAudit);
 checkGraph(await state());
 assert.deepEqual(errors,[]);
 console.log('PASS: real NRD input, Copy/Paste and reload retain both independent port pairs and original topology.');
 }finally{if(browser)await browser.close();server.close()}
})().catch(err=>{console.error(err);server.close();process.exitCode=1});
