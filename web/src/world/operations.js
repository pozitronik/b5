import {allianceShip} from '../station/prints.js'
import {T,V} from '../render/model.js'
import {parkedAurora} from '../flight/aurora.js'
import {gateCentre} from './orbit.js'
import {vortex,emergence} from './arrival.js'
import {throat} from './omega.js'
import {portTraffic} from './portTraffic.js'
import {contact,vessel,pilot,stow,touchesShip} from './vessels.js'

const ease=T.MathUtils.smoothstep
// Tint the freighter at the dark end of the well and clip outbound
// traffic as it leaves. Keep the other ferries' materials intact.
function transitSurface(ship){
 const tint={value:new T.Color()},plane={value:gateCentre.z+throat}
 ship.traverse(part=>{
  if(!part.isMesh)return
  const m=part.material=part.material.clone()
  m.customProgramCacheKey=()=>'gate-transit'
  m.onBeforeCompile=shader=>{
   shader.uniforms.transitPlane=plane
   shader.uniforms.transitTint=tint
   shader.vertexShader='varying float toGate; uniform float transitPlane;\n'+shader.vertexShader.replace(
    '#include <project_vertex>',
    '#include <project_vertex>\n toGate=transitPlane-(modelMatrix*vec4(transformed,1.)).z;')
   shader.fragmentShader='varying float toGate; uniform vec3 transitTint;\n'+shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(toGate<0.)discard;').replace(
    '#include <opaque_fragment>','outgoingLight+=transitTint*(4.*exp(-toGate*.72)+.42*exp(-toGate*.018));\n #include <opaque_fragment>')
  }
 })
 return tint.value
}

