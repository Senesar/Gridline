import {readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read=f=>readFileSync('dist/'+f,'utf8');
assert(!existsSync('dist/data'));assert(!read('index.html').includes('cacheOpen'));
assert(read('index.html').includes("connect-src 'self' https://raw.githubusercontent.com"));
const ctx=vm.createContext({URL});
vm.runInContext(read('catalog.js'),ctx);
const root=vm.runInContext('hosted.assetRoot',ctx);
assert.match(root,/^https:\/\/raw\.githubusercontent\.com\/Senesar\/Gridline\/[a-f0-9]{40}\/public\/$/);
const sizes=JSON.parse(readFileSync('web/sizes.json','utf8'));
let checked=0;
for(const [path,bytes] of Object.entries(sizes)){
 if(path.startsWith('data/detail/'))continue;
 const local=new URL(root+path).pathname.split('/').slice(4).join('/');
 assert.equal(local,'public/'+path);
 assert.equal(readFileSync(local).length,bytes);checked++
}
assert.equal(checked,542);
const listeners={},cache=new Map();let result,hits=0;
const key=k=>k.url||k;
ctx.caches={open:async()=>({match:k=>cache.get(key(k)),put:(k,v)=>cache.set(key(k),v)})};
ctx.self={location:{href:'https://example.org/sw.js'},addEventListener:(k,f)=>listeners[k]=f};
ctx.fetch=async()=>{hits++;return {ok:true,type:'cors',headers:{get:()=>null},clone(){return this}}};
vm.runInContext(read('sw.js'),ctx);
function request(url){result=null;listeners.fetch({request:{method:'GET',url},respondWith:p=>result=p});return result}
for(const file of ['data/grid/4.bin','data/height/0.png','data/preview/4/0-0.jpg']){
 assert((await request(root+file)).ok);assert((await request(root+file)).ok)
}
assert.equal(hits,3);
assert.equal(request('https://raw.githubusercontent.com/other/image.jpg'),null);
assert.equal(request('https://example.org/api/rooms'),null);
console.log('Netlify output excludes maps. Pinned origins, repeated cache hits and room API bypass passed.');

// Load production terrain code with real repository data and simulated network failures.
const app=vm.createContext({URL,AbortSignal,Response,Blob,crypto,DecompressionStream,console});
const run=s=>vm.runInContext(s,app);
run(read('catalog.js'));
run(read('load.js'));
run(read('assets.js'));
const ui=read('ui.js');
run(`const els={},$=id=>els[id]??={hidden:true},imports={},epoch=1;
let M=maps[4],heights=null,builtIn=null,cache=new Map();
const clearTimeout=()=>{},setTimeout=f=>{f();return 1},update=()=>syncShade(),showMissingElevation=()=>{};`);
run(ui.slice(ui.indexOf('let dismissedTerrain'),ui.indexOf('function resetImages')));
assert(read('index.html').includes("connect-src 'self' https://raw.githubusercontent.com https://cdn.jsdelivr.net"));
assert(read('index.html').includes('img-src https://raw.githubusercontent.com https://cdn.jsdelivr.net'));
assert.notEqual(new URL(root).origin,new URL(run('hosted.mirror')).origin);
app.Image=class {complete=true;naturalWidth=0};
const previewStart=ui.indexOf('let preview=[]'),previewEnd=ui.indexOf('let guns=[]');
assert(previewStart>=0&&previewEnd>previewStart);
run(ui.slice(previewStart,previewEnd));
let count=0;
for(let i=0;i<40;i++){
 run('M=maps['+i+'];loadPreview()');
 const images=run('preview.map(t=>t[0])');
 const name=encodeURIComponent(run('M[0]'));
 for(const img of images){
  assert(img.src.startsWith(run('hosted.tileRoot')+name+'/TileGroup0/2-'));
  const tile=img.src.split('/2-').pop();
  img.onerror();assert.equal(img.src,root+'data/preview/'+i+'/'+tile);
  assert(existsSync('public/data/preview/'+i+'/'+tile));
  img.onerror();assert.equal(img.src,run('hosted.mirror')+'data/preview/'+i+'/'+tile);
  count++
 }
}
assert.equal(count,504);
assert(run(`(()=>{
 const old=preview;
 old[0][0].naturalWidth=256;
 old[1][0].complete=false;
 detailCache.set('ready',old[0][0]);
 detailCache.set('pending',old[1][0]);
 detailCache.set('failed',old[2][0]);
 loadPreview(true);
 return preview[0]===old[0]&&preview[1]===old[1]&&preview[2]!==old[2]&&
  detailCache.size===2&&!detailCache.has('failed')
})()`));
run("M=maps[4];loadPreview();detail({},0,0,500,500,500,500,1)");
assert(run("detailCache.size>0 && [...detailCache.values()].every(img=>img.src.includes('/3-'))"));
console.log('40 zoomed-out maps, 504 overview tiles, both fallback routes and level 3 recovery passed');
const hashes=run('hosted.terrainHashes');
assert.equal(Object.keys(hashes).length,38);
let attempts=0;
app.fetch=async url=>{
 attempts++;
 if(url.startsWith(root))return new Response('invalid cached content');
 assert(url.startsWith(run('hosted.mirror')));
 return new Response(readFileSync('public/'+url.split('/public/')[1]))
};
for(const path of Object.keys(hashes)){
 const response=await run('mapFetch('+JSON.stringify(path)+')');
 assert(response.ok)
}
assert.equal(attempts,76);
const pending=run('useBuiltIn()');
run('syncShade()');
assert(run("$('noGrid').hidden && terrainPending.has(epoch)"));
await pending;
assert(run("heights.nodes.length===6401*6401 && !terrainPending.size && $('noGrid').hidden"));
app.fetch=async()=>{throw Error('connection unavailable')};
await run("heights=builtIn=null;useBuiltIn()");
assert(run("!$('noGrid').hidden && !$('retryTerrain').hidden"));
run("M=maps[5];syncShade()");
assert(run("$('retryTerrain').hidden && $('terrainWarning').textContent.includes('Kolguyev')"));
console.log('Verified 38 terrain fingerprints, mirror recovery, Everon decode, loading delay and missing coverage.');
