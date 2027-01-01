// Static, local Zoomify tiles. Keep the overview underneath missing or pending tiles.
const detailCache=new Map(),folders=new Map();
async function forgetBrokenImage(url){
 if(!hosted||!url||!globalThis.caches||globalThis.navigator?.onLine===false)return;
 try{
  const store=await caches.open('gridline-'+new URL('./',document.baseURI).pathname+'|data-v1');
  await store.delete(url)
 }catch{}
}
// Locate the Zoomify root without directory access, a server or a file picker.
function probeFolder(m){
 if(hosted){
  if(m===maps[40]||folders.has(m))return;
  if(hosted.tileRoot){folders.set(m,hosted.tileRoot+encodeURIComponent(m[0])+'/');return}
  const id=maps.indexOf(m);folders.set(m,'pending');
  tileBlob(id,3,0,0).then(()=>folders.set(m,'web/'),()=>folders.set(m,null)).finally(scheduleDraw);return
 }
 if(m===maps[40]||folders.has(m))return;
 folders.set(m,'pending');
 const roots=['Maps/','','ArmaMapsTiles-master/','ArmaMapsTiles/'];
 function tryNext(){
  if(!roots.length){folders.set(m,null);scheduleDraw();return}
  const root=roots.shift()+encodeURIComponent(m[0])+'/';
  const probe=new Image();
  probe.onload=()=>{folders.set(m,root);scheduleDraw()};
  probe.onerror=tryNext;
  probe.src=root+'TileGroup0/0-0-0.jpg';
 }
 tryNext();
}
let redrawPending=false;
function scheduleDraw(){
 if(typeof requestAnimationFrame!=="function")return draw();
 if(!redrawPending){redrawPending=true;requestAnimationFrame(()=>{redrawPending=false;draw()})}
}
const pyramids=new WeakMap();
function pyramid(m){
 if(pyramids.has(m))return pyramids.get(m);
 const levels=[];let w=m[3],h=m[4],offset=0;
 for(;;){
  levels.unshift({w,h,cols:Math.ceil(w/256),rows:Math.ceil(h/256)});
  if(Math.max(w,h)<=256)break;
  w=Math.ceil(w/2);h=Math.ceil(h/2);
 }
 for(const l of levels){l.offset=offset;offset+=l.cols*l.rows}
 pyramids.set(m,levels);return levels;
}
function detail(g,x,y,width,height,w,h,d){
 const status=$('quality');
 if(M===maps[40]){status.textContent='Dunaj · terrain relief';return}
 const root=folders.get(M);
 if(!root||root==='pending'){status.textContent=root?'Checking local imagery…':'Built-in overview · no local JPEG folder found';return}
 const levels=pyramid(M);
 let z=levels.findIndex(l=>l.w>=width*d&&l.h>=height*d);
 if(z<0)z=levels.length-1;
 if(z<=2){
  const failed=hosted?.assetRoot&&preview.some(([img])=>img.complete&&!img.naturalWidth);
  if(!failed){status.textContent='Overview · zoom for detail';return}
  z=3 // Cover missing overview tiles with the first detailed level.
 }
 while(z>3 && (w*levels[z].w/width/256+2)*(h*levels[z].h/height/256+2)>220)z--;
 const l=levels[z],sx=width/l.w,sy=height/l.h;
 let loaded=0,missing=0,pending=0;
 for(let j=Math.max(0,Math.floor(-y/sy/256));j<l.rows&&y+j*256*sy<h;j++)
 for(let i=Math.max(0,Math.floor(-x/sx/256));i<l.cols&&x+i*256*sx<w;i++){
  const group=Math.floor((l.offset+j*l.cols+i)/256);
  const url=root+'TileGroup'+group+'/'+z+'-'+i+'-'+j+'.jpg';
  let img=detailCache.get(url);
  if(!img){
   img=new Image();img.onload=scheduleDraw;img.onerror=()=>{forgetBrokenImage(img.src);scheduleDraw()};if(hosted&&!hosted.tileRoot)webTile(img,maps.indexOf(M),z,i,j);
   else{if(hosted){img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.decoding='async'}img.src=url}
  }else detailCache.delete(url);
  detailCache.set(url,img);
  if(!img.complete){pending++;continue}
  if(!img.naturalWidth){missing++;continue}
  const left=x+i*256*sx,top=y+j*256*sy;
  g.drawImage(img,left,top,img.naturalWidth*sx+.25,img.naturalHeight*sy+.25);loaded++;
 }
 while(detailCache.size>300)detailCache.delete(detailCache.keys().next().value);
 status.textContent=missing?'Overview fallback · detail unavailable':pending?'Loading map detail…':(hosted?.tileRoot?'ArmaMapsTiles · ':'Local detail · ')+l.w+' × '+l.h;
}
// Reconstruct signed palette samples one row at a time from the archived horizontal differences.
async function unpackTerrain(id){
 const [n,step,lo,hi,encoded]=terrainData[id];
 let input;
 if(hosted){
  const response=await mapFetch('data/grid/'+id+'.bin');
  if(!response.ok)throw Error('Missing terrain');
  input=response.body
 }else{
 const chunks=[];
 for(let i=0;i<encoded.length;i+=65536){
  const raw=atob(encoded.slice(i,i+65536)),part=new Uint8Array(raw.length);
  for(let j=0;j<raw.length;j++)part[j]=raw.charCodeAt(j);
  chunks.push(part);
 }
 input=new Blob(chunks).stream();
 }
 const stream=input.pipeThrough(new DecompressionStream('deflate'));
 const nodes=new Int16Array(await new Response(stream).arrayBuffer());
 if(nodes.length!==n*n)throw Error('Terrain size mismatch');
 for(let i=0;i<n*n;i+=n)for(let j=i+1;j<i+n;j++)nodes[j]+=nodes[j-1];
 return {n,step,lo,hi,nodes};
}
// Coordinates use the southwest corner. The tile rows have already been assembled north first.
function sampleGrid(grid,east,north){
 const {n,step,lo,hi,nodes}=grid;
 const u=east/step,v=n-1-north/step;
 const x=Math.min(n-2,Math.floor(u)),y=Math.min(n-2,Math.floor(v)),i=y*n+x;
 const a=u-x,b=v-y;
 const s=a>=b?(1-a)*nodes[i]+(a-b)*nodes[i+1]+b*nodes[i+n+1]:
  (1-b)*nodes[i]+(b-a)*nodes[i+n]+a*nodes[i+n+1];
 return lo+(s+255)/510*(hi-lo);
}
function relief(grid){
 const {n,nodes}=grid,c=document.createElement('canvas');c.width=c.height=n;
 const g=c.getContext('2d'),data=g.createImageData(n,n);
 for(let i=0;i<n*n;i++){
  const slope=(nodes[i]-nodes[Math.max(i-n,0)])+(nodes[i]-nodes[Math.max(i-1,0)]);
  const light=75+nodes[i]*.16+slope*10;
  data.data.set([light,light+22,light+12,255],4*i);
 }
 g.putImageData(data,0,0);return c
}
let terrainJob=Promise.resolve(),reliefLayer=null;
function useBuiltIn(fallback=false){
 const id=maps.indexOf(M),stamp=epoch;
 reliefLayer=null;
 if(!terrainData[id]||(!fallback&&hosted?.heights.includes(id)))return;
 $('terrain').textContent='Reading terrain…';
 terrainJob=trackTerrain(stamp,terrainJob.then(async()=>{
  if(stamp!==epoch)return;
  const data=await unpackTerrain(id);
  if(stamp!==epoch)return;
  cache.clear();if(id===40)reliefLayer=relief(data);
  builtIn=data; if(!heights&&!$('manual').checked){
   heights=data;
   $('terrain').textContent='Estimated terrain · '+data.step+' m spacing'+(id===16?' · Chernarus uses archive minimum −204.78 m':'');
  }
  update()
 }).catch(error=>{if(stamp===epoch&&!heights)$('terrain').textContent='Grid failed · '+error.message}));
 return terrainJob
}

// Shared by the page and the hosted terrain worker.
function valid([x,y]){return x>=0&&x<=M[3]&&y>=0&&y<=M[4]}
function elevation(p){
 if(!valid(p)||!(heights||builtIn))return NaN;
 if(!heights||heights.nodes)return sampleGrid(heights||builtIn,p[0],p[1]);
 const x=pixelIndex(p[0],M[3],heights.canvas.width),y=pixelIndex(M[4]-p[1],M[4],heights.canvas.height);
 const k=(y*heights.canvas.width+x)*4;
 const pixels=heights.pixels;
 return pixels[k+3]===255?terrainHeight(pixels[k],pixels[k+2],M):NaN;
}