export function operations(space,settings){
 const tracks=[]
 function make(kind,id,name,r){
  const ship=(kind==='whiteStar'||kind==='sharlin')?allianceShip(space,kind):kind==='fighter'?parkedAurora(space,tracks.length):vessel(space,kind)
  const c=contact(ship,id,name,r)
  tracks.push(c);return c
 }
 const ferries=[0,1,2].map(i=>make('ferry','civil'+i,['MERIDIAN','ORPHEUS','MARLOWE'][i],15))
 const patrol=[0,1,2].map(i=>make('fighter','alpha'+i,'ALPHA '+(i+1),9))
 const white=make('whiteStar','ranger','WHITE STAR',82),cruiser=make('sharlin','minbari','SHARLIN',640)
 const jumper=make('liner','freight','VEYRA',14),jump=vortex(space,settings.gateFlashes)
 const escort=[-1,1].map((s,i)=>make('fighter','escort'+i,'BRAVO '+(i+1),9))
 const port=portTraffic(ferries,settings)
 const rim=transitSurface(jumper.object)
 const next=V(),delta=V(),up=V(),along=V(0,0,1)
 let angle=0
 let clock=0,jumpTime=-17,energy=0
 let outbound=false,requested=false
 function reset(){
  outbound=requested=false
  jumpTime=-17;energy=jump(0);stow(jumper)
  port.reset()
 }
 function transit(leaving){
  // Cue one freighter pass from the Jumpgate camera. The destroyer
  // keeps priority and never depends on this traffic schedule.
  requested=true;outbound=leaving;jumpTime=0
  energy=jump(0);stow(jumper)
 }
 function pass(dt,conflict){
  const mode=settings.gateEvents.value
  if(conflict||mode==='off'&&!requested){
   requested=false;energy=jump(0);jumpTime=-20;stow(jumper);return
  }
  jumpTime+=dt
  if(jumpTime>(outbound?8:38)){
   requested=false
   outbound=!outbound
   jumpTime=-(mode==='busy'?8:40)-Math.random()*(mode==='busy'?16:120)-(outbound?28:0)
  }
  // Reverse the entire flight path, including the curve into the lane.
  // An outbound ship is already approaching as the generators ignite.
  const crossing=outbound?5.65:emergence,dir=outbound?-1:1
  energy=jump(jumpTime,outbound,crossing+(outbound?.45:1.55))
  const f=(jumpTime-crossing)*dir
  if((outbound?f<-.02:f<=0)||f>=33.45){stow(jumper);return}
  // Accelerate down the last kilometre. The approach and its tangent are
  // continuous at the start of the dive, including when played in reverse.
  const dive=Math.max(0,1-f/2.2)
  const depth=throat*dive*dive-f*240
  next.copy(gateCentre).add(delta.set(f*f*5,-f*22,depth))
  rim.setHex(outbound?0xffae37:0x47bbff)
  // The short freighter can sample the same scale as projectExit once
  // at its centre. Its path already gives us the projected depth.
  jumper.transitScale=outbound?1:1-(Math.max(0,depth)/throat)**2
  jumper.object.scale.setScalar(jumper.transitScale*(1-ease(f,29,33.45)))
  pilot(jumper,next,delta.set(f*10,-22,-240-2*throat*dive/2.2).multiplyScalar(dir),dt)
 }
 function update(dt,pos,guide,conflict,wingRecovery,phase=0,alert=0,sealing=false,raid=false){
  clock+=dt
  angle=phase
  const t=clock
  port.step(dt,pos,guide,wingRecovery,phase,alert,sealing,raid)
  for(let i=0;i<3;i++){
   const c=patrol[i]
   if(!settings.ambientPatrol.checked){stow(c);continue}
   const a=t*.045-i*.026
   pilot(c,next.set((1460+i*34)*Math.cos(a),880+227*Math.sin(2*a)+19*i,-3230+5020*Math.sin(a)),delta.set(-1460*Math.sin(a),454*Math.cos(2*a),5020*Math.cos(a)),dt,.29*Math.sin(a))
  }
  if(available('fleet')){
   const a=t*.013
   pilot(white,next.set(-1880+900*Math.sin(a),-1910+190*Math.sin(a),-460+2950*Math.cos(a)),delta.set(900*Math.cos(a),190*Math.cos(a),-2950*Math.sin(a)),dt,-.16)
  }else stow(white)
  if(available('sharlin')){
   const a=t*.0034
   pilot(cruiser,next.set(-4640+1030*Math.cos(a),3240+420*Math.sin(a),-2800+3430*Math.sin(a)),delta.set(-1030*Math.sin(a),420*Math.cos(a),3430*Math.cos(a)),dt,.025)
  }else stow(cruiser)
  // Bravo alternates between a wide patrol and close escort. Remain
  // in the visitor's frame even while the visitor is turning.
  const lead=white.active?white:cruiser
  const a=t%184,wide=ease(a,46,102)-ease(a,110,180)
  for(const [i,c] of escort.entries()){
   if(!lead.active||!settings.ambientPatrol.checked){stow(c);continue}
   const span=lead===white?118:820
   next.set((i?1:-1)*(span+wide*550),span*.18+wide*260,span*.6+wide*480)
   next.applyQuaternion(lead.att).add(lead.point)
   if(c.active&&dt>0)delta.subVectors(next,c.point)
   else delta.set(0,0,-1).applyQuaternion(lead.att)
   if(delta.lengthSq()===0)delta.set(0,0,-1).applyQuaternion(c.att)
   pilot(c,next,delta,dt)
  }
  pass(dt,conflict)
 }
 function blocked(p,clearance=4){
  for(const ship of tracks)if(touchesShip(ship,p,clearance))return true
  return false
 }
 function available(id){
  if(id==='traffic')return +settings.liners.value>0
  const v=settings.visitors.value
  return v==='both'||v===(id==='fleet'?'white':'sharlin')
 }
 function watch(id,eye,look,follow){
  const ship=id==='fleet'?white:id==='sharlin'?cruiser:(port.focus()??jumper)
  if(ship.active&&follow?.ship===ship){
   eye.copy(follow.eye).applyQuaternion(ship.att).add(ship.point)
   look.copy(ship.att).multiply(follow.look)
   return ship
  }
  const centre=ship.active?ship.point:V(0,0,120)
  const r=ship.active?ship.radius:78
  if(ship===white)delta.set(-1.68,1.14,-1.34)
  else if(ship===cruiser)delta.set(2.61,.57,-2.11)
  else delta.set(2.45,.75,-2.22)
  eye.copy(centre).addScaledVector(delta.applyQuaternion(ship.att),r)
  up.set(0,1,0)
  if(id==='traffic'&&ship.packs&&centre.z<180){
   if(centre.z>-65)eye.set(20,12,226)
   else{
    eye.set(28,16,37).applyAxisAngle(along,angle).add(centre)
    up.applyAxisAngle(along,angle)
   }
  }
  look.setFromRotationMatrix(new T.Matrix4().lookAt(eye,centre,up))
  return ship.active?ship:null
 }
 return {tracks,defenders:[white,cruiser,...patrol,...escort],port,update,reset,blocked,watch,available,transit,get energy(){return energy},
  get wait(){return port.wait},get cleared(){return port.cleared},get clock(){return clock}}
}
