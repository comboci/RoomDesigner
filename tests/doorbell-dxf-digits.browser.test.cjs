'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'), out=process.env.TEST_ARTIFACT_DIR||path.join(root,'work','doorbell-dxf-digits');
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)),p=path.resolve(root,f);if(!p.startsWith(root+path.sep)){res.writeHead(404).end();return}
try{const bytes=fs.readFileSync(p);res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(f)?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'}).end(bytes);}catch{res.writeHead(404).end()}});
const cases=[
 ['DB-P-AL','012','iconic'],['DB-P-AL','۰۱۲','iconic'],['DB-P-AL','٠١٢','iconic'],['DB-P-AL','0۱٢','iconic'],
 ['DB-P-AZ','012','iconic'],['DB-P-AZ','۰۱۲','iconic']
];
function blockText(raw){
 const lines=raw.trimEnd().split(/\r?\n/), blocks=new Map();let block=null;
 for(let i=0;i<lines.length;i+=2){
  if(lines[i]!=='0')continue;
  const type=lines[i+1];let end=i+2;while(end<lines.length&&lines[end]!=='0')end+=2;
  const pairs={};for(let k=i+2;k<end;k+=2)pairs[lines[k]]=lines[k+1];
  if(type==='BLOCK'){block=pairs[2];blocks.set(block,[]);}
  if(block&&type==='TEXT')blocks.get(block).push({text:pairs[1],x:Number(pairs[11]),y:Number(pairs[21]),height:Number(pairs[40]),angle:Number(pairs[50])});
  if(type==='ENDBLK')block=null;
 }
 return blocks;
}
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
b=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});
const ctx=await b.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
await ctx.addInitScript(()=>{window.showSaveFilePicker=undefined;localStorage.setItem('rd_active_user','Synthetic Audit');localStorage.setItem('rd_storage_reset_physical_v1','done');localStorage.setItem('rd_connection_model','physical-connections-1');localStorage.setItem('rd_equipment_release','lighting-equipment-1')});
const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());await p.goto(url);await p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
const db=p.locator('[data-section="doorbells"]');await db.locator('summary').click();const props=p.locator('#deskProperties');
for(let i=0;i<cases.length;i++){
 const [code,digits,mode]=cases[i],tile=db.locator('[data-desk-add][data-symbol-code="'+code+'"]');
 assert.equal(await tile.count(),1,code);await tile.click();
 const tab=props.locator('[data-inspector-tab="lighting"]');if(await tab.count())await tab.click();
 await props.locator('[data-desk-prop="roomNumber"]').fill(digits);
 if(i===1){
  await props.locator('[data-inspector-tab="general"]').click();
  const width=props.locator('[data-desk-prop="w"]');await width.fill('85');await width.press('Tab');
  const angle=props.locator('[data-desk-prop="rotation"]');await angle.fill('30');await angle.press('Tab');
  await p.waitForFunction(()=>{const d=JSON.parse(localStorage.getItem('rd_last')).devices.at(-1);return d.w===85&&d.rotation===30});
 }
 await p.waitForFunction(([n,code,digits,mode])=>{const a=JSON.parse(localStorage.getItem('rd_last')||'{}').devices, d=a?.at(-1);return a?.length===n&&d?.code===code&&d?.roomNumber===digits&&d?.displayMode===mode},[i+1,code,digits,mode]);
}
const data=await p.evaluate(()=>JSON.parse(localStorage.getItem('rd_last')).devices);
assert.deepEqual(data.map(x=>[x.code,x.roomNumber,x.displayMode]),cases);
const artwork=await p.evaluate(async ids=>Promise.all(ids.map(async id=>{
 const img=document.getElementById('drawing').querySelector('[data-kind="device"][data-id="'+id+'"] image');
 const raw=await (await fetch(img.getAttribute('href'))).text();
 const root=new DOMParser().parseFromString(raw,'image/svg+xml').documentElement;
 const text=[...root.querySelectorAll('text')].find(x=>[...x.children].every(y=>y.localName==='tspan')&&x.children.length===3);
 return {text:text.textContent,dy:[...text.children].map(c=>Number(c.getAttribute('dy'))),height:Number(text.getAttribute('font-size'))};
})),data.slice(0,4).map(x=>x.id));
assert.deepEqual(artwork.map(a=>a.text),cases.slice(0,4).map(x=>x[1]));

const fileMenu=()=>p.locator('summary').filter({hasText:/^فایل$/}).click();
await fileMenu();const dxf=p.waitForEvent('download');await p.locator('[data-desk-command=dxf]').click();await (await dxf).saveAs(path.join(out,'doorbell-digits.dxf'));
const blocks=blockText(fs.readFileSync(path.join(out,'doorbell-digits.dxf'),'utf8'));
const rows=cases.map(([code,digits,mode],i)=>({code,digits,mode,labels:blocks.get('RD_DEVICE_'+(i+1))||[]}));
console.log(JSON.stringify({version:await p.title(),rows}));
assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('rd_last')).devices.map(x=>[x.code,x.roomNumber,x.displayMode])),cases);
assert.deepEqual(errors,[]);
for(const row of rows){
 if(row.code==='DB-P-AL'){
  const glyphs=row.labels.filter(x=>/^\d$/.test(x.text));
  assert.deepEqual(glyphs.map(g=>g.text),['0','1','2'],'Stacked room numbers retain each digit and leading zero');
  for(const g of glyphs)assert.ok(g.height>0);
 }else assert.ok(row.labels.some(x=>x.text==='012'),'Horizontal room number remains a single DXF TEXT');
}
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' vs '+expected);
const plain=rows[0].labels.filter(g=>/^\d$/.test(g.text)), turned=rows[1].labels.filter(g=>/^\d$/.test(g.text));
const theta=Math.PI/6;
assert.equal(data[1].w,85);assert.equal(data[1].rotation,30);
for(let i=1;i<3;i++){
 const plainDy=artwork[0].dy.slice(0,i+1).reduce((a,v)=>a+v,0);
 const turnedDy=artwork[1].dy.slice(0,i+1).reduce((a,v)=>a+v,0);
 assert.ok(plainDy>0&&turnedDy>0);
 close(plain[i].x,plain[0].x);close(plain[0].y-plain[i].y,plainDy);
 close(turned[i].x-turned[0].x,-turnedDy*Math.sin(theta));
 close(turned[i].y-turned[0].y,-turnedDy*Math.cos(theta));
 close(turned[i].angle,-30);close(turned[i].height,artwork[1].height);
}
console.log('PASS: stacked DXF room digits, rotated/resized anchors, exact digits, unchanged horizontal TEXT and stored labels.');
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
