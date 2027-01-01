// Reforger proximity setting. Use the sampled destination surface with
// the same game wind calculation. Preserve explicitly marked ground fallback.
function sceneArcs(w,a,r,d,start,end,wind,az,ground){
 const calculate=z=>wind.speed&&a.params.length===3?windHits(w,a,r,d,start,z,wind,az):solve(w,a,r,d,start,z);
 const raised=Number.isFinite(ground)&&d>80*.9144;
 const z=raised?ground+20:end;
 const hits=calculate(z).filter(hit=>{
  if(!raised||hit.arc==='High')return true;
  // An ascending crossing of the proximity height is not a descending burst.
  const path=solve(w,a,r,d,start,z,{...hit,wind,path:[]});
  return path.length>1&&path.at(-1)[1]<path.at(-2)[1]
 }).map(hit=>({...hit,raised,end:z}));
 if(raised&&hits.length<(w.arc==='Both'?2:1)){
  for(const hit of calculate(end))if(!hits.some(v=>v.arc===hit.arc))hits.push({...hit,raised:false,end})
 }
 return hits.sort((a,b)=>Number(a.arc==='High')-Number(b.arc==='High'))
}
// Resolve the two arcs together, preserving why the lower arc was rejected.
function arcChoice(hits,d,burst,dual){
 const state=h=>{
  if(!h)return 'missing';
  const v=h.check;
  if(v.block!==null)return 'blocked';
  if(v.unknown||v.along<d-shortLimit||h.unsupported)return 'unknown';
  if(burst&&v.burst!==null)return 'early';
  if(burst&&d>80*.9144&&!h.raised)return 'ground';
  return 'clear'
 };
 const low=state(hits.find(h=>h.arc==='Low')),high=state(hits.find(h=>h.arc==='High'));
 if(low==='clear')return {arc:'Low',label:'Low preferred',shade:0};
 if(high==='clear'){
  if(!dual)return {arc:'High',label:'High',shade:0};
  if(low==='blocked')return {arc:'High',label:'Low blocked · High clear',shade:3};
  if(low==='early')return {arc:'High',label:'Low early burst · High clear',shade:5};
  if(low==='unknown')return {arc:'High',label:'Low unchecked · High clear',shade:0};
  return {arc:'High',label:'Low unavailable · High clear',shade:4}
 }
 return {arc:null,label:'',shade:null}
}
// Classify only verified Reforger arcs. An unknown surface never counts as blocked.
function coverCell(point,item,w,weather,limits){
 const o=item.p,a=w.ammo[item.a],end=elevation(point);
 const [d,az]=geometry(point[0]-o[0],point[1]-o[1]);
 if(!Number.isFinite(end)||d<=shortLimit)return 0;
 const east=(point[0]-o[0])/d,north=(point[1]-o[1])/d;
 const sample=(x,z)=>elevation([o[0]+east*x+north*z,o[1]+north*x-east*z]);
 const rel=(weather.from-az)*Math.PI/180;
 const wind={speed:weather.speed,forward:-weather.speed*Math.cos(rel),right:-weather.speed*Math.sin(rel)};
 let blocked=false,early=false;
 for(const {ring,min} of limits){
  const hits=sceneArcs(w,a,ring,d,o[2],end,wind,az,item.burst?end:null);
  for(const hit of hits){
   const path=solve(w,a,ring,d,o[2],end,{...hit,wind,path:[]});
   hit.check=inspectTrack(path,hit.time,d,sample);
  }
  const choice=arcChoice(hits,d,item.burst&&d>min,w.arc==='Both');
  if(choice.arc)return choice.shade;
  for(const hit of hits){
   const v=hit.check;
   if(v.block!==null){blocked=true;continue}
   if(v.unknown||v.along<d-shortLimit)return 0;
   if(!item.burst||v.burst===null||d<=min)return 0;
   early=true
  }
 }
 return early?2:blocked?1:0
}
function coverLimits(item,w){
 const a=w.ammo[item.a],start=a.rings[item.r][0];
 return a.rings.filter(r=>r[0]>=start).map(ring=>{
  const ranges=solve(w,a,ring,50000,0,0,{limits:true});
  return {ring,min:Math.min(...ranges.map(r=>r.min))}
 })
}
// Run the same game checks off the UI thread. Paint a coarse pass first.
function scanMap({item,w,weather,view,terrain,map}){
 M=map;heights=terrain;
 const limits=coverLimits(item,w);
 const {x,y,s,width,height,step}=view;
 const cols=Math.ceil(width/step),rows=Math.ceil(height/step);
 for(const stride of [2,1]){
  for(let j=0;j<rows;j+=stride){
   const cells=[];
   for(let i=0;i<cols;i+=stride){
    const u=(i+stride/2)*step,v=(j+stride/2)*step;
    cells.push(coverCell([(u-x)/s,(y-v)/s],item,w,weather,limits))
   }
   postMessage({cells,j,stride})
  }
 }
 postMessage({done:true})
}
function coverageSource(){
 return 'let M,heights,builtIn=null;const shortLimit='+shortLimit+';\n'+
 [valid,elevation,sampleGrid,pixelIndex,terrainHeight,geometry,solve,inspectTrack,windHits,sceneArcs,arcChoice,coverLimits,coverCell,scanMap].join('\n')+
 '\nonmessage=e=>scanMap(e.data)'
}
let bandCache=null,scanJob=null,scanDelay=null,gunFocus=false;
// Hosted workers use the same origin and cached scripts as the page. Standalone
// HTML has no companion files, so share a single embedded script URL there.
if(typeof importScripts==='function'){
 self.M=self.heights=self.builtIn=null;
 importScripts('engine.js','scene.js','assets.js');
 self.onmessage=e=>scanMap(e.data)
}
let coverageURL;
function stopScan(){
 clearTimeout(scanDelay);scanJob?.terminate();scanJob=null;bandCache=null;$('coverage').textContent=''
}
// Navigation can cancel worker dependencies before the scan starts.
if(typeof document!=='undefined'){
 globalThis.addEventListener?.('pagehide',stopScan);
 globalThis.addEventListener?.('pageshow',e=>{if(e.persisted)draw()})
}
function drawBands(g,x,y,s,w,h){
 const item=guns[selected],terrain=heights||builtIn;
 const weather=item?.windOn?readWind():{speed:0,from:0};
 if(!gunFocus||!$('bands').checked||!item||!valid(item.p)||!Number.isFinite(item.p[2])||!terrain||!weather||drag?.moved){
  if(bandCache||$('coverage').textContent)stopScan();return
 }
 const profile=profiles[item.w];
 if(weather.speed&&profile.ammo[item.a].params.length>3){stopScan();$('coverage').textContent='Rocket wind unavailable';return}
 const key=[epoch,x,y,s,w,h,...item.p,item.w,item.a,item.r,item.burst,weather.speed,weather.from].join('/');
 if(bandCache?.key!==key||bandCache.data!==terrain){
  stopScan();
  const layer=document.createElement('canvas');layer.width=w;layer.height=h;
  const c=layer.getContext('2d'),step=Math.max(10,Math.ceil(Math.sqrt(w*h/1800)));
  const view={x,y,s,width:w,height:h,step};
  const state=bandCache={key,layer,data:terrain};
  $('coverage').textContent='Checking arcs…';
  scanDelay=setTimeout(()=>{
   if(state!==bandCache)return;
   const fail=()=>{if(state===bandCache){scanJob?.terminate();scanJob=null;c.clearRect(0,0,w,h);$('coverage').textContent='Coverage unavailable';draw()}};
   try{
    coverageURL??=hosted?'coverage.js':URL.createObjectURL(new Blob([coverageSource()],{type:'text/javascript'}));
    const worker=scanJob=new Worker(coverageURL);
    worker.onerror=fail;
    let last=0;
    worker.onmessage=({data})=>{
     if(state!==bandCache)return;
     if(!state.started){
      state.started=true;$('coverage').textContent='Sampling terrain…'
     }
     if(data.done){
      worker.terminate();scanJob=null;
      $('coverage').textContent='Sample spacing '+fixed(step/s)+' m';draw();return
     }
     const {cells,j,stride}=data,size=step*stride;
     c.clearRect(0,j*step,w,size);
     cells.forEach((v,i)=>{
      if(!v)return;
      c.fillStyle=['','#ff403974','#ffbb2485','#bc82ff92','#58d8dd70','#ff923a91'][v];c.fillRect(i*size,j*step,size,size)
     });
     if(performance.now()-last>220){last=performance.now();draw()}
    };
    worker.postMessage({item,w:profile,weather,view,terrain,map:M})
   }catch{fail()}
  },240)
 }
 g.drawImage(bandCache.layer,0,0)
}
// Round only at display time. Compute the two units independently from
// the original value so degree rounding never propagates into mils.
function whole(n){return Number.isFinite(n)?String(Math.round(n)):'—'}
function labelAngles(hit,circle,milsFirst=true){
 const pair=(angle,az)=>{
  const mil=whole(angle*circle/360),deg=whole(angle);
  const m=az&&+mil===circle?'0':mil,d=(az&&+deg===360?'0':deg)+'°';
  return milsFirst?[m,'('+d+')']:[d,'('+m+')']
 };
 return [pair(hit.az,true),pair(hit.angle,false),whole(hit.time)+' s']
}
function targetText(t,index,range){
 const rows=[[pointName(t)+range,t.kind==='friendly'?'#a4dbff':index===active?'#ffcf92':'#fff']];
 if(index!==active||!range||drag?.moved)return rows;
 const row=warningRows.find(r=>r.index===index);
 if(!row?.hits.length)return rows;
 const item=gun(),profile=profiles[item.w],circle=profile.circle;
 const title='G'+item.id+' C'+profile.ammo[item.a].rings[item.r][0];
 const narrow=canvas.clientWidth<950;
 const pair=([mil,deg])=>mil.padStart(4)+' '+deg.padStart(6);
 const line=(arc,az,el,time)=>arc.padEnd(5)+az.padEnd(13)+el.padEnd(13)+time.padStart(6);
 const choice=arcChoice(row.hits,row.d,item.burst,profile.arc==='Both');
 rows.push([title+(item.unit?'  ·  mil (°)':'  ·  ° (mil)'),'#daeee9']);
 if(choice.label&&profile.arc==='Both')rows.push([choice.label,choice.shade===3?'#e7bcff':'#a6f4df']);
 if(!narrow)rows.push([line('Arc','  Az','Elev','Time'),'#c7dedf']);
 for(const hit of row.hits){
  const [az,el,time]=labelAngles(hit,circle,item.unit);
  const flag=hit.estimated?' AB est.':hit.raised?' AB':item.burst?' GND':'';
  const c=hit.check.block!==null?'#ffa39a':hit.arc==='High'?'#ffd38b':'#a6e2ff';
  if(narrow){
   rows.push([hit.arc.padEnd(5)+'Az   '+pair(az),c]);
   rows.push(['     Elev '+pair(el),c]);
   rows.push(['     Time '+time+flag,c]);
  }else rows.push([line(hit.arc,pair(az),pair(el),time)+flag,c]);
  const v=hit.check;
  if(item.burst&&v.burst!==null)rows.push(['Airburst · '+whole(row.d-v.burst)+' m short','#ffcf60']);
  if(v.block!==null)rows.push(['Blocked · '+whole(row.d-v.block)+' m short','#ff9286']);
  if(v.unknown)rows.push([hit.gap!=null&&hit.gap<=0?'Sample obstruction':item.burst?'Airburst unchecked':'Terrain unchecked','#ffcf60']);
 }
 return rows
}
