/* Detail leader routing: prefer simple orthogonal routes with clean endpoint leads. */
(function(g){
 const cache=new Map();
 const EPS=.001,MAX_SEARCH_RECTS=1000,MAX_PORT_PROJECTIONS=160;
 function rect(r){
  if(r&&Number.isFinite(r.minX))return r;
  return {minX:r.x,maxX:r.x+r.w,minY:r.y,maxY:r.y+r.h};
 }
 function points(box){
  const out=[],fractions=[.25,.5,.75];
  for(const t of fractions){
   out.push(['left',{x:box.x,y:box.y+box.h*t}],['right',{x:box.x+box.w,y:box.y+box.h*t}],['top',{x:box.x+box.w*t,y:box.y}],['bottom',{x:box.x+box.w*t,y:box.y+box.h}]);
  }
  return out;
 }
 function step(p,side,n){
  if(side==='left')return{x:p.x-n,y:p.y};
  if(side==='right')return{x:p.x+n,y:p.y};
  if(side==='top')return{x:p.x,y:p.y-n};
  return{x:p.x,y:p.y+n};
 }
 function simplify(path){
  const out=[];
  for(const p of path){
   if(out.length&&p.x===out.at(-1).x&&p.y===out.at(-1).y)continue;
   out.push({x:p.x,y:p.y});
   while(out.length>=3){
    const a=out.at(-3),b=out.at(-2),c=out.at(-1);
    if(!((a.x===b.x&&b.x===c.x)||(a.y===b.y&&b.y===c.y)))break;
    out.splice(out.length-2,1);
    if(a.x===c.x&&a.y===c.y)out.pop();
   }
  }
  return out;
 }
 function segmentHitsRect(a,b,r,pad=0){
  r=rect(r);const minX=r.minX-pad,maxX=r.maxX+pad,minY=r.minY-pad,maxY=r.maxY+pad;
  if(a.x===b.x){
   if(a.x<=minX||a.x>=maxX)return false;
   const lo=Math.min(a.y,b.y),hi=Math.max(a.y,b.y);return hi>minY&&lo<maxY;
  }
  if(a.y===b.y){
   if(a.y<=minY||a.y>=maxY)return false;
   const lo=Math.min(a.x,b.x),hi=Math.max(a.x,b.x);return hi>minX&&lo<maxX;
  }
  return false;
 }
 function hits(path,rects,pad=0){
  let n=0;
  for(let i=1;i<path.length;i++)for(const r of rects)if(segmentHitsRect(path[i-1],path[i],r,pad))n++;
  return n;
 }
 function bends(path){
  let n=0;
  for(let i=1;i<path.length-1;i++){
   const a=path[i-1],b=path[i],c=path[i+1];
   if(Math.abs((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x))>EPS)n++;
  }
  return n;
 }
 function length(path){let n=0;for(let i=1;i<path.length;i++)n+=Math.abs(path[i].x-path[i-1].x)+Math.abs(path[i].y-path[i-1].y);return n}
 function shortPenalty(path){
  let n=0;
  for(let i=1;i<path.length;i++){
   const s=Math.abs(path[i].x-path[i-1].x)+Math.abs(path[i].y-path[i-1].y);
   if(s<18)n+=(18-s)*40;
  }
  return n;
 }
 function facingPenalty(side,p,target){
  const cx=target.x+target.w/2,cy=target.y+target.h/2,dx=cx-p.x,dy=cy-p.y;
  if(side==='left')return dx<0?0:120;
  if(side==='right')return dx>0?0:120;
  if(side==='top')return dy<0?0:120;
  return dy>0?0:120;
 }
 function adaptivePorts(box,other,rects){
  const out=[],otherBox=rect(other);
  for(const side of ['left','right','top','bottom']){
   const horizontal=side==='left'||side==='right',lo=horizontal?box.y:box.x,span=horizontal?box.h:box.w,hi=lo+span;
   if(!(span>0))continue;
   const edge=side==='left'?box.x:side==='right'?box.x+box.w:side==='top'?box.y:box.y+box.h;
   const otherLo=horizontal?otherBox.minY:otherBox.minX,otherHi=horizontal?otherBox.maxY:otherBox.maxX,center=(otherLo+otherHi)/2;
   // Do not erase real openings near the corners of compact panels.
   const inset=Math.min(span*.02,EPS*2);
   const clamp=v=>Math.max(lo+inset,Math.min(hi-inset,v));
   const values=[.1,.25,.5,.75,.9].map(f=>lo+span*f).concat([clamp(center),clamp(otherLo),clamp(otherHi)]);
   // The intervals between nearby obstacle projections supply additional anchors in narrow openings.
   const edges=[lo,hi];
   for(const r of rects){
    const near=side==='left'?r.minX<edge&&r.maxX>=edge-18:side==='right'?r.maxX>edge&&r.minX<=edge+18:side==='top'?r.minY<edge&&r.maxY>=edge-18:r.maxY>edge&&r.minY<=edge+18;
    if(!near)continue;
    const a=horizontal?r.minY:r.minX,b=horizontal?r.maxY:r.maxX;
    if(a>lo&&a<hi)edges.push(a);if(b>lo&&b<hi)edges.push(b);
   }
   edges.sort((a,b)=>a-b);
   for(let i=1;i<edges.length;i++)if(edges[i]-edges[i-1]>EPS*4)values.push(clamp((edges[i]+edges[i-1])/2));
   const unique=[...new Set(values.map(v=>Math.round(v*10000)/10000))].filter(v=>v>lo&&v<hi).sort((a,b)=>Math.abs(a-center)-Math.abs(b-center));
   // Limit the number of alternatives per side, prioritizing the nearest usable points.
   let accepted=0;
   for(const v of unique.slice(0,MAX_PORT_PROJECTIONS)){
    const p=horizontal?{x:edge,y:v}:{x:v,y:edge};
    const leads=[18,9,4,1,.25].filter(n=>!hits([p,step(p,side,n)],rects));
    if(!leads.length)continue;
    out.push({side,p,leads:[...new Set([leads[0],leads.at(-1)])]});
    if(++accepted>=10)break;
   }
  }
  return out;
 }
 function route(source,target,walls,devices=[],options={}){
  const key=JSON.stringify([source,target,walls,devices,!!options.quick]);if(cache.has(key))return cache.get(key);
  const wallRects=walls.map((w,i)=>{
   const pad=Math.max(2,(Number(w.width)||0)/2);
   return {id:'wall-'+i,minX:Math.min(w.a.x,w.b.x)-pad,maxX:Math.max(w.a.x,w.b.x)+pad,minY:Math.min(w.a.y,w.b.y)-pad,maxY:Math.max(w.a.y,w.b.y)+pad};
  });
  const deviceRects=devices.map((d,i)=>({...rect(d),id:'device-'+i}));
  const endpointRect=(d,id)=>({...rect(d),id});
  const rects=[...wallRects,...deviceRects,endpointRect(source,'source'),endpointRect(target,'target')];
  const lead=18,starts=points(source),ends=points(target);
  let best=null,bestScore=Infinity;
  function consider(path,side,a,endSide,b,routed){
   // Test complete, simplified paths — including merged straight segments and endpoint leads.
   if(path.length<2||path.some((p,i)=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||(i>0&&p.x!==path[i-1].x&&p.y!==path[i-1].y))||Math.hypot(path[0].x-path.at(-1).x,path[0].y-path.at(-1).y)<EPS||hits(path,rects)>0)return;
   const score=bends(path)*(routed?150:110)+shortPenalty(path)*(routed?2:1)+length(path)+facingPenalty(side,a,target)+facingPenalty(endSide,b,source);
   if(score<bestScore){bestScore=score;best=path}
  }
  for(const [side,a] of starts)for(const [endSide,b] of ends){
   const s=step(a,side,lead),t=step(b,endSide,lead);
   consider(simplify([a,s,{x:t.x,y:s.y},t,b]),side,a,endSide,b,false);
   consider(simplify([a,s,{x:s.x,y:t.y},t,b]),side,a,endSide,b,false);
  }
  // Preserve the existing resource limit: the fast direct pass is allowed,
  // but neither adaptive search nor the grid fallback may exceed the rectangle budget.
  if(!best&&rects.length<=MAX_SEARCH_RECTS){
   const from=adaptivePorts(source,target,rects),to=adaptivePorts(target,source,rects),pairs=[];
   for(const a of from)for(const b of to)pairs.push({a,b,score:Math.abs(a.p.x-b.p.x)+Math.abs(a.p.y-b.p.y)+facingPenalty(a.side,a.p,target)+facingPenalty(b.side,b.p,source)});
   pairs.sort((a,b)=>a.score-b.score);
   for(const {a,b} of pairs.slice(0,options.quick?160:640)){
    for(const sl of a.leads)for(const tl of b.leads){
     const s=step(a.p,a.side,sl),t=step(b.p,b.side,tl);
     consider(simplify([a.p,s,{x:t.x,y:s.y},t,b.p]),a.side,a.p,b.side,b.p,false);
     consider(simplify([a.p,s,{x:s.x,y:t.y},t,b.p]),a.side,a.p,b.side,b.p,false);
    }
   }
   // Try an extra orthogonal lane around close obstacles without requiring a 20-unit exit.
   if(!best&&!options.quick){
    for(const {a,b} of pairs.slice(0,96)){
     const s=step(a.p,a.side,a.leads.at(-1)),t=step(b.p,b.side,b.leads.at(-1));
     const lanes=(axis)=>{
      const center=(s[axis]+t[axis])/2,keys=axis==='x'?['minX','maxX']:['minY','maxY'];
      return [...new Set(rects.flatMap(r=>keys.map(k=>r[k])))].sort((x,y)=>Math.abs(x-center)-Math.abs(y-center)).slice(0,12);
     };
     for(const x of lanes('x'))consider(simplify([a.p,s,{x,y:s.y},{x,y:t.y},t,b.p]),a.side,a.p,b.side,b.p,true);
     for(const y of lanes('y'))consider(simplify([a.p,s,{x:s.x,y},{x:t.x,y},t,b.p]),a.side,a.p,b.side,b.p,true);
    }
   }
  }
  if(!best&&!options.quick&&rects.length<=MAX_SEARCH_RECTS){
   for(const [side,a] of starts)for(const [endSide,b] of ends){
    const path=g.CableRouting.safeRoute({a,b,sourceSide:side,targetSide:endSide,sourceId:'source',targetId:'target',rects});
    if(path)consider(simplify(path),side,a,endSide,b,true);
   }
  }
  if(cache.size>100)cache.clear();cache.set(key,best);return best;
 }
 // A leader is an annotation, not a cable. If no collision-free route exists,
 // provide a deterministic, editable guide without claiming it is obstacle-free.
 function fallback(source,target,waypoints=[]){
  const middle=waypoints.filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
  const starts=points(source),ends=points(target),rects=[rect(source),rect(target)];
  const distinct=path=>path.filter((p,i)=>i===0||Math.hypot(p.x-path[i-1].x,p.y-path[i-1].y)>EPS).map(p=>({x:p.x,y:p.y}));
  let best=null,bestScore=Infinity;
  for(const [side,a] of starts)for(const [endSide,b] of ends){
   const s=step(a,side,12),t=step(b,endSide,12);
   const candidates=middle.length?[[a,...middle,b]]:[[a,s,{x:t.x,y:s.y},t,b],[a,s,{x:s.x,y:t.y},t,b]];
   for(const candidate of candidates){
    const path=distinct(candidate);if(path.length<2)continue;
    const score=middle.length?Math.hypot(a.x-middle[0].x,a.y-middle[0].y)+Math.hypot(b.x-middle.at(-1).x,b.y-middle.at(-1).y):hits(path,rects)*100000+bends(path)*25+length(path)+facingPenalty(side,a,target)+facingPenalty(endSide,b,source);
    if(score<bestScore){bestScore=score;best=path}
   }
  }
  return best;
 }
 g.DetailRouting={route,fallback};if(typeof module!=='undefined')module.exports=g.DetailRouting;
})(globalThis);
