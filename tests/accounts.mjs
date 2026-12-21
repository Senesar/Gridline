import assert from 'node:assert/strict';
import {rooms} from '../server/api.mjs';
import {state,pass} from './fixture.mjs';
let data;
const db={create:async(k,v)=>{data=v;return true},get:async()=>({data,etag:data.seq}),update:async(k,e,v)=>{assert.equal(e,data.seq);data=v;return true}};
async function send(input,status=200){
 const response=await rooms(new Request('https://test.invalid/api/rooms',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)}),db,'server-test');
 const result=await response.json();
 assert.equal(response.status,status,input.action+' '+(result.error||''));
 assert(!JSON.stringify(result).includes(pass));assert(!JSON.stringify(result).includes('"hash"'));return result
}
const created=await send({action:'create',password:'server-test',name:'Captain',pass,state});
const host={code:created.codes.host,identity:created.identity};
const join=(name,extra={},status)=>send({action:'join',name,code:created.codes.editor,pass,...extra},status);
const m=await join('Alice'),b=await join('Bravo'),c=await join('Charlie');
assert(!JSON.stringify(data).includes(pass));assert(!JSON.stringify(data).includes(m.identity));assert.notEqual(data.accounts[1].salt,data.accounts[2].salt);
const editor=r=>({identity:r.identity,code:created.codes.editor});
const admin=(who,operation,target,status)=>send({...who,action:'moderate',operation,target},status);
await admin(editor(m),'promote',m.self,403);
await admin(host,'promote',m.self);
await admin(host,'promote',c.self);
assert.equal((await send({...editor(m),action:'read'})).role,'moderator');
await admin(editor(m),'block',c.self,403);
await admin(editor(m),'block','host',403);
await admin(editor(m),'promote',b.self,403);
await admin(editor(m),'restrict',b.self);
assert((await send({...editor(b),action:'write',rev:1,state},409)).denied);
await admin(editor(m),'restore',b.self);
await admin(editor(m),'kick',b.self);
await send({...editor(b),action:'read'},403);
const again=await join('bravo');assert.equal(again.self,b.self);
await admin(editor(m),'block',b.self);
await join('Bravo',{},403);
await admin(host,'unblock',b.self);
await admin(host,'lock');
await join('Delta',{},403);
const returning=await join('Bravo');assert.equal(returning.self,b.self);
await join('BRAVO',{pass:'different-test-password'},403);
await join('Bravo',{},429);
await admin(host,'demote',m.self);
await admin(editor(m),'kick',b.self,403);
await join('Alice');
await send({...editor(m),action:'read'},403);
const invalid=structuredClone(state);invalid.points[0][1][1][0]=-1;
await send({...host,action:'write',state:invalid,rev:1},400);
await send({...host,action:'write',state:{...state,unknown:1},rev:1},400);
assert.deepEqual(data.state,state);
console.log('Room login, credential handling, throttling, moderator boundaries, validation and session invalidation passed')
