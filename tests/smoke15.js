class Image{}
const savedScenes=new Map(),localStorage={setItem:(k,v)=>savedScenes.set(k,v),getItem:k=>savedScenes.get(k)||null};
const fs=require('fs'),assert=require('assert'),source=fs.readFileSync('Gridline-24.html','utf8'),elements={};
class Element {
 constructor(id){this.style={};this.textContent=id=='pack'?'null':'';this.value=["wind","direction"].includes(id)?"0":"";this.checked=["circles","burst","spread","card","windOn"].includes(id);this.selectedIndex=0;this.clientWidth=800;this.clientHeight=480;this.classList={toggle(){}}}
 get valueAsNumber(){return this.value===''?NaN:+this.value}
 getContext(){return new Proxy({},{get:()=>()=>{}})}
 insertAdjacentHTML(where,html){this.textContent+=html;register(html)}
 replaceChildren(){this.textContent='';this.selectedIndex=0}
 setPointerCapture(){}
 focus(){} select(){} setAttribute(){} showModal(){this.open=true} close(){this.open=false}
}
function register(s){for(let m of s.matchAll(/\bid="?([a-z0-9]+)\b/gi))elements[m[1]]=new Element(m[1])}
register(source.split('<script>')[0])
const document={getElementById:id=>elements[id],documentElement:{outerHTML:source}},Option=class{},devicePixelRatio=1,ResizeObserver=class{observe(){}};
eval(source.split('<script>')[1].split('</script>')[0]+ `

assert(profiles.every((w,i)=>!i||profiles[i-1].name.localeCompare(w.name,'en',{numeric:true,sensitivity:'base'})<=0));
selectMap(1);$('map').onchange();demo();scale(4);
assert.equal(W(),initialWeapon);assert(targets[0].shown);assert($('cards').innerHTML.includes('T1'));
{
 const [east,north]=point(1),v=view(),e={pointerId:22,pointerType:'touch',isPrimary:true,button:0,offsetX:v.x+east*v.s,offsetY:v.y-north*v.s};
 let fire;
 const original=globalThis.setTimeout;
 globalThis.setTimeout=(fn,delay)=>{if(delay===550)fire=fn};
 canvas.onpointerdown(e);e.offsetX+=4;canvas.onpointermove(e);fire();
 assert.equal(context.item,targets[0]);assert.equal(drag,null);canvas.onpointerup(e);closeMenu();
 canvas.onpointerdown(e);e.offsetX+=14;canvas.onpointermove(e);fire();
 assert(!context&&drag.moved);canvas.onpointercancel(e);globalThis.setTimeout=original;
}
const keep=point(0);
function gesture(kind,dx,dy,cancel=false){
 const [east,north]=point(kind),v=view();
 const e={pointerId:1,isPrimary:true,button:0,offsetX:v.x+east*v.s,offsetY:v.y-north*v.s};
 canvas.onpointerdown(e);assert.equal(drag.hit.kind,kind);
 e.offsetX+=dx;e.offsetY+=dy;canvas.onpointermove(e);
 if(cancel)canvas.onpointercancel(e);else canvas.onpointerup(e)
}
gesture(1,125,0);assert(!targets[0].shown);assert(!elements.board);assert.deepEqual(point(0),keep);
const prev=point(1);gesture(1,-70,0,true);assert.deepEqual(point(1),prev);
gesture(1,-125,0);fields[5].value=0;update();assert(targets[0].shown);
gesture(0,10,0);assert(point(0)[0]>keep[0]);fields[2].value=0;update();
const moved=point(0);$('addGun').onclick();$('w').selectedIndex=0;ammo();fields[0].value=500;fields[1].value=400;fields[2].value=7;update();
pickGun(0);assert.equal(W(),initialWeapon);assert.deepEqual(point(0),moved);assert.equal(guns[1].w,0);
let circles=0;const graphics=new Proxy({arc(x,y,r){if(r>20)circles++}},{get:(o,k)=>o[k]??(()=>{})});
paintGuns(graphics,0,0,1);assert.equal(circles,ranges(gun()).reduce((sum,r)=>sum+1+(r.min>0),0));
assert($('mapStatus').innerHTML.includes('G1'));pickGun(1);assert($('mapStatus').innerHTML.includes('G2'));
const before=center;canvas.onpointerdown({pointerId:2,isPrimary:true,offsetX:42,offsetY:110});canvas.onpointermove({pointerId:2,isPrimary:true,offsetX:59,offsetY:125});canvas.onpointerup({pointerId:2,isPrimary:true,offsetX:59,offsetY:125});assert.notDeepEqual(before,center);

clearPoints();demo();assert($('cards').innerHTML.includes('G1'));assert($('cards').innerHTML.includes('M821'));
assert(overlays[0].hits[0].envelope.width>0);
$('burst').checked=false;$('windOn').checked=false;update();
for(let i=0;i<3;i++)$('addGun').onclick();
pickGun(1);$('delGun').onclick();$('delGun').onclick();assert.deepEqual(guns.map(g=>g.id),[1,4]);
$('addGun').onclick();$('addGun').onclick();assert.deepEqual(guns.map(g=>g.id),[1,4,5,6]);
$('burst').checked=true;$('windOn').checked=true;update();pickGun(0);assert(!$('burst').checked);assert(!$('windOn').checked);
pickGun(3);assert($('burst').checked);assert($('windOn').checked);
while(guns.length>1){pickGun(guns.length-1);$('delGun').onclick()}
$('addGun').onclick();assert.equal(gun().id,2);
const tap=(x,y)=>{const e={pointerId:1,isPrimary:true,button:0,offsetX:x,offsetY:y};canvas.onpointerdown(e);canvas.onpointerup(e)};
tap(100,100);assert.equal(mode,3);let p0=point(0);tap(290,200);assert.deepEqual(point(0),p0);
selectMap(2);openScene();selectMap(1);openScene();assert.equal(guns.length,2);assert.equal(mode,3);assert.deepEqual(point(0),p0);
assert(!guns[0].burst);
demo();const v0=overlays[0].hits[0];assert(v0.envelope.front>=0&&v0.envelope.back>=0);$("wind").value=3;$("direction").value=90;update();assert(Math.abs(overlays[0].hits[0].east)<.05);assert($("cards").innerHTML.includes("corrected"));$("windOn").checked=false;update();assert(!$("cards").innerHTML.includes("corrected"));const spy={count:0,ellipse(){this.count++}};spreadLayer(new Proxy(spy,{get:(o,k)=>o[k]??(()=>{})}),0,0,1);assert(spy.count>0);$("spread").checked=false;update();spy.count=0;spreadLayer(new Proxy(spy,{get:(o,k)=>o[k]??(()=>{})}),0,0,1);assert.equal(spy.count,0);assert.equal(new Set(profiles.map(kind)).size,4);
const trial=(at,ground)=>inspectTrack([[0,50,0],[200,50,0]],1/60,200,x=>x>=at?ground:0);
for(const key of ['block','burst']){
 const height=key==='block'?50:30;
 assert.equal(trial(188.01,height)[key],null);
 assert.strictEqual(trial(188,height)[key],188);
 assert(trial(187.99,height)[key]!==null);
}
const terrainTest=inspectTrack([[0,50,0],[200,50,0]],1/60,200,x=>x>=90&&x<=100||x>=150&&x<=165?55:0);
assert.equal(terrainTest.segments.length,2);assert.equal(terrainTest.block,90);
assert(trial(20,NaN).unknown);
const projection=projectOutline({front:10,back:5,width:3},[[0,100,0],[100,0,0]],{block:null,along:100,side:0},x=>x-100);
assert(Math.abs(projection[16][1]+5)<.001);
assert(Math.abs(projection[48][1]-2.5)<.001);
assert.equal(grid5(102.99),'00102');
$('pointName').value='Depot <B>'; $('pointName').oninput();
$('pointKind').selectedIndex=4;$('pointKind').onchange();
assert(!targets[active].shown);assert.equal(overlays.length,0);
openScene();assert.equal(targets[active].kind,'friendly');assert.equal(targets[active].name,'Depot <B>');
assert(!targets[active].shown);
$('pointKind').selectedIndex=2;$('pointKind').onchange();assert(!safeName(targets[active]).includes('<'));
demo();$('windOn').checked=true;$('wind').value=4;
for(const from of [0,90,180,270]){
 $('direction').value=from;update();assert(overlays[0]?.hits.length);
 for(const hit of overlays[0].hits){
  assert(Math.hypot(hit.east,hit.north)<.05);
  assert(Number.isFinite(hit.az));assert(!hit.unsupported)
 }
}
assert(ranges(gun()).some(r=>r.edges?.[1]?.length===36));
const mock={count:0,fillText(){this.count++}};
gun().burst=true;warningRows=[{index:active,d:200,az:0,hits:[{arc:'High',check:terrainTest}]}];
drawIntersections(new Proxy(mock,{get:(o,k)=>o[k]??(()=>{})}),300-gun().p[0],300+gun().p[1],1,800,480);
assert.equal(mock.count,0);
const alertRows=targetText(targets[active],active,' · 200 m');
assert(alertRows.some(r=>r[0].includes('Airburst · '))&&alertRows.some(r=>r[0].includes('Blocked · ')));
gun().burst=false;mock.count=0;
drawIntersections(new Proxy(mock,{get:(o,k)=>o[k]??(()=>{})}),300-gun().p[0],300+gun().p[1],1,800,480);
assert.equal(mock.count,0);
document.createElement=()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})});
builtIn={n:2,step:Math.max(M[3],M[4]),lo:0,hi:100,nodes:[0,100,0,100]};
$('bands').checked=true;zoom=5;draw();assert(!bandCache);cursorAt(400,240);assert($('gridTip').textContent.includes(' H '));assert(!$('gridTip').textContent.includes('—'));
assert.equal(gun().unit,1);assert.equal(readWind().from,270);
$('unit').selectedIndex=0;update();assert.equal(readWind().from,270);
$('unit').selectedIndex=1;update();assert.equal(readWind().from,270);
assert(targetText(targets[active],active,' · 320 m').some(r=>r[0].includes('Time')&&r[0].includes(' s')));
const messages=[];
const workerRun=new Function('postMessage',coverageSource()+';return scanMap');
const scan=workerRun(m=>messages.push(m));
scan({item:gun(),w:W(),weather:{speed:0,from:0},view:{x:0,y:200,s:1,width:32,height:32,step:16},terrain:builtIn,map:M});
assert(messages.at(-1).done);
$('focus').onclick();assert(gunFocus&&bandCache);selectTarget(0);assert(!gunFocus&&!bandCache);
$('expand').onclick();assert(expanded);document.onkeydown({key:'Escape'});assert(!expanded);
cache.clear();heights=builtIn;update();const raisedHit=overlays[0].hits.find(h=>h.raised);assert(raisedHit);assert(Math.abs(raisedHit.end-elevation(targets[active].p)-20)<.001);
assert(Math.hypot(raisedHit.east,raisedHit.north)<.05);
const ab=targetText(targets[active],active,' · 320 m');assert(ab.some(r=>r[0].includes('AB')));
$('burst').checked=false;update();assert(!overlays[0].hits.some(h=>h.raised));
$('burst').checked=true;update();assert(overlays[0].hits.some(h=>h.raised));
$('addFriend').onclick();assert.equal(targets[active].kind,'friendly');
$('addEnemy').onclick();assert.equal(targets[active].kind,'artillery');
$('add').onclick();assert.equal(targets[active].kind,'target');
mapLabels=Array.from({length:32},(_,i)=>({a:350+i,b:210,priority:i?2:0,rows:[['Point '+i,'white']]}));
axisLabels=[];layoutMap(ctx,800,480);
const packed=labelRects.slice(32);assert(packed.length>1);packed.forEach((r,i)=>assert(fitsLabel(r,labelRects.slice(0,32+i),800,480)));
builtIn=heights=null;$('noGrid').hidden=false;$('noGrid').onclick();assert($('noGrid').hidden);
demo();scale(2);
{
 const t=targets[active];
 $('burst').checked=true;
 fields[5].value=0;t.manualHeight=true;update();
 const estimate=overlays[0].hits.find(h=>h.estimated);
 assert(estimate&&estimate.end===20&&estimate.check.unknown);
 assert($('cards').innerHTML.includes('AB estimate'));
 const check=(at,height)=>{
  $('obsDistance').value=at;$('obsHeight').value=height;
  $('obsForm').onsubmit({preventDefault(){}})
 };
 check(0,12);assert.equal(observations.size,0);
 check(100,10000);assert.equal(observations.size,1);
 assert(overlays[0].hits.some(h=>h.gap<0&&h.check.unknown));
 assert($('obsStatus').textContent.includes('below terrain'));
 addTarget();assert.equal($('obsHeight').value,'');
 selectTarget(0);assert.equal(+$('obsHeight').value,10000);
 check(100,-5);assert(overlays[0].hits.every(h=>h.check.unknown&&h.gap>0));
 $('obsClear').onclick();assert.equal(observations.size,0);
 assert(overlays[0].hits.every(h=>h.gap===null));
 t.manualHeight=false;update();assert(!overlays[0].hits.some(h=>h.estimated));
 demo()
}
function rightAt(u,v){let suppressed=false;canvas.oncontextmenu({offsetX:u,offsetY:v,preventDefault(){suppressed=true}});assert(suppressed);assert(context)}
function rightItem(item){const {x,y,s}=view();rightAt(x+item.p[0]*s,y-item.p[1]*s);assert.equal(context.item,item)}
const original=targets[0];original.team='Bravo';original.name='Bridge';rightItem(original);
assert(callout(context).includes('Bravo'));assert(callout(context).includes(gridRead(original.p)));
menuAction('duplicate');document.onkeydown({key:'Escape'});assert.equal(targets.length,1);assert(!pendingCopy);
rightItem(original);menuAction('duplicate');tap(230,140);assert.equal(targets.length,2);assert.equal(targets[1].team,'Bravo');assert.notDeepEqual(original.p,targets[1].p);
rightItem(targets[1]);menuAction('delete');assert.equal(targets.length,1);undoRemoval();assert.equal(targets.length,2);
rightAt(350,100);menuAction('friendly');assert.equal(targets[active].kind,'friendly');assert(!targets[active].shown);
gun().team='Alpha';gun().name='Oak';rightItem(gun());menuAction('delete');assert(!valid(gun().p));undoRemoval();assert.equal(gun().name,'Oak');
rightItem(gun());menuAction('duplicate');tap(450,350);assert.equal(guns.length,2);assert.equal(gun().team,'Alpha');assert.equal(guns[0].w,gun().w);
delete document.createElement;openScene();assert.equal(gun().team,'Alpha');assert.equal(targets[1].team,'Bravo');assert.equal(targets[2].kind,'friendly');assert(!deletedMarker);
$('direction').value='241.75';update();pickGun(0);assert.equal(readWind().from,241.75);
$('unit').selectedIndex=0;update();pickGun(1);assert.equal(gun().unit,1);assert.equal($('direction').valueAsNumber,241.75);
openScene();assert.equal(readWind().from,241.75);assert(source.includes('Wind from · degrees'));
$('direction').value=361;assert.equal(readWind(),null);
resetMenu();
assert.deepEqual(labelAngles({az:90,angle:45,time:7},6400),[['1600','(90°)'],['800','(45°)'],'7 s']);
assert.equal(labelAngles({az:90,angle:45,time:7},6000)[0][0],'1500');
assert.deepEqual(labelAngles({az:359.99999,angle:45,time:7.5},6400)[0],['0','(0°)']);
const sampleHit=Object.freeze({az:90.49,angle:45.5,time:7.5});
assert.deepEqual(labelAngles(sampleHit,6400),[['1609','(90°)'],['809','(46°)'],'8 s']);
assert.deepEqual(labelAngles(sampleHit,6400,false),[['90°','(1609)'],['46°','(809)'],'8 s']);
assert.equal(whole(55.49),'55');assert.equal(whole(55.5),'56');
assert.deepEqual(labelAngles({az:359.9,angle:0,time:4.49},6000),[['5998','(0°)'],['0','(0°)'],'4 s']);
canvas.clientWidth=1250;
const probe={arc:'Low',az:80,angle:6,time:9,check:{block:null,burst:null}};
warningRows=[{index:active,d:300,hits:[probe,{...probe,arc:'High',angle:70,time:30,az:220}]}];
const wide=targetText(targets[active],active,' · 300 m');
assert.equal(wide[3][0].indexOf('°'),wide[4][0].indexOf('°'));
assert.equal(wide[3][0].indexOf(' s'),wide[4][0].indexOf(' s'));
overlays=guns.map((item,i)=>({item,p:[5,6],wind:{speed:0},az:0,hits:[{...probe,envelope:{width:i+1,back:1,front:1}}]}));
const radii=[],gspy=new Proxy({ellipse:(x,y,r)=>radii.push(r)},{get:(o,k)=>o[k]??(()=>{})});
guns.forEach((item,i)=>{selected=i;item.spread=true;radii.length=0;spreadLayer(gspy,0,0,1);assert.deepEqual(radii,[i+1,i+1])});
$('direction').value=200;loadGun();targets[0].name='Équipe · Київ';$('bands').checked=false;update();scale(3);
const snap=shareSnapshot(),encoded=encodeScene(snap),decoded=unpackScene(encoded);
assert.equal(decoded.saved.targets[0].name,targets[0].name);
assert.equal(decoded.saved.guns.length,2);assert.equal(decoded.saved.targets.length,3);
assert.equal(decoded.saved.targets[2].kind,'friendly');
assert.throws(()=>unpackScene(encoded.slice(0,-1)));
assert.throws(()=>unpackScene(encoded.slice(0,6)+'A'+encoded.slice(7,-1)+'X'));
assert.throws(()=>unpackScene(encodeScene({...snap,map:'Not A Map'})));
assert.throws(()=>unpackScene(encodeScene({...snap,guns:[snap.guns[0],snap.guns[0]]})));
assert.throws(()=>unpackScene(encodeScene({...snap,points:[[1,[-10,0,0],'','','target']]})));
assert.throws(()=>unpackScene(encodeScene({...snap,view:[0,0,900,true,false,false,false]})));
assert.equal(encodeScene(shareSnapshot()),encoded);
$('shareDialog').close=()=>{};$('replaceAll').checked=true;
const submitAction=()=>{assert($('actionPanel').open);$('actionForm').onsubmit({preventDefault(){}})};
$('shareBlock').value=encoded;previewShared();assert(!$('applyShare').disabled);
targets[0].name='Old scene';update();
selectMap(2);openScene();
const otherKey=sceneKey(),otherSaved=localStorage.getItem(otherKey);
$('applyShare').onclick();submitAction();assert.equal(M[0],snap.map);assert.equal(encodeScene(shareSnapshot()),encoded);
assert.equal(localStorage.getItem(otherKey),otherSaved);
$('undoShare').onclick();submitAction();assert.equal(targets[0].name,'Old scene');
$('applyShare').onclick();submitAction();assert.equal(encodeScene(shareSnapshot()),encoded);
$('undoShare').onclick();submitAction();assert.equal(targets[0].name,'Old scene');
$('shareBlock').value='bad';previewShared();assert($('applyShare').disabled);
console.log('Share round trip passed',encoded.length);
$('cards').onclick({target:{closest:()=>({dataset:{point:'1'}})}});assert.equal(active,1);
$('cards').onclick({target:{closest:()=>({dataset:{gun:'0'}})}});assert.equal(selected,0);
$('gunNameField').value='Falcon';$('gunNameField').oninput();assert.equal(gun().name,'Falcon');pickGun(1);pickGun(0);assert.equal($('gunNameField').value,'Falcon');
const targetOnly=targetSnapshot();assert.deepEqual(Object.keys(targetOnly),['map','scope','points']);assert(targetOnly.points.every(p=>p[4]!=='friendly'));assert.equal(targetOnly.points.length,2);
const incoming=unpackScene(encodeScene(targetOnly));assert(incoming.only);assert(!incoming.saved.guns.length);
const opts={add:true,merge:true,radius:10,overwrite:false};
const base=localScene(maps.indexOf(M)),testIncoming=structuredClone(base);
testIncoming.saved.guns[0].p[0]+=5;testIncoming.saved.guns[0].name='Changed';
let merged=mergeScene(base,testIncoming,opts);assert.equal(merged.stats.added,0);assert.equal(merged.result.saved.guns[0].name,'Falcon');
merged=mergeScene(base,testIncoming,{...opts,overwrite:true});assert.equal(merged.result.saved.guns[0].name,'Changed');
testIncoming.saved.guns[0].key='different';assert.equal(mergeScene(base,testIncoming,opts).stats.added,1);
assert.equal(mergeScene(base,testIncoming,{...opts,add:false}).stats.skipped,1);
incoming.saved.targets[0].p[0]+=35;
merged=mergeScene(base,incoming,opts);assert.equal(merged.stats.added,1);
assert.equal(mergeScene(merged.result,incoming,opts).stats.added,0);
assert.deepEqual(merged.result.saved.guns,base.saved.guns);
assert.equal(merged.result.saved.targets.length,4);
$('shareBlock').value=encodeScene(targetOnly);$('mergeNear').checked=true;$('addNew').checked=true;$('mergeRadius').value=10;
assert(!planImport().replace);
targetOnly.points[0][1]=[targetOnly.points[0][1][0]+35,targetOnly.points[0][1][1],0];
$('shareBlock').value=encodeScene(targetOnly);
const countBefore=targets.length;
$('applyShare').onclick();assert.equal(targets.length,countBefore);submitAction();assert.equal(targets.length,countBefore+1);
$('undoShare').onclick();submitAction();assert.equal(targets.length,countBefore);
$('clear').onclick();assert($('actionPanel').open);$('actionCancel').onclick();assert.equal(gun().name,'Falcon');
$('toggleControls').onclick();assert($('sidebar').hidden);
$('toggleControls').onclick();assert(!$('sidebar').hidden);
$('openSlots').onclick();$('slotName').value='Sunday';$('slotSave').onclick();
assert.equal($('slotStatus').textContent,'Saved Sunday');
$('slotSave').onclick();assert($('actionPanel').open);$('actionCancel').onclick();
$('slotRename').onclick();$('actionText').value='Friday';submitAction();
const snap19=encodeScene(shareSnapshot());gun().name='Changed';
$('slotLoad').onclick();submitAction();assert.equal(encodeScene(shareSnapshot()),snap19);
$('shareIn').disabled=true;$('openSlots').onclick();assert($('slotLoad').disabled);
$('slotLoad').onclick();assert(!$('actionPanel').open);$('shareIn').disabled=false;
$('slotName').value='Monday';const slotKey='Gridline:workspaces:v1';
savedScenes.set(slotKey,savedScenes.get(slotKey)+' ');$('slotSave').onclick();
assert($('slotStatus').textContent.includes('Another tab'));
$('slotDelete').onclick();submitAction();assert.equal(savedScenes.get(slotKey),'[]');$('workspaces').close();
let dots=0;const windSpy=new Proxy({arc(){dots++}},{get:(o,k)=>o[k]??(()=>{})});
overlays=guns.map(item=>({item,p:[2,3],az:0,wind:{speed:2},hits:[{arc:'Low',az:0}]}));
spreadLayer(windSpy,0,0,1);assert.equal(dots,1);
{
 draw();let resets=0,frames=0,paint;
 for(const key of ['width','height']){
  let dim=canvas[key];Object.defineProperty(canvas,key,{get:()=>dim,set:v=>{resets++;dim=v},configurable:true})
 }
 globalThis.requestAnimationFrame=fn=>{frames++;paint=fn};
 for(let i=0;i<20;i++)scheduleDraw();
 assert.equal(frames,1);paint();draw();assert.equal(resets,0);
 canvas.clientWidth+=5;draw();assert.equal(resets,1);
 delete globalThis.requestAnimationFrame;
}
{
 selectMap(1);openScene();clearPoints();
 const type=(index,value)=>{fields[index].value=value;$('fields').oninput({target:fields[index]})};
 [200,300,0,600,500,-12.75].forEach((v,i)=>type(i,v));
 $('manual').checked=true;$('manual').onchange();
 type(0,220);type(4,550);
 assert.equal(point(0)[2],0);assert.equal(point(1)[2],-12.75);
 fit();center=[410,420];zoom=8;draw();
 gesture(1,22,0);assert.equal(point(1)[2],-12.75);
 gesture(0,15,0);assert.equal(point(0)[2],0);
 choose(1);tap(600,350);assert.equal(point(1)[2],-12.75);
 assert(!$('heightEntry').hidden);assert.equal($('skipHeight').textContent,'Keep');
 $('skipHeight').onclick();assert.equal(point(1)[2],-12.75);
 offerHeight(1);$('entryHeight').value=0;$('heightEntry').onsubmit({preventDefault(){}});
 assert.equal(point(1)[2],0);
 type(5,-12.75);
 addTarget();type(3,700);type(4,900);
 assert(Number.isNaN(point(1)[2]));assert(!$('enterTargetHeight').hidden);
 offerHeight(1);assert.equal($('skipHeight').textContent,'Skip');
 $('heightEntry').onsubmit({preventDefault(){}});assert(Number.isNaN(point(1)[2]));
 $('skipHeight').onclick();assert(Number.isNaN(point(1)[2]));
 offerHeight(1);$('entryHeight').value=-9;$('heightEntry').onsubmit({preventDefault(){}});
 assert.equal(point(1)[2],-9);assert(targets[active].manualHeight);
 type(5,14.25);assert($('enterTargetHeight').hidden);
 openScene();assert($('manual').checked);assert.equal(point(1)[2],14.25);
 selectTarget(0);assert.equal(point(1)[2],-12.75);assert.equal(point(0)[2],0);
 type(5,'');openScene();assert(Number.isNaN(point(1)[2]));
}
{
 // Simulate a grid arriving after the user typed two manual values.
 $('manual').checked=false;
 fields[5].value=-4.25;$('fields').oninput({target:fields[5]});
 builtIn=heights={n:2,step:Math.max(M[3],M[4]),lo:0,hi:100,nodes:[42,42,42,42]};
 update();
 assert.equal(point(0)[2],0);assert.equal(point(1)[2],-4.25);
 assert.equal($('heightStatus1').textContent,'Manual');
 const snapshot=shareSnapshot();
 const saved=unpackScene(encodeScene(snapshot)).saved;
 assert(saved.guns[0].manualHeight&&saved.targets[0].manualHeight);
 assert(unpackScene(encodeScene(targetSnapshot())).saved.targets[0].manualHeight);
 assert.throws(()=>unpackScene(encodeScene({...snapshot,manualHeights:['t999999']})));
 assert.throws(()=>unpackScene(encodeScene({...snapshot,manualHeights:['g1','g1']})));
 $('pinHeight0').checked=false;$('pinHeight0').onchange();
 assert(fields[2].readOnly&&!fields[5].readOnly);
 assert.equal(gun().p[2],elevation(gun().p));assert.equal(point(0)[2],+fixed(gun().p[2]));assert.equal(point(1)[2],-4.25);
 $('swap').onclick();assert(!fields[2].readOnly&&fields[5].readOnly);
 assert.equal(point(0)[2],-4.25);
 $('swap').onclick();
 selectTarget(1);assert.equal(point(1)[2],14.25);
 selectTarget(0);assert.equal(point(1)[2],-4.25);
 $('pinHeight1').checked=false;$('pinHeight1').onchange();
 assert.equal($('heightStatus1').textContent,'Terrain');
 assert.equal(targets[0].p[2],elevation(targets[0].p));assert.equal(point(1)[2],+fixed(targets[0].p[2]));
}
console.log('Gridline 24 interactions and canvas reuse passed');
`)
