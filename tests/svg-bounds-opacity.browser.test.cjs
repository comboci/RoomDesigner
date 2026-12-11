'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({...(process.env.TEST_BROWSER_PATH?{executablePath:process.env.TEST_BROWSER_PATH}:{})});try{
const page=await browser.newPage({viewport:{width:800,height:650}});
await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,'..','svg-engine.js'),'utf8')});
const result=await page.evaluate(()=>{
 const wrap=body=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">'+body+'</svg>';
 const shown='<rect x="20" y="24" width="50" height="40" fill="white" stroke="black" stroke-width="2"/>';
 const far='<rect x="850" y="850" width="50" height="40" fill="green"/>';
 const nested='<svg x="100" y="120" width="80" height="42" viewBox="10 20 40 21"><rect x="10" y="20" width="40" height="21" fill="navy"/></svg>';
 const s=wrap(shown);
 return {baseline:SvgEngine.bounds(s),group:SvgEngine.bounds(wrap(shown+'<g opacity="0"><g opacity="1">'+far+'</g></g>')),viaClass:SvgEngine.bounds(wrap(shown+'<style>.none{opacity:0}</style><g class="none">'+far+'</g>')),partial:SvgEngine.bounds(wrap(shown+'<g opacity=".01">'+far+'</g>')),root:SvgEngine.bounds(s.replace('viewBox=', 'opacity="0" viewBox=')),override:SvgEngine.bounds(wrap(shown+'<g visibility="hidden">'+far.replace('fill=', 'visibility="visible" fill=')+'</g>')),nested:SvgEngine.bounds(wrap(nested)),contain:SvgEngine.layout(wrap(nested),800,400,'fit'),stretch:SvgEngine.layout(wrap(nested),800,400,'stretch'),clip:SvgEngine.clipSegment({x:-10,y:15},{x:120,y:15},[0,0,100,30])};
});
console.log(JSON.stringify(result));
assert.deepEqual(result.group,result.baseline,'group opacity zero must not count in Auto Trim');
assert.deepEqual(result.viaClass,result.baseline,'safe CSS style mapped to opacity');
assert.equal(result.root,null);
assert.ok(result.partial[2]>800);assert.ok(result.override[2]>800);
assert.ok(result.nested[0]<100&&result.nested[1]<120&&result.nested[2]>=80&&result.nested[3]>=42);
assert.deepEqual([result.contain.x,result.contain.y,result.contain.sx,result.contain.sy],[200,0,.4,.4]);
assert.deepEqual([result.stretch.x,result.stretch.y,result.stretch.sx,result.stretch.sy],[0,0,.8,.4]);
assert.deepEqual(result.clip,[{x:0,y:15},{x:100,y:15}]);
console.log('PASS: visible-only bounds, white strokes, root/group styles, visible overrides, nested viewBox, fit/stretch, clipping');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
