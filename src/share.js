// GL1 is a versioned UTF-8 snapshot. The checksum detects copying errors.
// Shared data is validated before changing the map and never interpreted as code.
let previousImport=null;
function shareCheck(bytes){
 let n=2166136261;
 for(const byte of bytes)n=Math.imul(n^byte,16777619);
 return (n>>>0).toString(16).padStart(8,'0')
}
function encodeScene(data){
 const bytes=new TextEncoder().encode(JSON.stringify(data));
 let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return 'GL1.'+btoa(raw).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')+'.'+shareCheck(bytes)
}
// Optional IDs keep legacy GL1 marker arrays intact.
function heightOverrides(gs,ts){
 const ids=[...gs.filter(g=>g.manualHeight).map(g=>'g'+g.id),...ts.filter(t=>t.manualHeight).map(t=>'t'+t.id)];
 return ids.length?{manualHeights:ids}:{}
}
function shareSnapshot(){
 const wind=readWind();
 if(!wind)throw Error('Enter a valid wind speed and direction first.');
 const marker=m=>[m.id,m.p,m.name||'',m.team||''];
 return {...heightOverrides(guns,targets),map:M[0],view:[...center,zoom,$('cards').hidden===true,$('bands').checked,$('manual').checked,gunFocus],
  wind:[wind.speed,wind.from],pick:[selected,active],
  guns:guns.map(g=>{
   const w=profiles[g.w],a=w.ammo[g.a];
   return [...marker(g),w.key,g.a,a.name,g.r,a.rings[g.r][0],g.unit,switches.reduce((mask,k,i)=>mask|(g[k]?1<<i:0),0)]
  }),points:targets.map(t=>[...marker(t),t.kind||'target'])}
}
function unpackScene(text){
 if(text.length>200000)throw Error('Block exceeds the import limit.');
 const match=/^GL1\.([A-Za-z0-9_-]+)\.([a-f0-9]{8})$/.exec(text.replace(/\s/g,''));
 if(!match)throw Error('Paste the complete GL1 block from Gridline.');
 let data;
 try{
  const bytes=Uint8Array.from(atob(match[1].replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  if(shareCheck(bytes)!==match[2])throw Error();
  data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
 }catch{throw Error('The block is damaged or incomplete. Copy it again.')}
 const check=(ok,msg='Invalid map data.')=>{if(!ok)throw Error(msg)};
 const list=(v,n)=>Array.isArray(v)&&v.length===n;
 const within=(n,max,min=0)=>Number.isFinite(n)&&n>=min&&n<=max;
 const index=(n,array)=>Number.isInteger(n)&&n>=0&&n<array.length;
 check(data&&typeof data==='object');
 const mapIndex=maps.findIndex(m=>m[0]===data.map),map=maps[mapIndex];
 check(map,'Map unavailable in this build.');
 const only=data.scope==='targets';
 check(only||data.scope===undefined);
 if(only){
  check(Array.isArray(data.points)&&data.points.every(e=>Array.isArray(e)&&e[4]!=='friendly'&&Array.isArray(e[1])&&e[1].slice(0,2).every(Number.isFinite)));
  data.view=[0,0,1,false,true,false,false];data.wind=[0,0];data.pick=[0,0];data.guns=[]
 }
 const {view,wind,pick,guns,points}=data;
 check(list(view,7)&&within(view[0],map[3])&&within(view[1],map[4])&&within(view[2],128,1)&&view.slice(3).every(x=>typeof x==='boolean'));
 check(list(wind,2)&&within(wind[0],Number.MAX_VALUE)&&within(wind[1],360));
 check(Array.isArray(guns)&&(only||guns.length)&&guns.length<=256&&Array.isArray(points)&&points.length&&points.length<=32);
 check(list(pick,2)&&(only||index(pick[0],guns))&&index(pick[1],points));
 const manual=data.manualHeights===undefined?[]:data.manualHeights;
 check(Array.isArray(manual)&&manual.length<=guns.length+points.length);
 const overrides=new Set(manual);
 check(overrides.size===manual.length);
 const ids=new Set();
 function marker(entry,kind){
  check(list(entry,kind==='g'?11:5));
  const [id,p,name,team]=entry;
  check(Number.isSafeInteger(id)&&id>0&&id<=1e9&&!ids.has(kind+id));ids.add(kind+id);
  check(typeof name==='string'&&name.length<=28&&typeof team==='string'&&team.length<=16);
  check(list(p,3)&&p.every((n,i)=>n===null||within(n,i===2?10000:map[3+i],i===2?-899:0)),'Coordinates outside map bounds.');
  return {id,p,name,team,manualHeight:overrides.delete(kind+id)}
 }
 const saved={selected:pick[0],active:pick[1],wind:wind[0],from:wind[1],
  guns:guns.map(entry=>{
   const value=marker(entry,'g'),[key,a,ammo,r,ring,unit,mask]=entry.slice(4);
   const w=profiles.find(w=>w.key===key);
   check(w&&index(a,w.ammo)&&w.ammo[a].name===ammo&&index(r,w.ammo[a].rings)&&w.ammo[a].rings[r][0]===ring,'Weapon or ammunition mismatch. Use the same Gridline version.');
   check((unit===0||unit===1)&&Number.isInteger(mask)&&within(mask,31));
   switches.forEach((k,i)=>value[k]=!!(mask&(1<<i)));
   return {...value,key,a,r,unit}
  }),
  targets:points.map(entry=>{
   const value=marker(entry,'t'),kind=entry[4];check(markerKinds.includes(kind));return {...value,kind}
  })};
 check(!overrides.size);
 return {mapIndex,saved,view,only}
}
function applyShared({mapIndex,saved,view},keepLocal=false){
 if(keepLocal&&mapIndex===maps.indexOf(M)){
  // A merge on the open map must preserve local terrain and background overrides.
  const focus=gunFocus;resetMenu();stopScan();restoreScene(saved);gunFocus=focus;update();return
 }
 selectMap(mapIndex);openScene({shared:saved,view})
}
const placed=m=>m.p.slice(0,2).every(Number.isFinite);
function targetSnapshot(){
 const points=targets.filter(t=>placed(t)&&t.kind!=='friendly').map(t=>[t.id,t.p,t.name||'',t.team||'',t.kind||'target']);
 if(!points.length)throw Error('Place at least one non-friendly target before exporting.');
 return {...heightOverrides([],targets.filter(t=>placed(t)&&t.kind!=='friendly')),map:M[0],scope:'targets',points}
}
function localScene(index){
 if(index===maps.indexOf(M))return unpackScene(encodeScene(shareSnapshot()));
 let saved;
 try{saved=JSON.parse(localStorage.getItem('Gridline06:'+maps[index][0]))}catch{}
 if(!saved){
  const item={id:1,p:[null,null,null],key:initialWeapon.key,a:0,r:0,unit:1};
  saved={guns:[item],targets:[{id:1,p:[null,null,null],kind:'target'}],active:0,selected:0,wind:0,from:0}
 }
 return {mapIndex:index,saved,view:null}
}
// Each local marker may match once. Closest pairs win, independent of IDs.
function mergeScene(base,incoming,opts){
 const result=JSON.parse(JSON.stringify(base)),stats={added:0,updated:0,kept:0,skipped:0},matches=[];
 for(const key of incoming.only?['targets']:['guns','targets']){
  const items=result.saved[key],src=incoming.saved[key].filter(placed),pairs=[];
  const gunList=key==='guns',prefix=gunList?'G':'T';
  if(opts.merge)src.forEach((a,i)=>items.forEach((b,j)=>{
   if(!placed(b)||(gunList?a.key!==b.key:a.kind!==(b.kind||'target')))return;
   const distance=Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1]);
   if(distance<=opts.radius)pairs.push({i,j,distance})
  }));
  const used=new Set(),taken=new Set();
  for(const {i,j,distance} of pairs.sort((a,b)=>a.distance-b.distance)){
   if(used.has(i)||taken.has(j))continue;
   used.add(i);taken.add(j);
   const id=items[j].id,tag=src[i].kind==='friendly'?'F':prefix;
   matches.push(tag+src[i].id+' → '+tag+id+' · '+fixed(distance)+' m');
   if(opts.overwrite){items[j]={...src[i],id};stats.updated++}else stats.kept++
  }
  src.forEach((a,i)=>{
   if(used.has(i))return;
   if(!opts.add){stats.skipped++;return}
   const blank=items.length===1&&!items[0].name&&!items[0].team&&items[0].p.every(v=>v===null);
   if(blank)items.length=0;
   const id=items.some(b=>b.id===a.id)?Math.max(...items.map(b=>b.id))+1:a.id;
   if(items.length>=(gunList?256:32)||id>1e9)throw Error('Merge exceeds the map limit. No changes made.');
   items.push({...a,id});stats.added++
  })
 }
 return {result,stats,matches}
}
function checkSessionMap(scene){
 const map=globalThis.gridRoomMap?.();
 if(map&&maps[scene.mapIndex][0]!==map)throw Error('Session map is '+map+'. Choose a workspace or import for this map.')
}
function loadSharedScene(scene,merge=false){
 if(globalThis.gridRoomMap?.())globalThis.gridImport(scene,merge);
 else applyShared(scene,merge)
}
function planImport(){
 const incoming=unpackScene($('shareBlock').value);
 checkSessionMap(incoming);
 const base=localScene(incoming.mapIndex);
 if(incoming.only)$('replaceAll').checked=false;
 const title=(globalThis.gridRoomMap?.()?'Shared session · ':'')+maps[incoming.mapIndex][0]+' · '+(incoming.only?'Targets only':'Full map');
 const replace=!incoming.only&&$('replaceAll').checked;
 $('replaceRow').hidden=incoming.only;$('mergeOptions').hidden=replace;
 if(replace)return {base,result:incoming,summary:title+' · Replace all positions, settings and wind. '+incoming.saved.guns.filter(placed).length+' guns and '+incoming.saved.targets.filter(placed).length+' points incoming.',matches:[],replace};
 const radius=$('mergeRadius').valueAsNumber;
 if($('mergeNear').checked&&(!Number.isFinite(radius)||radius<0||radius>100))throw Error('Choose a match distance from 0 to 100 m.');
 const {result,stats,matches}=mergeScene(base,incoming,{radius,merge:$('mergeNear').checked,add:$('addNew').checked,overwrite:$('overrideNear').checked});
 return {base,result,matches,empty:!stats.added&&!stats.updated,summary:title+' · '+stats.added+' new · '+stats.updated+' overwritten · '+stats.kept+' kept · '+stats.skipped+' skipped.'}
}
function previewShared(){
 const apply=$('applyShare');apply.disabled=true;$('matchList').textContent='';
 $('overrideNear').disabled=$('mergeRadius').disabled=!$('mergeNear').checked;
 try{
  const plan=planImport();$('shareSummary').textContent=plan.summary;
  $('matchList').textContent=plan.matches.join(' · ');
  apply.disabled=!!plan.empty;apply.textContent=plan.replace?'Review replacement':'Review merge'
 }catch(e){$('shareSummary').textContent=e.message}
}
function shareMode(receive,only=false){
 $('mergeBox').hidden=!receive;
 $('shareTargets').setAttribute('aria-pressed',String(only));
 $('sendBlock').textContent=only?'Copy targets':'Copy map block';
 const box=$('shareBlock');
 $('sendBlock').hidden=receive;$('applyShare').hidden=!receive;
 $('shareOut').setAttribute('aria-pressed',String(!receive&&!only));$('shareIn').setAttribute('aria-pressed',String(receive));
 box.readOnly=!receive;box.value='';$('applyShare').disabled=true;
 $('undoShare').hidden=!previousImport||previousImport.mapIndex!==maps.indexOf(M);
 if(receive){$('shareSummary').textContent='Paste a shared block to preview its contents.';box.focus();return}
 try{
  box.value=encodeScene(only?targetSnapshot():shareSnapshot());unpackScene(box.value);
  $('sendBlock').disabled=false;
  $('shareSummary').textContent=M[0]+' · '+box.value.length+' characters. '+(only?'Placed targets and their labels only. No guns, friendly positions, view or wind.':'Includes all positions, names, teams and settings.');
  box.select()
 }catch(e){box.value='';$('sendBlock').disabled=true;$('shareSummary').textContent=e.message}
}
$('shareMap').onclick=()=>{if(drag)return;closeMenu();$('replaceAll').checked=$('overrideNear').checked=false;$('addNew').checked=$('mergeNear').checked=true;$('shareDialog').showModal();shareMode(false)};
$('shareTargets').onclick=()=>shareMode(false,true);
$('mergeBox').oninput=previewShared;
$('shareOut').onclick=()=>shareMode(false);
$('shareIn').onclick=()=>shareMode(true);
$('shareBlock').oninput=previewShared;
$('sendBlock').onclick=async()=>{
 const box=$('shareBlock');box.select();
 try{await navigator.clipboard.writeText(box.value);$('shareSummary').textContent='Copied. Send the whole block to your group.'}
 catch{$('shareSummary').textContent='Text selected. Press Ctrl+C or Command+C to copy.'}
};
$('applyShare').onclick=()=>{
 try{
  const plan=planImport();if(plan.empty)return;
  pageAction(plan.replace?'Replace this map?':'Apply these changes?',plan.summary+(plan.replace?' All existing items on this map will be removed.': ' Unmatched local items stay in place.'),plan.replace?'Replace map':'Apply merge',()=>{
   if($('shareIn').disabled)return;
   const session=globalThis.gridRoomMap?.();
   loadSharedScene(plan.result,!plan.replace);
   previousImport=session?null:{...plan.base,merged:!plan.replace};
   $('shareDialog').close();message('Imported '+M[0]+(session?' · Session edit':' · Undo in Import / Export'))
  })
 }catch(e){$('shareSummary').textContent=e.message}
};
$('undoShare').onclick=()=>{
 if(!previousImport||previousImport.mapIndex!==maps.indexOf(M))return;
 pageAction('Undo import','Restore the previous positions on '+M[0]+'? Changes since import will be lost.','Restore',()=>{
 applyShared(previousImport,previousImport.merged);previousImport=null;$('shareDialog').close();message('Previous map restored')
 })
};

