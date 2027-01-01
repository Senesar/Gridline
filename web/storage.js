(()=>{
 let running=false,stop=false;
 const status=$('cacheInfo'),select=$('cacheMap'),detail=$('cacheDetail');
 function paths(full=detail.checked,id=mapOrder[select.selectedIndex]){
  const files=[];
  if(hosted.heights.includes(id))files.push('data/height/'+id+'.png');
  if(hosted.grids[id])files.push('data/grid/'+id+'.bin');
  if(id!==40)pyramid(maps[id]).forEach(({cols,rows},z)=>{
   if(z<2||z>2&&!full)return;
   const step=z===2?1:4;
   for(let x=0;x<cols;x+=step)for(let y=0;y<rows;y+=step)
    files.push(z===2?'data/preview/'+id+'/'+x+'-'+y+'.jpg':'data/detail/'+id+'/'+z+'/'+(x>>2)+'-'+(y>>2)+'.bin');
  });
  return files
 }
 const sizes=hosted.sizes||{},progress=$('cacheProgress');
 const size=files=>files.some(f=>sizes[f]==null)?'size unknown':(files.reduce((n,f)=>n+sizes[f],0)/1048576).toFixed(2)+' MiB';
 const detailFile=f=>f.startsWith('data/detail/');
 const openCache=()=>caches.open('gridline-'+new URL('./',document.baseURI).pathname+'|data-v1');
 let version=0;
 function lock(on){
  running=on;select.disabled=detail.disabled=$('cacheSave').disabled=on;
  $('cacheStop').disabled=true;
  for(const id of ['dropDetail','dropMap'])$(id).disabled=true
 }
 async function summary(){
  const token=++version;
  $('dropMap').disabled=$('dropDetail').disabled=true;
  $('cacheCounts').textContent='Checking saved files…';
  $('cacheSpace').textContent='';
  try{
   const cache=await openCache(),base=new URL('./',document.baseURI).href;
   const keys=new Set((await cache.keys()).map(r=>r.url).filter(u=>u.startsWith(base)).map(u=>u.slice(base.length)));
   if(token!==version||running)return;
   const all=paths(true),files=paths(),saved=all.filter(f=>keys.has(f)),missing=files.filter(f=>!keys.has(f));
   const count=files.length-missing.length;
   progress.max=files.length||1;progress.value=count;
   $('cacheCounts').textContent=count+' / '+files.length+' requested files saved · '+size(missing)+' remaining';
   $('dropMap').disabled=!saved.length;$('dropDetail').disabled=!saved.some(detailFile);
   $('cacheSave').disabled=!missing.length;
   const total=[...keys].filter(f=>f.startsWith('data/'));
   $('cacheSpace').textContent='Estimated map data · selected '+size(saved)+' · all maps '+size(total);
   const estimate=await navigator.storage?.estimate?.().catch(()=>null);
   if(token===version&&estimate?.quota&&Number.isFinite(estimate.usage))
    $('cacheSpace').textContent+=' · site storage '+Math.round(estimate.usage/1048576)+' of '+Math.round(estimate.quota/1048576)+' MiB'
  }catch{if(token===version)$('cacheCounts').textContent='Storage status unavailable. Use HTTPS or localhost.'}
 }
 select.onchange=detail.onchange=()=>{status.textContent='';return summary()};
 $('cacheOpen').onclick=()=>{
  $('cacheDialog').showModal();
  if(!running){
   options('cacheMap',mapOrder.map(i=>maps[i][0]),mapOrder);select.selectedIndex=$('map').selectedIndex;return select.onchange()
  }
 };
 function remove(onlyDetail){
  if(running)return;
  const files=paths(true).filter(f=>!onlyDetail||detailFile(f)),title=maps[mapOrder[select.selectedIndex]][0];
  pageAction(onlyDetail?'Remove detail?':'Remove downloaded map?',title+' · '+(onlyDetail?'Keep the overview and terrain.':'Remove imagery and terrain from this browser.'),'Remove',async()=>{
   if(running)return;
   ++version;lock(true);let count=0;
   try{
    const cache=await openCache();
    for(const file of files)if(await cache.delete(file))count++;
    status.textContent=count+' files removed · '+title
   }catch(e){status.textContent=count+' removed · '+e.message}
   finally{lock(false);await summary()}
  })
 }
 $('dropMap').onclick=()=>remove(false);
 $('dropDetail').onclick=()=>remove(true);
 $('cacheStop').onclick=()=>{stop=true};
 $('cacheSave').onclick=async()=>{
  if(running)return;
  ++version;lock(true);stop=false;$('cacheStop').disabled=false;
  const files=paths();let done=0;
  progress.max=files.length||1;progress.value=0;
  $('cacheCounts').textContent='Saving '+maps[mapOrder[select.selectedIndex]][0];
  try{
   if(!navigator.serviceWorker?.controller)throw Error('Reload over HTTPS or localhost to enable offline access.');
   const cache=await openCache();
   for(const file of files){
    if(stop)break;
    if(!await cache.match(file)){
     const res=await fetch(file);
     if(!res.ok||res.headers.get('content-type')?.includes('text/html'))throw Error('Unavailable file · '+file);
     if(!await cache.match(file))await cache.put(file,res)
    }
    progress.value=++done;status.textContent=done+' / '+files.length+' saved'
   }
   status.textContent+=(stop?' · stopped':' · ready offline')
  }catch(err){status.textContent=done+' / '+files.length+' saved · '+err.message}
  finally{lock(false);await summary()}
 }
})();
