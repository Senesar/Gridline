// The web packs use a 4 x 4 tile layout with a little-endian length table.
const packets=new Map();
async function tileBlob(id,z,x,y){
 const path='data/detail/'+id+'/'+z+'/'+(x>>2)+'-'+(y>>2)+'.bin';
 if(!packets.has(path)){
  const task=fetch(path).then(r=>{if(!r.ok)throw Error('Missing block');return r.arrayBuffer()});
  packets.set(path,task);task.catch(()=>packets.delete(path));
  if(packets.size>48)packets.delete(packets.keys().next().value)
 }
 const buf=await packets.get(path),table=new DataView(buf),idx=x%4+4*(y%4);
 let start=64;for(let j=0;j<idx;j++)start+=table.getUint32(4*j,true);
 const size=table.getUint32(4*idx,true);
 if(!size||start+size>buf.byteLength)throw Error('Bad tile');
 return new Blob([buf.slice(start,start+size)],{type:'image/jpeg'})
}
async function webTile(img,id,z,x,y){
 try{
  const url=URL.createObjectURL(await tileBlob(id,z,x,y));
  img.onload=img.onerror=()=>{URL.revokeObjectURL(url);scheduleDraw()};
  img.src=url
 }catch{scheduleDraw()}
}
function mapFetch(path){
 return fetch((hosted.assetRoot||'')+path,{credentials:'omit',referrerPolicy:'no-referrer',cache:'force-cache'})
}
async function webTerrain(id,stamp){
 if(!hosted.heights.includes(id))return;
 try{
  const response=await mapFetch('data/height/'+id+'.png');
  if(!response.ok)throw Error();
  const file=new File([await response.blob()],maps[id][2].split('/').pop(),{type:'image/png'});
  if(epoch===stamp&&!imports.heightfile&&!$('manual').checked)await loadImage({id:'heightfile',files:[file],local:true},true)
 }catch{
  if(epoch===stamp&&!heights){$('terrain').textContent='Terrain unavailable · check connection';useBuiltIn(true)}
 }
}
