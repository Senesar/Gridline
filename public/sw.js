const BUILD="0840fc86869434b1",SHELL=["index.html", "catalog.js", "load.js", "engine.js", "assets.js", "overlays.js", "scene.js", "coverage.js", "menu.js", "ui.js", "share.js", "sight.js", "sync.js", "rooms.js"],ROOTS=["https://raw.githubusercontent.com/ArmaMapTiles/ArmaMapsTiles/d4a6c30469b308b5be6e9bfff8dc2fdc804ca28f/"];
const base=new URL('./',self.location.href),prefix='gridline-'+base.pathname+'|',cacheName=prefix+BUILD,dataName=prefix+'data-v1';
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(SHELL.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName&&k!==dataName){
  const old=await caches.open(k),data=await caches.open(dataName);
  try{
   for(const request of await old.keys())if(request.url.startsWith(base.href+'data/')&&!await data.match(request))
    await data.put(request,await old.match(request));
   await caches.delete(k)
  }catch{} // Keep the previous cache if migration runs out of space.
 }
 await self.clients.claim()
})()));
function usable(response){
 const mime=response.headers?.get('content-type')||'';
 return !/html|json|xml/i.test(mime)&&response.headers?.get('content-length')!=='0'&&response.status!==206
}
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||u.search)return;
 if(ROOTS.some(root=>u.href.startsWith(root))&&/\.(jpg|png|bin)$/.test(u.pathname)){
  e.respondWith((async()=>{
   let cache;
   try{
    cache=await caches.open(dataName);
    const hit=await cache.match(req);
    if(req.cache!=='reload'&&hit&&usable(hit))return hit
   }catch{}
   const res=await fetch(req);
   if(cache&&res.ok&&res.type==='cors'&&usable(res)){
    try{await cache.put(req,res.clone())}catch{}
   }
   return res
  })());return
 }
 if(!u.href.startsWith(base.href))return;
 const path=u.href.slice(base.href.length)||'index.html';
 if(!SHELL.includes(path)&&!path.startsWith('data/'))return;
 e.respondWith((async()=>{
  const data=path.startsWith('data/');
  let cache;
  try{
   cache=await caches.open(data?dataName:cacheName);
   const cached=await cache.match(path);
   if(cached&&(!data||usable(cached)))return cached
  }catch{}
  const res=await fetch(req);
  if(cache&&res.ok&&res.type==='basic'&&(!data||usable(res)))try{await cache.put(path,res.clone())}catch{}
  return res
 })())
});
