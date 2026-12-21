import {state,pass} from './fixture.mjs';
// Exercise the function contract with an in-memory stand-in. No cloud credentials.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {rooms} from '../server/api.mjs';
const rows=new Map();
const store={
 async getWithMetadata(k){return rows.get(k)},
 async setJSON(k,data,opts){
  if(opts.onlyIfNew?rows.has(k):rows.get(k)?.etag!==opts.onlyIfMatch)return {modified:false};
  rows.set(k,{data,etag:String(data.seq??data.rev)});return {modified:true}
 },
 async list(){return {blobs:Array.from(rows.keys(),key=>({key}))}},
 async get(k){return rows.get(k)?.data},async delete(k){rows.delete(k)}
};
async function handler(name){
 const source=(await readFile('netlify/functions/'+name+'.mjs','utf8')).split('export default ')[1];
 return Function('getStore','rooms','process','return '+source)(o=>{assert.equal(o.consistency,'strong');return store},rooms,{env:{}})
}
const fn=await handler('rooms'),sweep=await handler('expiry');
const call=async (b,ip='192.0.2.1')=>(await fn(new Request('https://example.test/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}),{ip})).json();
const {codes,identity}=await call({action:'create',name:'Host',pass,state});
const editor={name:'Editor',code:codes.editor};
editor.identity=(await call({...editor,pass,action:'join'})).identity;
assert.equal((await call({...editor,action:'write',rev:1,state})).rev,2);
assert.equal((await call({action:'join',pass,name:'Guest',code:codes.viewer})).role,'viewer');

const restricted=await call({action:'policy',code:codes.host,identity,policy:'own'});
assert.equal(restricted.policy,'own');
const marker=[crypto.randomUUID(),[2,[0,0,null],'Test','','target']];
const mine=await call({...editor,action:'write',state:{...state,points:[...state.points,marker]},rev:restricted.rev});
assert.equal(mine.owners['points:'+marker[0]],mine.self);
const other=await call({...editor,identity:(await call({action:'join',pass,name:'Other',code:codes.editor})).identity,action:'write',state,rev:mine.rev});
assert.equal(other.denied,true);
const paused=await call({action:'policy',code:codes.host,identity,policy:'paused'});
assert((await call({...editor,action:'write',state,rev:paused.rev})).denied);
await sweep();assert.equal(rows.size,2);
await call({action:'close',code:codes.host,identity});await sweep();assert.equal(rows.size,1);
const create={action:'create',name:'Player',pass,state};
const results=await Promise.all(Array.from({length:4},()=>call(create)));
const limited=await call(create);
assert.match(limited.error,/creation limit/);
const otherNetwork=await call(create,'192.0.2.2');
assert(otherNetwork.codes.host);
const guest=await call({action:'join',code:otherNetwork.codes.viewer,name:'Guest',pass});
assert.equal(guest.role,'viewer');
assert.equal((await call({action:'close',code:otherNetwork.codes.host,identity:guest.identity})).error,'Sign in again or contact the host.');
assert.equal([...rows.keys()].filter(k=>k.startsWith('limit-')).length,2);
for(const [key,v] of rows)if(key.startsWith('limit-'))v.data.expires=0;
await sweep();assert(![...rows.keys()].some(k=>k.startsWith('limit-')));
console.log('Netlify adapter contract passed with simulated Blobs')
