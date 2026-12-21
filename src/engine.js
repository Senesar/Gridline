// Arma Reforger game profiles only. Preserve the operation order in EulerCalculation.cs.
function solve(w, ammo, ring, distance, start, end, request=null) {
 const p=ammo.params, rocket=p.length>3, [mass,drag]=p;
 const speed=p[rocket?3:2]*w.coef*ring[1], dt=1/60;
 const [, ,side,,delay,duration,force,efficiency,threshold,torque]=p;
 function trace(angle,low=false,record=null){
  let yaw=angle*Math.PI/180, vx=speed*Math.cos(yaw),vy=speed*Math.sin(yaw);
  let x=0,y=start,t=0,g=0,sidePos=0,vs=0;
  const wind=request?.wind;
  if(wind?.speed&&!rocket){vs=vx*Math.sin(request.turn||0);vx*=Math.cos(request.turn||0)}
  while(y>-900 && t<300){
   const px=x,py=y,pt=t,v2=vx*vx+vy*vy,v=Math.sqrt(v2);
   if(wind && wind.speed && !rocket){
    // Project the source game's relative-air simulation into the selected map line.
    if(Math.hypot(x,sidePos)>=1)g=-9.80665;
    const u=vx-wind.forward,q=vs-wind.right,vAir=Math.sqrt(u*u+vy*vy+q*q);
    const f=-drag*vAir/mass;
    vx+=f*u*dt;vy+=(f*vy+g)*dt;vs+=f*q*dt;sidePos+=vs*dt;
   }else if(rocket){
    if(x>=threshold)g=-9.81;
    if(v<=.0001)break;
    let delta=Math.atan2(vy,vx)-yaw;
    while(delta>Math.PI)delta-=2*Math.PI;
    while(delta< -Math.PI)delta+=2*Math.PI;
    const limit=torque*v*.02*dt;
    yaw+=Math.max(-limit,Math.min(limit,delta*5*dt));
    const c=Math.cos(yaw),s=Math.sin(yaw),u=vx*c+vy*s,q=vx*(-s)+vy*c;
    const along=-drag*Math.abs(u)*u/mass,across=-side*Math.abs(q)*q/mass;
    let ax=along*c+across*(-s),ay=along*s+across*c+g;
    if(t>=delay && t<delay+duration){ax+=force*efficiency/mass*c;ay+=force*efficiency/mass*s}
    vx+=ax*dt;vy+=ay*dt;
   }else{
    if(x>=1)g=-9.80665;
    if(v2<=.0001)break;
    const decel=drag*v2/mass;
    vx+=-decel*(vx/v)*dt;vy+=(-decel*(vy/v)+g)*dt;
   }
   x+=vx*dt;y+=vy*dt;t+=dt;
   if(record){
    record.path.push([x,y,sidePos]);
    if(t>=record.time)break;
    continue;
   }
   if(rocket){
    if(py>end && y<=end){
     if(py-y<=1e-6)return [x,t,true];
     const k=Math.max(0,Math.min(1,(py-end)/(py-y)));
     return [px+k*(x-px),pt+k*dt,true];
    }
    if(y< -100 || x>distance*2+2000)break;
   }else{
    if(low && px<=distance && x>=distance){
     const k=(distance-px)/(x-px);
     return [distance+(py+k*(y-py)-end),pt+k*dt,true];
    }
    if(low && vy<0 && y<=end)return [x,t,false];
    if(!low && vy<0 && py>=end && y<=end){
     const k=py-y>1e-9?(py-end)/(py-y):.5;
     return [px+k*(x-px),pt+k*dt,true];
    }
    if(vy<0 && y<end-200)break;
   }
  }
  return [rocket?x:0,t,false];
 }
 if(request?.boundary){
  const [,time,ok]=trace(request.angle);
  if(!ok)return null;
  const record={path:[[0,start,0]],time};trace(request.angle,false,record);
  const a=record.path.at(-2),b=record.path.at(-1),u=Math.min(1,time*60-record.path.length+2);
  return [a[0]+u*(b[0]-a[0]),a[2]+u*(b[2]-a[2])]
 }
 if(request?.path){
  request.path.push([0,start,0]);trace(request.angle,false,request);return request.path;
 }
 // Same search bounds, iteration counts and tie handling as the supplied game calculator.
 let left=0,right=w.max;
 for(let i=0;i<20;i++){
  const a=left+(right-left)/3,b=right-(right-left)/3;
  if(trace(a)[0]<trace(b)[0])left=a;else right=b;
 }
 const peak=(left+right)/2;
 if(request?.limits){
  // Equal-height footprint of the current Reforger profile. A shared peak means
  // high and low outer circles can coincide, while a zero minimum is the gun.
  const far=trace(peak)[0],ranges=[];
  for(const arc of ['High','Low']){
   if(w.arc!=='Both'&&w.arc!==arc)continue;
   const high=arc==='High',lo=high?Math.max(w.min,peak):w.min,hi=high?w.max:Math.min(w.max,peak);
   if(hi<=lo)continue;
   const min=high&&hi===90||!high&&lo===0?0:trace(high?hi:lo)[0];
   const max=lo<=peak&&hi>=peak?far:trace(high?lo:hi)[0];
   if(max>0)ranges.push({arc,min,max,nearAngle:high?hi:lo,farAngle:Math.max(lo,Math.min(peak,hi))});
  }
  return ranges;
 }
 if(trace(peak)[0]<distance)return [];
 const results=[];
 for(const low of [true,false]){
  const arc=low?'Low':'High';if(request?.arc&&request.arc!==arc)continue;
  if(w.arc!=='Both' && w.arc!==arc)continue;
  let a=low?w.min:Math.max(w.min,peak),b=low?Math.min(w.max,peak):w.max;
  if(a>=b)continue;
  let angle,hit;
  for(let i=0;i<25;i++){
   angle=(a+b)/2;hit=trace(angle,low);
   if(low?hit[0]<distance:hit[0]>distance)a=angle;else b=angle;
  }
  // Suppress boundary values and early exits that the original could return as solutions.
  if(hit[2] && Math.abs(hit[0]-distance)<=.05)results.push({arc,angle,time:hit[1]});
 }
 return results;
}
function geometry(east,north){
 return [Math.hypot(east,north),(Math.atan2(east,north)*180/Math.PI+360)%360];
}
function pixelIndex(value,size,count){
 const n=value/(size/count),i=Math.floor(n);
 return Math.max(0,Math.min(count-1,n-i===.5?i+i%2:Math.round(n)));
}
function terrainHeight(r,b,map){return map[9]+(r-b+255)/510*(map[10]-map[9])}
