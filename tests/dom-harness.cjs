'use strict';
const {JSDOM}=require('jsdom'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {root}=require('./model-harness.cjs');
async function boot(){
 const raw=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const dom=new JSDOM(raw,{url:'https://audit.local',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window;
 w.matchMedia=()=>({matches:false,addEventListener(){}});w.structuredClone=structuredClone;w.confirm=()=>true;
 Object.defineProperty(w,'indexedDB',{value:new (require('fake-indexeddb').IDBFactory)()});
 // DOM-only tests deliberately do not claim SVG layout or browser acceptance.
 const matrix={a:1,b:0,c:0,d:1,e:0,f:0,inverse(){return this},multiply(){return this}};
 w.SVGElement.prototype.createSVGPoint=()=>({x:0,y:0,matrixTransform(){return {x:this.x,y:this.y}}});w.SVGElement.prototype.getScreenCTM=()=>matrix;w.SVGElement.prototype.getCTM=()=>matrix;w.SVGElement.prototype.getBBox=()=>({x:0,y:0,width:0,height:0});
 Object.defineProperty(w.navigator,'locks',{value:{request:async(_name,_options,fn)=>fn({name:'test-writer'})}});
 w.localStorage.setItem('rd_active_user','Regression');

 const expose=`window.audit={get doc(){return doc},set doc(v){doc=v},get selection(){return selection},set selection(v){selection=v},get catalog(){return catalog},get history(){return history},render,addDevice,prepareRoomImport,performUndo,snapshot,revisionMenu,groupAllSelected,ungroupSelected,applyRevisionViewState};`;
 const context=dom.getInternalVMContext();let mainCount=0;
 try{
  for(const node of w.document.scripts){
   if((node.type&&node.type!=='text/javascript')||node.hasAttribute('async')||node.hasAttribute('defer'))throw Error('Unsupported script scheduling in DOM harness');
   const src=node.getAttribute('src');
   if(src){
    const target=new URL(src,w.location.href),filename=path.resolve(root,'.'+decodeURIComponent(target.pathname));
    if(target.origin!==w.location.origin||!filename.startsWith(root+path.sep))throw Error('Test harness does not load external scripts: '+src);
    Object.defineProperty(w.document,'currentScript',{value:node,configurable:true});
    try{vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename})}finally{delete w.document.currentScript}
   }else if(node.text.includes('const writer=await RoomStorageSafety.acquireWriter')){
    if(++mainCount!==1||!node.text.trimEnd().endsWith('})();'))throw Error('Unrecognized editor bootstrap');
    // Wait for the real startup's background reads before tests may close the window.
    const archiveCall="offerMigrationArchive().catch(error=>notify('بررسی آرشیوهای بازیابی ناموفق بود: '+String(error?.message||error)));",libraryCall='loadPublishedSvgLibrary();';
    const tail=archiveCall+'\nworkspaceRecoveryOffered=true;\n'+libraryCall;
    const source=node.text.trimEnd().slice(0,-5);
    if(source.split(tail).length!==2)throw Error('Unrecognized background startup sequence');
    const instrumented=source.replace(tail,'const archiveStartup='+archiveCall+'\nworkspaceRecoveryOffered=true;\nconst libraryStartup='+libraryCall+'\nawait Promise.all([archiveStartup,libraryStartup]);');
    await vm.runInContext(instrumented+expose+'})();',context,{filename:'index.html#editor'});
   }else vm.runInContext(node.text,context,{filename:'index.html#bootstrap'});
  }
 }catch(error){w.close();throw error}
 if(mainCount!==1){w.close();throw Error('Missing editor bootstrap')}
 if(!w.audit){const reason=[...w.document.querySelectorAll('[role=alert],#rdCrossStoreStartupGate')].map(e=>e.textContent).join(' | ');w.close();throw Error('Application did not finish startup: '+reason)}
 return {w,a:w.audit,close:()=>w.close()};
}
module.exports={boot};
