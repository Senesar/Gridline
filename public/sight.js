// Reforger map visibility. Only supplied terrain and user-marked foliage are modeled.
function sightProfile(a,b,start,end,ground,trees){
 const dx=b[0]-a[0],dy=b[1]-a[1],distance=Math.hypot(dx,dy);
 if(!Number.isFinite(distance)||!distance)return null;
 const z0=ground(a)+start,z1=ground(b)+end;
 if(!Number.isFinite(z0+z1))return null;
 const steps=Math.min(32768,Math.max(2,Math.ceil(distance)));
 const canopy=new Float32Array(steps+1);
 for(const [x,y,r,h] of trees){
  const along=((x-a[0])*dx+(y-a[1])*dy)/distance;
  const cross=((x-a[0])*dy-(y-a[1])*dx)/distance;
  if(Math.abs(cross)>r)continue;
  const half=Math.sqrt(r*r-cross*cross);
  const last=Math.min(steps,Math.floor((along+half)*steps/distance));
  for(let i=Math.max(0,Math.ceil((along-half)*steps/distance));i<=last;i++)canopy[i]=Math.max(canopy[i],h)
 }
 const samples=[];let first=null,low=Infinity,high=-Infinity;
 for(let i=0;i<=steps;i++){
  const t=i/steps,land=ground([a[0]+dx*t,a[1]+dy*t]);
  if(!Number.isFinite(land))return null;
  const ray=z0+(z1-z0)*t,top=land+canopy[i];
  const block=land>=ray?'Terrain':top>=ray?'Marked trees':'';
  const sample={t,land,top,ray,block};
  if(block&&!first)first=sample;
  low=Math.min(low,land,ray);high=Math.max(high,top,ray);samples.push(sample)
 }
 return {distance,samples,first,low,high,a,b}
}
;(()=>{
 const dialog=$('sightDialog'),note=$('sightNote'),plot=$('sightPlot');
 let enabled=false,lastKey='',lastTerrain,lastProfile,trees=[],map=null,revision=0;
 function key(){return 'Gridline:canopy:'+M[0]}
 function load(){
  if(map===M)return;
  map=M;trees=[];revision++;
  try{
   const data=JSON.parse(localStorage.getItem(key())||'[]');
   if(Array.isArray(data))trees=data.slice(0,256).filter(v=>Array.isArray(v)&&v.length===4&&v.every(Number.isFinite)&&valid(v)&&v[2]>=1&&v[2]<=500&&v[3]>0&&v[3]<=100)
  }catch{}
 }
 function current(){
  load();
  const a=point(0),b=point(1),start=$('eye').valueAsNumber,end=$('objectHeight').valueAsNumber;
  if(!valid(a)||!valid(b)||![start,end].every(n=>Number.isFinite(n)&&n>0&&n<=100))return null;
  const k=[revision,...a,...b,start,end].join(',');
  if(k!==lastKey||lastTerrain!==(heights||builtIn)){
   lastKey=k;lastTerrain=heights||builtIn;lastProfile=sightProfile(a,b,start,end,elevation,trees)
  }
  return lastProfile
 }
 function render(){
  const profile=current(),g=plot.getContext('2d'),w=plot.width,h=plot.height;
  g.clearRect(0,0,w,h);
  $('treeUndo').disabled=!trees.length;$('treeAdd').disabled=!profile;
  $('sightOff').disabled=!enabled;
  $('sightNames').textContent=gunName(gun())+' → '+pointName(targets[active])+' · '+trees.length+' local tree areas';
  if(!profile){note.textContent='Unknown · select two distinct positions with terrain coverage and enter positive heights up to 100 m.';return}
  const {distance,samples,first,low,high}=profile;
  note.textContent=Math.round(distance)+' m · '+(first?first.block+' blocks at '+Math.round(first.t*distance)+' m':'No obstruction in sampled terrain and marked trees');
  const y=z=>h-12-(z-low)*(h-24)/Math.max(1,high-low);
  for(const v of samples){
   const x=v.t*(w-1),width=Math.ceil(w/(samples.length-1))+1;
   g.fillStyle='#447d59';g.fillRect(x,y(v.top),width,h-y(v.top));
   g.fillStyle='#927556';g.fillRect(x,y(v.land),width,h-y(v.land));
   g.fillStyle=v.block?'#ff6860':'#bafaf6';g.fillRect(x,y(v.ray)-2,width,4)
  }
  if(first){g.fillStyle='#ff6860';g.fillRect(first.t*(w-1),0,2,h)}
 }
 function change(next){
  trees=next;revision++;render();draw();
  try{localStorage.setItem(key(),JSON.stringify(trees));$('treeStatus').textContent='Saved on this browser.'}
  catch{$('treeStatus').textContent='Storage unavailable. Changes are temporary.'}
 }
 $('sightOpen').onclick=()=>{enabled=true;$('treeStatus').textContent='';dialog.showModal();render();draw()};
 $('sightOff').onclick=()=>{enabled=false;dialog.close();draw()};
 $('eye').oninput=$('objectHeight').oninput=()=>{render();draw()};
 plot.onclick=e=>{const p=current();if(p)$('treeAt').value=Math.round(p.distance*e.offsetX/plot.clientWidth)};
 $('treeAdd').onclick=()=>{
  const p=current(),d=$('treeAt').valueAsNumber,r=$('treeRadius').valueAsNumber,h=$('treeHeight').valueAsNumber;
  if(!p||!(d>=0&&d<=p.distance&&r>=1&&r<=500&&h>0&&h<=100)||trees.length>=256){
   $('treeStatus').textContent='Use a distance along this line, radius 1–500 m and height above 0 to 100 m. Limit 256 areas.';return
  }
  const xy=[0,1].map(i=>p.a[i]+(p.b[i]-p.a[i])*d/p.distance);
  change([...trees,[...xy,r,h]])
 };
 $('treeUndo').onclick=()=>{load();change(trees.slice(0,-1))};
 globalThis.drawSight=(g,x,y,s)=>{
  if(!enabled)return;
  const p=current();
  if(dialog.open)render();
  $('sightOpen').textContent=!p?'LOS · unknown':p.first?'LOS · blocked':'LOS · sampled';
  if(!p)return;
  g.save();g.setLineDash([]);g.shadowBlur=0;
  for(const [east,north,r] of trees){g.fillStyle='#62cc7055';g.beginPath();g.arc(x+east*s,y-north*s,r*s,0,Math.PI*2);g.fill()}
  const pos=t=>[x+(p.a[0]+(p.b[0]-p.a[0])*t)*s,y-(p.a[1]+(p.b[1]-p.a[1])*t)*s];
  const f=p.first?.t??1;
  g.lineWidth=3;g.strokeStyle='#bafaf6';g.beginPath();g.moveTo(...pos(0));g.lineTo(...pos(f));g.stroke();
  if(p.first){
   g.strokeStyle=g.fillStyle='#ff6860';g.setLineDash([6,4]);g.beginPath();g.moveTo(...pos(f));g.lineTo(...pos(1));g.stroke();
   g.beginPath();g.arc(...pos(f),6,0,Math.PI*2);g.fill()
  }
  g.restore()
 };
 dialog.onclose=()=>{if(!enabled)$('sightOpen').textContent='Line of sight'}
})();
