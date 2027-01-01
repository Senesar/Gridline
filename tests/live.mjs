import {state,pass} from './fixture.mjs';
import {start} from '../server/local.mjs';
import {strict as assert} from 'node:assert';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
const dir=await mkdtemp(tmpdir()+'/gridline-');
const server=await start({port:0,dir});
const url='http://127.0.0.1:'+server.address().port+'/';
async function call(body,expected=200){
 const res=await fetch(url+'api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal(res.status,expected);return await res.json()
}
const html=await (await fetch(url)).text();
const files=Array.from(html.matchAll(/<script defer src="([^"]+)"/g),m=>m[1]);
const scripts=await Promise.all(files.map(async f=>{const r=await fetch(url+f);assert(r.ok);return r.text()}));
const mock=(await readFile('tests/smoke15.js','utf8')).split("eval(source.split")[0].replace(/fs=require.*?elements=\{\}/,'elements={}');
function player(records=new Map()){
 const sessionStorage={getItem:k=>records.get(k)||null,setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)};
 const p=vm.createContext({matchMedia:()=>({matches:true,addEventListener(){}}),URL,sessionStorage,source:html,console,crypto,TextEncoder,TextDecoder,Response,Blob,atob,btoa,AbortSignal,
  fetch:(path,o)=>fetch(new URL(path,url),o),navigator:{onLine:true},addEventListener(){},requestAnimationFrame(){},
  setTimeout(f,ms){if(f.name==="tick"&&([300,2000,4000,5000,15000,30000,60000,8000,16000,32000].includes(ms)||ms===650||ms===600||ms===900||ms===6500||ms===1200)){p.tick=f;p.delay=ms}return 1}, clearTimeout(){}});
 const run=s=>vm.runInContext(s,p);
 run(mock+';document.addEventListener=()=>{};');
 scripts.forEach(run);
 assert(run("$('sidebar').hidden"));
 run("$('toggleControls').onclick()");
 assert(run("!$('shade').hidden && $('mapPanel').inert"));
 run("$('shade').onclick()");
 assert(run("$('sidebar').hidden && !$('mapPanel').inert"));
 run("selectMap(1);openScene();demo();");
 run("$('keepRoom').checked=true");return {run,p,records}
}
try{
 assert.equal((await fetch(url)).headers.get('x-frame-options'),'DENY');
 assert(!html.includes('roomPassword')&&!html.includes('Host passphrase'));
 await call({action:'create',name:'Host',pass:'short',state},400);
 const {codes,identity}=await call({action:'create',name:'Host',pass,state});
 await call({action:'write',state,code:codes.viewer,rev:1},403);
 await call({action:'close',code:codes.editor},403);
 const signed=await call({action:'join',pass,name:'User',code:codes.editor});
 const post={action:'write',identity:signed.identity,code:codes.editor,rev:1,state};
 const race=await Promise.all([post,post].map(async data=>(await fetch(url+'api/rooms',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)})).status));
 assert.deepEqual(race.sort(),[200,409]);
 await call({action:'close',code:codes.host,identity});
 await call({action:'read',code:codes.viewer},410);
 assert.equal((await fetch(url+'server/api.mjs')).status,404);
 const ui=player();
 ui.run(`{
  document.createElement=()=>new Element();
  Element.prototype.append=function(child){(this.children??=[]).push(child)};
  $('markerRows').replaceChildren=function(){this.children=[]};
  targets[0].name='West Ridge';targets[0].team='Alpha';
  $('findMarkers').onclick();
  $('markerFilter').value='alpha RIDGE t1';$('markerFilter').oninput();
 }`);
 assert.equal(ui.run("$('markerRows').children.length"),1);
 ui.run("$('markerRows').children[0].onclick()");
 assert(ui.run("!$('markerList').open && zoom>=4 && center[0]===targets[0].p[0]"));
 assert(ui.run("$('markerKind').selectedIndex=1; $('markerFilter').value='G1';markerMatches().length===1"));
 assert(ui.run("$('markerKind').selectedIndex=3;markerMatches().length===0"));
 ui.run(`{
  $('labelMode').selectedIndex=1;$('labelMode').onchange();
  $('cards').hidden=true;$('bands').checked=false;rememberDisplay();
  $('cards').hidden=false;$('bands').checked=true;$('labelMode').selectedIndex=0;restoreDisplay();
 }`);
 assert(ui.run("$('cards').hidden&&!$('bands').checked&&$('labelMode').selectedIndex===1"));
 assert(ui.run(`(()=>{
  demo();choose(2);
  const before=JSON.stringify([point(0),point(1),targets.length]),v=view(),start=zoom;
  const event=(id,dx)=>({offsetX:v.x+gun().p[0]*v.s+dx,offsetY:v.y-gun().p[1]*v.s,pointerType:'touch',pointerId:id,isPrimary:id===1,button:0});
  canvas.onpointerdown(event(1,0));
  const pen={...event(9,80),pointerType:'pen',isPrimary:true};
  canvas.onpointermove(pen);canvas.onpointerup(pen);
  if(drag?.id!==1||drag.moved)return false;
  canvas.onpointerdown(event(2,40));
  canvas.onpointerdown(pen);canvas.onpointerup(pen);
  if(drag||!pinch)return false;
  canvas.onpointerdown(event(3,75));canvas.onpointermove(event(2,60));
  if(zoom!==start)return false;
  canvas.onpointercancel(event(3,75));
  canvas.onpointermove(event(2,100));canvas.onpointerup(event(2,100));canvas.onpointerup(event(1,0));
  return zoom>start&&!drag&&!pinch&&!fingers.size&&JSON.stringify([point(0),point(1),targets.length])===before
 })()`));
 assert(ui.run(`(()=>{
  axisLabels=[];
  mapLabels=Array.from({length:32},(_,i)=>({a:140+i,b:140,priority:i?2:0,rows:[['T'+i+' · '+('W'.repeat(40)),'white']]}));
  for(const [w,h] of [[360,320],[820,620],[1024,520],[1440,710]]){
   $('labelMode').selectedIndex=1;layoutMap(ctx,w,h);
   if(labelRects.length<34||!labelRects.slice(32).every((r,i)=>fitsLabel(r,labelRects.slice(0,32+i),w,h)))return false;
   $('labelMode').selectedIndex=2;layoutMap(ctx,w,h);
   if(labelRects.length!==33)return false
  }
  return true
 })()`));
 console.log('Marker search, preferences, two-finger zoom and four crowded canvas sizes passed');
 const mismatch=player();
 await mismatch.run("$('playerName').value='Version';$('playerPass').value='room-test-password';$('createRoom').onclick()");
 mismatch.p.fetch=async()=>new Response('{}',{headers:{'Content-Type':'application/json','X-Gridline-Protocol':'2'}});
 await mismatch.p.tick();
 assert(mismatch.run("$('webStatus').textContent.includes('Incompatible')&&$('addGun').disabled"));
 const a=player(),b=player(),viewer=player();
 if(a.run('hosted.tileRoot')){
  assert(!html.includes('id=cacheOpen')&&!html.includes('id="cacheSave"')&&!files.includes('storage.js'));
  assert(html.includes('img-src https://raw.githubusercontent.com'));
  assert(a.run("folders.get(maps[1]).startsWith('https://raw.githubusercontent.com/ArmaMapTiles/ArmaMapsTiles/')"));
 }
 await a.run("$('playerName').value='';$('playerPass').value='room-test-password';$('createRoom').onclick()");
 assert(a.run("$('playerPass').value==='room-test-password'"));
 a.run("$('rooms').onclose()");
 assert(a.run("!$('playerPass').value"));
 await a.run("$('playerName').value='Owner';$('playerPass').value='room-test-password';$('createRoom').onclick()");
 assert(a.run("!$('playerPass').value"));
 assert.equal(a.p.delay,5000);
 a.run('document.hidden=true');await a.p.tick();assert.equal(a.p.delay,60000);
 a.run('document.hidden=false');
 const realFetch=a.p.fetch;
 a.p.fetch=async()=>{throw Error('offline')};
 for(const delay of [2000,4000,8000,16000,32000,60000,60000]){await a.p.tick();assert.equal(a.p.delay,delay)}
 assert(a.run("!$('retrySync').hidden"));
 a.run("$('retrySync').onclick()");assert.equal(a.p.delay,300);
 a.p.fetch=realFetch;await a.p.tick();assert.equal(a.p.delay,5000);
 assert(a.run("$('retrySync').hidden && $('webStatus').textContent.includes('Synced')"));
 a.run('globalThis.clock=Date.now;Date.now=()=>clock()+90000');await a.p.tick();assert.equal(a.p.delay,15000);
 a.run('Date.now=()=>clock()+130000');await a.p.tick();assert.equal(a.p.delay,30000);
 a.run('Date.now=clock');
 const edit=a.run("$('editCode').value"),view=a.run("$('viewCode').value");
 assert(edit&&view);
 for(const [who,key] of [[b,edit],[viewer,view]])await who.run("$('playerName').value='"+(who===b?'User':'Observer')+"';$('playerPass').value='room-test-password';$('roomCode').value='"+key+"';$('joinRoom').onclick()");
 assert.equal(b.run("$('roomOpen').textContent"),'Room · editor');
 assert.equal(viewer.run("$('roomOpen').textContent"),'Room · viewer');
 assert(viewer.run("['manual','picture','heightfile','bulk','remove','unit','card','spread','circles'].every(id=>!$(id).disabled)"));
 viewer.run("showMenu({preventDefault(){},offsetX:400,offsetY:240})");
 assert(viewer.run("context && $('menuAccess').hidden===false && $('markerOps').hidden && $('emptyOps').hidden && $('menuDelete').hidden"));
 viewer.run("menuAction('gun')");
 assert.equal(viewer.run('guns.length'),1);
 assert(viewer.run("['shareIn','demo','clear'].every(id=>$(id).disabled)"));
 assert(b.run("['shareIn','demo','clear'].every(id=>!$(id).disabled)"));
 assert.throws(()=>b.run("checkSessionMap({mapIndex:2})"),/Session map/);
 assert(![...b.records.values()].some(v=>v.includes('room-test-password')));
 await a.p.tick();
 await a.run("$('member').selectedIndex=0;$('member').onchange();$('modChoice').selectedIndex=3;$('modApply').onclick();$('actionForm').onsubmit({preventDefault(){}})");
 await b.p.tick();assert.equal(b.run("$('roomOpen').textContent"),'Room · moderator');
 await a.run("$('modChoice').selectedIndex=2;$('modApply').onclick();$('actionForm').onsubmit({preventDefault(){}})");
 await b.p.tick();assert.equal(b.run("$('roomOpen').textContent"),'Room · editor');
 a.run("gun().name='Oak';update()");
 b.run("targets[0].name='Bridge';update()");
 await a.p.tick();assert.equal(a.p.delay,2000);await b.p.tick();await b.p.tick();await a.p.tick();await viewer.p.tick();
 for(const {run} of [a,b,viewer]){assert.equal(run('gun().name'),'Oak');assert.equal(run('targets[0].name'),'Bridge')}
 assert(!a.run("$('undoRoom').disabled"));
 await a.run("$('undoRoom').onclick()");
 assert.notEqual(a.run("gun().name"),'Oak');
 assert.equal(a.run('targets[0].name'),'Bridge');
 a.run("document.onkeydown({key:'z',ctrlKey:true,shiftKey:true,preventDefault(){}})");
 for(let attempt=0;attempt<100&&a.run("gun().name")!=='Oak';attempt++)await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(a.run("gun().name"),'Oak');
 await a.run('roomPing([30,40])');
 await viewer.p.tick();
 assert(viewer.run("mapLabels.some(m=>m.rows[0][0].includes('Ping · Owner'))"));
 assert(viewer.run("$('activityLog').textContent.includes('Redid')"));
 await a.run("$('extendRoom').onclick();$('actionForm').onsubmit({preventDefault(){}})");
 await viewer.p.tick();
 assert(viewer.run("$('roomInfo').textContent.includes('14h')"));
 viewer.run("targets[0].name='denied';update()");await viewer.p.tick();assert.equal(viewer.run('targets[0].name'),'Bridge');
 b.run("document.activeElement={matches:()=>true}");
 a.run("gun().name='Focused';update()");await a.p.tick();await b.p.tick();
 assert.equal(b.run('gun().name'),'Focused');
 const savedTab=new Map(b.records);
 b.run("targets[0].name='Unsent';update()");
 const resumed=player(b.records);
 await resumed.run("$('resumeRoom').onclick()");
 assert.equal(resumed.run('targets[0].name'),'Unsent');
 await resumed.p.tick();await a.p.tick();assert.equal(a.run('targets[0].name'),'Unsent');
 await resumed.run("$('leaveRoom').onclick();$('actionForm').onsubmit({preventDefault(){}})");
 assert.equal(b.records.size,0);
 await b.run("$('playerName').value='User';$('playerPass').value='room-test-password';$('roomCode').value='"+edit+"';$('leaveRoom').onclick();$('actionForm').onsubmit({preventDefault(){}})");
 await b.run("$('joinRoom').onclick()");
 a.run("targets[0].name='winner';update()");b.run("targets[0].name='stale';update()");
 await a.p.tick();await b.p.tick();assert.equal(b.run('targets[0].name'),'winner');
 await a.run("$('roomPolicy').value='own';$('setPolicy').onclick()");
 await b.p.tick();assert(b.run("$('gunNameField').disabled && $('wind').disabled"));
 assert(b.run("$('shareIn').disabled && $('clear').disabled && $('demo').disabled && !$('picture').disabled"));
 await a.p.tick();assert(a.run("$('roster').textContent.includes('editor')"));
 b.run("$('addGun').onclick();gun().name='New gun';update()");
 await b.p.tick();await a.p.tick();assert.equal(a.run('guns.length'),2);
 assert(!b.run("$('gunNameField').disabled"));
 await a.run("$('roomPolicy').value='paused';$('setPolicy').onclick()");
 await b.p.tick();assert(b.run("$('addGun').disabled && gridViewer()"));
 await a.run("$('roomPolicy').value='open';$('setPolicy').onclick()");
 await b.p.tick();assert(!b.run("$('addGun').disabled || gridViewer()"));
 await a.run("$('member').selectedIndex=0;$('member').onchange();$('modChoice').selectedIndex=3;$('modApply').onclick();$('actionForm').onsubmit({preventDefault(){}})");
 await a.run("$('modChoice').selectedIndex=3;$('modApply').onclick();$('actionForm').onsubmit({preventDefault(){}})");
 await b.p.tick();assert.equal(b.run("$('roomOpen').textContent"),"Room · host");
 assert(a.run("$('endRoom').hidden"));
 await b.run("$('rotateCodes').onclick();$('actionForm').onsubmit({preventDefault(){}})");
 assert.notEqual(b.run("$('editCode').value"),edit);
 await viewer.p.tick();assert.match(viewer.run("$('webStatus').textContent"),/Synced/);
 await a.run("$('leaveRoom').onclick();$('actionForm').onsubmit({preventDefault(){}})");
 assert(!a.run('gun().name'));
 if((await fetch(url+'data/detail/0/3/0-0.bin')).ok){
  const blob=await a.run('tileBlob(0,3,0,0)');assert.equal(blob.type,'image/jpeg');assert(blob.size>0)
 }
 console.log('Passed: hosted script load, API permissions, race, closure, three simulated clients, conflict, personal scene restoration')
}finally{server.closeAllConnections();server.close();await rm(dir,{recursive:true,force:true})}
