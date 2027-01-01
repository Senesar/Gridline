import {rooms} from '../server/api.mjs';
import {state,pass} from './fixture.mjs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const rows=new Map();
const db={
 get:async k=>rows.get(k),
 create:async(k,data)=>{rows.set(k,{data,etag:data.seq});return true},
 update:async(k,v,data)=>{assert.equal(rows.get(k).etag,v);return db.create(k,data)}
};
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
async function call(data,status=200){
 const response=await rooms(new Request('https://test.invalid/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}),db);
 assert.equal(response.headers.get('X-Gridline-Protocol'),'1');
 const result=await response.json();
 assert.equal(response.status,status,result.error||data.action);
 return result
}
const scene=structuredClone(state);
for(let i=2;i<=32;i++)scene.points.push([randomUUID(),[i,[i,i,null],'Point '+i,'','target']]);
await call({protocol:2,action:'create',state:scene,pass,name:'Host'},426);
assert.equal(rows.size,0);
const {codes,identity}=await call({action:'create',state:scene,pass,name:'Host'});
const host={identity,code:codes.host,protocol:1};
const signIn=async(role,name)=>({protocol:1,code:codes[role],identity:(await call({action:'join',code:codes[role],pass,name})).identity});
const editor=await signIn('editor','Editor'),viewer=await signIn('viewer','Viewer');
const changed=structuredClone(scene);
changed.points[5][1][2]='Bridge';
const delta={points:[changed.points[5]]},write={...host,action:'write',rev:1};
for(const bad of [{},null,{map:'test'},{points:[changed.points[5],changed.points[5]]},{points:[[randomUUID(),[]]]},{wind:[0,-1]},{guns:[]}]){
 await call({...write,delta:bad},400)
}
await call({...write,delta,state:scene},400);
await call({...write,protocol:undefined,delta},400);
await call({...write,...viewer,delta},409);
const saved=await call({...write,delta});
assert.equal(saved.rev,2);
const read={...viewer,action:'read',rev:1,compact:true};
const small=await call(read),full=await call({...read,protocol:undefined});
assert.deepEqual(small.delta,delta);assert(!small.state);assert(!small.owners&&!saved.owners);assert(full.owners);
assert.deepEqual(full.state,changed);assert(!full.delta);
assert.deepEqual((await call({...write,delta},409)).state,changed);
assert((await call({...host,action:'read',rev:2,version:saved.version,compact:true})).unchanged);
console.log('32 points, one rename. Request and response JSON bytes (full, partial)',bytes({...write,state:changed}),bytes({...write,delta}),bytes(full),bytes(small));
assert(bytes({...write,delta})<bytes({...write,state:changed}));
assert(bytes(small)<bytes(full));
await call({...host,action:'policy',policy:'own'});
assert((await call({...editor,action:'write',rev:3,delta:{wind:[2,3]}},409)).denied);
const reordered=structuredClone(changed);reordered.points.reverse();
assert((await call({...editor,action:'write',rev:3,state:reordered},409)).denied);
assert.deepEqual((await call(read)).state,changed);
await call({...host,action:'write',rev:3,delta:{wind:[1,1]}});
assert.deepEqual((await call({...read,rev:3})).delta.wind,[1,1]);
await call({...host,action:'undo',rev:4});
assert.deepEqual((await call({...read,rev:4})).state,changed);
console.log('Protocol negotiation, full fallback, delta validation, permissions, stale revisions and undo passed')

const pins=structuredClone(changed);
for(const [key,height] of [['guns',0],['points',-12]]){
 const row=pins[key][0][1];
 row[1][2]=height;
 row.push(true)
}
const pinWrite={...host,manualHeights:true,action:'write',rev:5};
const pinned={guns:[pins.guns[0]],points:[pins.points[0]]};
for(const bad of [false,1,'true',null]){
 const invalid=structuredClone(pinned);
 invalid.points[0][1][5]=bad;
 await call({...pinWrite,delta:invalid},400)
}
await call({...pinWrite,delta:pinned});
await call({...read,rev:5},426);
await call({...host,action:'write',rev:6,state:changed},426);
const modern={...read,manualHeights:true};
assert.deepEqual((await call({...modern,rev:5})).delta,pinned);
assert.deepEqual((await call(modern)).state,pins);
await call({...pinWrite,rev:6,state:changed});
assert.deepEqual((await call(read)).state,changed);
console.log('Room manual heights, legacy protection and clearing passed')
