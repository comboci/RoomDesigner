'use strict';
// Authored only: do not execute before the final authorized CI.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html');
 if(!file.startsWith(root+path.sep)){res.writeHead(404).end();return}
 try{res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(fs.readFileSync(file))}catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
 browser=await chromium.launch({headless:true,...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});
 const context=await browser.newContext({acceptDownloads:true,viewport:process.argv.includes('--mobile')?{width:390,height:844}:{width:1440,height:1000}});
 await context.addInitScript(()=>{localStorage.setItem('rd_storage_reset_physical_v1','done');localStorage.setItem('rd_recovery_hold_v469','synthetic-review');localStorage.setItem('rd_last','x'.repeat(1000001)+' فارسی 😀')});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/');
 const panel=page.locator('.equipment-migration-block'),prepare=panel.getByRole('button',{name:'آماده‌سازی شواهد چندفایلی (فقط خواندن)',exact:true}),verify=panel.getByRole('button',{name:'بازخوانی همه قطعات',exact:true});
 await prepare.waitFor({state:'visible'});
 const snapshot=()=>page.evaluate(async()=>{const db=await RoomStorageSafety.openExistingRecoveryDb(indexedDB);try{return {values:RoomStorageSafety.captureRecoveryHoldValues(localStorage),authority:await RoomStorageSafety.readWorkspaceAuthority(db)}}finally{db.close()}});
 const before=await snapshot();await prepare.click();
 await page.waitForFunction(()=>[...document.querySelectorAll('.equipment-migration-block button')].some(b=>b.textContent==='بازخوانی همه قطعات'&&!b.disabled));
 const buttons=panel.getByRole('button',{name:/^دانلود قطعه /}),count=await buttons.count();assert.ok(count>2);
 const files=[];
 for(let i=0;i<count;i++){const [download]=await Promise.all([page.waitForEvent('download'),buttons.nth(i).click()]);files.push({name:download.suggestedFilename(),mimeType:'application/json',buffer:fs.readFileSync(await download.path())})}
 const expected=await page.evaluate(({values,authority})=>RoomStorageSafety.makeRecoveryHoldReviewParts(values,authority),before);
 assert.deepEqual(files.map(f=>f.buffer.toString('utf8')),expected);
 async function reopen(payload,success){
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),verify.click()]);assert.equal(chooser.isMultiple(),true);await chooser.setFiles(payload);
  await panel.getByText(success?'تمام قطعات با شواهد فعلی تطبیق دارند. قفل و داده‌ها بدون تغییر باقی مانده‌اند.':/^بازخوانی تأیید نشد:/).waitFor({state:'visible'});
  await page.waitForFunction(()=>[...document.querySelectorAll('.equipment-migration-block button')].some(b=>b.textContent==='بازخوانی همه قطعات'&&!b.disabled));
  assert.equal(await page.evaluate(()=>localStorage.getItem('rd_recovery_hold_v469')),'synthetic-review')
 }
 await reopen([...files].reverse(),true);assert.deepEqual(await snapshot(),before);
 await reopen(files.slice(1),false);assert.deepEqual(await snapshot(),before);
 await reopen([{...files[0],buffer:Buffer.concat([files[0].buffer,Buffer.from(' ')])},...files.slice(1)],false);assert.deepEqual(await snapshot(),before);
 await page.evaluate(()=>localStorage.setItem('rd_last','changed synthetic fixture'));
 await reopen(files,false);assert.equal((await snapshot()).values.rd_last,'changed synthetic fixture');
 await page.evaluate(()=>localStorage.setItem('rd_last','x'.repeat(1000001)+' فارسی 😀'));
 await page.evaluate(async()=>{const db=await RoomStorageSafety.openExistingRecoveryDb(indexedDB);try{await new Promise((resolve,reject)=>{const tx=db.transaction('backups','readwrite');tx.objectStore('backups').put('changed synthetic mirror','last');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)})}finally{db.close()}});
 const changed=await snapshot();await reopen(files,false);assert.deepEqual(await snapshot(),changed);
 assert.deepEqual(errors,[]);console.log('PASS RD475 multipart browser download/reopen and hold preservation');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
