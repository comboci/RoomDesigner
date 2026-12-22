/* Real Chromium regression tests. npm install --no-save playwright */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');const root=path.join(__dirname,'..');
const expose=`window.audit={get doc(){return doc},set doc(v){doc=v},get catalog(){return catalog},get selection(){return selection},set selection(v){selection=v},get svgLibrary(){return svgLibrary},get svgEditor(){return svgEditor},addDevice,render,propertyMenu,portInfo,portSide,libraryEntries,assignDefaultSvg,assignLibrarySvg,deviceArtwork,svgLibraryManager,svgLibraryDetail,openSvgEditor,prepareRoomImport,buildDXF,loadPublishedSvgLibrary,libraryAsset};`;
let server,browser;const passes=[];
function pass(name){passes.push(name);console.log('PASS: '+name)}
(async()=>{
 server=http.createServer((req,res)=>{let file=path.join(root,decodeURIComponent(req.url.split('?')[0]==='/'?'/index.html':req.url.split('?')[0]));if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()};try{let content=fs.readFileSync(file);if(file.endsWith('index.html')){let h=content.toString();h=h.replace('})();</script>',expose+'})();</script>');content=Buffer.from(h)}res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.js')?'application/javascript':file.endsWith('.svg')?'image/svg+xml':'application/json');res.end(content)}catch{res.writeHead(404);res.end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);await page.evaluate(()=>localStorage.setItem('rd_active_user','Tester'));await page.reload();await page.waitForFunction(()=>window.__roomStartupReady&&window.audit);
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'data/svg-library.json'),'utf8'));
 const expectedIds=manifest.symbols.map(e=>e.id).sort();assert.equal(new Set(expectedIds).size,expectedIds.length);
 for(const e of manifest.symbols)assert.ok(fs.existsSync(path.join(root,e.filePath)),e.filePath);
 const mapping=JSON.parse(fs.readFileSync(path.join(root,'data/equipment-svg-map.json'),'utf8'));
 const summary=await page.evaluate(async()=>{
  const before=audit.svgLibrary;
  await audit.loadPublishedSvgLibrary();
  const {manifest,map,assets}=audit.svgLibrary;
  return {loaded:before!==audit.svgLibrary,ids:manifest.symbols.map(e=>e.id).sort(),assets:Object.keys(assets).sort(),map,
   missing:Object.keys(assets).filter(id=>!assets[id])};
 });
 assert.ok(summary.loaded,'network library replaced the fallback');
 assert.deepEqual(summary.map,mapping);
 assert.deepEqual(summary.missing,[]);
 assert.deepEqual(summary.ids,expectedIds);assert.deepEqual(summary.assets,expectedIds);pass('Published manifest and every declared SVG load atomically');
 const defaults=await page.evaluate(()=>{
  const results=[];
  for(let i=0;i<audit.catalog.length;i++){
   audit.doc={schema:'room-designer/v0.3',id:'catalog',devices:[],cables:[],walls:[]};
   audit.addDevice(i);
   const d=audit.doc.devices[0];
   results.push({kind:d.kind,svg:!!audit.deviceArtwork(d),id:d.svgAssetId,version:d.svgAssetVersion});
  }
  return results;
 });
 assert.ok(defaults.length>0);
 for(const d of defaults){
  assert.ok(d.svg,d.kind);
  if(d.id){
   const entry=manifest.symbols.find(e=>e.id===d.id);
   assert.ok(entry,d.id);
   assert.equal(d.version,entry.version);
  }
 }
 // Check the library binding even for kinds whose canvas uses specialized drawing.
 const mapped=await page.evaluate(()=>Object.entries(SvgLibraryBuiltin.map).map(([kind,id])=>{
  const d={kind,name:kind,ports:[]};
  audit.assignDefaultSvg(d);
  if(kind==='door'){
   Object.assign(d,{id:'mapped-door',x:200,y:200,w:100,h:96});
   audit.doc={schema:'room-designer/v0.3',id:'door',devices:[d],walls:[],cables:[]};
   audit.selection=null;
   audit.render();
  }
  const bound={};
  audit.assignLibrarySvg(bound,id);
  return {kind,id:bound.svgAssetId,version:bound.svgAssetVersion,art:!!audit.deviceArtwork(bound),
   defaultId:d.svgAssetId,defaultArt:kind==='door'?!!document.querySelector('[data-door-gap-mask="mapped-door"] + path[d]'):!!audit.deviceArtwork(d)};
 }));
 assert.deepEqual(mapped.map(d=>d.kind).sort(),Object.keys(mapping).sort());
 for(const d of mapped){
  assert.equal(d.id,mapping[d.kind]);
  assert.equal(d.version,manifest.symbols.find(e=>e.id===d.id).version);
  assert.ok(d.art&&d.defaultArt,d.kind);
  if(!['door','bed','single_bed','bedside_table','dressing_table'].includes(d.kind))assert.equal(d.defaultId,d.id,d.kind);
 }
 pass('Every catalog entry and mapped equipment type resolves artwork');
 const fixture='<svg xmlns="http://www.w3.org/2000/svg" viewBox="100 200 400 100" width="400" height="100"><rect x="100" y="200" width="400" height="100" fill="red"/></svg>';
 const modes=await page.evaluate(raw=>['fit','center','stretch'].map(mode=>{const l=SvgEngine.layout(raw,800,400,mode);return {mode,...l,root:SvgEngine.parse(SvgEngine.image(raw,l.width,l.height,mode)).documentElement.getAttribute('preserveAspectRatio')}}),fixture);
 assert.deepEqual(modes.map(m=>[m.width,m.height,m.x,m.y]),[[800,200,0,100],[400,100,200,150],[800,400,0,0]]);assert.equal(modes[2].root,'none');pass('Fit/Center/Stretch share geometry, including nonzero ViewBox origins and nested root settings');
 const geometry=await page.evaluate(()=>{const a={id:'a',kind:'washbasin',name:'A',x:200,y:200,w:120,h:80,rotation:90,ports:[{id:'p',name:'LAN',type:'ethernet',side:'left'}]},b={id:'b',kind:'refrigerator',name:'B',x:500,y:200,w:120,h:80,ports:[{id:'q',name:'LAN',type:'ethernet',side:'left'}]};audit.assignDefaultSvg(a);audit.assignDefaultSvg(b);audit.doc={schema:'room-designer/v0.3',id:'svg-test',name:'Test',devices:[a,b],cables:[{id:'c',a:{dev:'a',port:'p'},b:{dev:'b',port:'q'},type:'ethernet',routeMode:'direct',waypoints:[]}],walls:[]};audit.selection={kind:'device',id:'a'};audit.render();const q=audit.portInfo(a,'p'),port=document.querySelector('[data-port="p"]'),pt=new DOMPoint(Number(port.getAttribute('x'))+Number(port.getAttribute('width'))/2,Number(port.getAttribute('y'))+Number(port.getAttribute('height'))/2).matrixTransform(document.getElementById('drawing').getCTM().inverse().multiply(port.getCTM()));return {q,pt:{x:pt.x,y:pt.y},path:document.querySelector('[data-kind="cable"] path').getAttribute('d'),side:audit.portSide({dev:'a',port:'p'}),center:[a.x,a.y]}});
 assert.ok(Math.abs(geometry.q.x-200)<1e-6&&Math.abs(geometry.q.y-140)<1e-6);assert.ok(Math.abs(geometry.pt.x-geometry.q.x)<1e-4&&Math.abs(geometry.pt.y-geometry.q.y)<1e-4);assert.equal(geometry.side,'top');assert.match(geometry.path,/M200 140/);assert.deepEqual(geometry.center,[200,200]);pass('Port, cable endpoint and hit position agree after 90° rotation; center remains fixed');
 await page.evaluate(()=>audit.propertyMenu());const rotation=page.locator('#deskProperties [data-desk-prop="rotation"]');await rotation.fill('37');await rotation.press('Tab');assert.equal(await page.evaluate(()=>audit.doc.devices[0].rotation),37);pass('Numeric rotation is editable for equipment with ports');
 await page.evaluate(()=>{audit.selection={kind:'device',id:'a'};audit.openSvgEditor(audit.deviceArtwork(audit.doc.devices[0]),{deviceId:'a'})});
 await page.locator('#svgCropCanvas').waitFor({state:'visible'});const area=await page.locator('#svgCropCanvas').boundingBox();await page.mouse.move(area.x+area.width*.4,area.y+area.height*.3);await page.mouse.down();await page.mouse.move(area.x+area.width*.65,area.y+area.height*.7,{steps:8});await page.mouse.up();const dragBox=await page.evaluate(()=>audit.svgEditor.box);assert.ok(dragBox[2]>0&&dragBox[3]>0);assert.notDeepEqual(dragBox,[0,0,85,70]);
 await page.locator('#svgCrop0').fill('7');await page.locator('#svgCrop1').fill('9');await page.locator('#svgCrop2').fill('40');await page.locator('#svgCrop3').fill('45');await page.locator('[data-svg-action="applyCrop"]').click();await page.locator('[data-svg-action="saveCrop"]').click();const state=await page.evaluate(()=>JSON.parse(JSON.stringify(audit.doc)));assert.deepEqual(state.devices[0].svgCrop,[7,9,40,45]);assert.equal(state.devices[0].ports[0].id,'p');assert.equal(state.cables.length,1);pass('Manual mouse crop and precise ViewBox save preserve ports and cable references');
 const cropped=state.devices[0];
 assert.ok(cropped.svgAssetId&&cropped.svgOriginalAssetId);
 assert.notEqual(cropped.svgAssetId,cropped.svgOriginalAssetId);
 assert.equal(cropped.svgAssetVersion,manifest.symbols.find(e=>e.id==='washbasin').version);
 assert.equal(cropped.svg,undefined);
 assert.equal(cropped.svgOriginal,undefined);
 const roundTrip=await page.evaluate(state=>{
  const {doc}=audit.prepareRoomImport({doc:state});
  const d=doc.devices[0];
  const box=raw=>SvgEngine.viewBox(SvgEngine.parse(raw).documentElement.getAttribute('viewBox'));
  return {device:d,cables:doc.cables,current:box(audit.deviceArtwork(d)),original:box(audit.libraryAsset(d.svgOriginalAssetId))};
 },state);
 for(const key of ['svgAssetId','svgOriginalAssetId','svgAssetVersion','rotation','ports','svgCrop'])
  assert.deepEqual(roundTrip.device[key],cropped[key],key);
 assert.deepEqual(roundTrip.cables,state.cables);
 assert.deepEqual(roundTrip.current,[7,9,40,45]);
 assert.deepEqual(roundTrip.original,[0,0,85,70]);
 pass('Import preserves original and cropped artwork references, transform and connections');
 const bounds=await page.evaluate(()=>{const raw='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500"><g transform="translate(100 200) rotate(20)"><rect x="0" y="0" width="20" height="40" stroke="black" stroke-width="10" fill="white"/></g></svg>';return SvgEngine.bounds(raw)});assert.ok(bounds[0]<100&&bounds[1]<200&&bounds[2]>20&&bounds[3]>40);pass('Auto Trim includes nested transforms, stroke padding and real white elements');
 const rejects=await page.evaluate(()=>['<script/>','<foreignObject/>','<animateMotion/>','<rect onload="alert(1)"/>','<use href="https://evil.invalid/a"/>','<image href="data:image/svg+xml,x"/>','<rect style="fill:url(https://evil.invalid)"/>'].map(s=>SvgEngine.sanitize('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">'+s+'</svg>')===null));assert.ok(rejects.every(Boolean));pass('Scripts, events, executable elements and external resources are rejected');
 const dxf=await page.evaluate(raw=>{const d=audit.doc.devices[0];d.svg=raw;d.svgMode='stretch';d.stretchSvg=false;d.rotation=0;d.flipX=false;d.flipY=false;d.x=200;d.y=200;d.w=120;d.h=80;return audit.buildDXF()},fixture);assert.match(dxf,/ENTITIES/);
 // Device geometry is block-local. Resolve its INSERT before comparing world coordinates.
 const lines=dxf.trimEnd().split(/\r?\n/),entities=[];
 for(let i=0;i<lines.length;i+=2){
  const key=lines[i].trim(),value=lines[i+1];
  if(key==='0')entities.push({type:value});
  else if(entities.length)entities.at(-1)[key]=value;
 }
 const insert=entities.find(e=>e.type==='INSERT'&&Number(e[10])===200&&Number(e[20])===-200);
 assert.ok(insert,'device insertion at its center');
 const start=entities.findIndex(e=>e.type==='BLOCK'&&e[2]===insert[2]);
 const end=entities.findIndex((e,i)=>i>start&&e.type==='ENDBLK');
 assert.ok(start>=0&&end>start);
 const points=entities.slice(start+1,end).filter(e=>e.type==='LINE').flatMap(e=>
  [10,11].map(k=>[Number(insert[10])+Number(e[k]),Number(insert[20])+Number(e[k+10])]));
 for(const [x,y] of [[140,-160],[260,-160],[260,-240],[140,-240]])
  assert.ok(points.some(([a,b])=>Math.abs(a-x)<1e-6&&Math.abs(b-y)<1e-6),'stretch corner '+x+','+y);
 pass('DXF honors explicit Stretch even when legacy stretchSvg is false');
 await page.evaluate(()=>{audit.svgLibraryManager('a');audit.svgLibraryDetail('shower')});
 await page.locator('[data-svg-action="select"]').click();
 const replaced=await page.evaluate(()=>({device:audit.doc.devices[0],cables:audit.doc.cables}));
 assert.equal(replaced.device.svgAssetId,'shower');
 assert.equal(replaced.device.svgCrop,undefined);
 assert.equal(replaced.device.svgOriginalAssetId,undefined);
 assert.deepEqual(replaced.device.ports,cropped.ports);
 assert.deepEqual(replaced.cables,state.cables);
 pass('Library selection replaces artwork without deleting equipment connections');
 await page.evaluate(()=>{audit.svgLibraryManager();audit.svgLibraryDetail('refrigerator')});
 await page.locator('[data-svg-type="washbasin"]').check();
 await page.locator('[data-svg-action="assign"]').click();
 function assigned(){
  const d={kind:'washbasin',name:'Basin',ports:[]};
  audit.assignDefaultSvg(d);
  return d.svgAssetId;
 }
 assert.equal(await page.evaluate(assigned),'refrigerator');
 assert.equal(await page.evaluate(()=>audit.doc.devices[0].svgAssetId),'shower');
 await page.locator('#closeSheet').click();
 const other=await browser.newPage();
 other.on('pageerror',e=>errors.push(e.message));
 await other.goto(url);
 await other.waitForFunction(()=>window.__roomStartupReady&&window.audit);
 assert.equal(await other.evaluate(assigned),'washbasin');
 pass('Local assignment leaves existing devices and a fresh browser unchanged');
 let blocked=0;
 await other.route('**/assets/svg/**',r=>{blocked++;return r.fulfill({status:404,body:'missing'})});
 await other.reload();
 await other.waitForFunction(()=>window.__roomStartupReady&&window.audit);
 const fallback=await other.evaluate(async()=>{
  const before=audit.svgLibrary;
  await audit.loadPublishedSvgLibrary();
  return {unchanged:before===audit.svgLibrary,ids:Object.keys(audit.svgLibrary.assets).sort(),
   bundled:audit.libraryAsset('washbasin')===SvgLibraryBuiltin.assets.washbasin};
 });
 assert.ok(blocked>0&&fallback.unchanged&&fallback.bundled);
 assert.deepEqual(fallback.ids,expectedIds);
 assert.equal(await other.evaluate(assigned),'washbasin');
 pass('Missing published SVG files use the complete bundled release fallback');
 await page.setViewportSize({width:390,height:844});
 await page.locator('#menuBtn').click();
 await page.locator('[data-act="svgLibraryMenu"]').click();
 const gridIds=await page.locator('#svgLibraryGrid [data-svg-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.svgId).sort());
 assert.deepEqual(gridIds,await page.evaluate(()=>audit.libraryEntries().map(e=>e.id).sort()));
 assert.deepEqual(gridIds.filter(id=>expectedIds.includes(id)),expectedIds);
 assert.ok(gridIds.includes(cropped.svgAssetId),'local crop remains available');
 fs.mkdirSync(process.env.TEST_ARTIFACT_DIR||path.join(root,'..','test-artifacts'),{recursive:true});await page.screenshot({path:path.join(process.env.TEST_ARTIFACT_DIR||path.join(root,'..','test-artifacts'),'svg-library-mobile.png')});pass('Mobile library entry and grid work at 390px');
 assert.deepEqual(errors,[]);pass('No browser runtime errors');console.log(`${passes.length} browser scenarios passed`);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(server)server.close()});
