import catalog from '../src/catalog.json' with {type:'json'};
const [profiles,maps]=catalog;
const clean=(v,n)=>typeof v==='string'&&v.length<=n&&!/[\p{Cc}\p{Cf}]/u.test(v);
const list=(v,n)=>Array.isArray(v)&&v.length===n;
const range=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
export function validScene(s){
 if(!s||!Object.keys(s).every(k=>['map','guns','points','wind'].includes(k)))return false;
 const map=maps.find(m=>m[0]===s.map);
 if(!map||!list(s.wind,2)||!range(s.wind[0],0,1000)||!range(s.wind[1],0,360))return false;
 const ids=new Set();
 for(const k of ['guns','points']){
  const gun=k==='guns',rows=s[k],numbers=new Set();
  if(!Array.isArray(rows)||!rows.length||rows.length>(gun?256:32))return false;
  for(const row of rows){
   if(!list(row,2))return false;
   const [id,v]=row,size=gun?11:5;
   if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id)||ids.has(id)||!(list(v,size)||(list(v,size+1)&&v[size]===true)))return false;
   const [n,p,label,team,key,a,ammo,r,ring,unit,mask]=v;
   if(!Number.isInteger(n)||!range(n,1,1e9)||numbers.has(n)||!clean(label,28)||!clean(team,16))return false;
   if(!list(p,3)||!p.every((x,i)=>x===null||range(x,i===2?-899:0,i===2?10000:map[3+i])))return false;
   ids.add(id);numbers.add(n);
   if(!gun){if(!['target','base','logi','artillery','friendly'].includes(key))return false;continue}
   if(!Number.isInteger(a)||a<0||!Number.isInteger(r)||r<0)return false;
   const item=profiles.find(w=>w.key===key)?.ammo[a];
   if(!item||item.name!==ammo||!item.rings[r]||item.rings[r][0]!==ring||![0,1].includes(unit)||!Number.isInteger(mask)||!range(mask,0,31))return false
  }
 }
 return true
}

export function validPing(name,p){
 const m=maps.find(row=>row[0]===name);
 return m&&list(p,2)&&p.every((v,i)=>range(v,0,m[3+i]))
}
