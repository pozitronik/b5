import {T,V,group,pi,tau,canvas} from '../render/model.js'
import {vessel,contact,stow,pilot} from '../world/vessels.js'
import {incursion} from './raid.js'
import {emergence} from '../world/arrival.js'
import {parkedAurora} from './aurora.js'

const speed=780,up=V(0,1,0),clamp=T.MathUtils.clamp
// Positive root for a constant-speed intercept in the firing craft's frame.
export function intercept(r,v,s){
 const a=v.lengthSq()-s*s,b=r.dot(v),c=r.lengthSq()
 const d=b*b-a*c
 if(d<0||c===0)return 0
 const divisor=Math.sqrt(d)-b
 return divisor>0?c/divisor:0
}
function pool(g,impactAt){
 // One cylinder stream for all pulses and incandescent debris, plus one
 // additive billboard batch for impact fireballs and muzzle flashes.
 const streak=new T.InstancedMesh(new T.CylinderGeometry(.3,1,1,6),new T.MeshBasicMaterial({toneMapped:false}),384)
 streak.frustumCulled=false;streak.count=0;g.add(streak)
 const map=canvas(128,128,c=>{
  const a=c.createRadialGradient(64,64,0,64,64,64)
  for(let [r,v] of [[0,'#fff'],[.12,'#fffdea'],[.26,'#ffd388e1'],[.46,'#fc73276a'],[.71,'#d6401421'],[1,'#9a2c0000']])a.addColorStop(r,v)
  c.fillStyle=a;c.fillRect(0,0,128,128)
 })
 // Scorched filaments inside each expanding flash. Use one shared mask.
 map.wrapS=map.wrapT=T.ClampToEdgeWrapping
 const c=map.image.getContext('2d')
 const data=c.getImageData(0,0,128,128)
 let seed=413
 const noise=Float32Array.from({length:16384},()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296))
 function cloud(x,y){
  const i=Math.floor(x)+128*Math.floor(y),a=x%1,b=y%1
  return (1-b)*((1-a)*noise[i]+a*noise[i+1])+b*((1-a)*noise[i+128]+a*noise[i+129])
 }
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const r=Math.hypot(x-64,y-64)/64,j=(x+128*y)*4
  const f=.4*cloud(x*.05,y*.05)+.31*cloud(x*.13,y*.13)+.19*cloud(x*.29,y*.29)+.1*cloud(x*.67,y*.67)
  const flicker=clamp((f-.28-r*.13)*4,0,1)
  data.data[j+1]*=flicker
  data.data[j+2]*=flicker*flicker
  data.data[j+3]*=Math.max(1-r*2.5,flicker)
 }
 c.putImageData(data,0,0);map.needsUpdate=true
 const glare=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map,blending:T.AdditiveBlending,transparent:true,depthWrite:false}),192)
 glare.count=0;glare.frustumCulled=false;glare.renderOrder=4;g.add(glare)
 const pulses=[],clouds=[],dummy=new T.Object3D(),col=new T.Color()
 function trail(start,end,w,color){
  if(streak.count>=384)return
  dummy.position.lerpVectors(start,end,.5)
  dummy.scale.set(w,start.distanceTo(end),w)
  dummy.quaternion.setFromUnitVectors(up,temp.subVectors(end,start).normalize())
  dummy.updateMatrix()
  streak.setMatrixAt(streak.count,dummy.matrix);streak.setColorAt(streak.count++,col.setHex(color).multiplyScalar(4))
 }
 const temp=V(),tail=V(),dist=V(),hit=V()
 function blast(point,r,level,big=false){
  const n=big?[4,20,56][level]:[0,2,6][level]
  if(!level&&big)r*=.44
  clouds.push({point:point.clone(),v:V(),r,life:big?1.15:.24,age:0})
  for(let i=0;i<n;i++){
   const v=V().randomDirection().multiplyScalar((.3+Math.random())*r*2.1)
   clouds.push({point:point.clone(),r:r*(.08+.37*Math.random()),v,age:0,life:(big?1.65:.22)*(.27+Math.random()*.8),spark:i%3!==0})
  }
 }
 function fire(start,direction,inherited,target,side,muzzleSpeed=speed){
  if(pulses.length>102)return
  const velocity=direction.clone().multiplyScalar(muzzleSpeed).add(inherited)
  pulses.push({pos:start.clone(),velocity,side,target,life:muzzleSpeed===speed?1.95:2.6})
 }
 function update(dt,ships,onHit,camera,level){
  streak.count=glare.count=0
  for(let i=pulses.length-1;i>=0;i--){
   const b=pulses[i],len=b.velocity.length()*dt
   const end=tail.copy(b.pos).addScaledVector(b.velocity,dt)
   let struck=null,nearest=Infinity
   const targets=b.side==='red'?[b.target]:ships
   for(const t of targets){
    if(!t.active)continue
    const u=len?clamp(dist.subVectors(t.point,b.pos).dot(b.velocity)*dt/(len*len),0,1):0
    if(u<nearest&&hit.lerpVectors(b.pos,end,u).distanceToSquared(t.point)<t.radius*t.radius){
     struck=t;nearest=u
    }
   }
   b.life-=dt
   // A burst can cross several hulls in a single frame. Stop each player
   // bolt at the first obstruction, even if it was aimed at a raider.
   if(b.side==='player'){
    const until=Math.min(nearest,1),steps=Math.max(1,Math.ceil(len*until/2))
    for(let j=0;j<=steps;j++){
     const kind=impactAt(hit.lerpVectors(b.pos,end,until*j/steps))
     if(!kind)continue
     struck=kind
     break
    }
   }
   if(struck){
    onHit(struck,b.side)
    blast(struck.point??hit,8,level)
   }
   if(b.life<=0||struck){pulses.splice(i,1);continue}
   b.pos.copy(end)
   tail.addScaledVector(b.velocity,-.025)
   const w=clamp(b.pos.distanceTo(camera.position)*.00148,.33,1.8)
   trail(tail,b.pos,w,b.side==='red'?0xff3612:b.side==='player'?0x6aeaff:b.side==='fleet'?0xa6ff51:b.side==='grid'?0x459aff:0xffb527)
  }
  for(let i=clouds.length-1;i>=0;i--){
   const c=clouds[i]
   c.age+=dt
   if(c.age>=c.life){clouds.splice(i,1);continue}
   c.point.addScaledVector(c.v,dt)
   const f=c.age/c.life
   if(c.spark){
    trail(c.point,tail.copy(c.point).addScaledVector(c.v,-.055),.32*(1-f),0xff8d38)
   }else if(glare.count<192){
    dummy.position.copy(c.point);dummy.quaternion.copy(camera.quaternion)
    dummy.scale.setScalar(c.r*(.62+3.2*Math.sqrt(f)))
    dummy.updateMatrix();glare.setMatrixAt(glare.count,dummy.matrix)
    glare.setColorAt(glare.count++,col.setRGB(3.8,2.3*(1-f),1.45*(1-f)**3).multiplyScalar((1-f)**2))
   }
  }
  for(const batch of [streak,glare])if(batch.count){
   batch.instanceMatrix.needsUpdate=true;batch.instanceColor.needsUpdate=true
  }
 }
 return {blast,fire,update,clear(){pulses.length=clouds.length=streak.count=glare.count=0}}
}
export function sortie(space,settings,station){
 const arena=group(space),fx=pool(arena,station.impactAt)
 arena.visible=false
 const convoy=contact(vessel(arena,'liner'),'echo','HORIZON',14)
 const foes=Array.from({length:6},(_,i)=>contact(vessel(arena,'raider'),'red'+i,'RAIDER '+(i+1),11))
 const wing=[0,1].map(i=>contact(parkedAurora(arena,i),'delta'+i,'DELTA '+(i+2),9))
 const tracks=[convoy,...foes,...wing]
 const raid=incursion(arena,settings,station,foes,wing)
 let invading=false,objective=convoy
 for(const c of foes)c.hostile=true
 const player={active:false,point:V(),velocity:V(),radius:8}
 const hits={enemy:0,ships:0,station:0}
 const r=V(),v=V(),p=V(),dir=V(),offset=V(),axis=V(0,0,-1)
 let time=0,kills=0,cool=0,flash=0,level=1,lastShot=-1,playing=false,outcome='',ending=0
 const centre=V(),course=V(-8,-1,-9),turn=new T.Matrix4()
 function start(kind='escort'){
  stop()
  invading=kind==='raid'
  objective=invading?raid.station:convoy
  arena.visible=playing=true
  level=['cadet','standard','ace'].indexOf(settings.difficulty.value)
  time=0;kills=cool=flash=ending=0;lastShot=-1;outcome=''
  hits.enemy=hits.ships=hits.station=0
  convoy.hp=100;player.hp=100
  foes.forEach((c,i)=>{c.hp=i<4+level?2+level:0;c.next=2+i*.69})
  wing.forEach((c,i)=>{c.next=.8+i*.23})
  if(invading){
   raid.start()
   foes.forEach((c,i)=>{if(c.hp)c.hp+=4;c.next=12+i*.56})
   raid.move(0,0)
  }else manoeuvre(0)
 }
 function stop(){
  if(invading)raid.stop()
  invading=false
  arena.visible=player.active=playing=false
  outcome='';fx.clear();tracks.forEach(stow)
 }
 function join(pos,att){
  if(!playing||outcome)return
  player.active=true
  if(invading)raid.join(pos,p,time)
  else{
   pos.copy(centre).add(offset.set(63,37,240))
   p.copy(foes.find(c=>c.active).point)
  }
  att.setFromRotationMatrix(turn.lookAt(pos,p,up))
 }
 function manoeuvre(dt){
  centre.set(850,170,1260).addScaledVector(course,time)
  if(convoy.hp>0)pilot(convoy,centre,course,dt)
  for(let i=0;i<foes.length;i++){
   const c=foes[i]
   if(c.hp<=0)continue
   const a=time*(.286+.019*i)+i*2.36+.74
   const x=310*Math.cos(a),y=84*Math.sin(1.41*a+i),z=344*Math.sin(a)
   p.set(x,y,z).add(centre)
   dir.set(-310*Math.sin(a),118*Math.cos(1.41*a+i),344*Math.cos(a))
   pilot(c,p,dir,dt,.41*Math.cos(a))
  }
  for(let i=0;i<2;i++){
   const a=time*.394+i*pi
   p.set(216*Math.sin(a),-52+79*Math.sin(a*2),260*Math.cos(a)).add(centre)
   dir.set(216*Math.cos(a),158*Math.cos(a*2),-260*Math.sin(a))
   pilot(wing[i],p,dir,dt,-.33)
  }
 }
 function lead(from,velocity,target,muzzleSpeed=speed){
  r.subVectors(target.point,from);v.subVectors(target.velocity,velocity)
  return r.addScaledVector(v,intercept(r,v,muzzleSpeed)).normalize()
 }
 function closest(pos){
  let best,range=Infinity
  for(const c of foes)if(c.active&&pos.distanceToSquared(c.point)<range){best=c;range=pos.distanceToSquared(c.point)}
  return best
 }
 function damage(t,source){
  if(outcome)return
  if(typeof t==='string'){
   if(t==='ships'||t==='station')hits[t]++
   return
  }
  if(source==='player')hits.enemy++
  if(t===player){
   if(settings.damage.checked){player.hp=Math.max(0,player.hp-[3,7,11][level]);flash=1}
  }else if(t===objective){
   objective.hp=Math.max(0,objective.hp-[1.1,1.65,2.4][level])
  }else{
   t.hp-=source==='player'?1:invading?(source==='fleet'?.78:source==='grid'?.55:.36):player.active?.17:.43
   if(t.hp<=0&&source==='player')kills++
  }
  if(t.hp<=0&&t!==player){
   if(t!==raid.station)stow(t)
   fx.blast(t.point,49,+settings.effectsWar.value,true)
  }
  if(player.hp<=0)outcome='FIGHTER DISABLED'
  else if(objective.hp<=0)outcome=invading?'DEFENCE BREACHED':'TRANSPORT LOST'
  else if(!foes.some(c=>c.hp>0))outcome=invading?'STATION SECURE':'CONVOY SECURE'
 }
 function update(dt,pos,velocity,att,trigger,camera){
  if(!playing)return
  player.point.copy(pos);player.velocity.copy(velocity)
  flash=Math.max(0,flash-dt*3)
  if(!outcome){
   time+=dt
   if(invading){
    raid.move(time,dt)
    raid.engage(time,closest,lead,fx)
   }else manoeuvre(dt)
   if(time>65)outcome=invading?'RAID REPELLED':'ESCORT COMPLETE'
   for(let i=0;i<foes.length;i++){
    const c=foes[i]
    if(!c.active||c.next>time)continue
    const t=player.active&&(!invading||pos.distanceTo(c.point)<1250)&&(i%2===0||pos.distanceTo(c.point)<115)?player:objective
    const rate=invading?1210:speed
    dir.copy(lead(c.point,c.velocity,t,rate))
    dir.addScaledVector(offset.randomDirection(),.012+Math.random()*.041).normalize()
    fx.fire(c.point,dir,c.velocity,t,'red',rate)
    if(+settings.effectsWar.value>0)fx.blast(c.point,3,0)
    c.next=time+[2.36,1.82,1.27][level]*(.8+.48*Math.random())
   }
   for(let i=0;i<2;i++){
    const c=wing[i],t=closest(c.point)
    if(c.next>time||!t||invading&&t.point.distanceToSquared(c.point)>1400**2)continue
    dir.copy(lead(c.point,c.velocity,t)).addScaledVector(offset.randomDirection(),.018).normalize()
    fx.fire(c.point,dir,c.velocity,t,'ally')
    if(+settings.effectsWar.value>0)fx.blast(c.point,3,0)
    c.next=time+(player.active?1.1:.74)+Math.random()*.4
   }
   cool-=dt
   if(player.active&&player.hp>0&&trigger&&cool<=0){
    axis.set(0,0,-1).applyQuaternion(att)
    let aim=null,score=.9903
    if(settings.assist.checked)for(const t of foes){
     if(!t.active)continue
     const d=offset.subVectors(t.point,pos).normalize().dot(axis)
     if(d>score){aim=t;score=d}
    }
    dir.copy(aim?lead(pos,velocity,aim):axis)
    for(const s of [-1,1]){
     p.set(s*3.1,-.8,-6.8).applyQuaternion(att).add(pos)
     fx.fire(p,dir,velocity,null,'player')
    }
    cool=.152
   }
  }else{
   ending+=dt
   if(invading)raid.withdraw(dt,ending)
  }
  fx.update(dt,foes,damage,camera,+settings.effectsWar.value)
  if(invading&&outcome&&ending===0)raid.stop()
 }
 function shot(camera){
  if(invading)return raid.shot(camera,time,!!outcome)
  const focus=foes.find(c=>c.active)??wing[0]
  const i=outcome?4:Math.floor(time/6)%4
  const t=time%6
  if(i===0){
   camera.position.copy(centre).add(p.set(115-19*t,52-5*t,163-12*t))
   camera.lookAt(centre)
  }else if(i===1){
   camera.position.copy(focus.point).add(p.set(31+4*t,10,-61).applyQuaternion(focus.att))
   camera.lookAt(focus.point)
  }else if(i===2){
   camera.position.copy(centre).add(p.set(-381+t*79,-93,418))
   camera.lookAt(centre)
  }else if(i===3){
   camera.position.copy(wing[0].point).add(p.set(-15,6,43).applyQuaternion(wing[0].att))
   camera.lookAt(wing[0].point)
  }else{
   camera.position.copy(centre).add(p.set(126+ending*4,39,211))
   camera.lookAt(centre)
  }
  camera.fov=i===2?57:38
  const cut=lastShot!==i;lastShot=i
  return cut
 }
 function paint(c,w,h,project,watch){
  if(!playing)return
  c.save()
  const scale=Math.min(w/1280,h/720)
  if(flash>0&&+settings.effectsWar.value>0){
   const red=c.createRadialGradient(w/2,h/2,h*.31,w/2,h/2,h*.7)
   red.addColorStop(0,'transparent');red.addColorStop(1,'rgba(255,36,8,'+.33*flash+')')
   c.fillStyle=red;c.fillRect(0,0,w,h)
  }
  if(!watch){
   for(const t of [objective,...foes]){
    if(!t.active)continue
    const [x,y,edge]=project(t.point)
    c.strokeStyle=t.hostile?'#ff825f':'#68ffdc'
    c.lineWidth=1.5*scale
    c.beginPath()
    const s=(edge?4:11)*scale
    if(edge){
     const a=Math.atan2(y-h/2,x-w/2)
     c.moveTo(x-14*scale*Math.cos(a+.48),y-14*scale*Math.sin(a+.48))
     c.lineTo(x,y);c.lineTo(x-14*scale*Math.cos(a-.48),y-14*scale*Math.sin(a-.48))
    }else{
     c.moveTo(x-s,y-s);c.lineTo(x,y-s*1.47);c.lineTo(x+s,y-s)
    }
    c.stroke()
    if(t.hostile&&!edge){
     dir.copy(lead(player.point,player.velocity,t))
     const mark=project(p.copy(player.point).addScaledVector(dir,t.point.distanceTo(player.point)),false)
     if(mark){c.beginPath();c.arc(mark[0],mark[1],5*scale,0,tau);c.stroke()}
    }
   }
   c.strokeStyle=cool>.08?'#ffe599':'#c5f7ff'
   c.beginPath();c.arc(w/2,h/2,7*scale,0,tau);c.stroke()
  }
  c.translate(w/2,watch?h*.865:h*.074);c.scale(scale,scale)
  c.fillStyle='#020911dc';c.fillRect(-264,-24,528,player.active?75:54)
  c.textAlign='center';c.fillStyle=outcome?'#ffca85':'#aaf6ff';c.font='bold 15px Consolas, monospace'
  const alive=foes.filter(t=>t.hp>0).length
  const state=invading&&time<emergence?'JUMP POINT OPENING':alive+' RAIDERS'
  const status=watch?(invading?'DEFENCE':'ESCORT'):('HULL  '+player.hp+'%')
  c.fillText(outcome||(objective.label+'  '+Math.ceil(objective.hp)+'%    /    '+state+'    /    '+status),0,-3)
  c.font='13px Consolas, monospace';c.fillStyle='#ffce92'
  c.fillText(outcome?'Kills  '+kills+'    R  Reset    F2  Fly again':watch?'J  Take control    F2  Flight menu':'Z / Mouse 1  Fire    Y  Target nearest    Kills  '+kills,0,18)
  if(player.active){
   c.fillStyle=hits.ships||hits.station?'#ff9880':'#b1c5d6'
   c.fillText('ENEMY HITS  '+hits.enemy+'    /    FRIENDLY SHIPS  '+hits.ships+'    /    STATION  '+hits.station,0,39)
  }
  c.restore()
 }
 return {start,join,stop,shot,paint,update,tracks,closest,arena,hits,
  get kind(){return invading?'raid':'escort'},get raiding(){return invading&&!outcome},get active(){return playing},get flying(){return player.active},get result(){return outcome},get time(){return time},get kills(){return kills}}
}