;(()=>{
 const small=globalThis.matchMedia?.('(max-width:850px)');
 let folded=false;
 try{folded=localStorage.getItem('Gridline:folded')==='1'}catch{}
 function controls(open){
  $('sidebar').hidden=!open;
  $('layout').classList.toggle('folded',!open);
  $('toggleControls').setAttribute('aria-expanded',String(open));
  const modal=!!small?.matches&&open;
  $('shade').hidden=!modal;
  $('mapPanel').inert=modal;
  $('appHeader').inert=modal;
  if(modal)$('closeControls').focus();
 }
 const reset=()=>controls(!small?.matches&&!folded);
 small?.addEventListener('change',reset);reset();
 $('toggleControls').onclick=()=>{
  const open=$('sidebar').hidden;
  if(!small?.matches){
   folded=!open;
   try{localStorage.setItem('Gridline:folded',folded?'1':'0')}catch{}
  }
  controls(open)
 };
 $('shade').onclick=$('closeControls').onclick=()=>{controls(false);$('toggleControls').focus()};

 const key='Gridline:workspaces:v1',dialog=$('workspaces'),list=$('slotList'),name=$('slotName'),status=$('slotStatus');
 let rows=[],raw=null;
 function attempt(fn){
  try{fn()}catch(e){status.textContent=e.name==='QuotaExceededError'?'Storage full. Export a copy using Import / Export.':e.message}
 }
 function refresh(note=''){
  options('slotList',rows.map(r=>r.name+' · '+r.map));
  $('slotLoad').disabled=!rows.length||$('shareIn').disabled;
  $('slotDelete').disabled=$('slotRename').disabled=!rows.length;
  status.textContent=note||($('shareIn').disabled?'Your session permissions prevent replacing the shared scene.':rows.length?new Date(rows[0].time).toLocaleString():'No saved workspaces yet.')
 }
 function read(){
  const value=localStorage.getItem(key),items=JSON.parse(value??'[]');
  if(!Array.isArray(items)||items.some(r=>typeof r?.name!=='string'||typeof r.block!=='string'))throw Error('Invalid workspace data. Nothing was changed.');
  raw=value;rows=items;refresh()
 }
 function write(next,note){
  if(localStorage.getItem(key)!==raw){read();throw Error('Another tab changed the list. Review it and try again.')}
  const value=JSON.stringify(next);
  localStorage.setItem(key,value);raw=value;rows=next;refresh(note)
 }
 const same=(a,b)=>a.toLowerCase()===b.toLowerCase();
 $('openSlots').onclick=()=>{
  if(drag)return;
  closeMenu();name.value='';rows=[];refresh();dialog.showModal();attempt(read)
 };
 list.onchange=()=>{
  const r=rows[list.selectedIndex];
  if(r){name.value=r.name;status.textContent=r.map+' · '+new Date(r.time).toLocaleString()}
 };
 $('slotSave').onclick=()=>attempt(()=>{
  const title=name.value.trim();if(!title)throw Error('Enter a workspace name.');
  const block=encodeScene(shareSnapshot());unpackScene(block);
  const row={name:title,map:M[0],time:Date.now(),block},old=rows.find(r=>same(r.name,title));
  const save=()=>attempt(()=>write([row,...rows.filter(r=>r!==old)],'Saved '+title));
  if(old)pageAction('Replace saved workspace?',old.name+' · '+old.map+' will be overwritten.','Replace',save);
  else save()
 });
 $('slotRename').onclick=()=>{
  const row=rows[list.selectedIndex];if(!row)return;
  pageAction('Rename workspace','Choose a unique name.','Rename',v=>attempt(()=>{
   const title=v.trim();
   if(!title||rows.some(r=>r!==row&&same(r.name,title)))throw Error('Enter a unique name.');
   write(rows.map(r=>r===row?{...r,name:title}:r),'Renamed to '+title);name.value=title;list.selectedIndex=rows.findIndex(r=>r.name===title)
  }),row.name,48)
 };
 $('slotDelete').onclick=()=>{
  const row=rows[list.selectedIndex];if(!row)return;
  pageAction('Delete workspace?',row.name+' will be removed from this browser.','Delete',()=>attempt(()=>{
   write(rows.filter(r=>r!==row),'Deleted '+row.name);name.value=''
  }))
 };
 $('slotLoad').onclick=()=>attempt(()=>{
  const row=rows[list.selectedIndex];if(!row||$('shareIn').disabled)return;
  const scene=unpackScene(row.block);
  checkSessionMap(scene);
  const session=globalThis.gridRoomMap?.();
  pageAction('Open '+row.name+'?', session?'Replace all positions and wind on '+session+' for everyone in this session?':'This replaces the current scene on '+row.map+'. Save any changes first.','Open',()=>attempt(()=>{
   if($('shareIn').disabled)return;
   if(localStorage.getItem(key)!==raw){read();throw Error('Workspace list changed. Select again.')}
   loadSharedScene(scene);previousImport=null;dialog.close();message('Opened '+row.name)
  }))
 })
})();
