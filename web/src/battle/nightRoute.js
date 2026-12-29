// One metric frame for the eclipse, the run to the gate and the salvos.
// All poses are pure functions of episode time, including on a reverse seek.
import {T,V} from '../render/model.js'
import {gateCentre,planetDirection as planetBearing,planetRadius,planetCentre} from '../world/orbit.js'
export {gateCentre,planetBearing,planetRadius,planetCentre}
export const throatDepth=460
// The physical transit clock still ends 460 m past the relay. Project
// each passing section into a deeper funnel as it approaches that plane.
// At the mouth both position and velocity match their free-flight values.
export const taper=944,depthGain=910,wellDepth=throatDepth+depthGain
export const tunnelScale=remaining=>T.MathUtils.smoothstep(remaining,0,taper)
export function projectDeparture(p){
 const remaining=gateCentre.z+throatDepth-p.z
 const f=tunnelScale(remaining)
 if(f<1){
  p.x=gateCentre.x+(p.x-gateCentre.x)*f
  p.y=gateCentre.y+(p.y-gateCentre.y)*f
  p.z+=(remaining+depthGain)*(1-f)
 }
 return f
}
import {travel,inbound} from './nightJump.js'

const up=V(0,1,0),axial=V(0,0,1),ease=T.MathUtils.smoothstep
const across=planetBearing.clone().cross(up).normalize()

// Positive clearance means a finite sightline clears the solid globe.
// Clamp at both endpoints so a ship in front of the planet remains visible.
export function limbClearance(eye,target){
 const segment=target.clone().sub(eye)
 const centre=planetCentre.clone().sub(eye)
 const f=T.MathUtils.clamp(centre.dot(segment)/(segment.lengthSq()||1),0,1)
 return centre.addScaledVector(segment,-f).length()-planetRadius
}

const mix=(a,b,u)=>a+(b-a)*u
// Nonuniform key times, with velocities shared by adjoining intervals.
export function path(keys,t){
 let j=1
 while(j<keys.length-1&&keys[j][0]<t)j++
 const a=keys[Math.max(0,j-2)],b=keys[j-1],c=keys[j],d=keys[Math.min(keys.length-1,j+1)]
 const span=c[0]-b[0],u=T.MathUtils.clamp((t-b[0])/span,0,1),v=1-u
 const curve=i=>mix(b[i],c[i],u*u*(3-2*u))+span*u*v*(v*(c[i]-a[i])/(c[0]-a[0])-u*(d[i]-b[i])/(d[0]-b[0]))
 return V(curve(1),curve(2),curve(3))
}
// Preserve the incoming Primus track, including the initial flyby.
const centauri=[
 ...[[20.58,-367.5],[21.56,512],[22.48,1360],[23.47,2252],[25.4,3470],[28,4370]].map(([t,d])=>[t,...inbound(d).toArray()]),
 [42,-28200,1365,14050],[80,-26890,1280,13220],[150,-25110,1220,12360],
 [180,-24480,1222,12014],[195,-24180,1244,11810],[218,-23770,1290,11635],
 [240,-23400,1320,11885],[262,-23090,1360,11985],[281,-22860,1390,12040]]

export const primusAt=t=>path(centauri,t)
// Distances are in metres. The reference fixes the 03:17 sightline and
// the disappearance of the tail into the relay. Measure the run between
// those events once, then integrate a single speed along the whole path.
export const ignition=141.66,clearGate=255.18
const reference=197,spinUp=9,straightIn=1725
const wide=V(5680,-2290,10750)
const transverse=gateCentre.clone().sub(wide).setZ(0).normalize()
const tangent=transverse.clone().addScaledVector(axial,.126).normalize()
const point=(depth,offset)=>planetBearing.clone().multiplyScalar(depth).addScaledVector(across,offset)
const hide=point(4590000,1318000),rim=point(3590000,1540000)
const entry=gateCentre.clone().addScaledVector(axial,-straightIn)
function rail(a,b,c,d){
 const curve=new T.CubicBezierCurve3(a,b,c,d)
 curve.arcLengthDivisions=4096
 curve.getLengths()
 return curve
}
const transit=rail(hide,rim,wide.clone().addScaledVector(tangent,-1320000),wide)
const bend=rail(wide,wide.clone().addScaledVector(tangent,8060),entry.clone().setZ(entry.z-7610),entry)
const approachLength=bend.getLength(),transitLength=transit.getLength()
export const cruiseSpeed=(approachLength+straightIn+throatDepth+572)/(clearGate-reference)
export const gatePass=reference+(approachLength+straightIn)/cruiseSpeed

// Elapsed voyage time is longer than the edit. Only compress the distant
// crossing during the cutaways to the Primus and station weapons. Both
// ends of that interval play at normal speed. No cuts in position or heading.
export const crossing=[152.735,169.961]
const skipped=transitLength/cruiseSpeed-(reference-ignition-spinUp/2)
export function flightSeconds(t){
 return Math.max(0,t-ignition)+skipped*T.MathUtils.smootherstep(t,...crossing)
}
function travelDistance(t){
 const a=flightSeconds(t)
 if(a>=spinUp)return cruiseSpeed*(a-spinUp/2)
 // Integral of smoothstep. Thrust begins and ends at zero acceleration.
 const u=a/spinUp
 return cruiseSpeed*spinUp*u*u*u*(1-u/2)
}
function sample(s,direction){
 if(s>=transitLength+approachLength)
  return direction?axial.clone():entry.clone().addScaledVector(axial,s-transitLength-approachLength)
 const far=s<transitLength,curve=far?transit:bend
 const u=far?s/transitLength:(s-transitLength)/approachLength
 return direction?curve.getTangentAt(u):curve.getPointAt(u)
}
export const narnAt=t=>sample(travelDistance(t),false)
export function narnVelocity(t){
 return sample(travelDistance(t),true).multiplyScalar(cruiseSpeed*ease(t,ignition,ignition+spinUp))
}
export function narnAttitude(t){
 const dir=sample(travelDistance(t),true)
 // Carry the ship's axes through the turn without fighter-style banking.
 return new T.Quaternion().setFromUnitVectors(axial,dir)
}
// Route the outgoing fighters round the same clear side of Epsilon III.
// The transfer is compressed while the camera is back at the station.
export function rendezvous(u){
 return transit.getPointAt(1-u)
}
function orientation(direction,roll){
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(direction,V(),up))
 return q.multiply(new T.Quaternion().setFromAxisAngle(axial,roll))
}
export function primusAttitude(t){
 const p=primusAt(t)
 const base=V(-80,420,-150).sub(p).normalize()
 // Split the batteries only when the cruiser clears the limb. The bow
 // stays between both firing lines until the grid becomes the priority.
 const target=narnAt(t+2.2)
 const lock=ease(limbClearance(p,target),0,28000)*ease(t,149,169)*(1-ease(t,208,219))
 const facing=travel.clone().lerp(base.lerp(target.sub(p).normalize(),.51*lock).normalize(),ease(t,28,141))
 const q=orientation(facing,.05*Math.sin(t*.15)+.35*ease(t,239.3,247)+.46*ease(t,255,267))
 // Loss of control imparts a slow roll and pitch. The change of face at
 // 31R is a camera cut, independent of this angular momentum.
 if(t>263.5)q.multiply(new T.Quaternion().setFromAxisAngle(V(.21,-.12,-1).normalize(),.078*(t-263.5)))
 return q
}
