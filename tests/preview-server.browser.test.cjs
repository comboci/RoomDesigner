'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.PREVIEW_ROOT||path.join(__dirname,'..'), {createPreviewServer}=require(path.join(root,'work/preview-server.cjs'));
const {chromium}=require(path.join(root,'node_modules/playwright'));
(async()=>{let b;const s=createPreviewServer();try{
 await new Promise((ok,fail)=>{s.once('error',fail);s.listen(0,'127.0.0.1',ok)});
 b=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});const p=await b.newPage(),errs=[],missing=[];
 await p.addInitScript(()=>localStorage.setItem('rd_active_user','Synthetic Preview Audit'));
 p.on('pageerror',e=>errs.push(e.message));p.on('response',r=>{if(r.status()>=400)missing.push([r.status(),new URL(r.url()).pathname])});
 await p.goto('http://127.0.0.1:'+s.address().port,{waitUntil:'networkidle'});
 const state=await p.evaluate(()=>({ready:!!window.__roomStartupReady,geometry:typeof window.RoomDrawingGeometry,canvas:!!document.querySelector('#canvas')}));
 console.log(JSON.stringify({errs,missing,state}));assert.deepEqual(missing,[]);assert.deepEqual(errs,[]);assert.deepEqual(state,{ready:true,geometry:'object',canvas:true});
 }finally{await b?.close();s.close()}})().catch(e=>{console.error(e);process.exitCode=1});
