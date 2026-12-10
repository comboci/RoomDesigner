'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={printMenu,printNow,printFontStyles,get doc(){return doc},positionWorkspaceView,workspacePages,get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,performUndo,performRedo,portInfo,setTool,cableDisplayPoints,legacyCableDisplayPoints,normalizeCableGeometry,removeCableBendAt,selectLine(id){selection={kind:'wall',id};render()},selectCable(id){selection={kind:'cable',id};render()},get types(){return types},select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/',{timeout:30000});await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);










await page.addStyleTag({content:'@font-face{font-family:CanvasPrintTest;src:url("./assets/vendor/pdfjs/standard_fonts/LiberationSans-Regular.ttf") format("truetype");font-weight:400;font-display:swap}body{font-family:CanvasPrintTest,Tahoma,sans-serif!important}'});await page.evaluate(async()=>{await document.fonts.load('14px CanvasPrintTest');audit.addDevice(audit.catalog.findIndex(d=>d.catalogId==='lighting-1l'));audit.doc.devices.at(-1).name='Print font check';audit.render()});
const caption=scope=>scope.locator('[data-device-caption]').last();
const measure=n=>{
 const css=getComputedStyle(n),svg=n.ownerSVGElement,rect=svg.getBoundingClientRect();
 return {text:n.textContent,family:css.fontFamily,size:css.fontSize,weight:css.fontWeight,direction:css.direction,length:n.getComputedTextLength(),
  scale:n.getScreenCTM().a,viewBox:svg.getAttribute('viewBox'),width:rect.width,height:rect.height};
};
const usedFonts=async scope=>{
 const session=await scope.context().newCDPSession(scope);
 try{
  await session.send('DOM.enable');await session.send('CSS.enable');
  const {root}=await session.send('DOM.getDocument');
  const {nodeIds}=await session.send('DOM.querySelectorAll',{nodeId:root.nodeId,selector:'[data-device-caption]'});
  const {fonts}=await session.send('CSS.getPlatformFontsForNode',{nodeId:nodeIds.at(-1)});
  return fonts;
 }finally{await session.detach()}
};
const before=await caption(page).evaluate(measure),editorFonts=await usedFonts(page);await page.evaluate(()=>{window.open=url=>{window.printUrl=url;return {}};audit.printMenu();document.getElementById('pdfArea').value='all';audit.printNow()});const url=await page.evaluate(()=>window.printUrl);assert.ok(url.startsWith('blob:'));
const printed=await page.context().newPage();await printed.route('https://fonts.googleapis.com/**',r=>r.fulfill({contentType:'text/css',body:''}));await printed.route('https://roomdesigner.test/**',route=>{const file=path.resolve(decodeURIComponent(new URL(route.request().url()).pathname).slice(1));return route.fulfill({contentType:'font/ttf',body:fs.readFileSync(file)})});await printed.addInitScript(()=>{window.print=()=>{window.printed={fontReady:document.fonts.status,loaded:document.fonts.check('14px CanvasPrintTest'),family:getComputedStyle(document.body).fontFamily}}});await printed.goto(url);await printed.waitForFunction(()=>window.printed);const result=await printed.evaluate(()=>({print:window.printed,css:document.querySelector('style').textContent,caption:[...document.querySelectorAll('[data-device-caption]')].at(-1)}));assert.equal(result.print.fontReady,'loaded');assert.equal(result.print.loaded,true);assert.equal(result.print.family,before.family);assert.ok(result.css.includes('https://roomdesigner.test/assets/vendor/pdfjs/standard_fonts/LiberationSans-Regular.ttf'));
const after=await caption(printed).evaluate(measure);
for(const prop of ['text','family','size','weight','direction'])assert.equal(after[prop],before[prop],prop);
const printFonts=await usedFonts(printed);
assert.ok(editorFonts.some(f=>f.isCustomFont&&f.postScriptName==='LiberationSans'&&f.glyphCount>0));
assert.deepEqual(printFonts,editorFonts,'print must use the same actual glyph font, not just matching CSS');
fs.mkdirSync('work',{recursive:true});await printed.screenshot({path:'work/print-font-check.png',fullPage:true});
// Chromium rounds SVG text metrics differently at differing viewBox transforms.
// Normalize an isolated print-page sample after recording the actual layout.
await caption(printed).evaluate((n,b)=>{
 const svg=n.ownerSVGElement;
 svg.style.setProperty('width',b.width+'px','important');
 svg.style.setProperty('height',b.height+'px','important');
 svg.style.position='fixed';svg.style.maxWidth='none';svg.style.maxHeight='none';
 svg.setAttribute('viewBox',b.viewBox);
},before);
const normalized=await caption(printed).evaluate(measure);
assert.ok(Math.abs(normalized.scale-before.scale)<.00001,JSON.stringify({before,normalized}));
assert.ok(Math.abs(normalized.length-before.length)<.1,JSON.stringify({before,normalized}));await printed.close();assert.deepEqual(errors,[]);console.log('PASS: print document inherits canvas font, copies @font-face with absolute URL, loads it before invoking print, and retains caption text metrics.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
