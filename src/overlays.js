// All profiles, charges and model constants are from the supplied Reforger export.
// Use the original game's spread envelope, not a probability distribution.
function gameSpread(w,a,r,angle,d,z0,z1){
 const p=a.params,rocket=p.length>3,rad=Math.PI/180;
 const initial=rocket?p[3]:p[2]*r[1]*w.coef;
 const ratio=w.diameter/(2*w.reference)*a.multiplier;
 const cone=w.charges?w.diameter*(w.charges[r[0]-1]??1)/Math.sqrt(w.samples)/w.reference:rocket?ratio:Math.atan(ratio);
 function landing(v,theta){
  let x=0,y=z0,vx=v*Math.cos(theta),vy=v*Math.sin(theta),g=0;
  const dt=1/60;
  for(let t=0;t<300&&y> -500;t+=dt){
   if(x>=(rocket?p[8]:1))g=-9.8;
   const speed=Math.sqrt(vx*vx+vy*vy);if(speed<=.0001)break;
   const drag=-p[1]*speed/(rocket?1:p[0]);
   const thrust=rocket&&t>=p[4]&&t<p[4]+p[5]?p[6]*p[7]/p[0]:0;
   vx+=(drag*vx+thrust*Math.cos(theta))*dt;
   vy+=(drag*vy+g+thrust*Math.sin(theta))*dt;
   const dx=vx*dt,dy=vy*dt;
   if(vy<0&&(rocket?y>z1:y>=z1)&&y+dy<=z1)return x+dx*(dy< -1e-6?(z1-y)/dy:1);
   x+=dx;y+=dy;
   if(x>(rocket?50000:100000))break;
  }
  return NaN;
 }
 const base=landing(initial,angle*rad),samples=[base],steps=rocket?[-1,0,1]:[-1,1];
 for(const u of steps)for(const v of steps)if(u||v)samples.push(landing(initial+u*a.variation,angle*rad+v*cone));
 const validSamples=samples.filter(Number.isFinite);
 if(!Number.isFinite(base)||validSamples.length<3)return null;
 const half=rocket ? .5 : 1;
 const width=w.charges?2*d*Math.sin(cone):base*Math.tan(cone)*(rocket ? .5 : a.multiplier);
 return {partial:validSamples.length!==samples.length,width:Math.abs(width),front:half*(Math.max(...validSamples)-base),back:half*(base-Math.min(...validSamples))};
}
function kind(w){
 if(/Mortar|Vasilek/.test(w.key))return 'mortar';
 if(/BM21/.test(w.key))return 'rocket';
 if(/^(BMP|BMD|M1_|T72|T80|T14)/.test(w.key))return 'tank';
 return 'howitzer'
}
// Original vector silhouettes. Only the selected position has a mint background.
function symbol(g,x,y,type,on){
 g.save();g.translate(x,y);g.shadowBlur=0;g.strokeStyle='#0b181d';g.lineJoin='round';g.lineCap='round';
 g.lineWidth=2;g.fillStyle=on?'#9be9ce':'#e2e9e8';g.beginPath();g.arc(0,0,15,0,Math.PI*2);g.fill();g.stroke();
 g.fillStyle='#12232a';
 const line=(x,y,a,b,size=2)=>{g.lineWidth=size;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()};
 if(type==='mortar'){
  line(-5,7,3,-8,4);line(1,-9,6,-6);line(-9,8,0,8,3);line(-1,0,6,8);line(5,8,9,8);
 }else if(type==='howitzer'){
  line(-10,7,-2,2,2);line(-4,3,9,-7,4);line(7,-8,10,-5);g.beginPath();g.arc(-2,5,4,0,7);g.fill();
  g.fillStyle=on?'#9be9ce':'#e2e9e8';g.fillRect(-3,4,2,2);
 }else if(type==='tank'){
  line(-7,6,7,6,5);line(-9,2,8,2,3);line(-4,-2,1,-2,6);line(1,-3,11,-6);
 }else{
  line(-9,4,8,4,4);line(-7,-1,3,-8,5);g.fillRect(3,-2,6,6);line(-6,7,-5,7,4);line(5,7,6,7,4);
 }
 g.restore();
}
function shortShell(a){
 return a.name.replace(' Adult Mortars','').replace('Illumination','ILL').replace('Smoke','SMK').replace('Practice','PR').replace(' Small Ring',' S').replace(' Large Ring',' L').replace('Excalibur','EX').replaceAll('_',' ');
}
function spreadLayer(g,x,y,s){
 if(drag?.moved)return;
 for(const row of overlays){
  if(!row.item.spread&&!row.wind.speed)continue;
  for(const hit of row.hits){
   const wind=row.item===gun()&&row.wind.speed&&!hit.unsupported;
   const dx=0,dy=0;
   const tx=x+row.p[0]*s,ty=y-row.p[1]*s,bx=tx+dx*s,by=ty-dy*s;
   const color=hit.arc==='High'?'#ffc071':'#86d7ff';
   g.save();g.shadowBlur=0;g.strokeStyle=color;g.fillStyle=color;g.lineWidth=2;
   if(wind){
    g.setLineDash([4,3]);g.beginPath();g.moveTo(tx,ty);const dest=positionOnMap(row.item,hit.az,Math.hypot(row.p[0]-row.item.p[0],row.p[1]-row.item.p[1]),0);
    g.lineTo(x+dest[0]*s,y-dest[1]*s);g.stroke();g.setLineDash([]);
    g.beginPath();g.arc(x+dest[0]*s,y-dest[1]*s,5,0,Math.PI*2);
    g.fillStyle=color;g.fill();g.lineWidth=1.5;g.strokeStyle='#0a171a';g.stroke();g.strokeStyle=color;g.lineWidth=2;
   }
   const e=hit.envelope;
   if(row.item===gun()&&row.item.spread&&e&&hit.check.block===null){
    g.translate(bx,by);g.rotate(row.az*Math.PI/180);
    g.beginPath();
    if(hit.outline){
     hit.outline.forEach(([u,v],i)=>i?g.lineTo(u*s,v*s):g.moveTo(u*s,v*s));
    }else{
     g.ellipse(0,0,e.width*s,e.front*s,0,Math.PI,2*Math.PI);
     g.ellipse(0,0,e.width*s,e.back*s,0,0,Math.PI);
    }
    g.closePath();if(e.partial)g.setLineDash([3,3]);
    g.globalAlpha=.15;g.fill();g.globalAlpha=.95;g.stroke();
   }
   g.restore();
  }
 }
}
function quickView(){
 const t=targets[active],cards=[];overlays=[];
 const wind=readWind();
 if(t&&t.kind!=='friendly'&&valid(t.p)&&Number.isFinite(t.p[2])&&wind){
  for(const item of guns){
   const o=item.p;if(!valid(o)||!Number.isFinite(o[2]))continue;
   const [d,az]=geometry(t.p[0]-o[0],t.p[1]-o[1]);if(!d)continue;
   const w=profiles[item.w],a=w.ammo[item.a],r=a.rings[item.r];
   const air=item.windOn?wind:{speed:0,from:0};
   const hits=getAnalysis(o,t.p,d,az,air,item);if(!hits.length)continue;
   overlays.push({item,p:t.p,hits,az,wind:air});
   if(!item.card)continue;
   const span=w.circle,choice=arcChoice(hits,d,item.burst,w.arc==='Both');
   
   const lines=hits.map(h=>{
    const v=h.check,[az,el,time]=labelAngles(h,span,item.unit);
    const flag=v.block!==null?'Blocked':item.burst&&v.burst!==null?'Burst short':h.gap!=null&&h.gap<=0?'Sample obstruction':h.estimated?'AB estimate · Unchecked':v.unknown?'Game estimate · Unchecked':v.along<d-shortLimit?'Track short':h.raised?'AB · Grid checked':item.burst?'Ground only':'Grid checked';
    const drift=air.speed?(h.unsupported?' · wind n/a':' · corrected'):'';
    const status=[drift.replace(' · ',''),flag].filter(Boolean).join(' · ');
    const cell=pair=>'<span>'+pair[0]+'<small>'+pair[1]+'</small></span>';
    return '<span class="readout '+h.arc.toLowerCase()+'"><span>'+h.arc+'</span>'+cell(az)+cell(el)+'<span>'+time+'</span></span>'+
      (status?'<span class="arcStatus">'+status+'</span>':'')
   }).join('');
   const gunTitle=gunName(item).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
   const selectedGun=item===gun();
   const details=selectedGun?hits.map(h=>'<div><span>'+h.arc+'</span>'+describe(h,d,air)+'</div>').join(''):'';
   cards.push('<div class="unitCard"><button type="button" data-gun="'+guns.indexOf(item)+'" aria-pressed="'+selectedGun+'">'+
    '<span class="unitName">'+gunTitle+' · '+w.name.split(' (')[0]+'</span>'+
    '<span class="unitMeta">'+shortShell(a)+' · C'+r[0]+' · '+span+' mil circle · '+(item.unit?'mil (°)':'° (mil)')+'</span>'+
    (choice.label&&w.arc==='Both'?'<span class="arcPick">'+choice.label+'</span>':'')+
    '<span class="readout labels"><span>Arc</span><span>Az</span><span>Elev</span><span>Time</span></span>'+lines+'</button>'+
    (details?'<details class="arcDetails"><summary>Terrain and spread</summary>'+details+'</details>':'')+'</div>');
  }
 }
 const points=targets.map((p,i)=>valid(p.p)?'<button type="button" data-point="'+i+'" aria-pressed="'+(i===active)+'" class="'+(p.kind==='friendly'?'ally':'')+'">'+safeName(p)+'</button>':'').join('');
 const panel=$('cards'),scroll=panel.scrollTop,tabScroll=panel.querySelector?.('.pointTabs')?.scrollTop||0;
 panel.innerHTML=points?'<div class="pointTabs" role="group" aria-label="Select point">'+points+'</div>'+
 (cards.length?cards.join(''):'<div class="unitMeta blankCard">'+(t?.kind==='friendly'?'Friendly position':!valid(t?.p)?'Select a placed point':'No active gun cards for this point')+'</div>'):'';
 const tabs=panel.querySelector?.('.pointTabs');if(tabs)tabs.scrollTop=tabScroll;
 panel.scrollTop=scroll
}
