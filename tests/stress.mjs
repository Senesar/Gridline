import {state,pass} from './fixture.mjs';
import {start} from '../server/local.mjs';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const dir=await mkdtemp(tmpdir()+'/gridline-stress-'),secret=randomUUID();
let server;
const boot=async()=>server=await start({dir,secret,port:0});
async function shutdown(){
 const s=server;server=null;
 if(s){s.closeAllConnections();await new Promise(resolve=>s.close(resolve))}
}
async function post(body,status=200){
 const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await res.json();
 assert.equal(res.status,status,body.action+' '+JSON.stringify(data).slice(0,100));return data
}
try{
 await assert.rejects(start({port:0,dir:'public/private-test'}),/outside public/);
 await boot();
 const {codes,identity}=await post({action:'create',name:'Host',pass,state,password:secret});
 const admin={action:'policy',code:codes.host,identity,policy:'own'};
 await post({...admin,code:codes.editor},403);
 await post(admin);
 const people=Array.from({length:12},(_,i)=>({identity:randomUUID(),name:'Guest '+i,code:codes.editor}));
 for(const p of people)p.identity=(await post({...p,pass,action:'join'})).identity;
 const read=(person)=>post({...person,action:'read'});
 const write=(p,r,state,status)=>post({...p,rev:r.rev,action:'write',state},status);
 const ids=people.map(()=>randomUUID());
 await Promise.all(people.map(async (p,i)=>{
  for(let attempt=0;attempt<40;attempt++){
   const r=await read(p);
   const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...p,action:'write',rev:r.rev,state:{...r.state,points:[...r.state.points,[ids[i],[i+2,[0,i,null],p.name,"","target"]]]}})});
   const result=await response.json();
   if(response.ok)return;
   assert.equal(response.status,409);assert(!result.denied)
  }
  assert.fail('Concurrent editor failed to save')
 }));
 const r=await read(people[0]);
 assert.equal(r.players.length,13);assert.equal(r.state.points.length,13);assert.equal(r.rev,14);
 assert(!JSON.stringify(r).includes(people[1].identity));
 for(const id of ids)assert(r.state.points.some(row=>row[0]===id));
 const bad=structuredClone(r.state);bad.points[0][1][2]='denied';
 assert((await write(people[0],r,bad,409)).denied);
 assert((await write(people[0],r,{...r.state,points:r.state.points.slice(1)},409)).denied);
 assert((await write(people[0],r,{...r.state,wind:[1,0]},409)).denied);
 const own=structuredClone(r.state);own.points.find(row=>row[0]===ids[0])[1][2]='Mine';
 await write(people[0],r,own);
 await shutdown();await boot();
 const restored=await read(people[0]);assert.deepEqual(restored.state,own);assert.equal(restored.policy,'own');
 assert.equal(restored.self,r.self);
 await post({...admin,policy:'paused'});
 const paused=await read(people[0]);assert((await write(people[0],paused,state,409)).denied);
 await write({code:codes.host,identity},paused,state);
 await post({...people[1],action:'leave'});assert.equal((await read(people[0])).players.length,12);
 await post({action:'close',code:codes.host,identity});
 await post({...people[0],action:'read'},410);
 console.log('12 concurrent editors, owner enforcement, pause, restart, departure and closure passed')
}finally{await shutdown();await rm(dir,{recursive:true,force:true})}
