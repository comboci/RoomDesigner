/* Shared display/export geometry, independent of the stored connection graph. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RoomDrawingGeometry=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const EPS=1e-8,LIMIT=500000;
 function doorGeometry(d){
  const left=d.x-d.w/2,x=left+4,y=d.y+d.h/2-9,leaf=Math.max(1,d.h-10.5),rx=Math.max(1,d.w*.78-4),opening=Math.max(12,d.w*.78);
  const arc=Array.from({length:49},(_,i)=>{const a=-Math.PI/2+i*Math.PI/96;return {x:x+rx*Math.cos(a),y:y+leaf*Math.sin(a)}});
  return {left,hinge:{x,y},leaf,rx,opening,arc,swing:'M'+x+' '+(y-leaf)+' A'+rx+' '+leaf+' 0 0 1 '+(x+rx)+' '+y,mask:{x:left-8,y:y-6,w:opening+16,h:12}};
 }
 function inverse(p,d){const t=(Number(d.rotation)||0)*Math.PI/180,c=Math.cos(t),s=Math.sin(t),x=p.x-d.x,y=p.y-d.y;return {x:d.x+(x*c+y*s)*(d.flipX?-1:1),y:d.y+(-x*s+y*c)*(d.flipY?-1:1)}}
 function visibleWallSegments(w,doors=[]){
  let intervals=[[0,1]];
  for(const d of doors){
   const a=inverse(w.a,d),b=inverse(w.b,d),r=doorGeometry(d).mask;let lo=0,hi=1,valid=true;
   for(const [v,delta,min,max] of [[a.x,b.x-a.x,r.x,r.x+r.w],[a.y,b.y-a.y,r.y,r.y+r.h]]){
    if(Math.abs(delta)<EPS){if(v<min||v>max){valid=false;break}continue}
    const x=(min-v)/delta,y=(max-v)/delta;lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));if(hi-lo<=EPS){valid=false;break}
   }
   if(!valid)continue;
   const next=[];for(const [a,b] of intervals){if(hi<=a||lo>=b){next.push([a,b]);continue}if(lo>a+EPS)next.push([a,lo]);if(hi<b-EPS)next.push([hi,b])}intervals=next;
  }
  const at=t=>({x:w.a.x+(w.b.x-w.a.x)*t,y:w.a.y+(w.b.y-w.a.y)*t});
  return intervals.map(([a,b])=>[at(a),at(b)]);
 }
 const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
 // An internal bend has two incident rays, unlike an actual cable end.
 function crossingSide(segment,t){
  if(t>EPS&&t<1-EPS)return {before:segment,after:segment,offset:t*segment.len,distance:segment.start+t*segment.len};
  const before=t<=EPS?segment.prev:segment,after=t<=EPS?segment:segment.next;
  if(!before||!after)return null;
  return {before,after,offset:before.len,distance:after.start};
 }
 function raysAlternate(a,b){
  const rays=[a.before,a.after,b.before,b.after].map((s,i)=>({
   angle:Math.atan2(i%2?s.dy:-s.dy,i%2?s.dx:-s.dx),route:i>>1
  })).sort((a,b)=>a.angle-b.angle);
  return rays.every((ray,i)=>{
   const next=rays[(i+1)%4],gap=next.angle-ray.angle+(i===3?2*Math.PI:0);
   return ray.route!==next.route&&gap>EPS;
  });
 }
 function wireJumpPaths(routes){
  const paths=new Map();if(routes.length<2)return {paths,limited:false};
  const segments=[],hits=new Map(),routeDistances=[];
  for(let r=0;r<routes.length;r++){
   const pts=routes[r].points,distances=[0];let prev=null,distance=0;
   for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    if(!Number.isFinite(len)||len<EPS){distances.push(distance);if(!Number.isFinite(len))prev=null;continue}
    const s={r,i,a,b,dx,dy,len,start:distance,minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minY:Math.min(a.y,b.y),maxY:Math.max(a.y,b.y)};
    if(prev&&Math.hypot(prev.b.x-a.x,prev.b.y-a.y)<EPS){s.prev=prev;prev.next=s}
    prev=s;segments.push(s);distance+=len;distances.push(distance);
    if(segments.length>LIMIT)return {paths,limited:true};
   }
   routeDistances.push(distances);
  }
  segments.sort((a,b)=>a.minX-b.minX||a.r-b.r||a.i-b.i);let active=[],comparisons=0;
  for(const s of segments){const next=[];for(const q of active){
   if(++comparisons>LIMIT)return {paths,limited:true};
   if(q.maxX<s.minX-EPS)continue;next.push(q);
   if(q.r===s.r||q.maxY<s.minY||s.maxY<q.minY)continue;
   const den=cross(s.dx,s.dy,q.dx,q.dy);if(Math.abs(den)<=EPS*s.len*q.len)continue;
   const x=q.a.x-s.a.x,y=q.a.y-s.a.y,t=cross(x,y,q.dx,q.dy)/den,u=cross(x,y,s.dx,s.dy)/den;
   if(t<-EPS||t>1+EPS||u<-EPS||u>1+EPS)continue;
   const a=crossingSide(s,t),b=crossingSide(q,u);
   if(!a||!b)continue;
   // At a bend, alternating rays distinguish a through crossing from a touch.
   if((a.before!==a.after||b.before!==b.after)&&!raysAlternate(a,b))continue;
   const over=s.r>q.r?s:q,at=over===s?a:b,arr=hits.get(over.r)||[];
   arr.push(at);hits.set(over.r,arr);
  }next.push(s);active=next}
  const along=(s,d)=>({x:s.a.x+s.dx*d/s.len,y:s.a.y+s.dy*d/s.len});
  for(const [r,all] of hits){
   const {c,points}=routes[r],distances=routeDistances[r],out=[];
   const ordered=all.sort((a,b)=>a.distance-b.distance),crossings=[];
   for(const at of ordered)if(!crossings.length||at.distance-crossings.at(-1).distance>=.01)crossings.push(at);
   const desired=Math.max(6,Math.min(14,(Number(c.width)||2)*2.5));
   let i=0,changed=false;
   for(let k=0;k<crossings.length;k++){
    const at=crossings[k],{before,after,distance,offset}=at;
    const outgoing=before===after?offset:0;
    const radius=Math.min(desired,offset*.8,(after.len-outgoing)*.8,k?(distance-crossings[k-1].distance)*.4:Infinity,k+1<crossings.length?(crossings[k+1].distance-distance)*.4:Infinity);
    if(radius<1)continue;
    const a=along(before,offset-radius),b=along(after,outgoing+radius),length=Math.hypot(b.x-a.x,b.y-a.y);
    if(length<2)continue;
    const ux=(b.x-a.x)/length,uy=(b.y-a.y)/length,x=(a.x+b.x)/2,y=(a.y+b.y)/2;
    let nx=-uy,ny=ux;if(ny>EPS||(Math.abs(ny)<=EPS&&nx<0)){nx=-nx;ny=-ny}
    for(;i<points.length&&distances[i]<=distance-radius;i++)out.push(points[i]);
    for(let j=0;j<=16;j++){
     const angle=Math.PI-j*Math.PI/16,along=length/2*Math.cos(angle),away=length/2*Math.sin(angle);
     out.push(j===0?a:j===16?b:{x:x+ux*along+nx*away,y:y+uy*along+ny*away});
    }
    for(;i<points.length&&distances[i]<distance+radius;i++){}
    changed=true;
   }
   if(changed){for(;i<points.length;i++)out.push(points[i]);paths.set(c.id,out)}
  }return {paths,limited:false};
 }
 return {doorGeometry,visibleWallSegments,wireJumpPaths};
});
