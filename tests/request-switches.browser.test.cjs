'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{}),headless:true});try{
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.setDefaultTimeout(10000);
let html=fs.readFileSync('index.html','utf8');const main=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes("(async()=>{'use strict';"))[1],at=main.lastIndexOf('})();');html=html.replace(main,main.slice(0,at)+"window.audit={get doc(){return doc},get catalog(){return catalog},addDevice,propertyMenu,render,effectiveArtwork,validateRoomDocument,prepareRoomImport,applyRoomImport,snapshot,select(id){selection={kind:'device',id};render()}};"+main.slice(at));
await page.route('https://roomdesigner.test/**',route=>{const relative=decodeURIComponent(new URL(route.request().url()).pathname).slice(1);if(!relative)return route.fulfill({contentType:'text/html',body:html});const file=path.resolve(relative);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({contentType:relative.endsWith('.js')?'application/javascript':relative.endsWith('.json')?'application/json':'image/svg+xml',body:fs.readFileSync(file)});});
const arch={id:'arch',name:'تخت',kind:'bed',category:'architecture',x:180,y:180,w:100,h:100,ports:[],backgroundColor:'#FF0000',svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 10h80v80H10z" fill="none" stroke="#111"/></svg>'};const old={...arch,id:'old',name:'old',kind:'custom',category:'equipment',equipmentRelease:'nsp-equipment-260'};
await page.addInitScript(seed=>{if(!localStorage.getItem('seeded')){for(const[k,v]of Object.entries(seed))localStorage.setItem(k,v);localStorage.setItem('seeded','1')}},{rd_storage_reset_physical_v1:'done',rd_connection_model:'physical-connections-1',rd_equipment_release:'nsp-equipment-260',rd_active_user:'Tester',rd_catalog:JSON.stringify([{kind:'custom',name:'Old equipment',ports:[],assetId:'nsp-1l'}]),rd_last:JSON.stringify({schema:'room-designer/v0.3',connectionModel:'physical-connections-1',equipmentRelease:'nsp-equipment-260',id:'test',name:'Lighting test',devices:[old,arch],cables:[],walls:[]})});
await page.goto('https://roomdesigner.test/');await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);


