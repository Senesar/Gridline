(()=>{
 let room=null,applying=false,timer;
 const dialog=$('rooms'),badge=$('webStatus');
 // Session credentials never enter a shared block, the service worker or localStorage.
 const recoveryKey='Gridline:resume:'+new URL(document.baseURI||'http://localhost/').pathname;
 function forget(){
  try{sessionStorage.removeItem(recoveryKey)}catch{}
  $('resumeBox').hidden=true
 }
 function pending(){
  try{
   const saved=JSON.parse(sessionStorage.getItem(recoveryKey));
   if(saved?.expires>Date.now())return saved;
   forget()
  }catch{}
  return null
 }
 function checkpoint(){
  if(!room||applying||room.stopped||!$('keepRoom').checked)return;
  try{
   const {code,base,personal,expires,codes}=room;
   sessionStorage.setItem(recoveryKey,JSON.stringify({identity:room.identity,name:room.name,code,base,personal,expires,codes,local:capture(),view:[...center,zoom],pick:[gun().liveId,targets[active].liveId]}))
  }catch{$('recoverNote').textContent='Unable to save recovery data. Export before refreshing.'}
 }
 let lastTyping=0;
 document.addEventListener('input',e=>{if(e.target?.matches('input,textarea'))lastTyping=Date.now()});
 addEventListener('pagehide',checkpoint);
 const viewer=()=>room?.role==='viewer'||(room?.role==='editor'&&room.policy==='paused');
 function roster(data){
  if(!room)return;
  const changed=room.policy!==data.policy||room.role!==data.role;
  if(data.role)room.role=data.role;
  if(data.accounts)room.accounts=data.accounts;
  if(!['host','moderator'].includes(room.role))room.accounts=[];
  if(data.locked!==undefined)room.locked=data.locked;
  const host=room.role==='host',admin=host||room.role==='moderator';
  $('moderation').hidden=!admin;$('lockRoom').hidden=!host;
  $('lockRoom').textContent=room.locked?'Allow registration':'Lock registration';
  const members=admin?(room.accounts||[]).filter(a=>a.id!==room.self&&a.role!=='host'&&(host||a.role!=='moderator')):[];
  if(!equal(members,room.members)){
   const selectedId=room.members?.[$('member').selectedIndex]?.id;
   room.members=members;
   options('member',members.map(a=>a.name+' · '+(a.blocked?'Blocked':a.role)));
   $('member').selectedIndex=Math.max(0,members.findIndex(a=>a.id===selectedId));$('member').onchange()
  }
  for(const k of ['policy','owners','players','self'])if(data[k]!==undefined)room[k]=data[k];
  const people=room.players||[],owners=room.owners||{};
  $('adminBox').hidden=room.role!=='host';
  if(changed)$('roomPolicy').value=room.policy||'open';
  $('policyNote').textContent=({own:'Editors can add markers and edit their own. Host and moderators can change wind.',paused:'Only the host and moderators can edit.',open:'Editors can change all markers and wind.'})[room.policy]||'';
  $('roster').textContent=people.map(p=>p.name+(p.id===room.self?' (you)':'')+' · '+p.role+' · '+Object.values(owners).filter(v=>v===p.id).length+' markers').join('\n');
  function owner(k,item){
   const id=owners[k+':'+item.liveId];
   return people.find(p=>p.id===id)?.name||(id==='host'?'Host':id?'Away':'Pending')
  }
  $('ownerNote').textContent='Selected gun · '+owner('guns',gun())+' / point · '+owner('points',targets[active]);
  if(changed)controls(true);restrictions()
 }
 $('setPolicy').onclick=async()=>{
  const r=room;if(!r||r.role!=='host'||r.stopped)return;
  $('setPolicy').disabled=true;
  try{
   const data=await request({action:'policy',code:r.code,policy:$('roomPolicy').value});
   if(room===r){roster(data);report('Permissions updated');schedule(300)}
  }catch(e){report(e.message)}finally{$('setPolicy').disabled=false}
 };
 globalThis.gridViewer=viewer;
 const actions={promote:'Grant moderator',demote:'Remove moderator',restrict:'Make read-only',restore:'Restore editing',kick:'Disconnect',block:'Block username',unblock:'Unblock username',lock:'Lock registration',unlock:'Allow registration'};
 $('member').onchange=()=>{
  const a=room.members[$('member').selectedIndex],ops=[];
  if(a){
   if(a.blocked)ops.push('unblock');
   else{
    if(a.grant==='editor'&&a.role!=='moderator')ops.push(a.readonly?'restore':'restrict');
    ops.push('kick','block');
    if(room.role==='host'&&a.grant==='editor')ops.push(a.role==='moderator'?'demote':'promote')
   }
  }
  room.ops=ops;options('modChoice',ops.map(k=>actions[k]));$('modApply').disabled=!ops.length
 };
 function manage(operation,a){
  const r=room;if(!r||!operation)return;
  pageAction(actions[operation]+'?',a?a.name+' · '+a.role:'Existing accounts can still sign in.',actions[operation],async()=>{
   if(room!==r)return;
   try{const data=await request({action:'moderate',code:r.code,target:a?.id,operation});
    if(room===r){roster(data);report('Room updated')}
   }catch(e){report(e.message)}
  })
 }
 $('modApply').onclick=()=>manage(room.ops[$('modChoice').selectedIndex],room.members[$('member').selectedIndex]);
 $('lockRoom').onclick=()=>manage(room.locked?'unlock':'lock');
 const ownOnly=()=>room?.role==='editor'&&room.policy==='own';
 function locked(kind,item){
  if(viewer())return true;
  if(!ownOnly()||!item?.liveId)return false;
  const owner=room.owners?.[(kind?'points:':'guns:')+item.liveId];
  return !!owner&&owner!==room.self
 }
 globalThis.gridLocked=locked;
 function restrictions(){
  if(!room)return;
  const g=locked(0,gun()),p=locked(1,targets[active]);
  for(const k of ['gunNameField','w','a','r','burst','windOn','origin','delGun','f0','f1','f2'])$(k).disabled=g;
  for(const k of ['pointName','pointKind','del','target','f3','f4','f5'])$(k).disabled=p;
  $('swap').disabled=g||p;
  $('wind').disabled=$('direction').disabled=viewer()||ownOnly()
 }
 const editControls=['addGun','delGun','add','addFriend','addEnemy','del','origin','target','next','swap','pointKind','w','a','r','wind','direction','gunNameField','pointName','burst','windOn','manual','remove','bulk','heightfile','picture','f0','f1','f2','f3','f4','f5'];

 const report=text=>{$('roomMessage').textContent=text;if(room)badge.textContent=text};
 function network(){if(!room)badge.textContent=navigator.onLine?'Local scene':'Offline · cached files'}
 const clone=value=>JSON.parse(JSON.stringify(value));
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const uid=item=>item.liveId??=crypto.randomUUID();
 function capture(){
  const data=shareSnapshot(),state={map:data.map,wind:data.wind};
  for(const [k,items] of [['guns',guns],['points',targets]]){
   const old=new Map(room?.base[k]);
   state[k]=data[k].map((entry,i)=>{
    const key=uid(items[i]),prev=old.get(key);
    // Automatic ground samples and display preferences are not collaborative edits.
    if(prev&&heights&&prev[1][0]===entry[1][0]&&prev[1][1]===entry[1][1])entry[1]=prev[1];
    if(prev&&k==='guns'){entry[9]=prev[9];entry[10]=(prev[10]&21)|(entry[10]&10)}
    return [key,entry]
   })
  }
  return clone(state)
 }
 function apply(state,first=false){
  const {mapIndex,saved}=checkRoom(state);
  const pref=new Map(guns.map(g=>[g.liveId,g]));
  if(!first){
   saved.selected=Math.max(0,state.guns.findIndex(([id])=>id===gun().liveId));
   saved.active=Math.max(0,state.points.findIndex(([id])=>id===targets[active].liveId));
   saved.guns.forEach((g,i)=>{
    const local=pref.get(state.guns[i][0]);if(local)for(const k of ['card','spread','circles','unit'])g[k]=local[k]
   })
  }
  applying=true;
  try{
   if(first){$('map').selectedIndex=mapIndex;openScene({shared:saved})}
   else{const focus=gunFocus;resetMenu();restoreScene(saved);gunFocus=focus;update()}
   guns.forEach((v,i)=>v.liveId=state.guns[i][0]);targets.forEach((v,i)=>v.liveId=state.points[i][0])
  }finally{applying=false;restrictions()}
 }
 async function request(body){
  const r=await fetch('api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({identity:room?.identity,name:room?.name,...body}),signal:AbortSignal.timeout(12000)});
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Sessions unavailable here. Use Share map for text exchange.');
  const data=await r.json();
  if(data.error){const e=Error(data.error);e.status=r.status;throw e}
  if(!r.ok&&r.status!==409)throw Error('Connection unavailable');
  return data
 }
 function cadence(r){
  if(document.hidden)return 60000;
  const age=Date.now()-r.activity;
  return age<10000?2000:age<60000?5000:15000
 }
 function schedule(ms=5000){
  clearTimeout(timer);if(room&&!room.stopped&&navigator.onLine!==false)timer=setTimeout(tick,ms)
 }
 globalThis.liveScene=()=>{
  if(!room)return false;
  restrictions();
  if(viewer())$('undoMarker').disabled=true;
  $('state').textContent='Session only · personal save protected';
  if(!applying&&!room.stopped){
   checkpoint();
   if(!room.busy&&!room.failures&&!viewer()){
    try{if(!equal(capture(),room.base))schedule(650)}catch{}
   }
  }
  return true
 };
 function busy(){return drag||context||pendingCopy||$('actionPanel').open||$('shareDialog').open||Date.now()-lastTyping<900}
 async function tick(){
  const r=room;if(!r||r.busy||r.stopped)return;
  r.busy=true;let delay=cadence(r);
  try{
   if(r.expires<=Date.now()){forget();r.stopped=true;report('Expired · export or leave');return}
   if(drag||context||pendingCopy||$('actionPanel').open){delay=1200;return}
   const local=capture(),write=!viewer()&&!equal(local,r.base);
   if(write)checkRoom(local);
   const data=await request({action:write?'write':'read',code:r.code,rev:r.rev,compact:!write,version:write?undefined:r.version,state:write?local:undefined});
   if(room!==r)return;
   r.failures=0;
   if(!data.unchanged){roster(data);r.version=data.version}
   if(write||data.state){r.activity=Date.now();delay=cadence(r)}
   if(data.state){
    if(busy()){delay=3000;return}
    checkRoom(data.state);
    const merged=viewer()||data.denied?{state:data.state}:reconcile(r.base,capture(),data.state);
    apply(merged.state);r.base=data.state;r.rev=data.rev;
    if(merged.conflicts){message('Concurrent edit · shared value retained');delay=900}
    if(!equal(merged.state,r.base))delay=600
   }else if(write){
    r.base=local;r.rev=data.rev;
    if(!equal(capture(),local))delay=650
   }else if(viewer()&&!busy()&&!equal(capture(),r.base))apply(r.base);
   checkpoint();
   report(data.denied?'Permission denied · shared scene restored':r.role+' · revision '+r.rev)
  }catch(e){
   if(r!==room)return;
   if([410,403].includes(e.status)){forget();r.stopped=true;r.role='viewer';controls(true);$('moderation').hidden=$('adminBox').hidden=true;report('Session ended · export or leave')}
   else{
    r.failures=Math.min(6,(r.failures||0)+1);
    delay=Math.min(60000,2000*2**(r.failures-1));
    report('Not synced · retrying in '+delay/1000+' s')
   }
  }finally{r.busy=false;if(room===r)schedule(delay)}
 }
 function controls(on){
  $('map').disabled=$('shareIn').disabled=$('clear').disabled=$('demo').disabled=on;
  for(const id of editControls)$(id).disabled=!!on&&viewer();
  $('roomEntry').hidden=on;$('roomActive').hidden=!on;
  $('roomOpen').textContent=on?'Room · '+room.role:'Sessions'
 }
 async function enter(create,resume=null){
  if(room||drag)return;
  $('joinRoom').disabled=$('createRoom').disabled=true;
  try{
   if(!globalThis.crypto?.randomUUID)throw Error('Sessions require HTTPS or localhost.');
   const personal=resume?.personal||unpackScene(encodeScene(shareSnapshot())),code=resume?.code||$('roomCode').value.trim();
   const state=create?capture():null;
   if(create)checkRoom(state);
   report('Connecting…');
   const name=resume?.name||$('playerName').value.trim(),pass=$('playerPass').value;
   if(!resume&&(!/^[A-Za-z0-9][A-Za-z0-9_. -]{0,23}$/.test(name)||pass.length<12))throw Error('Enter a username and a room password of at least 12 characters.');
   const result=await request(resume?{action:'read',code,identity:resume.identity}:{name,pass,...(create?{action:'create',password:$('roomPassword').value,state}:{action:'join',code})});
   const identity=result.identity||resume?.identity;
   const base=create?state:result.state;
   checkRoom(base);
   const restored=resume&&result.role!=='viewer'?reconcile(resume.base,resume.local,base):{state:base,conflicts:0};
   checkRoom(restored.state);
   const codes=result.codes||resume?.codes;
   room={activity:Date.now()-10000,identity,name,personal,base,codes,code:create?result.codes.host:code,rev:result.rev,role:create?'host':result.role,expires:result.expires};
   previousImport=null;controls(true);
   if(!create)apply(restored.state,true);
   if(resume){
    applying=true;
    try{
     const gi=guns.findIndex(g=>g.liveId===resume.pick[0]),ti=targets.findIndex(t=>t.liveId===resume.pick[1]);
     if(gi>=0)pickGun(gi);if(ti>=0)selectTarget(ti);
     center=resume.view.slice(0,2);zoom=resume.view[2];clampCenter();draw()
    }finally{applying=false}
   }
   resetMenu();choose(3);room.policy=null;roster(result);
   $('codes').hidden=!codes;$('endRoom').hidden=room.role!=='host';
   if(codes){
    $('editCode').value=codes.editor;$('viewCode').value=codes.viewer;$('hostCode').value=codes.host
   }
   $('roomInfo').textContent=M[0]+' · '+room.role+' · expires '+new Date(room.expires).toLocaleString();
   $('roomCode').value='';forget();checkpoint();
   report(restored.conflicts?'Recovered · conflicting edits kept from server':resume?'Rejoined · '+room.role:'Connected · '+room.role);schedule(resume?650:cadence(room))
  }catch(e){if(resume&&[410,403].includes(e.status))forget();report(e.message)}
  finally{if(room)$('playerPass').value=$('roomPassword').value='';$('joinRoom').disabled=$('createRoom').disabled=false}
 }
 function leave(){
  const departure=room.stopped?null:request({action:'leave',code:room.code}).catch(()=>{});
  forget();const personal=room.personal;room=null;clearTimeout(timer);controls(false);
  for(const k of ['editCode','viewCode','hostCode'])$(k).value='';
  dialog.close();applyShared(personal);network();report('');return departure
 }
 $('roomOpen').onclick=()=>{
  if(drag)return;
  if(room&&!room.stopped){roster(room);$('roomPolicy').value=room.policy||'open'}
  const saved=!room&&pending();
  $('resumeBox').hidden=!saved;
  if(saved)$('resumeLabel').textContent='Previous session · '+saved.base.map;
  dialog.showModal()
 };
 $('resumeRoom').onclick=()=>{const saved=pending();if(saved)return enter(false,saved)};
 $('forgetRoom').onclick=()=>{forget();$('roomOpen').textContent='Sessions'};
 $('keepRoom').onchange=()=>{if(!$('keepRoom').checked)forget();else checkpoint()};
 if(pending())$('roomOpen').textContent='Resume room';
 dialog.onclose=()=>{$('playerPass').value=$('roomPassword').value=''};
 $('createRoom').onclick=()=>enter(true);$('joinRoom').onclick=()=>enter(false);
 $('leaveRoom').onclick=()=>pageAction('Leave room?','Unsynced changes will be lost. Export first to keep a copy.','Leave',leave);
 $('endRoom').onclick=()=>pageAction('Close room?','All players will be disconnected.','Close room',async()=>{
  try{await request({action:'close',code:room.code});leave()}catch(e){report(e.message)}
 });
 for(const id of ['editCode','viewCode','hostCode'])$(id).onclick=e=>e.target.select();
 network();
 addEventListener('online',()=>{packets.clear();detailCache.clear();folders.clear();network();loadPreview();if(!heights&&!$('manual').checked){useBuiltIn();loadInstalledTerrain()}draw();schedule(300)});
 addEventListener('offline',()=>{clearTimeout(timer);if(room)report('Not synced · offline');else network()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(300);else if(room&&!room.busy&&!room.failures){try{if(equal(capture(),room.base))schedule(60000)}catch{}}});
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{if(!room)badge.textContent='Web · cache unavailable'});
})();
