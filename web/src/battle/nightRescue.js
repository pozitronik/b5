// Two of the seven launches stay with the cruiser. Author the pass in
// metres in its instantaneous flight frame, then release the casualty
// into inertial flight. None of these poses depends on the viewing camera.
import {T,V} from '../render/model.js'
import {path,narnAt,narnAttitude,narnVelocity} from './nightRoute.js'
import {noise} from './nightEffects.js'

export const strikeTime=203.61,breakTime=199.6
const entry=breakTime-strikeTime
const up=V(0,1,0),hit=V(-299,96,190)
const q=narnAttitude(strikeTime)
const world=p=>p.applyQuaternion(q).add(narnAt(strikeTime))
const centre=world(hit.clone()),cruise=narnVelocity(strikeTime)
const offset=V(-6.598,2.952,-.85)
const forward=v=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(V(),v,up))
const initial=forward(V(0,0,1)),roll=V(0,0,1)
const spin=V(.42,-.23,-1).normalize()
const lost=V(-18,-92,-27)
const frame=dt=>centre.clone().addScaledVector(cruise,dt)
const coasting=(p,dt)=>frame(dt).add(p.applyQuaternion(q))
const transform=(p,t)=>p.applyQuaternion(narnAttitude(t)).add(narnAt(t))
export const pair=[hit,V(-527,199,462)]
// Leave the escort slots at the hit, in the inertial tangent frame of the
// cruiser. The second pilot rolls into a wide descending curve from screen
// right. Finish with zero relative velocity, one ship length to starboard.
const chase=[
 [entry,...pair[1].toArray()],[-1,...pair[1].toArray()],
 [0,...pair[1].toArray()],[1.8,-501,127,308],[2.58,-502,43,211],
 [3.005,-504,-14,198],[3.18,-495,-42,184],[3.47,-477,-100,163],
 [3.76,-451,-152,146],[4.7,-391,-333,104],[6.25,-387,-485,43],[8,-419,-639,-21],[9,-437,-731,-48],[10,-455,-823,-75]]
export function rescuePosition(i,t){
 const dt=t-strikeTime
 if(dt<=0)return transform(pair[i-5].clone(),t)
 if(i===5)return coasting(lost.clone().multiplyScalar(dt),dt)
 if(dt<=9)return coasting(path(chase,dt).sub(hit),dt)
 return coasting(lost.clone().multiplyScalar(dt).add(V(24,1,5)),dt)
}
export function rescueAttitude(i,t){
 const dt=t-strikeTime
 if(i===5){
  const turn=Math.max(0,dt)
  const start=dt<0?narnAttitude(t):q.clone()
  return start.multiply(initial)
    .multiply(new T.Quaternion().setFromAxisAngle(spin,4.62*(turn-.068*(1-Math.exp(-turn/.068)))))
 }
 if(dt<=0)return narnAttitude(t).multiply(initial)
 // Yaw into the rescue burn while retaining the cruiser’s forward momentum.
 const aim=rescuePosition(6,t+.09).sub(rescuePosition(6,t-.09)).applyQuaternion(q.clone().invert())
 const turn=T.MathUtils.smootherstep(dt,1.1,2.96)*(1-T.MathUtils.smootherstep(dt,4.23,6.75))
 aim.addScaledVector(cruise.clone().applyQuaternion(q.clone().invert()),-.18*turn)
 const bank=.34*T.MathUtils.smootherstep(dt,0,2.9)+.58*T.MathUtils.smootherstep(dt,3.03,4.4)
 return q.clone().multiply(forward(aim)).multiply(new T.Quaternion().setFromAxisAngle(roll,bank))
}
export const damagedPod=t=>offset.clone().applyQuaternion(rescueAttitude(5,t)).add(rescuePosition(5,t))
export function rescueView(t,frameShot){
 const dt=t-strikeTime
 const r=T.MathUtils.smoothstep(dt,.04,1.95)
 const back=V(-.45,.183,.893).lerp(V(-.62,.75,.235),r).normalize()
 const right=up.clone().cross(back).normalize(),vertical=back.clone().cross(right)
 const basis=(x,y,z)=>V().addScaledVector(right,x).addScaledVector(vertical,y).addScaledVector(back,z)
 const a=Math.max(dt,0)
 const distance=44+Math.max(0,-dt)*66-6*T.MathUtils.smoothstep(dt,0,.44)+74*a*r
 const shifts=path([[-1,-.32,.19,0],[0,-.205,.123,0],[.48,.246,-.153,0],
  [.93,.221,-.143,0],[1.62,.15,-.03,0],[2.38,-.033,-.035,0],[4.76,-.134,.013,0]],dt)
 const subject=rescuePosition(5,t)
 const aim=basis(-distance*shifts.x,-distance*shifts.y,0).applyQuaternion(q).add(subject)
 const eye=basis(0,0,distance).applyQuaternion(q).add(aim)
 frameShot(eye,aim,48,.12-.94*r,up.clone().applyQuaternion(q))
}
export function engineHit(t,fx){
 const dt=t-strikeTime
 if(dt<0||dt>2.4)return
 const hot=damagedPod(t)
 const flash=Math.exp(-dt*8)
 fx.glow(hot,18,0xff320b,flash*3)
 fx.glow(hot,9,0xffecd1,flash*7)
 fx.light(hot,0xff5818,15,flash*1.2)
 fx.burst(hot,dt,2.34,26,.48)
 if(dt<.64){
  const p=hot.clone().lerp(damagedPod(strikeTime).addScaledVector(cruise,dt),.22)
  for(let i=0;i<132;i++){
   const j=i*9,angle=noise(j+1)*Math.PI*2
   const dir=V(Math.cos(angle)*1.48,Math.sin(angle)-.4,-.96-noise(j+2)).applyQuaternion(q)
   const speed=7+noise(j+5)*28
   const a=p.clone().addScaledVector(dir,Math.min(dt,.24)*speed)
   fx.line(a,a.clone().addScaledVector(dir,-speed*Math.min(dt,.047)),.033,i%3?0xff691c:0xffdda1,4*(1-dt/.64)**2)
  }
 }
 for(let i=0;i<10;i++){
  const age=dt-i*.054
  if(age<=0||age>.5)continue
  const pos=damagedPod(strikeTime+i*.054).addScaledVector(cruise,age)
  fx.burst(pos,age,.4+.43*noise(i),41+i,.5)
 }
 fx.glow(hot,3.1,0xff4e12,.96*(1-dt/2.4))
}
