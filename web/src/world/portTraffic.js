import {T,V,pi,tau} from '../render/model.js'
import {pilot,stow} from './vessels.js'
import {transferDepth} from '../station/profile.js'

const ease=T.MathUtils.smoothstep,axis=V(0,0,1),turn=V(0,1,0)
const into=V(0,0,-1),out=V(0,0,1)
const alignment=250,berth=-transferDepth,run=24,bend=26
const speed=(alignment-berth)*2/run
const arc=(...points)=>new T.CubicBezierCurve3(...points)
const wrap=a=>a-tau*Math.round(a/tau)

// One berth, two one-way lanes and one shared throat. A clearance belongs
// to the ship, not the clock. Don't strand a committed ship across a door.
export function portTraffic(ships,settings){
 const queue=[],next=V(),direction=V(),yaw=new T.Quaternion(),course=new T.Quaternion()
 let owner=null,selected=null,busy=false,wait=false,cleared=false,reason=''
 for(const [i,c] of ships.entries()){
  c.packs=c.object.children.filter(o=>o.userData.unload)
  c.trays=c.object.children.filter(o=>o.userData.transfer)
  const fix=V(730+300*i,145+193*i,980+370*i),exit=V(-960,380,1570)
  const high=V(80,1350+320*i,4400+620*i)
  c.inbound=arc(fix,fix.clone().add(V(-450,-75,-300)),V(0,0,alignment+speed*bend/3),V(0,0,alignment))
  c.outbound=arc(V(0,0,alignment),V(0,0,alignment+speed*bend/3),V(-530,180,930),exit)
  c.climb=arc(exit,V(-1820,780,2850),high.clone().add(V(-1250,0,0)),high)
  c.returning=arc(high,high.clone().add(V(1250,0,0)),fix.clone().add(V(900,150,600)),fix)
 }
 function stage(c,state,time=0){c.stage=state;c.time=time}
 function remove(c){
  c.diversion=null
  if(c===owner)owner=null
  if(c===selected)selected=null
  if(queue.includes(c))queue.splice(queue.indexOf(c),1)
  stage(c,'');stow(c)
 }
 function reset(){
  for(const c of ships)remove(c)
  busy=wait=cleared=false;reason=''
 }
 reset()
 function start(c,name){
  c.offset=null;c.rate=1
  stage(c,name)
 }
 function sample(c,path,u,dt,roll=0){
  path.getPoint(u,next);path.getTangent(u,direction)
  pilot(c,next,direction,dt,roll)
 }
 function move(c,dt,phase,reserved,alert){
  // Brake short of the centreline if recalled. Past this point the
  // approach is committed and the doors must wait for the ship.
  if(c.stage==='Cleared'&&alert&&c.time<15)c.stage='Standby'
  if(c.stage==='Standby'&&!reserved)c.stage='Cleared'
  const paused=c.stage==='Standby'
  c.rate=T.MathUtils.clamp(c.rate+(paused?-dt:dt)/3,0,1)
  let t=c.time+=dt*c.rate
  function advance(name,duration){
   if(t<duration)return false
   stage(c,name,t-=duration);return true
  }
  if(c.stage==='Requesting'||c.stage==='Holding'){
   if(c.stage==='Requesting'&&t>=2){stage(c,'Holding');queue.push(c)}
   sample(c,c.inbound,0,dt)
  }else if((c.stage==='Cleared'||paused)&&!advance('Inbound',bend)){
   const u=t/bend
   if(t>=17)c.offset??=wrap(phase)-phase
   sample(c,c.inbound,u*u*(2-u),dt,(phase+c.offset)*ease(t,17,bend))
  }else if(c.stage==='Inbound'&&!advance('Unloading',run)){
   next.set(0,0,berth+(alignment-berth)*(1-t/run)**2)
   pilot(c,next,into,dt,phase)
  }else if(c.stage==='Unloading'||c.stage==='Berthed'){
   pilot(c,next.set(0,0,berth),into,dt,phase)
   c.att.multiply(yaw.setFromAxisAngle(turn,pi*ease(t,11,20)))
   if(t>=30){
    c.stage='Berthed'
    if(!reserved)start(c,'Departing')
   }
  }else if(c.stage==='Departing'&&!advance('Outbound',run)){
   next.set(0,0,berth+(alignment-berth)*(t/run)**2)
   pilot(c,next,out,dt,-phase)
  }else if(c.stage==='Outbound'&&!advance('Climbing',bend)){
   if(c===owner&&t>10)owner=null
   c.offset??=wrap(phase)-phase
   sample(c,c.outbound,t/bend,dt,-(phase+c.offset)*(1-ease(t,0,17)))
  }else if(c.stage==='Climbing'&&!advance('Returning',52)){
   sample(c,c.climb,t/52,dt)
  }else if(c.stage==='Returning'){
   const u=Math.min(1,t/55)
   sample(c,c.returning,u+u*u*(1-u),dt)
   if(u===1)stage(c,'Requesting')
  }
  // Unload in opposed pairs, turn on empty racks, then collect the
  // outbound load from the opposite transfer gallery.
  const reach=c.stage==='Unloading'?ease(t,0,2)-ease(t,9,11)+ease(t,20,22)-ease(t,28,30):0
  for(const tray of c.trays){
   tray.visible=reach>0
   tray.position.x=tray.userData.transfer*(31-24.9*reach)
  }
  for(const pack of c.packs){
   const {slot,unload}=pack.userData
   const f=c.stage==='Unloading'?ease(t,2+slot,6+slot)-ease(t,22+slot,25+slot):0
   pack.visible=f<1
   pack.position.x=unload*52*f
  }
 }
 // An uncommitted ferry peels away into the clear (+X, +Z) lane.
 // Freeze its place in the schedule, then rejoin the same point and
 // attitude. Ships inside the collar continue under the port interlock.
 function divert(c,dt,raid){
  if(raid&&!c.diversion&&c.active&&(
   ['Requesting','Holding','Standby','Returning'].includes(c.stage)||
   c.stage==='Cleared'&&c.time<15)){
   if(c.stage==='Cleared')c.stage='Standby'
   c.diversion={start:c.point.clone(),att:c.att.clone(),time:0,
    route:V(2200,450+ships.indexOf(c)*350,3600)}
  }
  const d=c.diversion
  if(!d)return false
  d.time=T.MathUtils.clamp(d.time+(raid?dt:-dt),0,42)
  const bank=ease(d.time,0,2.6)
  next.copy(d.start).addScaledVector(d.route,ease(d.time,0,42))
  direction.copy(d.route).multiplyScalar(raid?1:-1)
  yaw.copy(c.att)
  pilot(c,next,direction,dt)
  course.copy(c.att).slerp(d.att,1-bank)
  c.att.copy(yaw).rotateTowards(course,dt*1.6)
  if(!d.time)c.diversion=null
  return true
 }
 function step(dt,pos,guide,recovery,phase,alert,sealing,raid=false){
  const final=pos.z<570&&pos.z>0&&Math.hypot(pos.x,pos.y)<110
  const request=settings.portControl.checked&&(guide||final)
  const closed=alert===2||sealing
  const reserved=request||final||recovery||alert>0||sealing||raid
  const level=+settings.liners.value
  ships.forEach((c,i)=>{
   if(!level||i>level){if(c.stage)remove(c);return}
   if(!c.stage){start(c,'Requesting');c.time=-i*3}
   if(!divert(c,dt,raid))move(c,dt,phase,reserved,alert)
  })
  if(!reserved&&!owner&&queue.length&&!queue[0].diversion){
   owner=queue.shift();start(owner,'Cleared')
  }
  busy=!!owner&&['Cleared','Inbound','Departing','Outbound'].includes(owner.stage)
  wait=closed||request&&(busy||recovery)
  cleared=request&&!wait
  reason=raid?'Civilian withdrawal':closed?'Port closed':alert?'Civilian hold':recovery?'Recovery':request?'Priority approach':''
 }
 function cycle(){
  const choices=[null,...ships.filter(c=>c.active)]
  selected=choices[(choices.indexOf(selected)+1)%choices.length]
 }
 function focus(){return selected??ships.find(c=>c.diversion)??owner??queue[0]??ships.find(c=>c.active)}
 function caption(){
  const ship=focus()
  if(!ship)return 'Traffic suspended   /   V  Resume'
  const q=queue.map(c=>c.label).join('  ›  ')
  const action=ship.diversion?(reason==='Civilian withdrawal'?'Withdrawing':'Returning to lane'):ship.stage==='Unloading'&&ship.time>9?(ship.time<20?'Turning':'Loading'):ship.stage
  return ship.label+'   /   '+action+(reason?'   ·   '+reason:'')+(q?'   /   Queue   '+q:'')+
   '\nB  Cycle ships   ·   '+(selected?'Tracking '+selected.label:'Auto track')+'   /   H  Hide   ·   V  Resume'
 }
 return {step,reset,focus,cycle,caption,get busy(){return busy},get wait(){return wait},get cleared(){return cleared}}
}
