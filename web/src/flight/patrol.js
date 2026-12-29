import {T,V,pi} from '../render/model.js'

// Time, position and velocity in the station's inertial frame. The two
// flights take opposite routes around the inhabited cylinder, clear of
// the radiator banks and of the destroyer's holding area.
const paths=[
 [[14,-1120,-418,-1490,-82,48,-48],[23,-1260,480,-2090,60,123,-61],
  [33,-14,1320,-2510,160,4,-4],[43,1270,540,-2220,60,-125,68],
  [52,1230,-600,-1130,-50,-89,153],[62,680,-650,340,-65,74,98],
  [69,143,-150,737,-65,66,-8]],
 [[14,-1050,-880,-1670,-28,-107,-87],[24,-240,-1630,-2490,167,-18,-57],
  [34,1310,-1000,-2610,85,143,38],[45,1620,590,-2020,-57,143,79],
  [55,958,1430,-1000,-72,18,147],[66,595,1150,351,-17,-76,94],
  [76,410,530,706,-42,-73,-3],[84,103,101,710,-50,-51,-20]]
]
const axis=V(0,0,1),up=V(0,1,0),origin=V(),frame=new T.Matrix4(),direction=V(),bank=new T.Quaternion()
const ease=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x)}
function knot(t,p,v){return {t,p,v}}
export const orbitPeriod=52
const radial=V()
export function sortie(cell,start,position,orientation,velocity){
 const group=cell.i<3?0:1,slot=cell.i%4
 const wing=slot===0?0:slot===1?-1:1
 const line=[knot(start,position.clone(),velocity.clone())]
 for(const [t,x,y,z,dx,dy,dz] of paths[group]){
  const v=V(dx,dy,dz),right=V().crossVectors(v,up).normalize()
  const p=V(x,y,z).addScaledVector(right,wing*39)
  const trailing=t>=paths[group].at(-1)[0]?slot*2.75:t>=paths[group].at(-2)[0]?slot*1.5:wing ? .38 : 0
  line.push(knot(t+trailing,p,v))
 }
 // Merge to single file outside the lip. Five seconds gives 55 m between
 // fighters at the station's 11 m/s final approach speed.
 const merge=group?90:75,delay=slot*5
 line.push(knot(merge+delay*.7,V(0,0,537),V(0,0,-59)),
  knot(merge+10+delay,V(0,0,117),V(0,0,-11)),
  knot(merge+22+delay,V(0,0,-15),V(0,0,-11)))
 const initial=orientation.clone(),end=line.at(-1).t
 return {group,slot,end,position:position.clone(),att:initial.clone(),velocity:velocity.clone(),
  sample(t,phase,omega,orbit=0){
   let i=1
   while(i<line.length-1&&t>line[i].t)i++
   const a=line[i-1],b=line[i],dt=b.t-a.t,u=T.MathUtils.clamp((t-a.t)/dt,0,1)
   const u2=u*u,h=u2*(3-2*u),dh=6*u*(1-u)/dt
   this.position.lerpVectors(a.p,b.p,h)
    .addScaledVector(a.v,dt*u*(1-u)**2).addScaledVector(b.v,dt*u2*(u-1))
   this.velocity.subVectors(b.p,a.p).multiplyScalar(dh)
    .addScaledVector(a.v,3*u2-4*u+1).addScaledVector(b.v,3*u2-2*u)
   if(orbit){
    // A closed ellipse using the handoff position and velocity as
    // conjugate radii. Both flights retain their approach tangents.
    const speed=2*pi/orbitPeriod,s=Math.sin(orbit*speed),c=Math.cos(orbit*speed)
    radial.set(this.position.x,this.position.y,0)
    this.position.addScaledVector(radial,c-1).addScaledVector(this.velocity,s/speed)
    this.velocity.multiplyScalar(c).addScaledVector(radial,-speed*s)
   }
   direction.copy(this.velocity).normalize()
   this.att.setFromRotationMatrix(frame.lookAt(origin,direction,up))
   const roll=(group?1:-1)*.42*Math.sin((t-start)*pi/51)*(1-ease((t-55)/18))
   this.att.multiply(bank.setFromAxisAngle(axis,roll))
   if(t>=merge){
    // Unwrap the phase at lane entry. Cross the ±pi boundary smoothly
    // and match port roll before reaching the rectangular opening.
    const turn=(t-merge)*omega
    const startAngle=Math.atan2(Math.sin(phase-turn),Math.cos(phase-turn))
    this.att.multiply(bank.setFromAxisAngle(axis,(startAngle+turn)*ease((t-merge)/5)))
   }
   if(t<start+4)this.att.slerp(initial,1-ease((t-start)/4))
   return t<end
  }
 }
}
export const patrolEnd=122
const offset=V(),aim=V()
export function followWing(cells,group,eye,look){
 const leader=cells.find(c=>c.fighter.visible&&c.route?.group===group)?.route
 if(!leader)return false
 const p=leader.position
 // Swing clear of the rotating hull, then settle outside the collar
 // to keep the whole flight in view while the lead changes on capture.
 const distance=T.MathUtils.clamp((Math.hypot(p.x,p.y)-465)*.7,39,119)
 eye.copy(p).add(offset.set(-36,29,distance).applyQuaternion(leader.att))
 // Ease the framing back with the boom. Keep the lead in the targeting
 // cone even when the camera is tucked close during initial separation.
 aim.copy(p).add(offset.set(0,0,Math.min(18,distance*.18)).applyQuaternion(leader.att))
 if(Math.abs(p.x)<1&&Math.abs(p.y)<1){
  const blend=ease((536-p.z)/353)
  eye.lerp(offset.set(-26,13,161),blend)
  aim.lerp(offset.set(0,0,75),blend)
 }
 look.setFromRotationMatrix(frame.lookAt(eye,aim,up))
 return true
}
