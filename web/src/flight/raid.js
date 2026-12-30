import {T,V,pi} from '../render/model.js'
import {vortex,emergence} from '../world/arrival.js'
import {throat} from '../world/omega.js'
import {pilot,stow} from '../world/vessels.js'

// A separate jump point off the port bow. All trajectories, including the
// camera and fire from station emplacements, are in dock metres.
const breach=V(-1710,350,1440),centre=V(-1280,260,-1560)
const ease=T.MathUtils.smoothstep
const separation=.46
export function incursion(arena,settings,{ops,grid,rotor,condition},foes,wing){
 const station={point:V(),velocity:V(),active:true,radius:39,label:'BABYLON 5'}
 const survivors=[...foes,...wing]
 const defenders=[...ops.defenders,...rotor.bay.contacts]
 const next=new Map(),point=V(),ahead=V(),dir=V(),aim=V(),tip=V(),target=V()
 let jump,round=0,lastCut=-1,tracking=null
 function start(){
  jump??=vortex(arena,settings.gateFlashes,false,breach,undefined,false)
  next.clear();round=0;lastCut=-1;tracking=null
  station.hp=100
  grid.sites[0].port.getWorldPosition(station.point)
  condition.respond(true)
 }
 function stop(){
  jump?.(0)
  condition.respond(false)
  grid.restAim()
  for(const c of foes)c.object.scale.setScalar(1)
 }
 function approach(age,i,out){
  // Compress apparent depth into the funnel, then fan out and curve
  // through successive attack passes without snapping onto an orbit.
  const angle=.29*(age-10)+i*2.4
  const z=throat*Math.max(0,1-age/2.3)**2-285*age
  out.copy(breach)
  out.z+=z
  out.x+=(i%2?1:-1)*42*age
  out.y+=(i%3-1)*34*age
  pointOnPass.set(390*Math.sin(angle),236*Math.cos(angle*1.45+i),565*Math.cos(angle)).add(centre)
  return out.lerp(pointOnPass,ease(age,5.4,12.4))
 }
 const pointOnPass=V()
 function move(time,dt){
  jump(time,false,emergence+separation*(foes.length-1)+2)
  for(const [i,c] of foes.entries()){
   const age=time-emergence-i*separation
   if(age<=0||c.hp<=0)continue
   approach(age,i,point);approach(age+.01,i,ahead)
   const depth=Math.max(0,point.z-breach.z)/throat
   c.object.scale.setScalar(1-depth*depth)
   pilot(c,point,ahead.sub(point),dt,.36*Math.sin(.29*age+i))
  }
  for(const [i,c] of wing.entries()){
   const a=time*.24+i*pi
   point.set(478*Math.sin(a),348*Math.sin(.7*a+i),684*Math.cos(a)).add(centre)
   dir.set(478*Math.cos(a),243.6*Math.cos(.7*a+i),-684*Math.sin(a))
   pilot(c,point,dir,dt,.31*Math.cos(a))
  }
 }
 function withdraw(dt,elapsed){
  // The result stays on the HUD. Surviving craft break off and fly
  // clear rather than freezing in the player's flight path.
  for(const c of survivors){
   if(!c.active)continue
   if(elapsed>14){stow(c);continue}
   dir.set(-218,c.hostile?102:-84,386)
   c.velocity.lerp(dir,1-Math.exp(-dt*1.2))
   point.copy(c.point).addScaledVector(c.velocity,dt)
   pilot(c,point,c.velocity,dt)
  }
 }
 function join(pos,look,time){
  if(time<emergence+3){pos.set(-1450,420,145);look.copy(breach)}
  else{
   const foe=foes.find(c=>c.active)
   look.copy(foe.point)
   pos.set(-105,58,293).applyQuaternion(foe.att).add(look)
  }
 }
 function engage(time,closest,lead,fx){
  if(time<emergence+3)return
  for(const [index,c] of defenders.entries()){
   if(!c.active||time<(next.get(c)??0))continue
   const heavy=c.radius>50
   const enemy=closest(c.point)
   if(!enemy)break
   const distance=enemy.point.distanceTo(c.point)
   // Keep the fire on the exposed flank. Distant patrols wait for
   // their pass instead of firing through the station.
   if(c.point.x> -540||distance>(heavy?8300:1900))continue
   const speed=heavy?3400:1200
   dir.copy(lead(c.point,c.velocity,enemy,speed))
   tip.copy(c.point).addScaledVector(dir,heavy?c.radius:7)
   fx.fire(tip,dir,c.velocity,enemy,heavy?'fleet':'ally',speed)
   next.set(c,time+(heavy?2.75:1.53)+index*.073)
  }
  for(const [i,site] of grid.sites.entries()){
   if(site.progress<1||time<(next.get(site)??0))continue
   site.port.getWorldPosition(point)
   const enemy=closest(point)
   if(!enemy||point.distanceToSquared(enemy.point)>2500**2)continue
   const speed=1850
   dir.copy(lead(point,station.velocity,enemy,speed))
   aim.copy(point).addScaledVector(dir,point.distanceTo(enemy.point))
   if(!grid.trainOn(site,aim,round,tip))continue
   fx.fire(tip,dir,station.velocity,enemy,'grid',speed)
   fx.blast(tip,14,0)
   next.set(site,time+1.9+(i%7)*.21)
   round++
  }
 }
 function shot(camera,time,over){
  // Establish the retreat with a ship actually diverted by port control,
  // then pick up the first raider, the station response and the escorts.
  const ferry=ops.tracks.find(c=>c.diversion)
  const capital=defenders.find(c=>c.active&&c.radius>50)
  const patrol=rotor.bay.contacts.find(c=>c.active)
  let cut=over?4:time<2.1&&ferry?5:time<8.5?0:time<15.5?1:2+Math.floor((time-15.5)/5.5)%2
  if(!over&&time>=20&&time<24&&capital)cut=6
  if(!over&&time>=26&&time<30&&patrol)cut=7
  let changed=cut!==lastCut
  if(cut===5||cut===6||cut===7){
   const ship=cut===5?ferry:cut===6?capital:patrol
   if(cut===5)dir.set(37-9*time,15,54)
   else if(cut===6)dir.set(-2.5,.76,1.7-(time-20)*.48).multiplyScalar(ship.radius).applyQuaternion(ship.att)
   else dir.set(14,9,41).applyQuaternion(ship.att)
   camera.position.copy(ship.point).add(dir)
   camera.lookAt(ship.point)
   camera.fov=cut===6?50:40
  }else if(cut===0){
   camera.position.set(-970-39*time,563-12*time,-640+63*time)
   camera.lookAt(breach)
   camera.fov=52-1.6*time
  }else if(cut===1||cut===3){
   if(changed||!tracking?.active){tracking=foes.find(c=>c.active)??wing[0];changed=true}
   dir.set(cut===1?-31:39,18,76).applyQuaternion(tracking.att)
   camera.position.copy(tracking.point).add(dir)
   camera.lookAt(target.set(0,0,-28).applyQuaternion(tracking.att).add(tracking.point))
   camera.fov=41
  }else{
   camera.position.set(-2260,530+165*Math.sin(time*.15),240+420*Math.cos(time*.11))
   camera.lookAt(target.lerpVectors(centre,station.point,.49))
   camera.fov=49
  }
  lastCut=cut
  return changed
 }
 return {station,start,stop,move,engage,join,shot,withdraw}
}
