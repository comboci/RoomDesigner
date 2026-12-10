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
 function wireJumpPaths(routes){
  const paths=new Map();if(routes.length<2)return {paths,limited:false};
  const segments=[],hits=new Map();
  for(let r=0;r<routes.length;r++){const pts=routes[r].points;for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(!Number.isFinite(len)||len<EPS)continue;
   segments.push({r,i,a,b,dx,dy,len,minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minY:Math.min(a.y,b.y),maxY:Math.max(a.y,b.y)});
   if(segments.length>LIMIT)return {paths,limited:true};
  }}
  segments.sort((a,b)=>a.minX-b.minX||a.r-b.r||a.i-b.i);let active=[],comparisons=0;
  for(const s of segments){const next=[];for(const q of active){
   if(++comparisons>LIMIT)return {paths,limited:true};
   if(q.maxX<s.minX-EPS)continue;next.push(q);
   if(q.r===s.r||q.maxY<s.minY||s.maxY<q.minY)continue;
   const den=cross(s.dx,s.dy,q.dx,q.dy);if(Math.abs(den)<=EPS*s.len*q.len)continue;
   const x=q.a.x-s.a.x,y=q.a.y-s.a.y,t=cross(x,y,q.dx,q.dy)/den,u=cross(x,y,s.dx,s.dy)/den;
   // Only proper interior crossings; shared endpoints and overlaps are not jumps.
   if(t<=EPS||t>=1-EPS||u<=EPS||u>=1-EPS)continue;
   const over=s.r>q.r?s:q,at=over===s?t:u,key=over.r+':'+over.i,arr=hits.get(key)||[];
   if(!arr.some(v=>Math.abs(v-at)*over.len<.01))arr.push(at);hits.set(key,arr);
  }next.push(s);active=next}
  for(let r=0;r<routes.length;r++){const {c,points}=routes[r],out=points.length?[points[0]]:[];let changed=false;
   for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],ts=hits.get(r+':'+i);
    if(ts&&ts.length){ts.sort((x,y)=>x-y);const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;
     let nx=-uy,ny=ux;if(ny>EPS||(Math.abs(ny)<=EPS&&nx<0)){nx=-nx;ny=-ny}
     const desired=Math.max(6,Math.min(14,(Number(c.width)||2)*2.5));
     for(let k=0;k<ts.length;k++){const t=ts[k],radius=Math.min(desired,t*len*.8,(1-t)*len*.8,k?(t-ts[k-1])*len*.4:Infinity,k+1<ts.length?(ts[k+1]-t)*len*.4:Infinity);if(radius<1)continue;
      changed=true;const x=a.x+t*dx,y=a.y+t*dy;
      for(let j=0;j<=16;j++){const angle=Math.PI-j*Math.PI/16,along=radius*Math.cos(angle),away=radius*Math.sin(angle);out.push({x:x+ux*along+nx*away,y:y+uy*along+ny*away})}
     }
    }out.push(b);
   }if(changed)paths.set(c.id,out);
  }return {paths,limited:false};
 }
 return {doorGeometry,visibleWallSegments,wireJumpPaths};
});
