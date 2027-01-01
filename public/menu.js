// Menu state is local to the current map. A copy is committed only on placement.
let context=null,pendingCopy=null,deletedMarker=null,statusTimer;
function gunName(item){return 'G'+item.id+(item.name?' · '+item.name:'')+(item.team?' / '+item.team:'')}
function gridRead(p){return 'E '+grid5(p[0])+'  N '+grid5(p[1])}
function callout(c){
 const {item,kind,p}=c;
 const type=item?(kind?({friendly:'Friendly',base:'Military base',logi:'Logistics',artillery:'Enemy artillery'}[item.kind]||'Target'):'Gun'):'Grid';
 return [M[0],type,item?(kind?pointName(item):gunName(item)):'',gridRead(p)].filter(Boolean).join(' | ')
}
function message(text){
 clearTimeout(statusTimer);$('radioStatus').textContent=text;
 if(!pendingCopy)statusTimer=setTimeout(()=>{$('radioStatus').textContent=''},4500)
}
function closeMenu(){
 context=null;$('mapMenu').hidden=true
}
function cancelCopy(){pendingCopy=null;message('')}
function resetMenu(){
 closeMenu();cancelCopy();deletedMarker=null;$('undoMarker').disabled=true
}
function recordRemoval(kind,i){
 const list=kind?targets:guns;
 deletedMarker={kind,i,item:list[i],last:list.length===1};
 $('undoMarker').disabled=false;
 message('Deleted '+(kind?pointName(list[i]):gunName(list[i]))+' · Ctrl+Z to undo')
}
function undoRemoval(){
 if(globalThis.roomHistory?.(false))return;
 if(!deletedMarker||drag)return;
 const {kind,i,item,last}=deletedMarker,list=kind?targets:guns;
 if(last&&list.length===1&&!valid(list[0].p)&&!list[0].name&&!list[0].team)list.pop();
 if(kind&&list.length>=32){message('Point limit reached');return}
 if(list.some(m=>m.id===item.id))item.id=1+Math.max(...list.map(m=>m.id));
 const at=Math.min(i,list.length);list.splice(at,0,item);
 deletedMarker=null;$('undoMarker').disabled=true;
 if(kind){serial=Math.max(serial,item.id);selectTarget(at)}else pickGun(at);
 message('Restored '+(kind?pointName(item):gunName(item)))
}
function placeMarker(kind,source,p){
 if(kind&&targets.length>=32){message('32 point limit');return}
 const pos=[+fixed(p[0]),+fixed(p[1]),elevation(p)];
 if(kind){
  const reuse=targets.length===1&&!valid(targets[0].p)&&!targets[0].name&&!targets[0].team;
  const id=reuse?targets[0].id:++serial;
  const copy={id,p:pos,kind:source.kind||'target',team:source.team||'',name:source.name||''};
  if(reuse)targets[0]=copy;else targets.push(copy);
  selectTarget(targets.length-1)
 }else{
  const copy={...newGun(source),p:pos,team:source.team||'',name:source.name||''};
  if(guns.length===1&&!valid(guns[0].p)&&!guns[0].name&&!guns[0].team){copy.id=guns[0].id;guns[0]=copy}
  else guns.push(copy);
  pickGun(guns.length-1)
 }
 choose(3);offerHeight(kind)
}
async function copyCall(text){
 try{await navigator.clipboard.writeText(text);message('Copied · '+text)}
 catch{pageAction('Copy grid callout','Press Ctrl+C or Command+C to copy the selected text.','Done',()=>{},text,0)}
}
function menuAction(action){
 const c=context;if(!c)return;
 const {kind,item,p}=c;closeMenu();
 if(action==='ping')return globalThis.roomPing?.(p);
 if(action==='copy')return copyCall(callout(c));
 if(action==='center'){center=p.slice(0,2);draw();return}
 if(globalThis.gridViewer?.()||item&&globalThis.gridLocked?.(kind,item))return;
 if(!item){
  if(action==='gun')placeMarker(0,gun(),p);
  else if(markerKinds.includes(action))placeMarker(1,{kind:action},p);
  return
 }
 const i=(kind?targets:guns).indexOf(item);if(i<0)return;
 if(action==='duplicate'){
  choose(3);pendingCopy={kind,source:{...item}};
  message('Click to place copy · Esc cancels');return
 }
 if(action==='name'||action==='team'){
  const team=action==='team';
  pageAction(team?'Team or callsign':'Rename marker','Clear the field to remove the name.','Save',value=>{
   item[action]=value.trim();update()
  },item[action]||'',team?16:28);
  return
 }
 if(kind)selectTarget(i);else pickGun(i);
 if(action==='delete')$(kind?'del':'delGun').onclick();
 if(action==='move')choose(kind?1:0)
}
function showMenu(e){
 e.preventDefault();if(drag)return;
 cancelCopy();closeMenu();
 const hit=markerAt(e.offsetX,e.offsetY,e.pointerType==="touch");
 const item=hit?(hit.kind?targets:guns)[hit.i]:null;
 const readOnly=!!globalThis.gridViewer?.()||!!(item&&globalThis.gridLocked?.(hit.kind,item));
 const p=item?item.p:world(e.offsetX,e.offsetY);if(!valid(p))return;
 context={kind:hit?.kind,item,p:p.slice()};
 $('gridTip').hidden=true;
 $('menuHeading').textContent=item?(hit.kind?pointName(item):gunName(item)):'Map position';
 $('menuGrid').textContent=gridRead(p);
 $('pingHere').hidden=!globalThis.roomPing?.();
 $('markerOps').hidden=!item||readOnly;$('emptyOps').hidden=!!item||readOnly;
 $('menuDelete').hidden=!item||readOnly;
 $('menuAccess').hidden=!readOnly;
 const box=$('mapMenu');box.hidden=false;
 box.style.maxHeight=Math.max(90,canvas.clientHeight-12)+'px';
 box.style.left=Math.max(5,Math.min(e.offsetX,canvas.clientWidth-box.offsetWidth-6))+'px';
 box.style.top=Math.max(5,Math.min(e.offsetY,canvas.clientHeight-box.offsetHeight-6))+'px';
 box.focus?.({preventScroll:true})
}
function attachMenu(){
 canvas.oncontextmenu=showMenu;
 $('mapMenu').onclick=e=>{const a=e.target.closest('button')?.dataset.op;if(a)menuAction(a)};
 $('mapMenu').oncontextmenu=e=>e.preventDefault();
 $('undoMarker').onclick=undoRemoval;
 $('copyPoint').onclick=()=>{
  const item=targets[active];if(valid(item.p))copyCall(callout({kind:1,item,p:item.p}))
 };
 document.addEventListener?.('pointerdown',e=>{
  if(pendingCopy&&e.target!==canvas)cancelCopy();
  if(!context||$('mapMenu').contains(e.target))return;
  closeMenu();
  if(e.target===canvas&&e.button===0){e.stopPropagation();e.preventDefault()}
 },true);
 document.addEventListener?.('scroll',e=>{if(e.target!==$('mapMenu'))closeMenu()},true);
 globalThis.addEventListener?.('resize',closeMenu);
 globalThis.addEventListener?.('blur',closeMenu)
}

// Reuse an in-document dialog. Escape and Cancel never commit changes.
function pageAction(title,body,label,commit,value=null,limit=0){
 const panel=$('actionPanel'),input=$('actionText');
 $('actionTitle').textContent=title;$('actionBody').textContent=body;
 $('actionSave').textContent=label;
 input.hidden=value===null;input.readOnly=!limit;input.maxLength=limit||1024;
 input.value=value??'';input.setAttribute('aria-label',title);
 $('actionForm').onsubmit=e=>{e.preventDefault();panel.close();return commit(input.value)};
 $('actionCancel').onclick=()=>panel.close();
 panel.showModal();
 if(value!==null){input.focus();input.select()}else $('actionCancel').focus()
}
