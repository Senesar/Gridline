import {scrypt,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt),token=()=>randomBytes(24).toString('base64url');
export const digest=s=>createHash('sha256').update(s).digest('hex');
let jobs=0;
export function accountName(name){
 return typeof name==='string'&&/^[A-Za-z0-9][A-Za-z0-9_. -]{0,23}$/.test(name)&&name.trim()===name&&!name.includes('  ')?name.toLowerCase():null
}
export async function login(accounts,grant,name,pass,locked){
 const key=accountName(name);
 if(!key||typeof pass!=='string'||pass.length<12||pass.length>128)return {error:'Use a valid name and a 12–128 character room password.',status:400};
 const user=accounts.find(a=>a.key===key);
 if(user?.blocked||user&&user.grant!==grant||!user&&(locked||accounts.length>=64||grant==='host'&&accounts.length))return {error:'Account or invitation unavailable.',status:403};
 const now=Date.now();
 if(user?.retry>now||jobs>=3)return {error:'Please wait before signing in again.',status:429};
 const salt=user?.salt||token();jobs++;
 let hash;
 try{hash=await derive(pass,salt,32,{N:32768,r:8,p:3,maxmem:64*1024*1024})}finally{jobs--}
 if(user&&!timingSafeEqual(hash,Buffer.from(user.hash,'hex'))){
  user.failures=Math.min(8,(user.failures||0)+1);user.retry=Date.now()+Math.min(60000,500*2**user.failures);
  return {error:'Name or password unavailable.',status:403,save:true}
 }
 const session=token(),account=user||{id:grant==='host'?'host':token(),key,name,grant,salt,hash:hash.toString('hex')};
 if(!user)accounts.push(account);
 Object.assign(account,{session:digest(session),failures:0,retry:0});
 return {account,session}
}
export function roleOf(a){return (a.host??(a.grant==='host'))?'host':a.mod?'moderator':a.readonly?'viewer':a.grant==='host'?'editor':a.grant}
export function publicAccount(a){return {id:a.id,name:a.name,role:roleOf(a),blocked:!!a.blocked,readonly:!!a.readonly,grant:a.grant}}
export function moderate(accounts,actor,target,operation){
 const host=roleOf(actor)==='host',a=accounts.find(x=>x.id===target);
 if(!a||a===actor||roleOf(a)==='host'||!host&&(!actor.mod||a.mod))return false;
 if(operation==='promote'&&host&&a.grant!=='viewer'&&!a.blocked){a.mod=true;a.readonly=false}
 else if(operation==='demote'&&host)a.mod=false;
 else if(operation==='kick')a.session=null;
 else if(operation==='block'){a.session=null;a.blocked=true;a.mod=false}
 else if(operation==='unblock')a.blocked=false;
 else if(operation==='restrict'&&!a.mod)a.readonly=true;
 else if(operation==='restore')a.readonly=false;
 else return false;
 return true
}
