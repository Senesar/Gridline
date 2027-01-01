// Preserve the empty HTML template for portable map copies. No storage or server required.
const embedded=JSON.parse(document.getElementById('pack').textContent);
document.getElementById('pack').textContent='null';
const template=hosted?'':'<!doctype html>'+document.documentElement.outerHTML;
const imports={}, terrainFiles=new Map();
const $=id=>document.getElementById(id),canvas=$('c'),ctx=canvas.getContext('2d');
let M,background,heights,zoom=1,center,mode=0,drag=null,epoch=0;
const W=()=>profiles[$('w').selectedIndex],A=()=>W().ammo[$('a').selectedIndex];
function options(id,items,values){
 const select=$(id);
 // Marker selection is set by the caller. Ammo and ring menus must still reset.
 if((id==='gun'||id==='which')&&select.options?.length===items.length&&
    items.every((label,i)=>select.options[i].textContent===label))return;
 select.replaceChildren(...items.map((s,i)=>new Option(s,values?.[i]??i)))
}
const initialWeapon=profiles[0];
profiles.sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true,sensitivity:'base'}));
const defaultIndex=profiles.indexOf(initialWeapon);
// Sort labels only. Terrain packs and embedded saves use stable catalog indices.
const mapOrder=maps.map((_,i)=>i).sort((a,b)=>maps[a][0].localeCompare(maps[b][0],'en',{numeric:true,sensitivity:'base'}));
function selectMap(id){$('map').selectedIndex=mapOrder.indexOf(id)}
options('w',profiles.map(w=>w.name));
options('map',mapOrder.map(i=>(terrainData[i]||hosted?.heights.includes(i)?'◆ ':'')+maps[i][0]),mapOrder);
selectMap(4);
function rings(){options('r',A().rings.map(r=>'Ring '+r[0]));update()}
function ammo(){options('a',W().ammo.map(a=>a.name));rings()}
for(const [i,title] of ['Gun','T · Target'].entries()){
 $('fields').insertAdjacentHTML('beforeend','<p class="'+(i?'gold':'mint')+'">'+title+'</p><div class=row>'+['East','North','Height'].map((k,j)=>'<label>'+k+'<input id=f'+(i*3+j)+' type=number step=0.01 placeholder="—"></label>').join('')+'</div>');
 $('fields').insertAdjacentHTML('beforeend','<div class=row><label id=pinLabel'+i+'><input style="width:auto" type=checkbox id=pinHeight'+i+'> Manual '+(i?'point':'gun')+' height</label><small id=heightStatus'+i+'></small></div>');
 $('pinHeight'+i).onchange=()=>{
  const marker=i?targets[active]:gun();
  if(globalThis.gridLocked?.(i,marker))return;
  marker.manualHeight=$('pinHeight'+i).checked;
  if(!marker.manualHeight&&!heights)fields[i*3+2].value='';
  $('ex').textContent='';
  update();
  if(marker.manualHeight)fields[i*3+2].focus()
 };
}
const fields=Array.from({length:6},(_,i)=>$('f'+i));
const point=i=>fields.slice(3*i,3*i+3).map(f=>f.valueAsNumber);
function valid([x,y]){return x>=0&&x<=M[3]&&y>=0&&y<=M[4]}
// Keep a stable numeric identifier even when another row is deleted.
let targets=[],active=0,serial=0;
const cache=new Map();
function resetTargets(){observations.clear();observationKey=null;serial=1;targets=[{id:1,p:[NaN,NaN,NaN]}];active=0;cache.clear()}
function selectTarget(index){gunFocus=false;
 active=index;targets[index].p.forEach((v,i)=>fields[i+3].value=Number.isFinite(v)?v:'');
 choose(3);update();
}
function addTarget(kind="target"){
 if(targets.length>=32){$('notice').textContent='32 targets per session.';return false}
 targets.push({id:++serial,kind,p:[NaN,NaN,NaN]});selectTarget(targets.length-1);choose(1);return true;
}
$('which').onchange=()=>selectTarget($('which').selectedIndex);
$('add').onclick=()=>addTarget();
$('addFriend').onclick=()=>addTarget('friendly');
$('addEnemy').onclick=()=>addTarget('artillery');
$('del').onclick=()=>{
 recordRemoval(1,active);targets.splice(active,1);
 if(!targets.length)resetTargets();
 selectTarget(Math.min(active,targets.length-1));
};
$('next').onclick=()=>choose(2);
$('cards').onclick=e=>{
 const row=e.target.closest('button[data-point],button[data-gun]');
 if(!row)return;
 if(row.dataset.point!==undefined){selectTarget(+row.dataset.point);$('cards').scrollTop=0}
 else pickGun(+row.dataset.gun)
};
function choose(i){if(pendingCopy)cancelCopy();mode=i;['origin','target','next','pan'].forEach((id,j)=>$(id).classList.toggle('active',i===j))}
function clearPoints(){resetGuns();loadGun();resetTargets();$("ex").textContent="";fields.forEach(f=>f.value='');choose(0);update()}
function demo(){resetGuns();resetTargets();loadGun();
 const x=Math.floor(M[3]/2),y=Math.floor(M[4]/2);
 [x-100,y-100,0,x+100,y+150,0].forEach((n,j)=>fields[j].value=n);
 $('w').selectedIndex=defaultIndex;ammo();fit();scale(2);$("ex").textContent="Example coordinates";
}
function fit(){zoom=1;center=[M[3]/2,M[4]/2];draw()}
function view(){
 const w=canvas.clientWidth,h=canvas.clientHeight,s=zoom*Math.min((w-30)/M[3],(h-32)/M[4]);
 return {w,h,s,x:w/2-center[0]*s,y:h/2+center[1]*s};
}
function world(u,v){const {x,y,s}=view();return [(u-x)/s,(y-v)/s]}
function clampCenter(){center=center.map((n,i)=>Math.max(0,Math.min(M[3+i],n)))}
function scale(k,u=canvas.clientWidth/2,v=canvas.clientHeight/2){
 const before=world(u,v);zoom=Math.min(128,Math.max(1,zoom*k));if(zoom===1)return fit();
 const after=world(u,v);center=center.map((n,i)=>n+before[i]-after[i]);clampCenter();draw();
}
function draw(){
 mapLabels=[];axisLabels=[];
 const {w,h,s,x,y}=view(),d=devicePixelRatio||1,g=ctx;
 const pw=Math.round(w*d),ph=Math.round(h*d);
 if(canvas.width!==pw)canvas.width=pw;
 if(canvas.height!==ph)canvas.height=ph;
 g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,pw,ph);g.scale(d,d);
 const width=M[3]*s,height=M[4]*s,top=y-height;
 g.save();g.beginPath();g.rect(x,top,width,height);g.clip();g.fillStyle='#1c3437';g.fillRect(x,top,width,height);
 if(background)g.drawImage(background,x,top,width,height);
 else if(reliefLayer)g.drawImage(reliefLayer,x,top,width,height);
 else for(const tile of preview){
  const [img,tx,ty,tw,th]=tile;
  const left=x+tx*width,upper=top+ty*height;
  if(img.complete&&img.naturalWidth&&left<w&&upper<h&&left+tw*width>0&&upper+th*height>0)
   g.drawImage(img,left,upper,tw*width,th*height);
 }
 if(!background)detail(g,x,top,width,height,w,h,d);else $('quality').textContent='Imported map';
 drawBands(g,x,y,s,w,h);g.fillStyle='#03121844';g.fillRect(x,top,width,height);
 const step=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000].find(k=>k*s>=64)||10000;
 g.font='11px monospace';g.lineWidth=1;
 function line(a,b,c,d){g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()}
 g.strokeStyle='#ffffff60';g.fillStyle='white';
 {g.shadowColor='black';g.shadowBlur=3}
 for(let i=Math.max(0,Math.ceil(-x/s/step))*step;i<=M[3]&&x+i*s<w;i+=step){
  const u=x+i*s;line(u,0,u,h);axisLabels.push([grid5(i),u+4,Math.min(y,h)-23,48])
 }
 for(let i=Math.max(0,Math.ceil((y-h)/s/step))*step;i<=M[4]&&y-i*s>=0;i+=step){
  const v=y-i*s;line(0,v,w,v);axisLabels.push([grid5(i),Math.max(x,0)+5,v-23,48])
 }
 spreadLayer(g,x,y,s);paintGuns(g,x,y,s);
 const pts=[point(0),...targets.map(t=>t.p)].map(p=>valid(p)?[x+p[0]*s,y-p[1]*s]:null);
 for(let i=1;i<pts.length;i++)if(pts[0]&&pts[i]&&targets[i-1].shown&&!drag?.moved){g.globalAlpha=i===active+1?1:.45;g.setLineDash([6,5]);g.strokeStyle='#fff';g.lineWidth=2;line(...pts[0],...pts[i]);g.setLineDash([])}
 g.globalAlpha=1;drawIntersections(g,x,y,s,w,h);
 g.restore();
 globalThis.drawSight?.(g,x,y,s);
 pts.forEach((p,i)=>{if(!p||!i)return;const [a,b]=p;if(i&&!targets[i-1].shown&&targets[i-1].kind!=="friendly")g.globalAlpha=.62;else g.globalAlpha=1;g.shadowColor='black';g.shadowBlur=4;g.strokeStyle=g.fillStyle=i?(i===active+1?'#ffbb78':'white'):'#9be9ce';g.lineWidth=2;
 mapIcon(g,a,b,targets[i-1]);
 const t=targets[i-1];
 const range=t.shown&&!drag?.moved?' · '+whole(Math.hypot(t.p[0]-gun().p[0],t.p[1]-gun().p[1]))+' m':'';
 const rows=targetText(t,i-1,range);
 mapLabels.push({a,b,rows,priority:i===active+1?0:2});
 });
 globalThis.drawPlayers?.(g,x,y,s);
 axisLabels.unshift(['↑ N   '+step+' m grid',10,10,136]);layoutMap(g,w,h);g.restore()
}
let preview=[];
function loadPreview(recover=false){
 const i=maps.indexOf(M),previous=preview;
 preview=[];
 if(recover){
  // Keep decoded and pending images visible across connection changes.
  for(const [url,img] of detailCache)if(img.complete&&!img.naturalWidth)detailCache.delete(url);
  if(folders.get(M)===null)folders.delete(M);
 }else detailCache.clear();
 probeFolder(M);
 if(i===40){$('expected').textContent='Dunaj · 2177 × 2177';return}
 let w=M[3],h=M[4];while(Math.max(w,h)>1024){w=Math.ceil(w/2);h=Math.ceil(h/2)}
 for(let x=0;x<w;x+=256)for(let y=0;y<h;y+=256){
  const old=recover&&previous[preview.length];
  if(old&&(!old[0].complete||old[0].naturalWidth)){preview.push(old);continue}
  const img=new Image();img.onload=()=>{if(M===maps[i])scheduleDraw()};
  if(hosted?.assetRoot){
   img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
   const tile=x/256+'-'+y/256+'.jpg',path='data/preview/'+i+'/'+tile;
   // Level 2 fits entirely within Zoomify's first 256-tile group.
   const urls=[folders.get(M)+'TileGroup0/2-'+tile,hosted.assetRoot+path,hosted.mirror+path];
   img.onerror=()=>{
    if(M!==maps[i])return;
    if(typeof forgetBrokenImage==='function')forgetBrokenImage(img.src);
    if(urls.length){img.src=urls.shift();return}
    img.onerror=null;scheduleDraw()
   };
   img.src=urls.shift()
  }else img.src=hosted?'data/preview/'+i+'/'+x/256+'-'+y/256+'.jpg':'data:image/jpeg;base64,'+tiles[i+'-2-'+x/256+'-'+y/256];
  preview.push([img,x/w,y/h,Math.min(256,w-x)/w,Math.min(256,h-y)/h]);
 }
 $('expected').textContent=M[2].split('/').pop().toLowerCase()+' · '+M[7]+' × '+M[8];
}
function elevation(p){
 if(!valid(p)||!(heights||builtIn))return NaN;
 if(!heights||heights.nodes)return sampleGrid(heights||builtIn,p[0],p[1]);
 const x=pixelIndex(p[0],M[3],heights.canvas.width),y=pixelIndex(M[4]-p[1],M[4],heights.canvas.height);
 const k=(y*heights.canvas.width+x)*4;
 const pixels=heights.pixels;
 return pixels[k+3]===255?terrainHeight(pixels[k],pixels[k+2],M):NaN;
}
// Cache by numerical inputs to avoid repeating all simulations on selection changes.
// Reforger scene state. Coordinates and elevations stay unrounded until formatted.
let guns=[],selected=0,builtIn=null,overlays=[];
// Only save scene data, never data files or cached calculation results.
const switches=['circles','burst','spread','windOn','card'];
let openingScene=false;
function sceneKey(){return 'Gridline06:'+M[0]}
function saveScene(){
 if(openingScene||drag)return;
 if(hosted&&globalThis.liveScene?.()){return}
 try{
  const snapshot={manual:$('manual').checked,guns:guns.map(item=>({...item,key:profiles[item.w].key})),targets:targets.map(({id,p,name,kind,team,manualHeight})=>({id,p,name,kind,team,manualHeight})),selected,active,wind:$('wind').value,from:$('direction').valueAsNumber};
  localStorage.setItem(sceneKey(),JSON.stringify(snapshot));
  $('state').textContent='Saved in this browser · '+M[0];
 }catch{$('state').textContent='Session only · local storage unavailable'}
}
function restoreScene(shared){
 try{
  const saved=shared||JSON.parse(localStorage.getItem(sceneKey()));
  if(!saved?.guns?.length||!saved?.targets?.length||saved.targets.length>32)return;
  const pointOf=item=>{
   if(!Number.isSafeInteger(item.id)||item.id<1||item.p.length!==3)throw Error();
   return item.p.map(v=>Number.isFinite(v)?v:NaN);
  };
  const restored=saved.guns.map(item=>{
   const w=profiles.findIndex(v=>v.key===item.key);
   if(!Number.isInteger(item.a)||!Number.isInteger(item.r)||!profiles[w]?.ammo[item.a]?.rings[item.r])throw Error();
   const value={manualHeight:item.manualHeight===true,name:String(item.name||"").slice(0,28),team:String(item.team||"").slice(0,16),id:item.id,p:pointOf(item),w,a:item.a,r:item.r,unit:item.unit===1?1:0};
   for(const k of switches)value[k]=item[k]!==false;
   return value;
  });
  const points=saved.targets.map(item=>({manualHeight:item.manualHeight===true,id:item.id,p:pointOf(item),team:String(item.team||"").slice(0,16),name:String(item.name||"").slice(0,28),kind:markerKinds.includes(item.kind)?item.kind:"target"}));
  if(!shared&&saved.manual===true){
   $('manual').checked=true;heights=null;$('terrain').textContent='Manual heights';
  }
  guns=restored;targets=points;serial=Math.max(...targets.map(t=>t.id));
  selected=Number.isInteger(saved.selected)&&guns[saved.selected]?saved.selected:0;
  active=Number.isInteger(saved.active)&&targets[saved.active]?saved.active:0;
  $('wind').value=saved.wind;$('direction').value=saved.from;
  loadGun();selectTarget(active);choose(3);
 }catch{}
}
function openScene(options={}){resetMenu();
 $('gridTip').hidden=true;stopScan();
 openingScene=true;
 try{
  M=maps[mapOrder[$('map').selectedIndex]];resetImages();fit();clearPoints();
  if(options.view){
   const [x,y,z,hidden,bands,manual]=options.view;
   center=[x,y];zoom=z;$('cards').hidden=hidden;$('showCards').textContent=hidden?'Show cards':'Hide cards';
   $('bands').checked=bands;$('manual').checked=manual
  }
  restoreScene(options.shared);
  if(options.view)gunFocus=options.view[6];
  if(!$('manual').checked)useTerrain();
 }finally{openingScene=false}
 update()
}