assert.equal(await page.locator('#deskLeft [data-section="equipment"]').evaluate(n=>n.nextElementSibling.dataset.section),'requests');
await page.locator('#deskLeft [data-section="requests"] summary').click();const root=page.locator('#deskProperties');
const shared=['bulb','pendant','spot','cleaning','do-not-disturb','laundry','room-service','vacuum','housekeeping','garment','yoga'];
const placed=[];
function readRequests({ids,stored=false}){
 const devices=stored?JSON.parse(localStorage.getItem('rd_last')).devices:audit.doc.devices;
 return ids.map(id=>{
  const {kind,catalogId,paletteVariantId,lightingModel,code,realAssetId,displayMode,gangCount,gangIcons,iconColor,gangIconColors,ports}=devices.find(d=>d.id===id);
  return {id,kind,catalogId,paletteVariantId,lightingModel,code,realAssetId,displayMode,gangCount,gangIcons,iconColor,gangIconColors,ports};
 });
}
const tab=name=>root.locator('[data-inspector-tab="'+name+'"]').click();
const mode=value=>root.locator('[data-desk-prop="displayMode"][value="'+value+'"]').check();
const setColor=(selector,color)=>root.locator(selector).evaluate((el,value)=>{
 el.value=value;
 el.dispatchEvent(new Event('input',{bubbles:true}));
},color);
for(const n of [2,3,4,6]){
 const code=n+'R-NE',catalogId='request-'+n+'r',realAssetId='nsp-'+n+'r'+(n===6?'-01':'');
 const tile=page.locator('#deskLeft [data-section="requests"] [data-symbol-code="'+code+'"]');
 assert.equal(await tile.count(),1);
 await tile.locator('img').evaluate(img=>img.decode());
 await tile.click();
 const id=await page.evaluate(()=>audit.doc.devices.at(-1).id);
 const [initial]=await page.evaluate(readRequests,{ids:[id]});
 const expected={id,kind:'request-switch',catalogId,paletteVariantId:catalogId+'/negin/landscape',
  lightingModel:'negin',code,realAssetId,displayMode:'iconic',gangCount:n,
  gangIcons:shared.slice(3,3+n),iconColor:'#ffffff',gangIconColors:Array(n).fill('#ffffff'),ports:[]};
 assert.deepEqual(initial,expected,code+' defaults');
 assert.equal(await root.locator('[data-desk-prop="lightingModel"]').count(),0);
 await tab('ports');
 const bus=root.locator('[data-locate-port="bus"]');
 assert.equal(await bus.count(),1);
 assert.equal(await bus.textContent(),'RS-485');
 assert.equal(await bus.getAttribute('data-port-owner'),id);
 assert.equal(await root.locator('[data-desk-prop="portsVisible"]').isChecked(),false);
 await tab('general');
 await mode('iconic');
 await tab('lighting');
 assert.equal(await root.locator('[data-lighting-picker]').count(),n);
 assert.deepEqual(await root.locator('.lighting-gang-card .desk-field > span').allTextContents(),
  Array.from({length:n},(_,i)=>'فرمان '+(i+1)));
 await root.locator('[data-lighting-picker="0"]').click();
 const picker=page.locator('#lightingPicker-0');
 assert.deepEqual(await picker.locator('[data-lighting-choice]').evaluateAll(nodes=>nodes.map(el=>el.dataset.lightingChoice).sort()),[...shared].sort());
 await picker.locator('[data-lighting-gang="0"][data-lighting-choice="laundry"]').click();
 expected.gangIcons[0]='laundry';
 assert.deepEqual(await page.evaluate(()=>audit.doc.devices.at(-1).gangIcons),expected.gangIcons);
 await setColor('[data-live-prop="iconColor"]','#22bb99');
 expected.iconColor='#22bb99';
 expected.gangIconColors.fill(expected.iconColor);
 assert.deepEqual(await page.evaluate(()=>audit.doc.devices.at(-1).gangIconColors),expected.gangIconColors);
 await setColor('[data-live-prop="gangColor"][data-gang="'+(n-1)+'"]','#ab45cd');
 expected.gangIconColors[n-1]='#ab45cd';
 assert.deepEqual(await page.evaluate(readRequests,{ids:[id]}),[expected],code+' independent command color');
 await tab('general');
 await mode('code');
 assert.ok((await page.evaluate(()=>audit.effectiveArtwork(audit.doc.devices.at(-1)))).includes('>'+code+'</text>'));
 await mode('real');
 assert.ok((await page.evaluate(()=>audit.effectiveArtwork(audit.doc.devices.at(-1)))).includes('<path'));
 assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).realAssetId),realAssetId);
 await page.evaluate(()=>audit.validateRoomDocument(audit.doc));
 await mode('iconic');
 placed.push(expected);
}
const ids=placed.map(d=>d.id);
assert.equal(new Set(ids).size,4);
assert.deepEqual(await page.evaluate(readRequests,{ids}),placed,'edits survive mode changes and later insertions');
await tab('lighting');
await root.locator('[data-lighting-picker="0"]').click();
await page.screenshot({path:'work/request-switch-picker.png'});
await page.keyboard.press('Escape');
await page.waitForFunction(expected=>{
 const devices=JSON.parse(localStorage.getItem('rd_last')||'{}').devices||[];
 return expected.every(e=>devices.some(d=>d.id===e.id&&d.displayMode==='iconic'&&
  d.gangIcons?.[0]==='laundry'&&d.gangIconColors?.[e.gangCount-1]==='#ab45cd'));
},placed);
assert.deepEqual(await page.evaluate(readRequests,{ids,stored:true}),placed,'saved request devices');
await page.reload();
await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);
assert.deepEqual(await page.evaluate(readRequests,{ids}),placed,'reloaded request devices');
assert.equal(await page.evaluate(()=>audit.doc.devices.at(-1).code),'6R-NE');
assert.equal(await page.evaluate(()=>localStorage.getItem('rd_last').includes('<svg')),false);
await page.evaluate(()=>audit.validateRoomDocument(audit.doc));
assert.deepEqual(errors,[]);console.log('PASS: Requests below Lighting, four Negin R products, command labels, eleven shared icons, service selection/colors, code/real/iconic modes, catalog asset references, import validation and reload.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
