import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const handlers={},base='https://example.org/play/',prefix='gridline-/play/|',stores=new Map();
const caches={keys:async()=>[...stores.keys()],delete:k=>stores.delete(k),async open(k){
 if(!stores.has(k)){
  const files=new Map(),key=r=>new URL(r.url||r,base).href;
  stores.set(k,{keys:()=>[...files.keys()].map(url=>({url})),put:(r,v)=>files.set(key(r),v),match:r=>files.get(key(r))})
 }
 return stores.get(k)
}};
const old=await caches.open(prefix+'legacy');
old.put('data/grid/4.bin','terrain');old.put('index.html','old');
vm.runInNewContext(read('public/sw.js'),{caches,URL,self:{location:{href:base+'sw.js'},clients:{claim(){}},addEventListener:(k,f)=>handlers[k]=f}});
let result;
handlers.activate({waitUntil:p=>result=p});await result;
assert(!stores.has(prefix+'legacy'));
function request(path){result=null;handlers.fetch({request:{method:'GET',url:base+path},respondWith:p=>result=p});return result}
assert.equal(await request('data/grid/4.bin'),'terrain');
assert.equal(request('api/rooms'),null);
const elements={},$=id=>elements[id]??={};
const ctx={$,maps:JSON.parse(read('src/catalog.json'))[1],hosted:JSON.parse(read('public/data/manifest.json')),navigator:{serviceWorker:{controller:true}},document:{baseURI:base},URL,caches};
vm.runInNewContext(read('src/ui.js').match(/const mapOrder=.*;/)[0],ctx);
vm.runInNewContext('const pyramids='+read('src/assets.js').split('const pyramids=')[1].split('function detail')[0]+read('web/storage.js'),ctx);
const cache=await caches.open(prefix+'data-v1');
let total=0;
cache.match=file=>{total++;return existsSync('public/'+file)||(!existsSync('public/data/detail')&&file.startsWith('data/detail/'))};
$('cacheDetail').checked=true;
for(let i=0;i<ctx.maps.length;i++){
 $('cacheMap').selectedIndex=i;await $('cacheSave').onclick();
 assert.match($('cacheInfo').textContent,/ready offline/,String(i)+' '+$('cacheInfo').textContent)
}
console.log('Cache migration, API exclusion and map paths passed',total);
// Simulate a browser with partial downloads, service-worker writes and a separate map.
ctx.hosted.sizes=JSON.parse(read('web/sizes.json'));
ctx.navigator.storage={estimate:async()=>({usage:1048576,quota:104857600})};
const actual=new Map([['data/preview/1/0-0.jpg',true]]);
let writes=0,requests=0,confirm;
ctx.pageAction=(title,body,label,fn)=>confirm=fn;
ctx.fetch=async file=>{
 requests++;actual.set(file,true);
 return {ok:true,headers:{get:()=>null}}
};
cache.match=f=>actual.get(f);
cache.keys=()=>Array.from(actual.keys(),f=>({url:base+f}));
cache.delete=f=>actual.delete(f);
cache.put=()=>writes++;
$('cacheMap').selectedIndex=vm.runInNewContext('mapOrder.indexOf(0)',ctx);
await $('cacheSave').onclick();
assert.equal(writes,0);
assert(requests>0);
assert.match($('cacheSpace').textContent,/1 of 100 MiB/);
assert.match($('cacheCounts').textContent,/0\.00 MiB remaining/);
const before=requests;
await $('cacheSave').onclick();assert.equal(requests,before);
$('dropDetail').onclick();assert.equal(actual.size,before+1);await confirm();
assert(actual.has('data/preview/0/0-0.jpg'));
assert([...actual.keys()].some(k=>/\/(height|grid)\/0\./.test(k)));
assert(![...actual.keys()].some(k=>k.startsWith('data/detail/')));
$('dropMap').onclick();await confirm();
assert.deepEqual([...actual.keys()],['data/preview/1/0-0.jpg']);
console.log('Partial cache, storage estimates, duplicate writes and isolated cleanup passed');
