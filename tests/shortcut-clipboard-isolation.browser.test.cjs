'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.join(__dirname,'..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)),p=path.resolve(root,f);if(!p.startsWith(root+path.sep)){res.writeHead(404).end();return}
try{res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(f)?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'}).end(fs.readFileSync(p));}catch{res.end()}});
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
b=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});console.log(b.version());
const d=(id,name,x,layerId='main')=>({id,kind:'bed',name,x,y:260,w:115,h:85,rotation:0,ports:[],layerId});
for(const mode of ['unlocked','locked','empty']){
 const ctx=await b.newContext({viewport:{width:1440,height:1000}}),errors=[];
 const a=d('a','Copied A',200),l=mode==='locked'?'guard':'main';
 const doc={schema:'room-designer/v0.3',name:'Shortcut clipboard audit',id:'shortcut-clipboard-audit',connectionModel:'physical-connections-1',equipmentRelease:'lighting-equipment-1',devices:[a],walls:[],cables:[],layers:[{id:'main',name:'Main',visible:true,locked:false},{id:'guard',name:'Guard',visible:true,locked:true}],activeLayer:'main'};
 const shortcuts=[{id:'savedB',name:'Saved B',data:{devices:[d('b','Saved B',370,l)],walls:[],cables:[],connectionModel:doc.connectionModel,equipmentRelease:doc.equipmentRelease}}];
 await ctx.addInitScript(f=>{if(localStorage.getItem('rd_active_user'))return;for(const [k,v] of Object.entries(f))localStorage.setItem(k,v)},{rd_active_user:'Synthetic Audit',rd_storage_reset_physical_v1:'done',rd_connection_model:doc.connectionModel,rd_equipment_release:doc.equipmentRelease,rd_last:JSON.stringify(doc),rd_shortcuts:JSON.stringify(shortcuts)});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
 const ready=()=>p.waitForFunction(()=>window.__roomStartupReady&&!document.querySelector('#roomWriterBlocked'));
 await p.goto(url);await ready();
 const raw=()=>p.evaluate(()=>localStorage.getItem('rd_last'));
 const read=async()=>JSON.parse(await raw()).devices;
 const count=n=>p.waitForFunction(n=>JSON.parse(localStorage.getItem('rd_last')).devices.length===n,n);
 const paste=p.locator('header [data-clip=paste]');
 assert.equal(await paste.isDisabled(),true);
 const key=async k=>{await p.locator('#canvas').evaluate(el=>{document.activeElement?.blur();});await p.keyboard.press(k);};
 if(mode!=='empty'){await p.locator('[data-tree-kind=device][data-tree-id=a]').click();await key('Control+c');await key('Control+v');await count(2);assert.equal((await read()).at(-1).x,230)}
 await p.setViewportSize({width:450,height:850});await p.locator('#menuBtn').click();await p.locator('[data-act=shortcuts]').click();await p.locator('[data-shortcut-id=savedB][data-shortcut-action=insert]').click();
 await p.setViewportSize({width:1440,height:1000});
 if(mode==='locked'){await p.waitForTimeout(320);assert.deepEqual((await read()).map(x=>x.name),['Copied A','Copied A']);}
 else{await count(mode==='empty'?2:3);const inserted=(await read()).at(-1);assert.deepEqual([inserted.name,inserted.x],['Saved B',400]);}
 assert.equal(await paste.isDisabled(),mode==='empty');
 await key('Control+v');
 if(mode==='empty'){await p.waitForTimeout(320);assert.deepEqual((await read()).map(x=>x.name),['Copied A','Saved B']);}
 else{
  // Layer B is still locked in the rejected attempt; clipboard A targets Main.
  let waitError;try{await count(mode==='locked'?3:4)}catch(e){waitError=e}
  const out=await read();console.log(JSON.stringify({mode,result:out.map(x=>[x.name,x.x])}));
  assert.ifError(waitError);assert.deepEqual([out.at(-1).name,out.at(-1).x],['Copied A',260]);
  await key('Control+z');await count(out.length-1);await key('Control+Shift+z');await count(out.length);
 }
 const expected=await read();assert.equal(new Set(expected.map(x=>x.id)).size,expected.length);
 await p.reload();await ready();assert.deepEqual(await read(),expected);assert.deepEqual(errors,[]);await ctx.close();
 console.log('PASS '+mode+' shortcut insertion preserves clipboard and reload');
}
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