const fixed=n=>Number.isFinite(n)?n.toFixed(2):'—';
const gun=()=>guns[selected],rangeCache=new Map();
function newGun(copy){
 const id=guns.reduce((n,g)=>Math.max(n,g.id),0)+1;
 const settings=Object.fromEntries(switches.map(k=>[k,copy?.[k]??true]));
 return {id,...settings,unit:copy?.unit??1,p:[NaN,NaN,NaN],w:copy?.w??defaultIndex,a:copy?.a??0,r:copy?.r??0};
}
function resetGuns(){resetMenu();gunFocus=false;guns=[];guns=[newGun()];selected=0}
resetGuns();
function loadGun(){
 const item=gun();
 for(const k of switches)$(k).checked=item[k];
 $('unit').selectedIndex=item.unit;
 $('w').selectedIndex=item.w;
 options('a',W().ammo.map(a=>a.name));$('a').selectedIndex=item.a;
 options('r',A().rings.map(r=>'Ring '+r[0]));$('r').selectedIndex=item.r;
 item.p.forEach((v,i)=>fields[i].value=Number.isFinite(v)?+fixed(v):'');
}
function pickGun(i){gunFocus=true;selected=i;loadGun();choose(3);update()}
$('gun').onchange=()=>pickGun($('gun').selectedIndex);
$('addGun').onclick=()=>{guns.push(newGun(gun()));pickGun(guns.length-1);choose(0)};
$('delGun').onclick=()=>{
 recordRemoval(0,selected);guns.splice(selected,1);if(!guns.length)guns.push(newGun());
 pickGun(Math.min(selected,guns.length-1))
};
function ranges(item){
 const wind=item.windOn?readWind():null;
 const key=[item.w,item.a,item.r,wind?.speed,wind?.from].join('/');
 if(!rangeCache.has(key)){
  const w=profiles[item.w],a=w.ammo[item.a];
  const ring=a.rings[item.r],limits=solve(w,a,ring,50000,0,0,{limits:true});
  if(wind?.speed&&a.params.length===3)for(const limit of limits){
   limit.edges=[limit.nearAngle,limit.farAngle].map((angle,k)=>{
    const points=[];
    for(let b=0;b<360;b+=10){
     const rel=(wind.from-b)*Math.PI/180;
     const offset=solve(w,a,ring,50000,0,0,{boundary:true,angle,wind:{speed:wind.speed,forward:-wind.speed*Math.cos(rel),right:-wind.speed*Math.sin(rel)}});
     if(!offset)return null;
     points.push(positionOnMap({p:[0,0]},b,...offset))
    }
    return points
   })
  }
  if(rangeCache.size>32)rangeCache.clear();rangeCache.set(key,limits);
 }
 return rangeCache.get(key)
}
function paintGuns(g,x,y,s){
 for(const [i,item] of guns.entries()){
  if(!valid(item.p))continue;
  const cx=x+item.p[0]*s,cy=y-item.p[1]*s;
  g.save();g.globalAlpha=i===selected?1:.65;
  if(i===selected&&$('circles').checked)for(const r of ranges(item)){
   const high=r.arc==='High';
   g.strokeStyle=high?'#ffc071':'#86d7ff';
   for(const [k,radius] of [r.min,r.max].entries()){
    if(radius<=0)continue;
    g.lineWidth=i===selected?2.5:1.6;g.setLineDash(!k?[2,5]:high?[]:[9,9]);
    g.beginPath();
    if(r.edges?.[k]){r.edges[k].forEach(([u,v],j)=>j?g.lineTo(cx+u*s,cy-v*s):g.moveTo(cx+u*s,cy-v*s));g.closePath()}
    else g.arc(cx,cy,radius*s,0,2*Math.PI);g.stroke();
   }
  }
  g.setLineDash([]);symbol(g,cx,cy,kind(profiles[item.w]),i===selected);
  g.fillStyle=i===selected?'#9be9ce':'white';
  g.font='bold 13px monospace';mapLabels.push({a:cx,b:cy,rows:[[gunName(item),i===selected?'#9be9ce':'#fff']],priority:i===selected?1:3});g.restore()
 }
}
function readWind(){
 const speed=$('wind').valueAsNumber,from=$('direction').valueAsNumber;
 return speed>=0&&Number.isFinite(speed)&&from>=0&&from<=360?{speed,from}:null
}
// Local annotations never change shared markers or the underlying elevation grid.
const observations=new Map();
let observationKey=null;
function pairKey(item,t){
 return JSON.stringify([M[0],item.id,t.id,...item.p.slice(0,2),...t.p.slice(0,2)])
}
function observationPanel(){
 const item=gun(),t=targets[active],key=pairKey(item,t),obs=observations.get(key);
 const distance=Math.hypot(item.p[0]-t.p[0],item.p[1]-t.p[1]);
 const ready=valid(item.p)&&valid(t.p)&&distance>0&&t.kind!=='friendly';
 if(key!==observationKey){
  observationKey=key;
  $('obsDistance').value=obs?.at??'';$('obsHeight').value=obs?.height??''
 }
 $('obsTitle').textContent='Terrain observation · G'+item.id+' / T'+t.id+(obs?' · 1 sample':'');
 $('obsApply').disabled=!ready;$('obsClear').disabled=!obs;
 const row=warningRows.find(r=>r.index===active);
 $('obsStatus').textContent=!ready?'Place a gun and a non-friendly point first.':
  !obs?'Enter a distance between 0 and '+fixed(distance)+' m, excluding both endpoints.':
  !row?.hits.length?'Sample saved locally. No game arc available.':
  row.hits.map(h=>h.arc+' · '+(h.gap===null?'Sample beyond track':h.gap<=0?'At or below terrain here':fixed(h.gap)+' m above this sample')).join(' / ')+'. Other terrain is unknown from this sample.'
}
$('obsForm').onsubmit=e=>{
 e.preventDefault();
 const item=gun(),t=targets[active],key=pairKey(item,t);
 const at=$('obsDistance').valueAsNumber,height=$('obsHeight').valueAsNumber;
 if(key!==observationKey||$('obsApply').disabled)return;
 if(!(at>0&&at<Math.hypot(item.p[0]-t.p[0],item.p[1]-t.p[1])&&height>=-899&&height<=10000)){
  $('obsStatus').textContent='Use a distance strictly between the markers and a height from −899 to 10,000 m.';return
 }
 // Retain one current sample per numbered pair, even after repositioning.
 for(const old of observations.keys()){
  const [,g,p]=JSON.parse(old);
  if(g===item.id&&p===t.id)observations.delete(old)
 }
 observations.set(key,{at,height});update()
};
$('obsClear').onclick=()=>{observations.delete(observationKey);observationKey=null;update()};
let warningRows=[];
function getAnalysis(o,t,d,bearing,wind,item=gun(),target=targets[active]){
 const obs=observations.get(pairKey(item,target));
 const w=profiles[item.w],a=w.ammo[item.a],r=a.rings[item.r];
 const key=[item.w,item.a,item.r,item.burst,!!target.manualHeight,obs?.at,obs?.height,!!(heights||builtIn),...o,...t,wind.speed,wind.from,epoch].join('/');
 if(cache.has(key))return cache.get(key);
 const east=(t[0]-o[0])/d,north=(t[1]-o[1])/d;
 const relative=(wind.from-bearing)*Math.PI/180;
 const air={speed:wind.speed,forward:-wind.speed*Math.cos(relative),right:-wind.speed*Math.sin(relative)};
 const unsupported=a.params.length>3&&wind.speed>0;
 const sample=heights||builtIn?(x,z)=>elevation([o[0]+east*x+north*z,o[1]+north*x-east*z]):null;
 const surface=sample?.(d,0);
 const estimated=!Number.isFinite(surface)&&target.manualHeight===true&&Number.isFinite(t[2]);
 const ground=estimated?t[2]:surface;
 const burstMode=item.burst&&Number.isFinite(ground)&&!unsupported&&d>80*.9144;
 const hits=sceneArcs(w,a,r,d,o[2],t[2],air,bearing,burstMode?ground:null);
 for(const hit of hits){
  const path=solve(w,a,r,d,o[2],t[2],{...hit,wind:air,path:[]});
  const v=inspectTrack(path,hit.time,d,sample);
  hit.gap=observedGap(path,hit.time,obs);
  hit.estimated=estimated&&hit.raised;
  if(estimated||hit.gap!==null&&hit.gap<=0)v.unknown=true;
  hit.east=(v.along-d)*east+v.side*north;hit.north=(v.along-d)*north-v.side*east;
  hit.az??=bearing;
  hit.check=v;hit.unsupported=unsupported;
  hit.envelope=gameSpread(w,a,r,hit.angle,d,o[2],hit.end);
  if(hit.envelope)hit.outline=projectOutline(hit.envelope,path,v,sample);
 }
 if(cache.size>=220)cache.clear();cache.set(key,hits);return hits
}
function describe(hit,d,wind){
 const v=hit.check,lines=[];
 if(gun().spread){
  const e=hit.envelope;
  lines.push('<span class=dim>'+(e?(e.partial?'Partial ':'')+'Flat spread '+fixed(2*e.width)+' × '+fixed(e.front+e.back)+' m'+(v.block!==null?' · hidden by terrain':hit.outline?' · projected on map':' · flat outline'):'Spread unavailable')+'</span>');
 }
 if(wind.speed)lines.push(hit.unsupported?'<span class=warn>Still-air only · rocket</span>':'<span>Wind corrected</span>');
 if(v.block!==null)lines.push('<span class=warn>BLOCKED · '+whole(d-v.block)+' m short</span>');
 else if(v.unknown)lines.push('<span class=dim>Game estimate · Terrain unchecked</span>');
 else if(v.along<d-shortLimit)lines.push('<span class=dim>Track ends short</span>');
 else lines.push('<span class=ok>Grid checked · No early obstruction detected</span>');
 if(hit.gap!=null)lines.push('<span class=warn>One sample only · '+(hit.gap<=0?'At or below terrain':fixed(hit.gap)+' m above terrain')+'</span>');
 if($('burst').checked){
  if(v.burst!==null)lines.push('<span class=warn>AIRBURST FAIL · '+whole(d-v.burst)+' m short</span><span>'+(v.intervening?'Intervening terrain':'20 m threshold before target')+'</span>');
  else if(v.block!==null)lines.push('<span class=warn>Stopped by terrain</span>');
  else if(hit.estimated)lines.push('<span class=dim>AB estimate · 20 m above manual height · Path unchecked</span>');
  else if(v.unknown||v.along<d-shortLimit)lines.push('<span class=dim>Airburst unchecked</span>');
  else if(hit.raised)lines.push('<span class=ok>Airburst · 20 m above target terrain</span>');
  else lines.push('<span class=dim>'+(d<=80*.9144?'Inside 80 yd':'Ground reference · airburst unavailable')+'</span>');
 }
 return lines.join('')
}
function renderBoard(){
 warningRows=[];
 const o=gun().p,wind=gun().windOn?readWind():{speed:0,from:0};
 const g=gun();
 const limits=ranges(g);
 $('mapStatus').innerHTML=valid(o)&&$('circles').checked?'<span>G'+g.id+' · level ground reference</span>'+ (limits.some(r=>r.edges)?'<span>Wind-adjusted outlines</span>':limits.map(r=>'<span class="'+r.arc.toLowerCase()+'">'+r.arc+' '+fixed(r.min)+'–'+fixed(r.max)+' m</span>').join('')):'';
 $('limits').innerHTML='<small>G'+g.id+' · Still-air reference · min / max</small>'+ranges(g).map(v=>'<div class="'+v.arc.toLowerCase()+'">'+v.arc+' · '+fixed(v.min)+' / '+fixed(v.max)+' m</div>').join('')+'<small>Zero = center · rings may overlap</small>';
 $('notice').textContent=!wind?'Check wind speed and direction units.':!valid(o)?'Place G'+g.id+' on the map.':!heights&&!builtIn?'No terrain grid. Verify manual elevations after moving markers. Game estimates only. Terrain and airburst checks unavailable.':$('burst').checked?'Warnings start at 12 m short. Red marks terrain overlap. Gold rings mark early airburst.':'';
 for(const [i,t] of targets.entries()){
  if(t.kind==='friendly'){t.shown=false;continue}
  const p=t.p,[d,bearing]=geometry(p[0]-o[0],p[1]-o[1]);
  const ready=valid(o)&&valid(p)&&d>0;
  const z=[o[2],p[2]].every(n=>Number.isFinite(n)&&n>=-899&&n<=10000);
  const hits=ready&&z&&wind?getAnalysis(o,p,d,bearing,wind,g,t):[];
  // Use the actual height-aware result when possible. A flat ring is
  // only a reference and cannot reject a valid downhill result.
  const nominal=limits.some(r=>d>=r.min&&d<=r.max);
  t.shown=ready&&(z&&wind?hits.length>0:nominal);
  if(ready&&!t.shown)continue
  if(!ready)continue;
  warningRows.push({index:i,az:bearing,d,hits});
 }
}
// Transient prompt bound to the exact marker and position, never to a display ID alone.
let heightOffer=null;
function dismissHeight(){
 heightOffer=null;$('heightEntry').hidden=true
}
function offerHeight(kind,before){
 const item=kind?targets[active]:gun(),[x,y,z]=item.p;
 dismissHeight();
 if(!valid(item.p)||before&&before[0]===x&&before[1]===y)return;
 const carried=item.manualHeight&&Number.isFinite(z);
 if(Number.isFinite(z)&&!carried)return;
 heightOffer={kind,item,x,y,z,carried};
 $('entryHeight').value=carried?z:'';
 $('entryLabel').textContent=(kind?'T':'G')+item.id+(carried?' moved · Review height (m)':' · Optional height (m)');
 $('skipHeight').textContent=carried?'Keep':'Skip';
 refreshHeightOffer()
}
function refreshHeightOffer(){
 if(!heightOffer)return false;
 const {item,kind,x,y,z,carried}=heightOffer;
 if(item!==(kind?targets[active]:gun())||item.p[0]!==x||item.p[1]!==y||
    !Object.is(z,item.p[2])||carried&&!item.manualHeight||globalThis.gridLocked?.(kind,item)){
  dismissHeight();return false
 }
 $('heightEntry').hidden=!carried&&terrainPending.has(epoch);
 return !$('heightEntry').hidden
}
$('skipHeight').onclick=dismissHeight;
$('heightEntry').onsubmit=e=>{
 e.preventDefault();
 if(!refreshHeightOffer())return;
 const value=$('entryHeight').valueAsNumber;
 if(!Number.isFinite(value)||value< -899||value>10000)return;
 const {kind,item}=heightOffer;
 dismissHeight();item.manualHeight=true;fields[kind*3+2].value=value;
 $('ex').textContent='';update()
};
function showMissingElevation(){
 refreshHeightOffer();
 for(const [i,item] of [gun(),targets[active]].entries()){
  const button=$(i?'enterTargetHeight':'enterGunHeight');
  button.hidden=terrainPending.has(epoch)||!valid(item.p)||Number.isFinite(item.p[2])||
    !!globalThis.gridViewer?.()||!!globalThis.gridLocked?.(i,item);
  button.textContent='Enter '+(i?'T':'G')+item.id+' elevation';
 }
}
for(const [i,id] of ['enterGunHeight','enterTargetHeight'].entries()){
 $(id).onclick=()=>{
  if(expanded)$('expand').onclick();
  if($('sidebar').hidden)$('toggleControls').onclick();
  const field=fields[i*3+2];
  if(field.readOnly){
   $('pinHeight'+i).checked=true;$('pinHeight'+i).onchange()
  }
  field.scrollIntoView?.({block:'center'});field.focus();
 };
}
function update(){
 const item=gun();item.w=$('w').selectedIndex;item.a=$('a').selectedIndex;item.r=$('r').selectedIndex;
 item.p=point(0);targets[active].p=point(1);
 item.unit=$('unit').selectedIndex;
 for(const k of switches)item[k]=$(k).checked;
 if(heights)for(const t of [...guns,...targets])if(!t.manualHeight)t.p[2]=elevation(t.p);
 for(const [idx,t] of [item,targets[active]].entries()){
  const f=fields[idx*3+2],manual=!!t.manualHeight;
  $('pinHeight'+idx).checked=manual;
  $('heightStatus'+idx).textContent=!Number.isFinite(t.p[2])?'Unknown':manual||!heights?'Manual':'Terrain';
  f.readOnly=!!heights&&!manual;
  if(f.readOnly)f.value=Number.isFinite(t.p[2])?fixed(t.p[2]):'';
 }
 if($('gunNameField').value!==(item.name||''))$('gunNameField').value=item.name||'';
 options('gun',guns.map(g=>gunName(g)+' · '+profiles[g.w].name));$('gun').selectedIndex=selected;$('switchTitle').textContent='G'+item.id+' · display and checks';
 options('which',targets.map(pointName));$('which').selectedIndex=active;
 const current=targets[active];
 if($('pointName').value!==(current.name||''))$('pointName').value=current.name||'';
 $('pointKind').selectedIndex=Math.max(0,markerKinds.indexOf(current.kind));
 $('target').textContent='Move '+(current.kind==='friendly'?'F':'T')+current.id;$('origin').textContent='Move G'+item.id;
 $('copyPoint').disabled=!valid(current.p);syncShade();renderBoard();observationPanel();quickView();showMissingElevation();draw();saveScene()
}
let dismissedTerrain=-1,terrainTimer;
const terrainPending=new Map();
function trackTerrain(stamp,job){
 terrainPending.set(stamp,(terrainPending.get(stamp)||0)+1);
 syncShade();
 return job.finally(()=>{
  const count=terrainPending.get(stamp)-1;
  if(count)terrainPending.set(stamp,count);else terrainPending.delete(stamp);
  if(stamp===epoch){syncShade();showMissingElevation()}
 })
}
$('retryTerrain').onclick=()=>{
 dismissedTerrain=-1;
 useBuiltIn();loadInstalledTerrain();syncShade()
};
function syncShade(){
 const waiting=terrainPending.has(epoch),id=maps.indexOf(M);
 const available=!!terrainData[id]||!!hosted?.heights.includes(id);
 const ready=heights||builtIn||$('manual').checked;
 $('retryTerrain').hidden=!hosted||!!ready||waiting||!available;
 $('terrainReason').textContent=hosted&&available?$('terrain').textContent:'Enter heights manually. Terrain shading and airburst checks are unavailable.';
 $('terrainWarning').textContent=!hosted?'Heightmap unavailable':available?'Elevation failed to load · retry in Controls':'No heightmap supplied for '+M[0];
 if(ready||waiting||dismissedTerrain===epoch){
  $('noGrid').hidden=true;clearTimeout(terrainTimer);terrainTimer=null
 }else if(!terrainTimer&&$('noGrid').hidden){
  const stamp=epoch;
  terrainTimer=setTimeout(()=>{
   terrainTimer=null;
   if(stamp===epoch&&!terrainPending.has(stamp)&&!heights&&!builtIn&&!$('manual').checked&&dismissedTerrain!==epoch)$('noGrid').hidden=false
  },650)
 }
}
$('noGrid').onclick=()=>{dismissedTerrain=epoch;syncShade()};
function resetImages(){
 clearTimeout(terrainTimer);terrainTimer=null;$('noGrid').hidden=true;
 for(const t of [...targets,...guns])if(!t.manualHeight)t.p[2]=NaN;cache.clear();
 const localOnly=hosted&&!hasBundledTerrain(maps.indexOf(M));
 $('localElevation').hidden=!localOnly;$('keepElevation').disabled=true;$('forgetElevation').hidden=true;
 $('elevationNote').textContent='Import a matching ArmaCalc PNG first. Dimensions alone cannot verify terrain accuracy.';
 $('retryImages').hidden=!hosted||maps.indexOf(M)===40;
 builtIn=null;loadPreview();delete imports.picture;delete imports.heightfile;$("save").disabled=true;epoch++;background=heights=null;
 for(const id of ['picture','heightfile'])$(id).value='';
 $('files').textContent='';$('terrain').textContent='Manual heights · '+M[3]+' × '+M[4]+' m';
 if(!gun().manualHeight)fields[2].value='';
 if(!targets[active]?.manualHeight)fields[5].value='';
 $('manual').checked=false;useBuiltIn();loadInstalledTerrain();
}
// Browsers restrict canvas reads from adjacent file URLs. The optional
// installer writes one base64 data module per verified PNG for local loading.
// Only PNGs explicitly saved by this browser are kept outside the map cache.
const hasBundledTerrain=id=>!!terrainData[id]||!!hosted?.heights.includes(id);
const localKey=id=>new URL('./local-elevation/'+encodeURIComponent(maps[id][0])+'.png',document.baseURI).href;
const localStore=()=>caches.open('gridline-elevation-v1:'+new URL('./',document.baseURI).pathname);
async function savedElevation(id,stamp){
 try{
  const response=await (await localStore()).match(localKey(id));
  if(!response||stamp!==epoch)return;
  $('forgetElevation').hidden=false;
  const name=maps[id][2].split('/').pop();
  const file=new File([await response.blob()],name,{type:'image/png'});
  if(stamp!==epoch||imports.heightfile||$('manual').checked)return;
  if(await loadImage({id:'heightfile',files:[file],local:true},true)){
   $('terrain').textContent='Saved on this device · '+name;
   $('keepElevation').disabled=true
  }
 }catch{if(stamp===epoch)$('elevationNote').textContent='Browser storage unavailable. You can still import a PNG.'}
}
$('keepElevation').onclick=async()=>{
 const id=maps.indexOf(M),file=imports.heightfile,stamp=epoch;
 if(!file||hasBundledTerrain(id)||!hosted)return;
 try{
  await (await localStore()).put(localKey(id),new Response(file,{headers:{'Content-Type':'image/png'}}));
  if(epoch!==stamp)return;
  $('elevationNote').textContent='Saved in this browser for '+M[0]+'.';
  $('forgetElevation').hidden=false;$('keepElevation').disabled=true
 }catch{if(epoch===stamp)$('elevationNote').textContent='Could not save. Check browser storage space.'}
};
$('forgetElevation').onclick=async()=>{
 const id=maps.indexOf(M),stamp=epoch;
 try{
  await (await localStore()).delete(localKey(id));
  if(epoch!==stamp)return;
  $('forgetElevation').hidden=true;$('keepElevation').disabled=!imports.heightfile;
  $('elevationNote').textContent='Saved copy removed. This session keeps its loaded terrain.'
 }catch{if(epoch===stamp)$('elevationNote').textContent='Could not remove the saved copy.'}
};
$('retryImages').onclick=()=>{
 if(!hosted||background)return;
 packets.clear();folders.delete(M);loadPreview();draw()
};
function loadInstalledTerrain(){
 if(hosted){
  const id=maps.indexOf(M);
  if(hosted.heights.includes(id))return trackTerrain(epoch,webTerrain(id,epoch));
  if(!terrainData[id]){
   $('terrain').textContent='No elevation data supplied for '+M[0];
   if(globalThis.caches)return trackTerrain(epoch,savedElevation(id,epoch))
  }
  return
 }
 const stamp=epoch,name=M[2].split('/').pop().toLowerCase();
 if(!document.createElement||maps.indexOf(M)===40||terrainFiles.has(name))return;
 const script=document.createElement('script');
 script.onload=()=>{
  const encoded=script.pngData;script.remove();
  if(!encoded||stamp!==epoch||imports.heightfile||$('manual').checked)return;
  const chunks=[];
  for(let i=0;i<encoded.length;i+=65536){
   const raw=atob(encoded.slice(i,i+65536)),bytes=new Uint8Array(raw.length);
   for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j);
   chunks.push(bytes);
  }
  loadImage({id:'heightfile',files:[new File(chunks,name,{type:'image/png'})],local:true},true);
 };
 script.onerror=()=>script.remove();
 script.src='Terrain/heightmaps/'+name+'.js';
 document.head.appendChild(script);
}
async function loadImage(input,isHeight){
 const file=input.files[0],stamp=epoch;if(!file)return;
 if(isHeight)$('terrain').textContent='Checking terrain file…';
 const url=URL.createObjectURL(file);
 try{
  if(isHeight){
   const header=new DataView(await file.slice(0,24).arrayBuffer());
   if(stamp!==epoch)return;
   if(header.byteLength!==24||header.getUint32(0)!==0x89504e47||header.getUint32(4)!==0x0d0a1a0a||
     header.getUint32(12)!==0x49484452||![0,1,-1].some(delta=>header.getUint32(16)===M[7]+delta&&header.getUint32(20)===M[8]+delta))
    throw Error('Expected '+M[7]+' × '+M[8]+' PNG.')
  }
  const img=new Image();img.src=url;await img.decode();if(stamp!==epoch||input.local&&(imports.heightfile||$('manual').checked))return;
  if(isHeight){
   if((file.type!=='image/png'&&!file.name.toLowerCase().endsWith('.png'))||
     ![0,1,-1].some(delta=>img.width===M[7]+delta&&img.height===M[8]+delta))throw Error('Expected '+M[7]+' × '+M[8]+' PNG.');
   const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
   const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);const pixels=g.getImageData(0,0,c.width,c.height).data;
   heights={canvas:{width:c.width,height:c.height},pixels};c.width=c.height=1;cache.clear();$('manual').checked=false;
   $('terrain').textContent=(input.local?'Local ArmaCalc PNG · ':'Imported PNG · ')+file.name;
  }else{
   if(Math.abs(img.width/img.height-M[3]/M[4])>.005)throw Error('Image aspect ratio does not match this map.');
   background=img;
  }
  if(isHeight)$('keepElevation').disabled=false;
  imports[input.id]=file;$('save').disabled=false;
   $('files').textContent='Loaded '+file.name;update();return true;
 }catch(e){if(stamp!==epoch)return;
 if(isHeight)$('terrain').textContent=heights?'Previous terrain retained':'Manual heights';
 $('files').textContent='Import failed. '+e.message+' Previous data retained.'}
 finally{URL.revokeObjectURL(url);input.value=''}
}
function useTerrain(){
 const file=terrainFiles.get(M[2].split('/').pop().toLowerCase());
 if(file)loadImage({id:'heightfile',files:[file]},true);
}
$('bulk').onchange=e=>{
 const expected=new Set(maps.map(m=>m[2].split('/').pop().toLowerCase()));
 for(const f of e.target.files)if(expected.has(f.name.toLowerCase()))terrainFiles.set(f.name.toLowerCase(),f);
 $('loaded').textContent=terrainFiles.size+' / 40 terrain filenames matched. Dimensions checked when opened.';
 e.target.value='';useTerrain();
};
$('picture').onchange=e=>loadImage(e.target,false);$('heightfile').onchange=e=>loadImage(e.target,true);
$('manual').onchange=()=>{
 cache.clear();if($('manual').checked){
  heights=null;$('terrain').textContent='Manual heights';
 }else if(hosted&&!imports.heightfile&&!builtIn){useBuiltIn();loadInstalledTerrain()}else if(imports.heightfile)loadImage({id:'heightfile',files:[imports.heightfile]},true);
 else if(builtIn){heights=builtIn;$('terrain').textContent='Embedded terrain'}else useBuiltIn();
 update();
};
$('remove').onclick=()=>{resetImages();update()};
$('map').onchange=openScene;
$('origin').onclick=()=>choose(0);$('target').onclick=()=>choose(1);
$('w').onchange=ammo;$('a').onchange=rings;$('r').onchange=$('unit').onchange=update;
$('fields').oninput=e=>{
 if(!fields.includes(e.target))return;
 if(e.target===fields[2])gun().manualHeight=true;
 if(e.target===fields[5])targets[active].manualHeight=true;
 // Only the example uses placeholder heights. A typed zero is valid.
 if($('ex').textContent&&!heights){
  for(const f of [fields[2],fields[5]])if(f!==e.target)f.value='';
 }
 $('ex').textContent='';update()
};$('demo').onclick=()=>{if(!hasScene()&&!globalThis.gridRoomMap?.())demo();else pageAction('Load example',globalThis.gridRoomMap?.()?'Replace all positions for everyone in this session?':'This replaces all positions on this map.','Load example',()=>{if(!$('demo').disabled)demo()})};
function hasScene(){return [...guns,...targets].some(item=>valid(item.p))}
$('clear').onclick=()=>{if(!hasScene()&&!globalThis.gridRoomMap?.())clearPoints();else pageAction('Clear map','Remove all guns and points from '+M[0]+(globalThis.gridRoomMap?.()?' for everyone in this session?':'?'),'Clear map',()=>{if(!$('clear').disabled)clearPoints()})};
$('swap').onclick=()=>{const old=fields.map(f=>f.value);[gun().manualHeight,targets[active].manualHeight]=[targets[active].manualHeight,gun().manualHeight];fields.forEach((f,i)=>f.value=old[(i+3)%6]);update()};
$('plus').onclick=()=>scale(2);$('minus').onclick=()=>scale(.5);$('fit').onclick=fit;
$('help').onclick=()=>$('guide').showModal();
canvas.onwheel=e=>{closeMenu();e.preventDefault();scale(e.deltaY>0?.8:1.25,e.offsetX,e.offsetY);cursorAt(e.offsetX,e.offsetY)};
// Picking is in screen pixels, so a marker remains easy to grab at each zoom.
function markerAt(u,v,touch){
 const {x,y,s}=view();
 let best=null,r=touch?22:15;
 for(const [kind,list] of [[0,guns],[1,targets]])list.forEach((item,i)=>{
  if(!valid(item.p))return;
  const dx=x+item.p[0]*s-u,dy=y-item.p[1]*s-v,dist=Math.hypot(dx,dy);
  if(dist<=r){best={kind,i,dx,dy};r=dist}
 });
 return best
}
function moveMarker(e){
 const {kind,dx,dy}=drag.hit;
 const p=world(e.offsetX+dx,e.offsetY+dy);
 for(let j=0;j<2;j++)fields[kind*3+j].value=+fixed(Math.max(0,Math.min(M[j+3],p[j])));
 if(!heights&&$('ex').textContent)fields[kind*3+2].value='';
 const item=kind?targets[active]:gun();
 item.p=point(kind);
 if(heights&&!item.manualHeight){
  item.p[2]=elevation(item.p);
  fields[kind*3+2].value=Number.isFinite(item.p[2])?fixed(item.p[2]):'';
 }
 $('ex').textContent='';
 $('cards').style.visibility='hidden';
 $('notice').textContent='Release to recalculate';
 draw();
}
// Once two fingers touch, neither release may place or move a marker.
const fingers=new Map();
let pinch=null;
function touchPair(){
 const [[x,y],[u,v]]=[...fingers.values()];
 return {a:(x+u)/2,b:(y+v)/2,d:Math.max(6,Math.hypot(x-u,y-v))}
}
function releaseFinger(e){
 if(!fingers.delete(e.pointerId))return false;
 if(!pinch)return false;
 if(!fingers.size)pinch=null;
 else if(fingers.size===2)startPinch();
 return true
}
function startPinch(){
 const {a,b,d}=touchPair();
 pinch={anchor:world(a,b),zoom,d};
 $('gridTip').hidden=true
}
canvas.onpointerdown=e=>{
 // A second input device must not take ownership of an active gesture.
 if(e.pointerType!=='touch'&&fingers.size)return;
 if(e.pointerType==='touch'&&drag&&!fingers.has(drag.id))return;
 if(e.pointerType==='touch'){
  fingers.set(e.pointerId,[e.offsetX,e.offsetY]);
  if(fingers.size>=2||pinch){
   canvas.setPointerCapture(e.pointerId);
   if(drag)finishDrag(true);
   closeMenu();
   if(fingers.size===2)startPinch();
   return
  }
 }
 if(e.button||!e.isPrimary||drag)return;
 let hit=pendingCopy||e.shiftKey?null:markerAt(e.offsetX,e.offsetY,e.pointerType==='touch');
 if(hit){if(hit.kind)selectTarget(hit.i);else pickGun(hit.i)}
 canvas.setPointerCapture(e.pointerId);
 const blocked=hit&&globalThis.gridLocked?.(hit.kind,hit.kind?targets[active]:gun());
 if(blocked||globalThis.gridViewer?.())hit=null;
 drag={blocked,id:e.pointerId,x:e.offsetX,y:e.offsetY,center,s:view().s,hit,before:hit?[...(hit.kind?targets[active]:gun()).p]:null};
 canvas.style.cursor='grabbing';
 if(e.pointerType==='touch'&&!pendingCopy){
  const held=drag;
  held.timer=setTimeout(()=>{
   if(drag!==held||held.moved)return;
   finishDrag(true);
   showMenu({offsetX:held.x,offsetY:held.y,pointerType:'touch',preventDefault(){}});
  },550)
 }
};
canvas.onpointermove=e=>{
 if(fingers.has(e.pointerId))fingers.set(e.pointerId,[e.offsetX,e.offsetY]);
 if(pinch){
  if(fingers.has(e.pointerId)&&fingers.size===2){
   const {a,b,d}=touchPair();
   zoom=Math.max(1,Math.min(128,pinch.zoom*d/pinch.d));
   const {w,h,s}=view();
   center=zoom===1?[M[3]/2,M[4]/2]:[pinch.anchor[0]-(a-w/2)/s,pinch.anchor[1]+(b-h/2)/s];
   clampCenter();scheduleDraw()
  }
  return
 }
 if(context)return;
 if(!e.isPrimary||(drag&&drag.id!==e.pointerId))return;
 if(drag){
  const dx=e.offsetX-drag.x,dy=e.offsetY-drag.y;
  if(Math.hypot(dx,dy)>(e.pointerType==='touch'?8:3)||drag.moved){
   drag.moved=true;
   if(drag.hit)moveMarker(e);
   else{center=[drag.center[0]-dx/drag.s,drag.center[1]+dy/drag.s];clampCenter();scheduleDraw()}
  }
 }else canvas.style.cursor=markerAt(e.offsetX,e.offsetY,false)?'grab':'crosshair';
 cursorAt(e.offsetX,e.offsetY);
};
function finishDrag(cancel){
 const d=drag;if(d?.timer)clearTimeout(d.timer);drag=null;canvas.style.cursor='crosshair';$('cards').style.visibility='';
 if(d?.hit&&d.moved){
  if(cancel)d.before.forEach((n,j)=>fields[3*d.hit.kind+j].value=Number.isFinite(n)?fixed(n):'');
  update();
  if(!cancel)offerHeight(d.hit.kind,d.before)
 }
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(!releaseFinger(e)&&drag?.id===e.pointerId)finishDrag(true)};
canvas.onpointerup=e=>{
 if(releaseFinger(e))return;
 if(!drag||drag.id!==e.pointerId||!e.isPrimary)return;
 const {hit,moved,blocked}=drag;
 if(hit&&moved)moveMarker(e);
 finishDrag(false);
 if(moved){draw();return}
 if(hit||blocked||globalThis.gridViewer?.())return;
 if(pendingCopy){
  const p=world(e.offsetX,e.offsetY);if(!valid(p))return;
  const {kind,source}=pendingCopy;cancelCopy();placeMarker(kind,source,p);return
 }
 if(mode===3&&!e.shiftKey){gunFocus=false;draw();return}
 const kind=e.shiftKey?0:Math.min(1,mode);
 if((mode!==2||e.shiftKey||!valid(point(1)))&&globalThis.gridLocked?.(kind,kind?targets[active]:gun())){choose(3);message('This marker belongs to another player');return}
 const p=world(e.offsetX,e.offsetY);if(!valid(p))return;
 if($('ex').textContent&&!heights)fields[2].value=fields[5].value='';
 $('ex').textContent='';
 if(mode===2&&!e.shiftKey&&valid(point(1))){if(!addTarget())return;choose(2)}
 const i=e.shiftKey?0:Math.min(1,mode);gunFocus=i===0;
 const before=point(i);
 p.forEach((n,j)=>fields[i*3+j].value=+fixed(n));choose(mode===2?2:3);update();offerHeight(i,before);
};
for(const f of [...fields,$('wind'),$('direction')]){
 f.oninput=()=>{if(f.value.includes('.')&&f.value.split('.')[1].length>2)f.value=+fixed(f.valueAsNumber);if(f===$('wind')||f===$('direction'))update()};
 f.onchange=()=>{if(Number.isFinite(f.valueAsNumber))f.value=+fixed(f.valueAsNumber);update()};
}
for(const k of switches)$(k).onchange=update;
$('pan').onclick=()=>choose(3);
$('focus').onclick=()=>{if(valid(gun().p)){gunFocus=true;center=gun().p.slice(0,2);zoom=Math.max(zoom,4);draw()}};
$('showCards').onclick=()=>{
 const cards=$('cards');cards.hidden=!cards.hidden;
 $('showCards').textContent=cards.hidden?'Show cards':'Hide cards';rememberDisplay();draw();
};
$('focusT').onclick=()=>{
 const t=targets[active];
 if(valid(t.p)){gunFocus=false;center=t.p.slice(0,2);zoom=Math.max(zoom,32);draw()}
};
let expanded=false;
$('expand').onclick=()=>{
 expanded=!expanded;$('mapPanel').classList.toggle('expanded',expanded);
 $('expand').textContent=expanded?'Restore layout':'Expand map';draw()
};
document.onkeydown=e=>{
 if($('markerList').open||$('sightDialog').open||$('workspaces').open||$('cacheDialog')?.open||$('rooms')?.open||$('shareDialog').open||$('guide').open||$('actionPanel').open)return;
 if(e.key==='Escape'&&!$('shade').hidden){$('closeControls').onclick();return}
 if(e.key==='Escape'&&context){closeMenu();return}
 if(e.key==='Escape'&&heightOffer){dismissHeight();return}
 if(e.key==='Escape'&&pendingCopy){cancelCopy();return}
 if((e.ctrlKey||e.metaKey)&&!['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)){
  const key=e.key.toLowerCase();
  if((key==='z'||key==='y')&&globalThis.roomHistory?.(key==='y'||e.shiftKey)){e.preventDefault();return}
 }
 if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&deletedMarker&&!['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)){
  e.preventDefault();undoRemoval();return
 }
 if(e.key==='Escape'){if(expanded)$('expand').onclick();if(drag)finishDrag(true);gunFocus=false;choose(3);draw()}};
$('gunNameField').oninput=()=>{gun().name=$('gunNameField').value.slice(0,28);update()};
$('pointName').oninput=()=>{targets[active].name=$('pointName').value.slice(0,28);update()};
$('pointKind').onchange=()=>{targets[active].kind=markerKinds[$('pointKind').selectedIndex];update()};
$('bands').onchange=()=>{rememberDisplay();draw()};
canvas.onpointerleave=()=>{$('gridTip').hidden=true};
const displayKey='Gridline:display:v1';
function rememberDisplay(){
 try{localStorage.setItem(displayKey,JSON.stringify({cards:!$('cards').hidden,bands:$('bands').checked,mode:$('labelMode').selectedIndex}))}catch{}
}
function restoreDisplay(){
 try{
  const pref=JSON.parse(localStorage.getItem(displayKey));
  if(!pref)return;
  if(typeof pref.cards==='boolean'){
   $('cards').hidden=!pref.cards;
   $('showCards').textContent=pref.cards?'Hide cards':'Show cards'
  }
  if(typeof pref.bands==='boolean')$('bands').checked=pref.bands;
  if([0,1,2].includes(pref.mode))$('labelMode').selectedIndex=pref.mode
 }catch{}
}
$('labelMode').onchange=()=>{rememberDisplay();draw()};
function markerMatches(){
 const filter=$('markerKind').selectedIndex,words=$('markerFilter').value.trim().toLowerCase().split(/\s+/);
 const types={target:'Target',base:'Military base',logi:'Logistics',artillery:'Enemy artillery',friendly:'Friendly'};
 const rows=[];
 for(const [point,list] of [[false,guns],[true,targets]])for(const [index,item] of list.entries()){
  if(filter===1&&point||filter===2&&!point||filter===3&&(!point||item.kind!=='friendly'))continue;
  const title=point?pointName(item):gunName(item);
  const type=point?types[item.kind]||'Target':'Gun · '+profiles[item.w].name;
  const placed=valid(item.p);
  const subtitle=type+' · '+(placed?grid5(item.p[0])+' '+grid5(item.p[1]):'Unplaced');
  const haystack=(title+' '+subtitle+' '+(item.kind||'')).toLowerCase();
  if(words.every(word=>haystack.includes(word)))rows.push({item,title,subtitle,point,current:index===(point?active:selected)})
 }
 return rows
}
function showMarkers(){
 const rows=markerMatches(),list=$('markerRows');
 $('markerCount').textContent=rows.length?rows.length+' matches · select to locate':'No matching markers';
 list.replaceChildren();list.scrollTop=0;
 for(const row of rows){
  const button=document.createElement('button'),sub=document.createElement('small');
  button.textContent=row.title;sub.textContent=row.subtitle;button.append(sub);
  button.setAttribute('aria-current',String(row.current));
  button.onclick=()=>{
   const i=(row.point?targets:guns).indexOf(row.item);
   if(i<0){showMarkers();return}
   $('markerList').close();resetMenu();
   if(row.point)selectTarget(i);else pickGun(i);
   if(valid(row.item.p)){center=row.item.p.slice(0,2);zoom=Math.max(4,zoom);draw()}
  };
  list.append(button)
 }
}
$('findMarkers').onclick=()=>{
 if(drag||pinch)return;
 closeMenu();$('markerFilter').value='';$('markerKind').selectedIndex=0;
 showMarkers();$('markerList').showModal();$('markerFilter').focus()
};
$('markerFilter').oninput=$('markerKind').onchange=showMarkers;
$('markerFilter').onkeydown=e=>{
 if(e.key==='Enter'){e.preventDefault();$('markerRows').firstElementChild?.click()}
};
restoreDisplay();attachMenu();resetTargets();openScene();
new ResizeObserver(draw).observe(canvas);
function asDataURL(file){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);
 });
}
$('save').onclick=async()=>{
 try{
  const pack={map:maps.indexOf(M),files:{}};
  for(const [key,file] of Object.entries(imports))pack.files[key]=await asDataURL(file);
  const tag='<script type="application/json" id="pack">';
  const html=template.replace(tag+'null',()=>tag+JSON.stringify(pack).replaceAll('<','\\u003c'));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));
  a.download='Gridline-'+maps[pack.map][0]+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 }catch(e){$('files').textContent='Could not create file. '+e.message}
};
if(hosted)$('save').hidden=true;
if(embedded){
 selectMap(embedded.map);$('map').onchange();
 for(const [id,data] of Object.entries(embedded.files)){
  const [header,body]=data.split(','),type=header.slice(5,-7);
  const file=new File([Uint8Array.from(atob(body),c=>c.charCodeAt(0))],M[0]+(id==='heightfile'?' terrain':' map'),{type});
  loadImage({id,files:[file]},id==='heightfile');
 }
}
