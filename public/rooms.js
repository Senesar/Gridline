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
 function color(id){
  let hue=0;
  for(const c of id)hue=(hue*31+c.charCodeAt(0))%360;
  return 'hsl('+hue+',85%,72%)'
 }
 function countdown(){
  if(!room)return;
  const minutes=Math.max(0,Math.ceil((room.expires-Date.now())/60000));
  $('roomInfo').textContent=M[0]+' · '+room.role+' · '+Math.floor(minutes/60)+'h '+minutes%60+'m left';
 }
 function tools(data){
  const r=room;
  for(const key of ['expires','canUndo','canRedo','events','owners'])if(data[key]!==undefined)r[key]=data[key];
  countdown();
  $('undoMarker').disabled=$('undoRoom').disabled=viewer()||!r.canUndo||r.stopped;
  $('redoRoom').disabled=viewer()||!r.canRedo||r.stopped;
  $('activityLog').textContent=(r.events||[]).map(e=>new Date(e.time).toLocaleTimeString()+' · '+e.name+' · '+e.text).join('\n')||'No recent changes';
  if(data.pings&&!equal(r.pings,data.pings)){
   r.pings=data.pings;
   clearTimeout(r.pingTimer);
   const expire=()=>{
    if(room!==r)return;
    const now=Date.now();
    r.pings=r.pings.filter(p=>p.until>now);
    draw();
    if(r.pings.length)r.pingTimer=setTimeout(expire,Math.min(...r.pings.map(p=>p.until))-now+10)
   };
   expire()
  }
 }
 globalThis.drawPlayers=(g,x,y,s)=>{
  if(!room||room.stopped)return;
  g.save();g.globalAlpha=1;g.shadowBlur=0;
  for(const [kind,items] of [['guns',guns],['points',targets]])for(const item of items){
   const id=room.owners?.[kind+':'+item.liveId];
   if(!id||!valid(item.p))continue;
   g.fillStyle=color(id);g.strokeStyle='#071418';g.lineWidth=2;
   g.beginPath();g.arc(x+item.p[0]*s-10,y-item.p[1]*s-10,4,0,Math.PI*2);g.fill();g.stroke()
  }
  for(const {id,p,name,until} of room.pings||[]){
   if(until<=Date.now())continue;
   const a=x+p[0]*s,b=y-p[1]*s;
   g.beginPath();g.arc(a,b,17,0,Math.PI*2);
   g.strokeStyle='#08171b';g.lineWidth=6;g.stroke();
   g.strokeStyle=color(id);g.lineWidth=3;g.stroke();
   mapLabels.push({a,b,rows:[['Ping · '+name,color(id)]],priority:1})
  }
  g.restore()
 };
 async function command(action,position){
  const r=room;if(!r||r.stopped)return;
  const history=action==='undo'||action==='redo';
  if(r.busy||history&&!equal(capture(),r.base)){report('Wait for sync and retry');return}
  r.busy=true;
  try{
   const data=await request({action,code:r.code,rev:r.rev,position});
   if(room!==r)return;
   tools(data);
   if(history&&equal(capture(),r.base)&&!busy()){
    apply(data.state);r.base=data.state;r.rev=data.rev;draw()
   }
   checkpoint();report(({undo:'Edit undone',redo:'Edit restored',extend:'Room extended',ping:'Ping sent'})[action])
  }catch(e){if(room===r)report(e.message)}
  finally{r.busy=false;if(room===r)schedule(300)}
 }
 globalThis.roomHistory=redo=>{
  if(!room)return false;
  if(!viewer()&&!room.stopped&&!drag)command(redo?'redo':'undo');
  return true
 };
 $('undoRoom').onclick=()=>command('undo');
 $('redoRoom').onclick=()=>command('redo');
 $('extendRoom').onclick=()=>pageAction('Extend this room?','Add two hours, up to 24 hours total.','Extend',()=>command('extend'));
 globalThis.roomPing=p=>p?command('ping',p.slice(0,2)):!!room&&!room.stopped&&!viewer();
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
  const previous=room.standby;
  if(data.standby!==undefined)room.standby=data.standby;
  const backup=admin&&room.accounts?.find(a=>a.id===room.standby);
  $('standbyNote').textContent=backup?'Standby host · '+backup.name:'';
  $('endRoom').hidden=!host;
  if(!host)room.codes=null;
  $('codes').hidden=!host;
  $('editCode').value=room.codes?.editor||'Replace invitations to issue codes';
  $('viewCode').value=room.codes?.viewer||'Replace invitations to issue codes';
  $('hostCode').value=host?(room.self==='host'?room.code:room.codes?.editor||'Use the current editor invitation'):'';
  const members=admin?(room.accounts||[]).filter(a=>a.id!==room.self&&a.role!=='host'&&(host||a.role!=='moderator')):[];
  if(changed||previous!==room.standby||!equal(members,room.members)){
   const selectedId=room.members?.[$('member').selectedIndex]?.id;
   room.members=members;
   options('member',members.map(a=>a.name+' · '+(a.blocked?'Blocked':a.role)));
   $('member').selectedIndex=Math.max(0,members.findIndex(a=>a.id===selectedId));$('member').onchange()
  }
  for(const k of ['policy','owners','players','self'])if(data[k]!==undefined)room[k]=data[k];
  tools(data);
  const people=room.players||[],owners=room.owners||{};
  $('adminBox').hidden=room.role!=='host';
  if(changed)$('roomPolicy').value=room.policy||'open';
  $('policyNote').textContent=({own:'Editors can add markers and edit their own. Host and moderators can change wind.',paused:'Only the host and moderators can edit.',open:'Editors can change all markers and wind.'})[room.policy]||'';
  $('roster').textContent=people.map(p=>p.name+(p.id===room.self?' (you)':'')+' · '+p.role+' · '+Object.values(owners).filter(v=>v===p.id).length+' markers').join('\n');
  if(document.createElement){
   $('roster').replaceChildren();
   for(const p of people){
    const row=document.createElement('div');
    row.style.color=color(p.id);
    row.textContent='● '+p.name+(p.id===room.self?' (you)':'')+' · '+p.role+' · '+Object.values(owners).filter(v=>v===p.id).length+' markers';
    $('roster').append(row)
   }
  }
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
 const actions={transfer:'Transfer host',standby:'Make standby host',cancelStandby:'Remove standby',promote:'Grant moderator',demote:'Remove moderator',restrict:'Make read-only',restore:'Restore editing',kick:'Disconnect',block:'Block username',unblock:'Unblock username',lock:'Lock registration',unlock:'Allow registration'};
 $('member').onchange=()=>{
  const a=room.members[$('member').selectedIndex],ops=[];
  if(a){
   if(a.blocked)ops.push('unblock');
   else{
    if(a.grant!=='viewer'&&a.role!=='moderator')ops.push(a.readonly?'restore':'restrict');
    ops.push('kick','block');
    if(room.role==='host'&&a.grant!=='viewer')ops.push(a.role==='moderator'?'demote':'promote')
    if(room.role==='host'&&a.role==='moderator')ops.push('transfer',room.standby===a.id?'cancelStandby':'standby')
   }
  }
  room.ops=ops;options('modChoice',ops.map(k=>actions[k]));$('modApply').disabled=!ops.length
 };
 function manage(operation,a){
  const r=room;if(!r||!operation)return;
  pageAction(actions[operation]+'?',operation==='transfer'?a.name+' becomes host. You become a moderator.':a?a.name+' · '+a.role:'Existing accounts can still sign in.',actions[operation],async()=>{
   if(room!==r)return;
   try{const data=await request({action:'moderate',code:r.code,target:a?.id,operation});
    if(room===r){roster(data);checkpoint();report('Room updated');schedule(300)}
   }catch(e){report(e.message)}
  })
 }
 $('modApply').onclick=()=>manage(room.ops[$('modChoice').selectedIndex],room.members[$('member').selectedIndex]);
 $('lockRoom').onclick=()=>manage(room.locked?'unlock':'lock');
 $('rotateCodes').onclick=()=>{
  const r=room;if(r?.role!=='host'||r.stopped)return;
  pageAction('Replace both invitations?','Old editor and viewer codes will stop accepting logins. Connected players stay in the room.','Replace',async()=>{
   if(room!==r||r.rotating)return;
   r.rotating=true;
   try{
    const result=await request({action:'rotate',code:r.code});
    if(room!==r||r.role!=='host')return;
    r.codes=result.codes;
    roster(r);checkpoint();report('Invitations replaced')
   }catch(e){if(room===r)report(e.message)}finally{r.rotating=false}
  })
 };
 const ownOnly=()=>room?.role==='editor'&&room.policy==='own';
 function locked(kind,item){
  if(viewer())return true;
  if(!ownOnly()||!item?.liveId)return false;
  const owner=room.owners?.[(kind?'points:':'guns:')+item.liveId];
  return !!owner&&owner!==room.self
 }
 globalThis.gridLocked=locked;
 globalThis.gridRoomMap=()=>room?.base.map;
 // Avoid checkpointing intermediate states while a saved scene is restored.
 globalThis.gridImport=(scene,merge)=>{
  if(!room||viewer()||ownOnly()||room.stopped||maps[scene.mapIndex][0]!==room.base.map)
   throw Error('This session cannot load that scene.');
  const ids=[guns,targets].map(items=>new Map(items.map(m=>[m.id,m.liveId])));
  applying=true;
  try{
   applyShared(scene,merge);
   if(merge)[guns,targets].forEach((items,i)=>{
    for(const item of items)item.liveId=ids[i].get(item.id)
   })
  }finally{applying=false}
  globalThis.liveScene()
 };
 function restrictions(){
  if(!room)return;
  const g=locked(0,gun()),p=locked(1,targets[active]);
  for(const k of ['gunNameField','w','a','r','burst','windOn','origin','delGun','pinHeight0','f0','f1','f2'])$(k).disabled=g;
  for(const k of ['pointName','pointKind','del','target','pinHeight1','f3','f4','f5'])$(k).disabled=p;
  const reason=viewer()?'Read-only session':ownOnly()?'You can edit your own markers only':'';
  for(const id of ['shareIn','clear','demo']){
   $(id).disabled=!!reason;$(id).title=reason
  }
  $('swap').disabled=g||p;
  $('wind').disabled=$('direction').disabled=viewer()||ownOnly()
 }
 const editControls=['addGun','delGun','add','addFriend','addEnemy','del','origin','target','next','swap','pointKind','w','a','r','wind','direction','gunNameField','pointName','burst','windOn','pinHeight0','pinHeight1','f0','f1','f2','f3','f4','f5'];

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
    if(items[i].manualHeight)entry.push(true);
    else if(prev&&prev.length===entry.length&&prev[1][0]===entry[1][0]&&prev[1][1]===entry[1][1])entry[1]=prev[1];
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
   if(first){selectMap(mapIndex);openScene({shared:saved})}
   else{const focus=gunFocus;resetMenu();restoreScene(saved);gunFocus=focus;update()}
   guns.forEach((v,i)=>v.liveId=state.guns[i][0]);targets.forEach((v,i)=>v.liveId=state.points[i][0])
  }finally{applying=false;restrictions()}
 }
 let supportsDelta=false;
 function changesBetween(base,local){
  const delta={};
  if(!equal(base.wind,local.wind))delta.wind=local.wind;
  for(const kind of ['guns','points']){
   const prev=base[kind],rows=local[kind];
   if(prev.length!==rows.length||rows.some(([id],i)=>id!==prev[i][0]))return null;
   const changed=rows.filter((row,i)=>!equal(row[1],prev[i][1]));
   if(changed.length)delta[kind]=changed
  }
  const size=JSON.stringify(delta).length;
  return size>2&&size<JSON.stringify(local).length&&size<12000?delta:null
 }
 function expandDelta(base,delta){
  const result={...base,wind:delta.wind||base.wind};
  for(const kind of ['guns','points']){
   if(!delta[kind])continue;
   const changes=new Map(delta[kind]);
   result[kind]=base[kind].map(([id,value])=>[id,changes.get(id)??value])
  }
  return result
 }
 async function request(body){
  const r=await fetch('api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({protocol:1,manualHeights:true,identity:room?.identity,...body}),signal:AbortSignal.timeout(12000)});
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Sessions unavailable here. Use Import / Export for text exchange.');
  const protocol=r.headers.get('x-gridline-protocol');
  supportsDelta=protocol==='1';
  if(protocol&&protocol!=='1')throw Object.assign(Error('Incompatible room version. Export pending changes, then reload Gridline.'),{status:426});
  const data=await r.json();
  if(data.error){const e=Error(data.error);e.status=r.status;throw e}
  if(!r.ok&&r.status!==409)throw Error('Connection unavailable');
  return data
 }
 function cadence(r){
  if(document.hidden)return 60000;
  const age=Date.now()-r.activity;
  if(age>=120000&&r.players?.length===1&&!r.standby)return 30000;
  return age<10000?2000:age<60000?5000:15000
 }
 function schedule(ms=5000){
  clearTimeout(timer);if(room&&!room.stopped&&navigator.onLine!==false)timer=setTimeout(tick,ms)
 }
 globalThis.liveScene=()=>{
  if(!room)return false;
  restrictions();
  $('undoMarker').disabled=viewer()||!room.canUndo||room.stopped;
  $('state').textContent='Session only · personal save protected';
  if(!applying&&!room.stopped){
   checkpoint();
   if(!room.busy&&!room.failures&&!viewer()){
    try{if(!equal(capture(),room.base)){report(navigator.onLine===false?'Offline · edits pending':'Edits pending');schedule(650)}}catch{}
   }
  }
  return true
 };
 function busy(){return $('markerList').open||drag||context||pendingCopy||$('actionPanel').open||$('shareDialog').open||Date.now()-lastTyping<900}
 async function tick(){
  const r=room;if(!r||r.busy||r.stopped)return;
  r.busy=true;let delay=cadence(r);
  try{
   countdown();
   if(drag||context||pendingCopy||$('actionPanel').open){
    // Keep the host lease alive during long interactions without sending partial edits.
    if(r.role==='host'&&Date.now()-(r.lastSync||0)>=60000){
     const heartbeat=await request({action:'read',code:r.code,rev:r.rev,compact:true,version:r.version});
     if(room!==r)return;
     if(!heartbeat.unchanged)roster(heartbeat);
     r.lastSync=Date.now()
    }
    delay=1200;return
   }
   const local=capture(),write=!viewer()&&!equal(local,r.base);
   if(write){checkRoom(local);report('Syncing edits…')}
   const delta=write&&supportsDelta?changesBetween(r.base,local):null;
   const data=await request({action:write?'write':'read',code:r.code,rev:r.rev,compact:!write,version:write?undefined:r.version,...(delta?{delta}:{state:write?local:undefined})});
   if(data.delta){
    if(data.rev!==r.rev+1)throw Error('Room revision changed');
    data.state=expandDelta(r.base,data.delta)
   }
   if(room!==r)return;
   r.lastSync=Date.now();r.failures=0;$('retrySync').hidden=true;
   if(!data.unchanged){roster(data);r.version=data.version}
   if(r.players?.length>1&&delay===30000)delay=5000;
   if(write||data.state){r.activity=Date.now();delay=cadence(r)}
   if(data.state){
    if(busy()){report('Update waiting');delay=3000;return}
    checkRoom(data.state);
    const merged=viewer()||data.denied?{state:data.state}:reconcile(r.base,capture(),data.state);
    apply(merged.state);r.base=data.state;r.rev=data.rev;draw();
    if(merged.conflicts){message('Concurrent edit · shared value retained');delay=900}
    if(!equal(merged.state,r.base))delay=600
   }else if(write){
    r.base=local;r.rev=data.rev;
    if(!equal(capture(),local))delay=650
   }else if(viewer()&&!busy()&&!equal(capture(),r.base))apply(r.base);
   checkpoint();
   report(data.denied?'Permission denied · shared scene restored':!equal(capture(),r.base)?'Edits pending':'Synced · '+r.role+' · r'+r.rev)
  }catch(e){
   if(r!==room)return;
   if(e.status===426){
    checkpoint();r.stopped=true;r.role='viewer';controls(true);
    for(const id of ['retrySync','codes','endRoom','moderation','adminBox'])$(id).hidden=true;
    report(e.message);return
   }
   if([410,403].includes(e.status)){forget();r.stopped=true;$('retrySync').hidden=$('codes').hidden=$('endRoom').hidden=true;r.role='viewer';controls(true);$('moderation').hidden=$('adminBox').hidden=true;report('Session ended · export or leave')}
   else{
    $('retrySync').hidden=false;
    r.failures=Math.min(6,(r.failures||0)+1);
    delay=Math.min(60000,2000*2**(r.failures-1));
    report('Not synced · retrying in '+delay/1000+' s')
   }
  }finally{r.busy=false;if(room===r)schedule(delay)}
 }
 function reconnect(){
  if(!room||room.stopped||navigator.onLine===false)return;
  if(!room.busy){report('Reconnecting…');schedule(300)}
 }
 $('retrySync').onclick=reconnect;
 addEventListener('pageshow',e=>{if(e.persisted)reconnect()});
 function controls(on){
  $('undoMarker').textContent=on?'Undo my edit':'Undo delete';
  if(!on||room?.stopped)$('undoMarker').disabled=true;
  $('map').disabled=on;
  $('map').title=on?'The session map is fixed. Leave to choose another map.':'';
  if(on)restrictions();
  else for(const id of ['shareIn','clear','demo']){$(id).disabled=false;$(id).title=''}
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
   const result=await request(resume?{action:'read',code,identity:resume.identity}:{name,pass,...(create?{action:'create',state}:{action:'join',code})});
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
   $('retrySync').hidden=true;
   countdown();draw();
   $('roomCode').value='';forget();checkpoint();
   report(restored.conflicts?'Recovered · conflicting edits kept from server':resume?'Rejoined · '+room.role:'Connected · '+room.role);schedule(resume?650:cadence(room))
  }catch(e){if(resume&&[410,403].includes(e.status))forget();report(e.message)}
  finally{if(room)$('playerPass').value='';$('joinRoom').disabled=$('createRoom').disabled=false}
 }
 function leave(){
  const departure=room.stopped?null:request({action:'leave',code:room.code}).catch(()=>{});
  clearTimeout(room.pingTimer);forget();previousImport=null;const personal=room.personal;room=null;clearTimeout(timer);controls(false);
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
 dialog.onclose=()=>{$('playerPass').value=''};
 $('createRoom').onclick=()=>enter(true);$('joinRoom').onclick=()=>enter(false);
 $('leaveRoom').onclick=()=>pageAction('Leave room?','Unsynced changes will be lost. Export first to keep a copy.','Leave',leave);
 $('endRoom').onclick=()=>pageAction('Close room?','All players will be disconnected.','Close room',async()=>{
  try{await request({action:'close',code:room.code});leave()}catch(e){report(e.message)}
 });
 for(const id of ['editCode','viewCode','hostCode'])$(id).onclick=e=>e.target.select();
 network();
 addEventListener('online',()=>{network();loadPreview(true);if(!heights&&!builtIn&&!terrainPending.has(epoch)&&!$('manual').checked){useBuiltIn();loadInstalledTerrain()}draw();reconnect()});
 addEventListener('offline',()=>{clearTimeout(timer);if(room&&!room.stopped)report('Not synced · offline');else network()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(room?.failures)reconnect();else schedule(300)}else if(room&&!room.busy&&!room.failures){try{if(equal(capture(),room.base))schedule(60000)}catch{}}});
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{if(!room)badge.textContent='Web · cache unavailable'});
})();
