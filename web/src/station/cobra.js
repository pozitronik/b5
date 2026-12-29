import {launchZ,launchRadius} from './profile.js'
import {T,V,pi,tau,box,cyl,beam,flat,label,lit,group,batch,canvas} from '../render/model.js'
import {sortie,patrolEnd} from '../flight/patrol.js'
import {aftDrive} from '../flight/engines.js'
import {parkedAurora} from '../flight/aurora.js'

export const omega=tau/60
const dark=0x1e2431,rail=0x636c78,alloy=0x939896,amber=0xda8b2e
const cold=lit(0xb6ddff).clone(),hot=lit(0xffaf4b).clone()
cold.color.multiplyScalar(2.5);hot.color.multiplyScalar(1.8)
const stripe=new T.MeshStandardMaterial({map:canvas(1024,64,(c,w,h)=>{
 c.fillStyle='#12131b';c.fillRect(0,0,w,h)
 c.fillStyle='#efa632';c.transform(1,0,-.65,1,0,0)
 for(let x=0;x<w+h;x+=96)c.fillRect(x,0,48,h)
})})
const both=[-1,1],oxide=0x903821,carbon=0x100f15,steel=0x494751
const plate=new T.MeshStandardMaterial({map:canvas(768,512,(c,w,h)=>{
 const fill=(x,y,a,b,m)=>{c.fillStyle=m;c.fillRect(x,y,a,b)}
 fill(0,0,w,h,'#29252a')
 for(let i=0;i<6;i++)for(let j=0;j<5;j++){
  const x=128*i,y=102*j
  fill(x+2,y+2,124,98,['#793321','#873a26','#703420','#893f2a'][(i*3+j)%4])
  fill(x+2,y+2,124,3,'#ac6b4e')
  for(let a=0;a<12;a++)fill(x+4+a%4*30,y+7+Math.floor(a/4)*30,29,29,(i+j+a)%3?'#3a160e24':'#dda58222')
  if((i+j)%3===0)for(let n=0;n<6;n++)fill(x+18+n*9,y+22,5,28,'#392329')
  for(const s of [6,115])for(const t of [8,91])fill(x+s,y+t,5,5,'#27232a')
 }
 for(let n=0;n<12000;n++)fill(n*733%768,n*n*719%511,2+n%8,1,'#f5bd9a16')
}),roughness:.68,metalness:.3})
const fiery=lit(0xff3b22).clone();fiery.color.multiplyScalar(4.6)
const brass=new T.MeshStandardMaterial({color:0x936143,metalness:.33,emissive:0x442112})
const amberWall=new T.MeshStandardMaterial({color:0x382625,emissive:0x23140a,map:plate.map})
const ease=t=>{t=T.MathUtils.clamp(t,0,1);return t*t*(3-2*t)}
const stagger=.29,firstDrop=3.15,player=3,runOut=2.94,handoff=3.5
export const detachAt=firstDrop+player*stagger+runOut,sealedAt=9.38
const zAxis=V(0,0,1)
// SA-23 in bay coordinates. The elbow is aft of the centre of mass.
// The pads meet the flanks at local z=-1.7, between the two wing roots.
// A sliding roof trolley centres the tail in the hatch during the swing.
const reach=3.8,parkY=10.05,elbowZ=2.55,gripX=2.62
export const releaseY=-.48,clearTime=2.1
const bronze=new T.MeshStandardMaterial({color:0xad6944,roughness:.49,metalness:.38,emissive:0x281108})
const violet=lit(0xe3baff)
function cradle(gear,fixed,z){
 const trolley=group(gear,0,0,z),frame=group(trolley),slide=group(trolley),pair=[]
 const axle=(p,m,x,y,d,r,h)=>{
  const part=cyl(p,m,x,y,d,r,h,20)
  part.rotation.z=pi/2
 }
 for(const s of both){
  const x=s*gripX
  box(fixed,dark,x,16.8,1.3,1.39,.69,6.73)
  box(fixed,alloy,x,16.43,1.3,.65,.2,6.68)
  box(frame,steel,x,16.21,0,1.44,.62,2.62)
  box(frame,dark,x,14.92,0,1.12,2.76,1.32)
  box(frame,rail,x,15.04,-.63,.86,2.21,.33)
  box(frame,steel,x,15.79,-.85,1.04,1.03,.5)
  cyl(frame,carbon,x,15.79,-1.12,.45,.12,16,pi/2)
  cyl(frame,violet,x,15.79,-1.2,.31,.12,16,pi/2)
  beam(frame,rail,[x,16.06,-.67],[-s*1.81,13.64,-.67],.38,.34)
  beam(frame,dark,[x,16.06,-.87],[-s*1.81,13.64,-.87],.18,.11)
  // The sleeve and narrower ram overlap for the full stroke.
  box(frame,steel,x,12.42,0,1.02,4.52,1.09)
  box(frame,brass,x,11.49,-.56,.76,2.39,.19)
  box(frame,carbon,x,11.52,-.68,.3,2.22,.1)
  box(frame,rail,x,10.52,0,1.23,.55,1.31)
  const arm=group(slide,x),hinge=group(arm),leg=group(arm)
  pair.push({s,arm,hinge})
  box(leg,dark,0,3.82,0,.81,7.22,.83)
  box(leg,rail,0,3.95,-.4,.54,6.81,.13)
  box(leg,brass,s*.4,3.94,0,.11,6.84,.51)
  for(const j of [-1,1])box(leg,alloy,j*.31,3.97,-.43,.074,6.75,.084)
  box(leg,bronze,0,.92,0,1.01,.81,1.17)
  box(leg,steel,0,.55,0,1.02,.26,1.21)
  axle(leg,dark,0,0,0,.76,1.29)
  axle(leg,rail,s*.65,0,0,.6,.16)
  axle(leg,carbon,s*.74,0,0,.45,.08)
  axle(leg,brass,s*.795,0,0,.33,.1)
  axle(leg,alloy,s*.86,0,0,.21,.14)
  axle(leg,dark,s*.945,0,0,.112,.044)
  for(let j=0;j<8;j++)axle(leg,alloy,s*.75,.52*Math.sin(j*pi/4),.52*Math.cos(j*pi/4),.036,.074)
  // A single long, machined finger. In the parked pose it runs forwards
  // under the upper wing. At full travel it lines up with the upright.
  box(hinge,steel,0,0,-3.06,1.02,.96,6.08)
  box(hinge,bronze,s*.24,0,-3.19,.74,1.13,5.29)
  box(hinge,dark,s*.62,0,-3.25,.055,.65,4.25)
  box(hinge,brass,s*.66,0,-3.29,.08,.32,4.15)
  for(const j of [-1,1])box(hinge,rail,s*.42,j*.54,-3.21,.28,.13,5.16)
  for(const d of [1.1,1.38,3.9,4.18,5.4]){
   box(hinge,steel,s*.38,0,-d,.73,1.23,.14)
   axle(hinge,alloy,s*.77,0,-d,.083,.08)
  }
  box(hinge,bronze,s*.1,0,-5.38,1.06,.99,1.44)
  box(hinge,steel,-s*.55,0,-5.53,.36,.51,1.13)
  box(hinge,carbon,-s*.84,0,-5.53,.33,.29,.91)
  box(hinge,rail,s*.05,0,-6.07,1.06,.85,.23)
  for(const j of [-1,1]){
   cyl(hinge,brass,s*.47,j*.47,-3.21,.105,5.22,10,pi/2)
   for(const d of [1.7,3.59,5.92])axle(hinge,dark,s*.66,j*.34,-d,.068,.09)
  }
  for(let j=0;j<4;j++)box(hinge,carbon,s*.64,0,-4.77-j*.16,.06,.64,.08)
  batch(leg);batch(hinge)
 }
 box(frame,steel,0,13.51,0,5.98,.77,1.5)
 box(frame,rail,0,13.49,-.76,5.96,.32,.21)
 box(frame,dark,0,13.38,-.79,1.49,1.17,.82)
 box(frame,fiery,0,13.38,-1.27,.64,.51,.17)
 batch(frame)
 function hold(fighter,age){
  const turn=ease((age+1)/.61)
  const pitch=-pi/2*turn
  const drop=.19*turn+.81*ease((age+.47)/.47)
  const lift=ease((age-.23)/.72)
  trolley.position.z=z+elbowZ*(1-turn)
  const elbow=parkY+(releaseY+reach-parkY)*drop
  slide.position.y=elbow+4.1*lift
  for(const {s,arm,hinge} of pair){
   hinge.rotation.x=pitch
   arm.position.x=s*(gripX+.57*ease(age/.15))
  }
  // One pivot transform for the gripped ship and both fingers. Leave
  // the hidden carrier copy at the release pose for the inertial handoff.
  fighter.rotation.set(pitch,0,0)
  fighter.position.set(0,elbow+reach*Math.sin(pitch),trolley.position.z-reach*Math.cos(pitch))
 }
 return {trolley,slide,pair,hold}
}
// Four radial openings in the castings. Only one squadron launches at
// a time, so the occupied gallery can be shared between the four arms.
// X spans the wings, Z runs down the line and -Y is radially outward.
export function cobraBay(rotor,scale){
 let selected=0
 const bearing=group(rotor);bearing.rotation.z=pi/4
 function socket(parent,i){
  const arm=group(parent);arm.rotation.z=i*pi/2
  const seat=group(arm,0,launchRadius,launchZ)
  seat.scale.setScalar(1/scale);seat.rotation.x=pi
  return seat
 }
 const root=socket(bearing,0)
 const gear=group(root),walls=group(root),cells=[],contacts=[],pitch=14.7
 const lamps=lit(0xff3510).clone()
 const skin=group(rotor),reserve=group(bearing)
 const shutter=(parent,s,z)=>{
  const leaf=group(parent,s*5.1,1.31,z)
  box(leaf,plate,0,0,0,10.2,.85,13.75)
  box(leaf,steel,-s*4.94,0,0,.3,1.14,13.73)
  box(leaf,carbon,s*2.33,-.5,0,.71,.22,12.79)
  for(let n=-2;n<=2;n++)box(leaf,alloy,s*2.33,-.65,n*2.5,.47,.09,1.67)
  flat(leaf,stripe,-s*4.35,-.46,0,12.85,.76,0,pi/2).rotation.z=pi/2
  flat(leaf,stripe,-s*4.35,.46,0,12.85,.76,0,-pi/2).rotation.z=pi/2
  leaf.sign=s
 }
 // Permanent coamings enclose the cut edges and the shutter pockets.
 // The numbered plates stay on their physical arms when selecting a bay.
 for(let n=0;n<4;n++){
  const seat=socket(skin,n+.5)
  const badge=label(seat,'COBRA   0'+(n+1),-17.1,-.83,0,15.8,2.65,'#e7e5d5','#292a31')
  badge.rotation.set(pi/2,0,pi/2)
  for(const s of both){
   box(seat,steel,s*15.6,3.52,0,10.28,7.24,106.4)
   box(seat,rail,s*17.1,-.26,0,4.71,.86,104.5)
   box(seat,alloy,s*20.13,.25,0,1.05,.9,105.4)
   box(seat,steel,0,3.1,s*52.41,26,6.76,2.43)
   box(seat,dark,0,-.51,s*52.36,21,.96,1.72)
   for(let j=-3;j<=3;j++){
    if(s<0&&j===0)continue
    box(seat,alloy,s*17.1,-.76,j*pitch,3.32,.24,12.85)
    box(seat,steel,s*17.1,-.91,j*pitch,2.58,.11,11.33)
    for(const k of both)box(seat,carbon,s*17.1,-1.04,j*pitch+k*4,2.28,.19,.62)
   }
  }
  if(!n)continue
  const closed=socket(reserve,n)
  box(closed,carbon,0,2.48,0,22,1,104)
  for(const s of both){
   box(closed,oxide,s*11.89,.1,0,4.5,1.1,106)
   box(closed,dark,s*10.41,-.27,0,.94,1.26,104)
   for(let i=-3;i<=3;i++)shutter(closed,s,i*pitch)
  }
  for(let j=-4;j<4;j++){
   const z=(j+.5)*pitch
   box(closed,carbon,0,.41,z,21,3.18,1.29)
   box(closed,oxide,0,-1.21,z,21,.23,1.29)
   for(const s of both)box(closed,rail,s*10.13,-.82,z,4.52,2.16,2.95)
  }
 }
 batch(skin);batch(reserve)
 box(walls,carbon,0,19,0,22,1,104)
 for(const s of both){
  box(walls,carbon,0,9.26,s*51.65,22,19,1)
  for(let j=-4;j<=4;j++){
   const x=2.19*j
   box(walls,steel,x,9.32,s*51.13,2.11,13.34,.09)
   box(walls,dark,x,9.53,s*51.07,1.94,12.65,.07)
   for(const y of [4.43,8.03,11.63,15.23]){
    box(walls,rail,x,y,s*51.03,1.91,.19,.09)
    box(walls,brass,x,y-.29,s*51,1.15,.18,.09)
   }
  }
  box(walls,amberWall,s*10.92,9.3,0,1,19,104)
  box(walls,oxide,s*11.89,.1,0,4.5,1.1,106)
  box(walls,dark,s*10.41,-.27,0,.94,1.26,104)
  box(walls,alloy,s*10.52,-.96,0,1.02,.22,104)
  for(let j=0;j<4;j++)cyl(walls,j%2?brass:steel,s*9.86,14.16+.67*j,0,.28,102,8,pi/2)
  for(let n=-13;n<=13;n++){
   box(walls,brass,s*10.21,8.86,n*3.8,.45,14.6,.3)
   box(walls,alloy,s*10.09,12.4,n*3.8,.64,.48,.77)
  }
 }
 for(let j=-4;j<4;j++){
  const z=(j+.5)*pitch
  box(walls,carbon,0,.41,z,21,3.18,1.29)
  box(walls,oxide,0,-1.21,z,21,.23,1.29)
  box(walls,rail,0,-1.38,z,21,.16,.33)
  box(walls,rail,0,17.52,z,21,1.25,.83)
  for(const s of both){
   box(walls,steel,s*10.21,9.53,z,1.39,17.51,1.4)
   beam(walls,brass,[s*9.4,12,z],[s*5.4,17,z],.49)
   box(walls,dark,s*10.13,-.82,z,4.52,2.16,2.95)
   box(walls,alloy,s*10.34,-1.95,z,3.94,.42,2.61)
   for(let k=-2;k<=2;k++)box(walls,steel,s*10.36,-2.28,z+k*.54,3.12,.46,.26)
   box(walls,oxide,s*13.2,-.71,z,3.2,1.51,4.02)
   for(let k=0;k<5;k++)box(walls,k%2?brass:steel,s*(9.17+k*.3),4,z,.23,5.43,1.64)
  }
 }
 const shutters=group(root)
 for(let i=0;i<7;i++){
  const z=(i-player)*pitch
  const fixed=group(walls,0,0,z)
  for(let j=-4;j<=4;j++){
   box(fixed,brass,j*2.18,18,0,2.04,.89,13.6)
   box(fixed,dark,j*2.18,17.48,0,1.73,.53,12.84)
   for(const k of both)box(fixed,rail,j*2.18,17.11,k*3.05,1.31,.36,5.75)
  }
  for(const s of both){
   box(fixed,rail,0,16.3,s*5.6,19.3,.57,.78)
   box(fixed,hot,0,15.93,s*5.6,14.5,.16,.38)
   box(fixed,steel,s*10.13,8.38,0,.46,11.79,11.23)
   box(fixed,brass,s*9.84,8.16,0,.33,10.18,10.46)
   box(fixed,carbon,s*9.62,8.1,0,.23,9.28,9.81)
   for(let j=-4;j<=4;j++)box(fixed,j%3?brass:hot,s*9.46,8.1,j*1.05,.23,8.71,.29)
   for(let j=0;j<7;j++)box(fixed,steel,s*9.34,4.71+j*1.18,0,.17,.1,9.76)
   for(const k of both){
    beam(fixed,steel,[s*9.33,3.62,k*4.95],[s*9.33,12.54,0],.26)
    cyl(fixed,brass,s*9.52,9.41,k*5.67,.31,12,8)
    box(fixed,oxide,s*9.83,4.44,k*5.62,.53,1.27,1.07)
   }
   box(fixed,dark,s*9.47,8.1,0,.35,.49,10)
   // As the deck curves away, the last wingtip drifts sideways by
   // almost a metre. Keep the sill and its lamps outside that sweep.
   box(fixed,oxide,s*10.39,-.45,0,.77,1.1,13.33)
   box(fixed,brass,s*9.96,-.56,0,.15,.82,13.29)
   box(fixed,lamps,s*10.19,-1.08,0,.31,.16,9.6)
   box(fixed,hot,s*9.97,.07,0,.15,.31,10)
   box(fixed,steel,0,.26,s*6.59,16.1,1.3,.42)
   box(fixed,hot,0,-.43,s*6.47,13.8,.21,.12)
   // Top and bottom leaves slide under the shoulders of the cutout.
   shutter(shutters,s,z)
  }
  const clamp=cradle(gear,fixed,z)
  const fighter=parkedAurora(gear,i);fighter.name='Parked SA-23'
  const jets=group(fighter),drives=[]
  if(i!==player)for(const k of both)for(const s of both){
   drives.push(aftDrive(jets,k,s,fighter.levels[0].object.userData.detailed,i+k*3+s))
  }
  jets.visible=false
  // The launch and patrol phases share one world-space transponder per NPC.
  // Slot 04 hands over to the pilot and must never appear as a wingman.
  const contact=i===player?null:{
   id:'wing'+i,label:'COBRA 0'+(i+1),active:false,
   point:V(),att:new T.Quaternion(),velocity:V()
  }
  if(contact)contacts.push(contact)
  cells.push({fighter,clamp,jets,drives,z,i,contact})
 }
 // Keep two instanced banks for the leaves, independent of the stationary framing.
 const banks=both.map(s=>{
  const bank=group(root)
  for(const leaf of [...shutters.children])if(leaf.sign===s)bank.add(leaf)
  batch(bank);return {bank,s}
 })
 batch(walls)
 const indicator=walls.children.find(o=>o.material===lamps)
 const doors={open:0,departing:false}
 function motion(t,pos,att,vel,orbit=0){
  doors.departing=t>=firstDrop&&t<patrolEnd
  doors.open=ease((t-.18)/1.72)-ease((t-7.66)/1.72)
  for(const {s,bank} of banks)bank.position.x=s*doors.open*10.45
  const color=indicator.material.color
  color.setHex(t<=0||t>=sealedAt?0xdb431d:doors.open===1?0xff7338:0xffb74a)
  color.multiplyScalar(t<=0||t>=sealedAt?1:2.4+1.6*Math.cos(13*t))
  const q=root.getWorldQuaternion(new T.Quaternion())
  const inv=q.clone().invert()
  for(const cell of cells){
   const {i,clamp,fighter,jets,drives,contact}=cell
   if(contact)contact.active=false
   if(!t)cell.route=null
   if(i===player&&pos===null){
    clamp.hold(fighter,-2)
    fighter.visible=jets.visible=false
    continue
   }
   const age=t-firstDrop-i*stagger
   clamp.hold(fighter,age)
   fighter.visible=i!==player||t<detachAt
   jets.visible=age>clearTime&&i!==player
   if(i===player&&t>detachAt)continue
   // A released fighter retains the bay's tangential velocity and spin.
   // Thrust starts outside the hatch, along the cleared fighter's nose.
   function separate(dt){
    const back=new T.Quaternion().setFromAxisAngle(zAxis,-omega*age)
    const p=root.localToWorld(fighter.position.clone()).applyQuaternion(back)
    const a=back.multiply(q).multiply(fighter.quaternion)
    a.premultiply(new T.Quaternion().setFromAxisAngle(zAxis,omega*Math.min(dt,clearTime)))
    const v=V(-omega*p.y,omega*p.x,0)
    const forward=V(0,0,-1).applyQuaternion(a),burn=Math.max(0,dt-clearTime)
    p.addScaledVector(v,dt).addScaledVector(forward,27*burn**2)
    v.addScaledVector(forward,54*burn)
    return {p,a,v}
   }
   if(i!==player&&age>=handoff){
    if(!cell.route){
     const {p,a,v}=separate(handoff)
     cell.route=sortie(cell,firstDrop+i*stagger+handoff,p,a,v)
    }
    const route=cell.route
    fighter.visible=contact.active=route.sample(t,rotor.rotation.z,omega,orbit)
    contact.point.copy(route.position)
    contact.velocity.copy(route.velocity)
    contact.att.copy(route.att)
    jets.visible=fighter.visible&&t<route.end-13
    root.worldToLocal(fighter.position.copy(route.position))
    fighter.quaternion.copy(inv).multiply(route.att)
    if(jets.visible){
     const power=(.23+.37*ease((route.velocity.length()-55)/72)+.19*(1-ease((age-handoff)/2)))*ease((route.end-13-t)/3)
     for(const d of drives)d.update(power,1,t+orbit)
    }
    continue
   }
   if(jets.visible)for(const d of drives)d.update(.78,1,t)
   if(age>=0){
    const {p,a,v}=separate(age)
    if(i===player){pos.copy(p);att.copy(a);vel.copy(v)}
    else{
     contact.active=true
     contact.point.copy(p);contact.velocity.copy(v);contact.att.copy(a)
    }
    root.worldToLocal(fighter.position.copy(p))
    fighter.quaternion.copy(inv).multiply(a)
   }else if(i===player&&t>0){
    fighter.getWorldPosition(pos);fighter.getWorldQuaternion(att)
   }
  }
 }
 const shots={
  strut:[-152,-362,-181,0,19,-30,50],
  scale:[-1.8,3.6,-49.95,0,8.6,-28,62],
  fighter:[-3.4,10.85,-8.86,.1,9.72,0,76],
  ramp:[-24,-67,-47,0,0,-11,42],
  eva:[-5.9,12.36,-7.13,0,12.49,0,58]
 }
 function shot(id,camera,t){
  let a=shots[id]
  if(id==='strut'){
   // Bring the lens into the gap under the fixed cargo spine as the
   // selected arm passes it. Account for the camera's tangential offset.
   const overhead=Math.cos(rotor.rotation.z+bearing.rotation.z+.21)
   const tuck=T.MathUtils.smoothstep(overhead,.61,.81)
   if(tuck>0){
    const close=[-46,-69,-68,0,4,-7,57]
    a=a.map((n,i)=>T.MathUtils.lerp(n,close[i],tuck))
   }
  }
  if(id==='launch'){
   // A traverse along the opening, a view inside the launch line, then
   // an exterior angle to watch the fighters clear the hull in sequence.
   if(t<2.05){
    const pull=1-ease(t/1.95)
    a=[-34-68*pull,-61-151*pull,-57+14*t-62*pull,0,1,-17+6*t,43+6*pull]
   }
   else if(t<4.24){
    const turn=ease((t-3.02)/.61)
    a=[-8.55,10.07-1.26*turn-2.26*Math.sin(pi*turn),-2.71+2.04*turn,
     0,10.54-4.22*turn-2.2*ease((t-3.63)/.43),-1.08+1.24*turn,76]
   }
   else a=[-28,-66,-62+15*(t-4.24),0,1-9*(t-4.24),-18+6*(t-4.24),49]
  }
  root.localToWorld(camera.position.fromArray(a))
  camera.up.set(...(a[1]<0?[-1,0,0]:[0,1,0])).transformDirection(root.matrixWorld)
  camera.lookAt(root.localToWorld(V(...a.slice(3,6))))
  camera.up.set(0,1,0);camera.fov=a[6];camera.updateProjectionMatrix()
 }
 function reset(){motion(0)}
 function select(i){
  selected=i
  bearing.rotation.z=pi/4+i*pi/2
  bearing.updateMatrix()
 }
 reset()
 return {root,bearing,gear,shots,shot,doors,cells,contacts,player,reset,cycle:motion,select,
  get number(){return selected+1},banks,indicator,
  get launchPhase(){return pi/8-selected*pi/2}}
}
