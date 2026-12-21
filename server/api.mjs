// The adapter supplies atomic create and compare-and-swap operations.
// Invite codes are bearer credentials. Never put them in URLs or logs.
import {validScene} from './validation.mjs';
import {accountName,login,roleOf,publicAccount,moderate,digest} from './accounts.mjs';
import {randomBytes,timingSafeEqual} from 'node:crypto';
const token=n=>randomBytes(n).toString('base64url');

const same=(a,b)=>timingSafeEqual(Buffer.from(a),Buffer.from(b));
const reply=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function presence(room,player,action){
 const now=Date.now(),players=(room.players||[]).filter(p=>now-p.seen<90000);
 const old=players.find(p=>p.id===player?.id);
 if(action==='leave')return players.filter(p=>p!==old);
 if(player&&(!old||now-old.seen>=30000||old.name!==player.name||old.role!==player.role)){
  if(old)Object.assign(old,player,{seen:now});
  else if(players.length<64)players.push({...player,seen:now})
 }
 return players
}
function assign(previous,state,owners,actor,restricted){
 const result={};
 for(const kind of ['guns','points']){
  const old=new Map(previous?.[kind]||[]),seen=new Set();
  for(const row of state[kind]){
   if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||!/^[a-f0-9-]{36}$/.test(row[0])||!Array.isArray(row[1])||seen.has(row[0]))throw new TypeError('Invalid marker');
   const [id,value]=row,key=kind+':'+id;
   seen.add(id);
   const owner=old.has(id)?owners[key]||'host':actor;
   if(restricted&&owner!==actor&&JSON.stringify(old.get(id))!==JSON.stringify(value))return null;
   result[key]=owner;old.delete(id)
  }
  if(restricted&&[...old.keys()].some(id=>(owners[kind+':'+id]||'host')!==actor))return null
 }
 if(restricted&&JSON.stringify(previous.wind)!==JSON.stringify(state.wind))return null;
 return result
}
// Separate storage keys from the 12-character room IDs. Never store raw addresses.
async function allowCreation(db,address){
 const span=600000,window=Math.floor(Date.now()/span),expires=(window+1)*span;
 const key='limit-'+digest(window+'|'+address).slice(0,32);
 for(let i=0;i<6;i++){
  const found=await db.get(key);
  const count=found?.data.count||0;
  if(count>=5)return false;
  const next={count:count+1,seq:count+1,expires};
  if(found?await db.update(key,found.etag,next):await db.create(key,next))return true
 }
 return false
}
export async function rooms(req,db,address='unknown'){
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'JSON POST required'},405);

 try{
  if(+req.headers.get('content-length')>150000)return reply({error:'Scene too large'},413);
  const raw=await req.text();if(Buffer.byteLength(raw)>150000)return reply({error:'Scene too large'},413);
  const input=JSON.parse(raw);
  if(!input||typeof input!=='object')return reply({error:'Invalid request'},400);
  const {action,code,state,rev,identity,name,policy,pass,target,operation}=input;
  if(['create','write'].includes(action)&&!validScene(state))return reply({error:'Invalid snapshot'},400);
  if(action==='create'){
   if(!accountName(name)||typeof pass!=='string'||pass.length<12||pass.length>128)return reply({error:'Enter a valid username and a 12–128 character player password.'},400);
   if(!await allowCreation(db,address))return reply({error:'Room creation limit reached for this network. Try again in up to 10 minutes. Joining remains available.'},429);
   const id=token(9),keys={host:token(18),editor:token(18),viewer:token(18)};
   const grants=Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,digest(v)]));
   const expires=Date.now()+43200000;

   const accounts=[],auth=await login(accounts,'host',name,pass,false);
   if(auth.error)return reply({error:auth.error},auth.status);
   const players=presence({},publicAccount(auth.account),action),owners=assign(null,state,{},'host',false);
   if(!await db.create(id,{accounts,grants,expires,state,players,owners,policy:'open',seq:1,rev:1}))return reply({error:'Retry creation'},409);
   return reply({identity:auth.session,accounts:accounts.map(publicAccount),expires,rev:1,players,owners,policy:'open',self:'host',codes:Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,id+'.'+v]))})
  }
  if(typeof code!=='string'||!/^[\w-]{12}\.[\w-]{24}$/.test(code||''))return reply({error:'Check the room code'},400);
  const [id,key]=code.split('.');
  for(let attempt=0;attempt<4;attempt++){
   const found=await db.get(id);
   const room=found?.data&&{...found.data};
   if(!room||room.expires<=Date.now()||room.closed)return reply({error:'Room closed or expired'},410);
   const grant=Object.keys(room.grants).find(k=>same(room.grants[k],digest(key)));
   // Retired invitations cannot authenticate a new login. Existing sessions
   // remain bound to the exact invitation used at their last sign-in.
   const bound=action!=='join'&&typeof identity==='string'&&identity.length===32&&room.accounts?.find(a=>a.session===digest(identity)&&a.invite===digest(key));
   if(!grant&&!bound)return reply({error:'Invalid room code'},403);
   if(!room.accounts)return reply({error:'Please create a room using this release.'},410);
   const seq=(room.seq??room.rev)+1;
   const accounts=room.accounts.map(a=>({...a}));
   const auth=action==='join'?await login(accounts,grant,name,pass,room.locked):null;
   if(auth?.error){
    if(auth.save&&!await db.update(id,found.etag,{...room,accounts,seq}))continue;
    return reply({error:auth.error},auth.status)
   }
   const user=auth?.account||(typeof identity==='string'&&identity.length===32&&accounts.find(a=>a.session===digest(identity)));
   if(!user||(!bound&&user.grant!==grant)||user.blocked)return reply({error:'Sign in again or contact the host.'},403);
   if(auth)user.invite=digest(key);
   const now=Date.now(),host=accounts.find(a=>roleOf(a)==='host');
   const standby=accounts.find(a=>a.id===room.standby&&a.mod&&!a.blocked&&a.session);
   const handoff=to=>{
    Object.assign(host,{host:false,mod:true});
    Object.assign(to,{host:true,mod:false,readonly:false});
    room.standby=null;room.hostSeen=now;
    room.players=room.players.map(p=>({...p,role:roleOf(accounts.find(a=>a.id===p.id)||p)}))
   };
   if(action==='read'&&user===standby&&now-(room.hostSeen??now)>=180000){
    handoff(user);
    if(!await db.update(id,found.etag,{...room,accounts,seq}))continue;
    continue
   }
   if(user===host)room.hostSeen=action==='leave'?0:now;
   const role=roleOf(user),person=publicAccount(user),admin=['host','moderator'].includes(role);
   let players=presence({players:room.players.map(p=>({...p}))},person,action);
   const meta={players,owners:room.owners||{},policy:room.policy||'open',self:user.id,role,locked:!!room.locked};
   if(admin){meta.accounts=accounts.map(publicAccount);meta.standby=room.standby||null}
   if(action==='rotate'){
    if(role!=='host')return reply({error:'Permission denied'},403);
    const grants={...room.grants},codes={};
    for(const kind of ['editor','viewer']){
     for(const a of accounts)if(a.grant===kind&&a.session&&!a.invite)a.invite=grants[kind];
     const raw=token(18);grants[kind]=digest(raw);codes[kind]=id+'.'+raw
    }
    if(!await db.update(id,found.etag,{...room,grants,accounts,players,seq}))continue;
    return reply({codes})
   }
   if(action==='join'||action==='leave'){
    if(action==='leave')user.session=null;
    if(!await db.update(id,found.etag,{...room,accounts,players,seq}))continue;
    return reply(action==='leave'?{ok:true}:{...meta,identity:auth.session,expires:room.expires,rev:room.rev,state:room.state})
   }
   if(action==='moderate'){
    if(!admin)return reply({error:'Permission denied'},403);
    let locked=room.locked;
    if(['transfer','standby','cancelStandby'].includes(operation)){
     const to=accounts.find(a=>a.id===target);
     if(role!=='host'||!to?.mod||to.blocked||to===user)return reply({error:'Permission denied'},403);
     if(operation==='transfer'){
      if(!to.session||!players.some(p=>p.id===target))return reply({error:'Moderator is offline'},409);
      handoff(to)
     }else room.standby=operation==='standby'?target:null
    }else if(['lock','unlock'].includes(operation)&&role==='host')locked=operation==='lock';
    else if(!moderate(accounts,user,target,operation))return reply({error:'Permission denied'},403);
    if(!accounts.some(a=>a.id===room.standby&&a.mod&&a.session&&!a.blocked))room.standby=null;
    players=players.flatMap(p=>{
     const a=accounts.find(v=>v.id===p.id);return a?.session?[{...publicAccount(a),seen:p.seen}]:[]
    });
    if(!await db.update(id,found.etag,{...room,accounts,players,locked,seq}))continue;
    return reply({...meta,role:roleOf(user),standby:room.standby,players,accounts:accounts.map(publicAccount),locked:!!locked})
   }
   // Ignore heartbeat timestamps when deciding whether the roster changed.
   if(action==='read'&&input.compact===true){
    const version=digest(JSON.stringify({...meta,players:players.map(({seen,...p})=>p)})).slice(0,24);
    meta.version=version
   }
   const snapshot={...meta,role,expires:room.expires,rev:room.rev,state:room.state};
   if(action==='read'){
    if(JSON.stringify(players)!==JSON.stringify(room.players||[])&&!await db.update(id,found.etag,{...room,players,seq})&&attempt<3)continue;
    if(rev===room.rev&&meta.version&&meta.version===input.version)return reply({rev,unchanged:true});
    return reply(rev===room.rev?{...meta,rev:room.rev,role}:snapshot)
   }
   if(role==='viewer'&&action==='write')return reply({...snapshot,denied:true},409);
   if(action!=='write'&&role!=='host')return reply({error:'Permission denied'},403);
   if(!['write','close','policy'].includes(action))return reply({error:'Unknown action'},400);
   if(action==='policy'&&!['open','own','paused'].includes(policy))return reply({error:'Invalid policy'},400);
   if(action==='write'&&room.state.map!==state.map)return reply({error:'Map mismatch'},400);
   if(rev!==room.rev&&action==='write')return reply(snapshot,409);
   const next={...room,players,seq,rev:room.rev+1};
   if(action==='policy')next.policy=policy;
   if(action==='write'){
    const restricted=role==='editor'&&meta.policy==='own';
    if(role==='editor'&&(meta.policy==='paused'||(restricted&&!person)))return reply({...snapshot,denied:true},409);
    next.owners=assign(room.state,state,meta.owners,user.id,restricted);
    if(!next.owners)return reply({...snapshot,denied:true},409);
    next.state=state
   }
   if(!await db.update(id,found.etag,action==='close'?{closed:true,expires:0,rev:next.rev,seq}:next))continue;
   return reply({...meta,policy:next.policy,owners:next.owners,rev:next.rev})
  }
  return reply({error:'Concurrent update. Retrying.'},409);
 }catch(e){
  if(e instanceof TypeError&&e.message==='Invalid marker')return reply({error:e.message},400);
  return reply({error:e instanceof SyntaxError?'Malformed JSON':'Room service unavailable'},e instanceof SyntaxError?400:503)
 }
}
