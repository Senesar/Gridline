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
const reloadTerrain=new Set();
async function mapFetch(path){
 const failures=[];
 for(const root of [hosted.assetRoot||'',...(hosted.mirror?[hosted.mirror]:[])]){
  try{
   const url=root+path;
   const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:reloadTerrain.has(url)?'reload':'default',...(typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(15000)}:{})});
   if(!response.ok)throw Error('HTTP '+response.status);
   const expected=hosted.terrainHashes?.[path];
   if(!expected)return response;
   const bytes=await response.arrayBuffer();
   const sum=await crypto.subtle.digest('SHA-256',bytes);
   const hex=Array.from(new Uint8Array(sum),v=>v.toString(16).padStart(2,'0')).join('');
   if(hex!==expected){
    reloadTerrain.add(url);
    try{await (await caches.open('gridline-'+new URL('./',document.baseURI).pathname+'|data-v1')).delete(url)}catch{}
    throw Error('Incorrect file')
   }
   reloadTerrain.delete(url);
   return new Response(bytes)
  }catch(e){
   failures.push((root===hosted.mirror?'CDN':root?'GitHub':'Local')+' · '+e.message);

  }
 }
 throw Error(failures.join(' / '))
}
async function webTerrain(id,stamp){
 if(!hosted.heights.includes(id))return;
 $('terrain').textContent='Loading elevation · '+maps[id][0];
 try{
  const response=await mapFetch('data/height/'+id+'.png');
  const file=new File([await response.blob()],maps[id][2].split('/').pop(),{type:'image/png'});
  if(epoch!==stamp||imports.heightfile||$('manual').checked)return;
  if(!await loadImage({id:'heightfile',files:[file],local:true},true))throw Error('PNG decode failed')
 }catch(error){
  if(epoch!==stamp||heights||$('manual').checked)return;
  $('terrain').textContent='Heightmap failed · '+error.message;
  if(terrainData[id])return useBuiltIn(true)
 }
}
