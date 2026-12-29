import {T,V} from '../render/model.js'
import {primusCease} from '../station/defenceGrid.js'
import {deckSite} from '../station/profile.js'
import {strikeTime,damagedPod} from './nightRescue.js'
import {narnAt,narnAttitude,primusAt,primusAttitude} from './nightRoute.js'

// A round has the muzzle's pose when it leaves the barrel and a fixed
// intercept. Changing the camera or seeking never changes its flight line.
// Paired bores of Primus_standard.stl. Two small forward mounts and
// four larger ones on the shoulders, above and below the wings.
export function primusMuzzle(bank,outer){
 const side=bank%2?1:-1
 return bank<2?V(side*(outer?45.151:34.488),23.662,88.753):
  V(side*(outer?81.687:67.470),bank<4?34.572:-34.572,-14.999)
}
// Centres of the circular end faces on the SA-23E's 5guns submeshes.
export function furyMuzzle(side,upper=false){
 return upper?V(side*1.03634,.6813,-4.20042):V(side*.89826,-1.38763,-5.18538)
}
const onHull=(t,point)=>point.clone().applyQuaternion(narnAttitude(t)).add(narnAt(t))
const batteries=[
 [-459,157,-3480],[-376,20,-1040],[-487,-78,-2770],
 [-384,112,-1790],[-427,-133,-4260],[-224,107,-352]]
