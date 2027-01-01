// Interpolate one game sample only within the recorded portion of the track.
function observedGap(track,time,observation){
 if(!observation)return null;
 const {at,height}=observation;
 for(let i=1;i<track.length;i++){
  const [x,y]=track[i-1],[next,top]=track[i];
  if(next<=x||at<x||at>next)continue;
  const part=(at-x)/(next-x);
  if(i-1+part>time*60)return null;
  return y+(top-y)*part-height
 }
 return null
}
// Map warnings use distance remaining along the line in the game, before rounding.
const shortLimit=12;
function inspectTrack(track,time,distance,sample){
 const arm=80*.9144,last=distance-shortLimit;
 let block=null,burst=null,unknown=!sample,along=0,side=0,intervening=false;
 let burstSide=0,segment=null;
 const segments=[];
 // Collect only the intersecting stretches of the drawn track. Stretches after
 // first contact are projected overlap, not travel through the hillside.
 function visit(at,height,cross){
  if(at<=0||at>last||unknown)return;
  const ground=sample(at,cross);
  if(!Number.isFinite(ground)){unknown=true;return}
  const gap=height-ground;
  if(at>=arm&&gap<=20&&burst===null&&block===null){burst=at;burstSide=cross}
  if(burst!==null&&gap>20&&block===null)intervening=true;
  if(gap>0){segment=null;return}
  if(block===null)block=at;
  if(!segment){segment=[[at,cross]];segments.push(segment)}
  else {
   const prev=segment[segment.length-1];
   if(segment.length>1&&at-segment[segment.length-2][0]<5)segment[segment.length-1]=[at,cross];
   else if(prev[0]!==at)segment.push([at,cross])
  }
 }
 for(let i=1;i<track.length;i++){
  const [x0,y0,z0]=track[i-1],[x,y,z]=track[i];
  const fraction=Math.min(1,Math.max(0,time*60-(i-1)));
  const dx=(x-x0)*fraction,dz=(z-z0)*fraction,dy=(y-y0)*fraction;
  along=x0+dx;side=z0+dz;
  if(!unknown&&last>0&&x0<=last){
   const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)));
   // Evaluate both exact boundaries even if neither lies on a tick.
   for(let j=1;j<=count&&!unknown;j++){
    const start=x0+dx*(j-1)/count,end=x0+dx*j/count;
    if(start<arm&&end>=arm)visit(arm,y0+dy*((arm-x0)/dx),z0+dz*((arm-x0)/dx));
    if(start<last&&end>=last){
     const u=(last-x0)/dx;visit(last,y0+dy*u,z0+dz*u);break
    }
    if(end<=last)visit(end,y0+dy*j/count,z0+dz*j/count);
   }
  }
  if(fraction<1)break;
 }
 return {block,burst,burstSide,segments,unknown,intervening,along,side};
}
function positionOnMap(item,bearing,at,cross){
 const a=bearing*Math.PI/180;
 return [item.p[0]+Math.sin(a)*at+Math.cos(a)*cross,item.p[1]+Math.cos(a)*at-Math.sin(a)*cross]
}
function drawIntersections(g,x,y,s,w,h){
 if(drag?.moved)return;

 for(const row of warningRows){
  const screen=([at,cross])=>{
   const [e,n]=positionOnMap(gun(),row.az,at,cross);return [x+e*s,y-n*s]
  };
  for(const hit of row.hits){
   const v=hit.check;
   g.save();g.globalAlpha=row.index===active?1:.72;g.lineCap='round';g.lineJoin='round';g.shadowBlur=0;
   for(const span of v.segments){
    const points=span.map(screen);
    if(points.length===1)points.push([points[0][0]+.01,points[0][1]]);
    for(const [width,color] of [[16,'#ff473758'],[7,'#401413'],[4,'#ff6151']]){
     g.beginPath();g.strokeStyle=color;g.lineWidth=width;g.moveTo(...points[0]);
     for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.stroke()
    }
   }
   const mark=(where,block)=>{
    const [u,b]=screen(where),color=block?'#ff6658':'#ffcf60';
    if(u<0||b<0||u>w||b>h)return;
    g.save();g.translate(u,b);g.rotate(Math.PI/4);g.fillStyle=color;g.strokeStyle='#17100f';g.lineWidth=2;
    if(block){g.fillRect(-7,-7,14,14);g.strokeRect(-7,-7,14,14);g.beginPath();g.moveTo(-4,0);g.lineTo(4,0);g.moveTo(0,-4);g.lineTo(0,4);g.stroke()}
    else{g.beginPath();g.arc(0,0,9,0,Math.PI*2);g.strokeStyle='#321c09';g.lineWidth=5;g.stroke();g.strokeStyle=color;g.lineWidth=3;g.stroke()}
    g.restore();
   };
   if(gun().burst&&v.burst!==null)mark([v.burst,v.burstSide],false);
   if(v.block!==null)mark(v.segments[0][0],true);
   g.restore()
  }
 }
}
// Visual projection of the game export's two half-ellipses onto nearby map
// relief. Use the final game track direction. Never change the game solution.
function projectOutline(e,path,v,sample){
 if(!sample||v.block!==null||v.unknown||path.length<2)return null;
 const [x,y,z]=path.at(-1),[a,b,c]=path.at(-2);
 if(b-y<=1e-6)return null;
 const fx=(x-a)/(b-y),fz=(z-c)/(b-y),base=sample(v.along,v.side);
 if(!Number.isFinite(base))return null;
 const points=[];
 for(let i=0;i<64;i++){
  const angle=i*Math.PI/32,side=e.width*Math.cos(angle),forward=(i<32?e.front:e.back)*Math.sin(angle);
  // Find a local surface crossing. Fall back to the entire flat outline
  // when data are missing or the tangent leaves the footprint neighborhood.
  const bound=Math.max(10,e.width,e.front,e.back)*2/Math.max(1,Math.hypot(fx,fz));
  const gap=h=>base+h-sample(v.along+forward-fx*h,v.side+side-fz*h);
  let lo=-bound,hi=bound;
  if(!(gap(lo)<=0&&gap(hi)>=0))return null;
  for(let k=0;k<16;k++){
   const mid=(lo+hi)/2,value=gap(mid);
   if(!Number.isFinite(value))return null;
   if(value>0)hi=mid;else lo=mid
  }
  const offset=(lo+hi)/2;
  points.push([side-fz*offset,-forward+fx*offset])
 }
 return points
}
const grid5=n=>String(Math.floor(n)).padStart(5,'0');
const markerKinds=['target','base','logi','artillery','friendly'];
function pointName(t){return (t.kind==='friendly'?'F':'T')+t.id+(t.name?' · '+t.name:'')+(t.team?' / '+t.team:'')}
function safeName(t){return pointName(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
function mapIcon(g,a,b,t){
 g.save();g.translate(a,b);g.shadowBlur=0;g.lineWidth=2;
 const friendly=t.kind==='friendly';
 g.fillStyle=friendly?'#1061bd':'#872a25';g.strokeStyle=friendly?'#82caff':'#ffc09c';
 if(!t.kind||t.kind==='target'){
  g.beginPath();g.arc(0,0,10,0,7);g.fill();g.stroke();g.fillStyle='white';g.beginPath();g.arc(0,0,3,0,7);g.fill()
 }else{
  g.fillRect(-12,-10,24,20);g.strokeRect(-12,-10,24,20);g.fillStyle=g.strokeStyle='white';
  if(friendly){g.fillRect(-7,-1,14,2);g.fillRect(-1,-7,2,14)}
  if(t.kind==='base'){g.fillRect(-8,-6,3,12);g.fillRect(5,-6,3,12);g.fillRect(-5,-3,10,4);g.fillRect(-2,-6,4,3)}
  if(t.kind==='logi'){g.fillRect(-9,-5,11,8);g.fillRect(3,-2,6,5);for(const u of [-5,6]){g.beginPath();g.arc(u,5,2,0,7);g.fill()}}
  if(t.kind==='artillery'){g.beginPath();g.moveTo(-6,4);g.lineTo(8,-6);g.stroke();g.beginPath();g.arc(-3,3,4,0,7);g.fill()}
 }
 g.restore()
}
function cursorAt(u,v){
 const p=world(u,v),tip=$('gridTip');tip.hidden=!valid(p);
 if(tip.hidden)return;
 const height=heights||builtIn?elevation(p):NaN;
 tip.textContent='E '+grid5(p[0])+'  N '+grid5(p[1])+'  H '+fixed(height)+' m';
 tip.u=u;tip.v=v;placeTip()
}
// Keep the game target fixed. Resolve each arc independently in the map
// line's coordinates and reject solutions that miss the simulated endpoint.
function windHits(w,a,r,d,start,end,wind,bearing){
 const out=[];
 for(const arc of ['Low','High']){
  if(w.arc!=='Both'&&w.arc!==arc)continue;
  let turn=0;
  for(let i=0;i<6;i++){
   const request={wind,turn,arc};
   const hit=solve(w,a,r,d,start,end,request)[0];if(!hit)break;
   const path=solve(w,a,r,d,start,end,{...hit,wind,turn,path:[]});
   const v=inspectTrack(path,hit.time,d,null);
   if(Math.hypot(v.side,v.along-d)<.05){
    out.push({...hit,turn,az:(bearing+turn*180/Math.PI+360)%360});break
   }
   turn-=Math.atan2(v.side,d);
   if(Math.abs(turn)>Math.PI/2)break;
  }
 }
 return out
}

// Shared screen-space placement. Reserve UI panels and marker centers first.
// Lower priority labels drop out if all neighboring space is occupied.
let labelRects=[],mapLabels=[],axisLabels=[];
function fitsLabel(r,used,w,h){
 return r.x>=3&&r.y>=3&&r.x+r.w<=w-3&&r.y+r.h<=h-3&&
 !used.some(b=>r.x<b.x+b.w+4&&b.x<r.x+r.w+4&&r.y<b.y+b.h+4&&b.y<r.y+r.h+4)
}
function roomFor(a,b,width,height,used,w,h,reach){
 const clamp=(n,edge)=>Math.max(3,Math.min(edge-3,n));
 const test=(x,y)=>{
  const r={x:clamp(x,w-width),y:clamp(y,h-height),w:width,h:height};
  if(fitsLabel(r,used,w,h))return r
 };
 for(let step=0;step<=reach;step+=14){
  for(const dy of step?[step,-step]:[0]){
   const r=test(a+20,b-height/2+dy)||test(a-width-20,b-height/2+dy)||
    test(a-width/2,b+20+dy)||test(a-width/2,b-height-20+dy);
   if(r)return r
  }
 }
 if(reach>=h)for(let j=4;j<=h-height;j+=8)for(let i=4;i<=w-width;i+=12){
  const r=test(i,j);if(r)return r
 }
}
function layoutMap(g,w,h){
 const used=labelRects=[];
 for(const id of ['cards','mapStatus','mapMenu']){
  const el=$(id);
  if(!el.hidden&&el.offsetWidth&&el.offsetHeight)used.push({x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight})
 }
 const list=mapLabels.filter(m=>m.a>=0&&m.a<=w&&m.b>=0&&m.b<=h).sort((a,b)=>a.priority-b.priority);
 for(const m of list)used.push({x:m.a-13,y:m.b-13,w:26,h:26});
 g.save();g.globalAlpha=1;g.shadowBlur=0;g.font='bold 12px monospace';
 const mode=$('labelMode').selectedIndex,boxes=[];
 for(const {a,b,rows,priority} of list){
  if(mode===2&&priority>1)continue;
  const detail=priority===0&&rows.length>1;
  const size=(detail?14:13)+(mode===1?2:0),stride=size+6;
  const font='bold '+size+'px Consolas, monospace';
  g.font=font;
  const measure=str=>g.measureText?.(str)?.width||str.length*size*.61;
  const title=rows[0][0],short=title.split(' · ')[0];
  const variants=[rows];
  if(short!==title)variants.push([[short,rows[0][1]],...rows.slice(1)]);
  if(detail)variants.push([[short+' …',rows[0][1]]]);
  for(const lines of variants){
   const width=Math.ceil(Math.max(...lines.map(([str])=>measure(str))))+22,height=lines.length*stride+10;
   if(width>w-6||height>h-6)continue;
   const r=roomFor(a,b,width,height,used,w,h,priority===0?h:priority===1?156:96);
   if(!r)continue;
   used.push(r);
   const px=Math.max(r.x,Math.min(a,r.x+width)),py=Math.max(r.y,Math.min(b,r.y+height));
   const color=lines[0][1];
   g.strokeStyle=color;g.lineWidth=1;g.beginPath();g.moveTo(a,b);g.lineTo(px,py);g.stroke();
   boxes.push({r,color,lines,font,stride,detail});
   break
  }
 }
 // Draw all leaders before any text so later lines cannot strike through labels.
 for(const {r,color,lines,font,stride,detail} of boxes){
  g.font=font;
  g.fillStyle=detail?'#102a35e0':'#112f38d6';g.fillRect(r.x,r.y,r.w,r.h);
  g.fillStyle=color;g.fillRect(r.x,r.y,3,r.h);
  g.shadowColor='#051016';g.shadowBlur=2;
  lines.forEach(([str,c],i)=>{g.fillStyle=c;g.fillText(str,Math.round(r.x)+10,Math.round(r.y)+stride+i*stride)});
  g.shadowBlur=0
 }
 g.font='bold 12px monospace';
 for(const [str,x,y,width] of axisLabels){
  const r={x,y,w:width,h:19};
  if(!fitsLabel(r,used,w,h))continue;
  used.push(r);g.fillStyle='#1631399e';g.fillRect(x,y,width,19);g.fillStyle='#e5f6f4';g.fillText(str,x+4,y+14,width-8)
 }
 g.restore();if(!$('gridTip').hidden)placeTip()
}
function placeTip(){
 const tip=$('gridTip'),w=canvas.clientWidth,h=canvas.clientHeight;
 const r=roomFor(tip.u,tip.v,tip.offsetWidth||210,tip.offsetHeight||28,labelRects,w,h,70);
 tip.style.visibility=r?'visible':'hidden';
 if(r){tip.style.left=r.x+'px';tip.style.top=r.y+'px'}
}
