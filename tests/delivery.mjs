import {readFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read=f=>readFileSync('dist/'+f,'utf8');
assert(!existsSync('dist/data'));assert(!read('index.html').includes('cacheOpen'));
assert(read('index.html').includes("connect-src 'self' https://raw.githubusercontent.com"));
const ctx=vm.createContext({URL});
vm.runInContext(read('catalog.js'),ctx);
const root=vm.runInContext('hosted.assetRoot',ctx);
assert.match(root,/^https:\/\/raw\.githubusercontent\.com\/Senesar\/Gridline\/[a-f0-9]{40}\/$/);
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