export function crossfire({root:P,near}){
 const rounds=[]
 const fired=Array(6).fill(0)
 function launch(at,bank,duration,target,point,hit=0){
  const muzzle=primusMuzzle(bank,fired[bank]++%2)
  const origin=muzzle.clone().applyQuaternion(primusAttitude(at)).add(primusAt(at))
  const arrival=at+duration
  const end=target==='cruiser'?onHull(arrival,point):point
  rounds.push({at,origin,arrival,duration,target,end,point,hit,muzzle})
 }
 function split(start,count,cadence,stationTime,shipTime){
  for(let j=0;j<count;j++){
   const t=start+j*cadence,k=j%4===3?4:j%4===2?2:0
   const hull=V(...batteries[j%batteries.length])
   const aim=V((j%2?1:-1)*(126+13*j),22+12*Math.sin(j*4),193-48*j)
   if(j%3===1)aim.add(V(326*(j%2?1:-1),-385,152))
   if(j%4===2)hull.y-=820
   launch(t,k,shipTime-.024*j,'cruiser',aim,j%3===1?0:12)
   launch(t+.095,k+1,stationTime+.074*Math.sin(j*31),'station',hull,j%4===2?0:26)
  }
 }
 // Both sides of the bow open up in the very first exchange. Early
 // splashes on the drum precede the later structural damage at the pier.
 split(194.694,10,.217,1.79,2.254)
 // Converge two sets of rounds on each interception point. Use one
 // absolute position and timestamp for both impacts, in any viewing mode.
 const intercepts=[
  [201.38,-2220,982,-1603],[201.69,-2820,1074,-1107],
  [202.04,-3367,1174,-916],[202.39,-3751,1358,-642]]
 for(const [j,[at,x,y,z]] of intercepts.entries()){
  const end=V(x,y,z),duration=.83+j*.086
  launch(at-1.546,j,1.546,'intercept',end,94)
  const origin=V(...deckSite).add(V(0,12.7,0))
  origin.addScaledVector(end.clone().sub(origin).normalize(),17).add(V(j%2?4:-4,j>1?3:-3,0))
  rounds.push({at:at-duration,arrival:at,duration,origin,end,target:'defence'})
  launch(at-1.352,j,1.817,'station',V(-342,516-j*78,-2383+j*319))
 }
 // One salvo gets through to the escort. Two near misses cross the bow.
 for(const [j,delay] of [-.786,-.546,-.337,-.17,0].entries()){
  const time=strikeTime+delay
  const target=damagedPod(time)
  if(delay)target.add(V(1+j*2,j%2?-6:5,4).applyQuaternion(narnAttitude(time)))
  launch(time-2.09,j%4,2.09,delay?'miss':'escort',target,delay?0:1)
 }
 split(210.913,8,.213,1.59,1.85)
 for(let j=0;j<15;j++){
  // Only the near (port) mooring is hit. Short and high rounds carry
  // straight past it and clear the second rail without detonating.
  const z=126+(j*29)%91
  const miss=j%3===1||j===12
  const aim=miss?V(-144,j%2?534:304,310+z):V(-142+.19*(z-126),388+(j*7)%26,z)
  launch(223.049+Math.floor(j/2)*.145+(j%2)*.012,j%4,1.57,miss?'overshoot':'pier',aim,miss?0:26)
 }
 for(const [start,count] of [[239.23,11],[244.93,15]])for(let j=0;j<count;j++){
  launch(start+j*.155,j%6,1.84,'station',V(...batteries[j%batteries.length]),j%3?9:0)
 }
 // In pilot mode a Starfury can cross under the wings or take cover aft.
 // Check only at firing time, against the actual fins and raised rails.
 const sight=new T.Raycaster()
 function counter(t,pos,vel){
  const above=P.worldToLocal(pos.clone()).y>=0
  const forward=V(0,0,1).applyQuaternion(P.quaternion)
  near.updateWorldMatrix(true,false)
  for(const bank of above?[0,1,2,3]:[4,5]){
   const muzzle=primusMuzzle(t%2>1?bank^1:bank,t%1>.5)
   const point=P.localToWorld(muzzle.clone())
   const v=pos.clone().addScaledVector(vel,pos.distanceTo(point)/864).sub(point)
   v.x+=Math.sin(t*9)*9;v.y+=Math.cos(t*31)*7
   if(v.dot(forward)<=0)continue
   sight.near=.01;sight.far=v.length()
   sight.set(point,v.normalize())
   if(!sight.intersectObject(near,false).length)
    return {born:t,point,v:v.multiplyScalar(864),muzzle,friend:false}
  }
 }
 // Follow the barrel as the ship moves. The projectile is independent
 // from its first frame, while the flash stays just outside the lip.
 function flash(fx,muzzle,dir,age,close){
  const gain=(1-age/.164)**1.4
  const tip=P.localToWorld(muzzle.clone()).addScaledVector(dir,.23)
  fx.glow(tip,close?16:68,0xff651c,gain*5.4)
  fx.glow(tip,close?4.8:13,0xffffcc,gain*5.4)
  fx.light(tip,0xff4512,close?47:96,gain*.62)
 }
 function draw(t,N,fx){
  if(t<194.694||t>=primusCease)return
  for(const shot of rounds){
   const {at,origin,duration,arrival,end,target,point,hit}=shot
   const age=t-at,impact=t-arrival
   if(age<0||impact>1.4)continue
   if(target==='defence'){
    fx.bolt(origin,end,age,duration,0x62aaff,5.6,.0021)
    if(age<.11)fx.glow(origin,136,0x78acff,5*(1-age/.11))
    continue
   }
   if(age<.164)flash(fx,shot.muzzle,end.clone().sub(origin).normalize(),age,target==='pier'||target==='overshoot')
   if(target==='escort'||target==='miss'){
    // Integrate a luminous trace over one exposure. Even at 24 fps
    // the last 30 metres remain visible, ending at the actual pod.
    const stop=target==='escort'
    if(stop&&impact>.04171)continue
    const f=stop?Math.min(1,age/duration):age/duration
    const head=origin.clone().lerp(end,f)
    const tail=origin.clone().lerp(end,Math.max(0,f-.0038))
    fx.line(tail,head,.159,0xff3c0e,2.4)
    fx.line(tail,head,.068,0xffffbd,4.5)
    fx.glow(head,23,0xff3c17,2.64);fx.glow(head,4,0xffcfb2,4.4)
    if(Math.abs(impact)<.069){
     const dir=end.clone().sub(origin).normalize()
     for(let j=-10;j<24;j++){
      const d=j*2.3
      const when=impact-d*duration/origin.distanceTo(end)
      if(when<0||when>.04171||stop&&d>0)continue
      fx.glow(end.clone().addScaledVector(dir,d),7.8,0xff5b25,.82)
     }
    }
    continue
   }
   if(impact<0||!hit){
    const k=hit?1:1.57
    // The white core must fit the bore. Let the halo spread after the
    // tail has cleared the muzzle, especially in the forward close-up.
    const lip=shot.muzzle.z>0?.48:.67
    const radius=lip+(2.66-lip)*Math.min(1,Math.max(0,(age-.038)/.09))
    fx.bolt(origin,k>1?origin.clone().lerp(end,k):end,age,duration*k,0xff5419,radius,.00073)
    continue
   }
   if(target==='pier'){
    if(impact<.86)fx.burst(end,impact,hit,Math.floor(100*at),.86)
    continue
   }
   if(target==='intercept'){
    // Brief spray of incandescent fragments around the collision point.
    if(impact<.43){
     const u=impact/.43,fade=(1-u)**1.65
     for(let j=0;j<63;j++){
      const k=at*7+j*2.4
      const velocity=V(Math.cos(k),Math.sin(k),.78*Math.cos(4.8*k)).multiplyScalar(110+96*Math.sin(j*13))
      const particle=end.clone().addScaledVector(velocity,u)
      fx.line(particle,particle.clone().addScaledVector(velocity,-Math.min(u,.138)),1.25,0xffc9a2,fade*4)
     }
    }
    fx.burst(end,impact,hit,Math.floor(100*at),.58)
    if(impact<.48)fx.glow(end,820,0xff4726,2*(1-impact/.48)**2)
    continue
   }
   if(!hit)continue
   // Keep a flash on the moving patch of Narn armour that was hit.
   const pos=target==='cruiser'?N.localToWorld(point.clone()):end
   if(hit>=40)fx.burst(pos,impact,hit,Math.floor(100*at),1.4)
   else if(impact<.32){
    const f=(1-impact/.32)**2
    fx.glow(pos,hit*15,0xff401a,f*3)
    fx.glow(pos,hit*4,0xffefcb,f*5)
    fx.light(pos,0xff7735,hit*5,f*.82)
   }
  }
 }
 return {rounds,draw,counter,flash}
}
