// The 2259 cut and the flyable launch share the gallery and its moving gear.
import {T,V,pi} from '../render/model.js'
import {omega,releaseY,clearTime} from '../station/cobra.js'
const smooth=T.MathUtils.smoothstep,Z=V(0,0,1),X=V(1,0,0),fps=24000/1001
export const phase=t=>3.678-pi/4+(t-79.6)*omega

export function launchLine(bay){
 const origin=bay.root.getWorldPosition(V())
 const radius=Math.hypot(origin.x,origin.y)-releaseY
 const manifest=bay.cells.map(({i,z})=>{
  const at=[1797,1843,1890,1896,1902,1908,1914][i]/fps
  const angle=phase(at)+pi/4
  const radial=V(0,1,0).applyAxisAngle(Z,angle)
  const pos=radial.clone().multiplyScalar(radius)
  pos.z=origin.z-z
  const vel=V(-omega*pos.y,omega*pos.x,0)
  const rot=new T.Quaternion().setFromAxisAngle(Z,angle).multiply(new T.Quaternion().setFromAxisAngle(X,pi/2))
  return {at,pos,vel,rot,ignition:Math.max(at+clearTime,(1911+Math.min(i,2)*11)/fps)}
 })
 function stage(t){
  const open=smooth(t,73.82,74.34)*(1-smooth(t,82.42,84.08))
  bay.doors.open=open;bay.doors.departing=t>73.82&&t<84.25
  for(const {bank,s} of bay.banks)bank.position.x=s*open*10.45
  bay.indicator.material.color.setHex(open>0?0xff8b36:0xcf230e)
  for(const {i,clamp,fighter,jets} of bay.cells){
   const age=t-manifest[i].at
   clamp.hold(fighter,age)
   fighter.visible=age<0;jets.visible=false
  }
 }
 function lamps(t,fx){
  if(t<69||t>85.7)return
  if(t>=77.16)fx.light(V(230,-638,-572),0xe2e5ff,883,.61*smooth(t,77.16,78.41)*(1-smooth(t,83.5,85.7)))
  for(const {i,z,clamp:{trolley}} of bay.cells){
   const g=.92+.08*Math.sin(t*8+i)
   const bulb=trolley.localToWorld(V(0,13.38,-1.48))
   fx.glow(bulb,3.28,0xff250c,g*1.81)
   fx.glow(bulb,1.21,0xffe7cd,2.2)
   for(const s of [-1,1])fx.glow(trolley.localToWorld(V(2.62*s,15.79,-1.41)),2.74,0xb399ff,1.71)
   if(t>manifest[i].at-2.17&&t<manifest[i].at+1.03)
    fx.light(bay.root.localToWorld(V(-6.7,10,z-4.1)),0xff9147,14,.18)
  }
 }
 return {manifest,stage,lamps}
}

// Free drift is a straight line in the inertial frame. The release has
// no radial impulse. Continue the rotation until the tails are outside.
export function coast(launch,t){
 return launch.pos.clone().addScaledVector(launch.vel,t-launch.at)
}
export function coastAttitude(launch,t){
 const age=Math.min(t,launch.ignition)-launch.at
 return new T.Quaternion().setFromAxisAngle(Z,omega*age).multiply(launch.rot)
}
