'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1'),file=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)),p=path.resolve(root,file);
 if(!p.startsWith(root+path.sep)){res.writeHead(404).end();return}
 try {const bytes=fs.readFileSync(p);res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(file)?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.json')?'application/json':'application/octet-stream'}).end(bytes)}
 catch {res.writeHead(404).end()}
});
const walls=Array.from({length:300},(_,i)=>({id:'synthetic-wall-'+i,a:{x:40+i%20*105,y:100+Math.floor(i/20)*110},b:{x:85+i%20*105,y:100+Math.floor(i/20)*110},width:5}));
const devices=[{id:'synthetic-panel',kind:'custom',name:'Synthetic panel',category:'equipment',equipmentRelease:'lighting-equipment-1',x:200,y:220,w:64,h:48,ports:[]}];
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
 let browser;try {
  browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(seed=>{
   if(localStorage.getItem('pan-fixture'))return;
   for(const [k,v] of Object.entries({rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'lighting-equipment-1',rd_active_user:'Synthetic QA',rd_last:JSON.stringify(seed)}))localStorage.setItem(k,v);
   localStorage.setItem('pan-fixture','1');
  },{schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'lighting-equipment-1',id:'wheel-fixture',name:'Wheel fixture',devices,walls,cables:[],layers:[{id:'main',name:'Main',visible:true}],activeLayer:'main'});
  await page.goto(url);await page.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
  const box=()=>page.locator('#canvas').getAttribute('viewBox');
  const read=()=>page.evaluate(()=>localStorage.getItem('rd_last'));
  const before=await read(),initial=await box();
  await page.evaluate(()=>{
   const scene=document.querySelector('#drawing');
   window.panEvidence={nodes:[...scene.children],mutations:0};
   new MutationObserver(records=>{window.panEvidence.mutations+=records.length}).observe(scene,{childList:true});
  });
  const canvas=await page.locator('#canvas').boundingBox();
  await page.mouse.move(canvas.x+canvas.width/2,canvas.y+canvas.height/2);
  await page.mouse.wheel(0,120);
  await page.waitForFunction(previous=>document.querySelector('#canvas').getAttribute('viewBox')!==previous,initial);
  const after=await box(),retained=await page.evaluate(()=>{const children=[...document.querySelector('#drawing').children];return {same:children.length===panEvidence.nodes.length&&children.every((node,i)=>node===panEvidence.nodes[i]),mutations:panEvidence.mutations,dividers:document.getElementById('pageDividers').getAttribute('d')}});
  assert.equal(await read(),before,'viewport pan must not mutate persisted document');
  assert.equal(Number(after.split(' ')[2]),Number(initial.split(' ')[2]),'pan must not change scale');
  assert.equal(retained.same,true,'idle wheel pan must keep scene node identities');
  assert.equal(retained.mutations,0,'idle wheel pan must not rebuild scene children');
  assert.equal(typeof retained.dividers,'string');
  const editMenu=page.locator('nav.desktop-nav details').filter({has:page.locator('summary').getByText('ویرایش',{exact:true})}).first();
  await editMenu.locator('summary').click();await editMenu.locator('[data-desk-command="selectAll"]').click();
  assert.ok(await page.locator('#drawing .selected-device').count(),'scene is selected before guarded pan');
  await page.evaluate(()=>{panEvidence.mutations=0});
  await page.mouse.move(canvas.x+canvas.width/2,canvas.y+canvas.height/2);await page.mouse.wheel(0,-120);
  await page.waitForFunction(previous=>document.querySelector('#canvas').getAttribute('viewBox')!==previous,after);
  assert.ok(await page.evaluate(()=>panEvidence.mutations>0),'selected scene uses guarded full render');
  await page.evaluate(()=>{panEvidence.mutations=0});
  await page.keyboard.down('Control');await page.mouse.wheel(0,-120);await page.keyboard.up('Control');
  await page.waitForFunction(previous=>document.querySelector('#canvas').viewBox.baseVal.width!==previous,Number(after.split(' ')[2]));
  assert.ok(await page.evaluate(()=>panEvidence.mutations>0),'Ctrl-wheel zoom must still use full scene render');
  await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
  assert.equal(await read(),before,'reload preserves source geometry');
  assert.deepEqual(errors,[]);
  console.log('PASS: idle desktop wheel pan retains scene nodes and geometry; Ctrl-wheel zoom renders and reload preserves the drawing');
 } finally {if(browser)await browser.close();server.close()}
})().catch(error=>{console.error(error);process.exitCode=1;server.close()});
