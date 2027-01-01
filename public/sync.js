// Stable IDs are separate from the short numeric labels used in voice chat.
// Resolve unrelated edits independently. Remote wins if the same item changed twice.
function reconcile(base,local,remote){
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(base.map!==remote.map||base.map!==local.map)throw Error('Room map changed');
 let conflicts=0;
 function chooseValue(a,b,c){
  if(equal(a,b)||equal(b,c))return c;
  if(equal(a,c))return b;
  conflicts++;return c
 }
 const state={map:base.map,wind:chooseValue(base.wind,local.wind,remote.wind)};
 for(const key of ['guns','points']){
  const [a,b,c]=[base,local,remote].map(s=>new Map(s[key]));
  const used=new Set(),rows=[];
  for(const uid of new Set([...c.keys(),...b.keys()])){
   const value=chooseValue(a.get(uid),b.get(uid),c.get(uid));
   if(!value)continue;
   const copy=value.slice();
   if(used.has(copy[0]))copy[0]=Math.max(...used)+1;
   used.add(copy[0]);rows.push([uid,copy])
  }
  state[key]=rows
 }
 return {state,conflicts}
}
function checkRoom(state){
 if(!state||!Array.isArray(state.guns)||!Array.isArray(state.points))throw Error('Invalid room');
 const snapshot={manualHeights:[],map:state.map,wind:state.wind,view:[0,0,1,false,true,false,false],pick:[0,0]};
 for(const k of ['guns','points']){
  const seen=new Set();
  snapshot[k]=state[k].map(([uid,v])=>{
   if(typeof uid!=='string'||!/^[a-f0-9-]{36}$/.test(uid)||seen.has(uid))throw Error('Invalid marker identity');
   seen.add(uid);
   // A trailing true travels with the marker through deltas and conflict resolution.
   if(Array.isArray(v)&&v.length===(k==='guns'?12:6)&&v.at(-1)===true){
    snapshot.manualHeights.push((k==='guns'?'g':'t')+v[0]);
    return v.slice(0,-1)
   }
   return v
  })
 }
 return unpackScene(encodeScene(snapshot))
}
