import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(p,'utf8');
const meta=JSON.parse(read('public/data/manifest.json'));
const maps=JSON.parse(read('src/catalog.json'))[1];
const covered=new Set([...Object.keys(meta.grids).map(Number),...meta.heights]);
assert.equal(covered.size,31);
assert.deepEqual(maps.flatMap((m,i)=>covered.has(i)?[]:[i]),[5,6,7,8,9,10,11,12,35,36]);
const base='https://test.invalid/app/',root='https://assets.invalid/',handlers={};
const sw={URL,self:{location:{href:base+'sw.js'},addEventListener:(k,f)=>handlers[k]=f},
 caches:{open:async()=>{throw Error('storage off')}},fetch:async()=>new Response('online')};
vm.runInNewContext("const BUILD='1',ROOTS=['"+root+"'],SHELL=['index.html'];"+read('web/sw.js'),sw);
function get(url,cache='default'){
 let promise;
 handlers.fetch({request:{method:'GET',url,cache},respondWith:p=>promise=p});
 return promise
}
assert.equal(await (await get(base)).text(),'online');
assert.equal(get(base+'api/rooms'),undefined);
const files=new Map(),store={match:k=>files.get(k.url||k),put:(k,v)=>files.set(k.url||k,v),delete:k=>files.delete(k)};
sw.caches.open=async()=>store;
const file=root+'map.jpg';
files.set(file,new Response('bad',{headers:{'content-type':'text/html'}}));
assert.equal(await (await get(file)).text(),'online');
files.set(file,new Response('cached'));
assert.equal(await (await get(file,'reload')).text(),'online');
assert.equal(await (await get(file)).text(),'cached');
const els={},ui=read('src/ui.js'),$=k=>els[k]??={};
const ctx=vm.createContext({$,File,URL,Response,AbortSignal,crypto,document:{baseURI:base},caches:sw.caches,maps,
 M:maps[5],hosted:{...meta,assetRoot:root},terrainData:meta.grids,epoch:1,imports:{},loadImage:async input=>{
 assert.equal(await input.files[0].text(),'sample');return true
}});
const run=s=>vm.runInContext(s,ctx);
run(ui.slice(ui.indexOf('const hasBundledTerrain'),ui.indexOf('function loadInstalledTerrain')));
ctx.imports.heightfile=new File(['sample'],'test.png');
await $('keepElevation').onclick();
delete ctx.imports.heightfile;
await run('savedElevation(5,1)');
assert.match($('terrain').textContent,/kolguyev/);
assert.equal(await run('localStore().then(s=>s.match(localKey(6)))'),undefined);
await $('forgetElevation').onclick();
assert.equal(await run('localStore().then(s=>s.match(localKey(5)))'),undefined);
run(read('web/load.js'));
const path='data/grid/4.bin';
ctx.hosted.terrainHashes={[path]:createHash('sha256').update('valid').digest('hex')};
let count=0;
ctx.fetch=async(url,opts)=>{
 count++;
 if(count===1)return new Response('incorrect');
 assert.equal(opts.cache,'reload');return new Response('valid')
};
await assert.rejects(run('mapFetch("'+path+'")'),/Incorrect file/);
assert.equal(await (await run('mapFetch("'+path+'")')).text(),'valid');
console.log('Coverage, blocked storage, invalid cache recovery, local elevation isolation and retry passed')
