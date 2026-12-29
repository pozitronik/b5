// The Fall of Night. All timestamps are local to the supplied 04:40.173 cut.
// This stage is independent of the 2262 traffic clock and the convoy exercise.
import {T,V,group,pi,mesh,mat,batch} from '../render/model.js'
import {phase,launchLine,coast,coastAttitude} from './nightBay.js'
import {gateCentre,throatDepth,wellDepth,projectDeparture,path,primusAt,narnAt,primusAttitude,narnAttitude,narnVelocity,clearGate,rendezvous,limbClearance} from './nightRoute.js'
import {crossfire,furyMuzzle} from './nightFire.js'
import {throat as start,travel,breach} from './nightJump.js'
import {brokenPier} from './nightPier.js'
import {pair,rescuePosition,rescueAttitude,strikeTime,breakTime,engineHit} from './nightRescue.js'
import {escortDrives} from '../flight/engines.js'
import {parkedAurora} from '../flight/aurora.js'
import {vortex} from '../world/arrival.js'
import {orbitalLights} from '../world/orbit.js'
import {cruiser} from './nightHulls.js'
import {fireworks,nightSky,noise} from './nightEffects.js'
import {direct} from './nightShots.js'

const Y=V(0,1,0),ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const pier=V(-97,404,119.45)
function attach(scene,source){
 const order=source.parent.children.indexOf(source),p=source.parent,visible=source.visible
 scene.add(source);source.visible=true
 return ()=>{scene.remove(source);p.add(source);p.children.pop();p.children.splice(order,0,source);source.visible=visible}
}
// Positions in the cruiser's own frame. The outer pair keeps escorting
// after Zeta 1–5 break for the Primus. No fighter is parked in the hull.
const slots=[
 V(-494,122,402),V(-385,237,597),V(-442,-176,-399),V(474,201,-243),
 V(417,231,619),...pair
]
const squadronTurn=new T.Quaternion().setFromAxisAngle(Y,pi)
// Three escorts sweep below the bells while the cruiser lights its drives.
const underwing=[
 [[-306,-205,-131],[-88,-125,-491],[-39,-148,-318],[37,-168,-54],[-305,-143,445]],
 [[-365,-112,-88],[-147,-106,-533],[-112,-110,-391],[-74,-135,-173],[-402,-171,216]],
 [[-407,-160,-451],[-219,-159,-498],[-179,-125,-331],[-142,-127,-37],[-404,-158,-80]]
].map((points,i)=>{
 const slot=t=>[t,...slots[i].toArray()]
 return [slot(133),slot(135),...points.map((p,j)=>[[138.2,140.38,142.6,145.4,148.5][j],...p]),slot(152.5),slot(154)]
})
const sweeping=(i,t)=>i<3&&t>135&&t<152.5
const inFormation=(i,t)=>narnAt(t).add((sweeping(i,t)?path(underwing[i],t):slots[i].clone()).applyQuaternion(narnAttitude(t)))
const releaseTime=i=>i>=5?breakTime:i===1||i===4?194.82:198+i*.21
// The four fit escorts resume station for the transit. Stagger both
// pairs fore/aft so each pilot reaches the far end of the throat in turn.
const screen=[null,V(-319,178,657),V(-406,-235,-642),V(-229,133,-732),V(-369,-256,679)]
const escort=(i,t)=>narnAt(t).add(screen[i].clone().applyQuaternion(narnAttitude(t)))
function bow(t,x,y,z){
 const p=V(x,y,z).applyQuaternion(primusAttitude(t)).add(primusAt(t))
 return [t,...p.toArray()]
}
// A second flight covers the cruiser’s retreat. The four Narn escorts
// are already outbound and cannot also be the attackers in 28R.
// Each row follows a single fighter in metres from the Primus. Bake
// the knots into world space, then coast between them independently
// of the camera and the cruiser’s roll.
const passes=[
 [[240.7,396,154,-582],[242.78,225,24,3],[244.1,165,105,327],[245,82,182,354],
  [246.33,21,173,50],[247.61,60,62,-262],[248.54,107,161,-479],[250.2,174,357,-848]],
 [[242,282,279,1294],[244.7,138,175,561],[246.33,30,143,84],
  [247.57,-35,67,-237],[248.65,-86,91,-512],[250.6,-308,141,-1047]],
 [[242,-441,145,1214],[244.7,-223,179,544],[246.33,-24,113,63],
  [247.59,132,79,-312],[248.54,231,125,-579],[250.3,495,243,-1052]],
 [[242,-48,89,881],[244.7,-31,121,288],[246.33,-75,122,-42],
  [247.57,-106,71,-265],[248.74,-163,126,-485],[250.8,-240,292,-907]],
 [[242,202,115,1077],[244.7,105,153,510],[246.33,69,93,124],
  [247.61,55,48,-149],[248.54,69,60,-363],[250.3,24,127,-762]]
].map(row=>row.map(k=>bow(...k)))
function relief(i){
 const sign=i%2?1:-1
 return [
  [224,-1380-i*83,370+i*134,-1574+i*220],
  [231,-12394-i*202,1656+i*143,5430+i*172],
  bow(237,sign*(620+80*i),470-36*i,2103+132*i),
  ...passes[i],
  [258,-20440-350*i,2063+sign*234,14680+124*i],
  [270,-10490-461*i,1294+sign*229,7774+189*i],
  [281,-1862-132*i,602+sign*138,1617+i*280]]
}
// A single crossing takes place under the Centauri cutaway. The last
// two kilometres play in the cruiser's frame. Separate the wings above
// the stern before they descend either side of the engine bells.
const muster=117,transfer=98.65,arrive=101.3
const approach=[
 [-134,283,-1810],[-76,302,-1702],[-188,252,-1952],[165,282,-1820],
 [79,311,-1706],[-64,218,-1875],[-126,208,-1950]
].map(p=>V(...p))
function formUp(i,t){
 const p=approach[i],slot=slots[i],delay=i*.174
 const spread=ease(t,arrive+delay,110.1+delay)
 const close=ease(t,arrive,muster-1.4+delay)
 const level=ease(t,106.8+delay,muster-1.1+delay)
 const x=T.MathUtils.lerp(p.x,slot.x,spread)
 const y=T.MathUtils.lerp(p.y,slot.y,level)
 const z=T.MathUtils.lerp(p.z,slot.z,close)
 return V(x,y,z).applyQuaternion(narnAttitude(0))
}
// Inertial positions in metres on the 24000/1001 source clock. The lead
// three burn together. Four wider arcs carry the trailers below the lens
// and back up to the advancing flight, one pass at a time.
const lanes=[
 [[1988,518.14,-427.11,-765.97],
  [1996,681.91,-407.93,-818.96],
  [2005,899.06,-414.53,-839.58],
  [2016,1173.91,-423.38,-833.66],
  [2030,1520.83,-423.66,-780.34],
  [2043,1824.44,-420.03,-721.35],
  [2062,2220.2,-401.71,-681.32],
  [2076,2492.57,-368.77,-674.5],
  [2098,2916.98,-278.38,-658.55],
  [2117,3257.2,-162.16,-608.43],
  [2140,3811.38,-34.17,-471.09],
  [2188,4485,156,-262],
  [2233,4925,397,71],
  [2324,5505,732,1350],
  [2384,5825,800,2190]],
 [[1988,561.76,-405.68,-772.31],
  [1996,761.56,-400.86,-834.05],
  [2005,1000.05,-414.57,-849.62],
  [2016,1302.71,-421.59,-830.8],
  [2030,1680.19,-414.63,-761.8],
  [2043,2011.29,-401.03,-693.28],
  [2062,2464.4,-376.9,-643.53],
  [2076,2764.89,-335.62,-632.49],
  [2098,3181.7,-229.78,-603.85],
  [2117,3497.99,-98.77,-542.29],
  [2140,4079.54,32.18,-384.33],
  [2188,4695,225,-197],
  [2233,5135,466,136],
  [2324,5715,801,1415],
  [2384,6035,869,2255]],
 [[1988,595.45,-385.13,-784.55],
  [1996,815.75,-390.97,-845.12],
  [2005,1068.75,-411.26,-856.08],
  [2016,1390.48,-422.22,-825.74],
  [2030,1790.58,-409.99,-744.08],
  [2043,2138.47,-385.7,-666.59],
  [2062,2604.82,-358.5,-610.04],
  [2076,2917.29,-314.2,-592.55],
  [2098,3371.34,-195.12,-552.65],
  [2117,3711.08,-50.53,-475.69],
  [2140,4284.65,81.6,-320.27],
  [2188,4889,286,-140],
  [2233,5329,527,193],
  [2324,5909,862,1472],
  [2384,6229,930,2312]],
 [[1978,344.77,-430.03,-782.74],
  [1988,429.54,-507.87,-848.62],
  [1994,492.8,-524.99,-864.91],
  [2005,635.14,-510.98,-833.63],
  [2014,793.38,-474.38,-819.52],
  [2030,1205,-447.37,-784.94],
  [2043,1570.47,-423.05,-719.85],
  [2062,2027.13,-415.51,-691.76],
  [2076,2341.99,-392.86,-689.27],
  [2098,2845.13,-322.22,-684.18],
  [2117,3259.38,-215.78,-643],
  [2140,3725.05,-89.42,-495.47],
  [2188,4340,6,-232],
  [2233,4780,247,101],
  [2324,5360,582,1380],
  [2384,5680,650,2220]],
 [[1978,283.09,-442.3,-758.88],
  [1992,356.263,-575.75,-840.781],
  [1996,381.29,-608.04,-865.81],
  [2006,461.33,-646.93,-927.74],
  [2016,569.74,-641.04,-962.63],
  [2026,746.31,-559.85,-929.23],
  [2034,914.83,-490.31,-886.74],
  [2043,1106.16,-463.6,-824.4],
  [2056,1403.89,-436.67,-783.61],
  [2057,1426.67,-434.76,-782.07],
  [2073,1789,-406.38,-781.4],
  [2080,1958.49,-388.83,-782.47],
  [2100,2468.74,-334.77,-764.27],
  [2117,2904.84,-254.5,-735.3],
  [2140,3480.72,-143.86,-638.51],
  [2188,4120,-150,-476],
  [2233,4560,91,-143],
  [2324,5140,426,1136],
  [2384,5460,494,1976]],
 [[1978,249.42,-411.04,-775.48],
  [1996,323.55,-629.5,-897.18],
  [2016,426.47,-743.73,-1040.46],
  [2026,504.96,-755.19,-1063.88],
  [2036,640.57,-719.81,-1032.99],
  [2049,970.6,-593.61,-908.38],
  [2056,1146.21,-529.24,-838.78],
  [2072,1488.44,-463.14,-722.05],
  [2084,1785.15,-422.03,-697.31],
  [2096,2103.96,-380.81,-684.75],
  [2108,2398.07,-329.38,-664.5],
  [2117,2638.59,-282.39,-638.03],
  [2140,3344.24,-132.49,-512.48],
  [2188,3983,-108,-322],
  [2233,4423,133,11],
  [2324,5003,468,1290],
  [2384,5323,536,2130]],
 [[1978,211.82,-378.7,-781.74],
  [1996,236.55,-622,-935.09],
  [2016,253.27,-806.23,-1081.17],
  [2036,329.28,-876.09,-1219.04],
  [2056,508.71,-856.65,-1198.85],
  [2068,667.2,-790.27,-1160.4],
  [2076,801.52,-714.44,-1098.91],
  [2088,1074.16,-528.91,-925.51],
  [2096,1281.95,-426.05,-823.41],
  [2106,1531.22,-384.32,-771.89],
  [2117,1825.66,-360.67,-724.17],
  [2140,2602.06,-217.59,-497.06],
  [2188,3717,-258,-417],
  [2233,4157,-17,-84],
  [2324,4737,318,1195],
  [2384,5057,386,2035]]
]
const fps=24000/1001
// Match position and tangent at the lane entrance. Each component is
// measured from free drift, with zero added velocity at ignition.
function launchTrack(launch,i){
 const keys=lanes[i],end=keys[1][0]/fps,span=end-launch.ignition
 const point=k=>V(...keys[k].slice(1))
 const offset=point(1).sub(coast(launch,end))
 const tangent=point(2).sub(point(0)).multiplyScalar(fps/(keys[2][0]-keys[0][0]))
 const impulse=tangent.sub(launch.vel).multiplyScalar(span)
 const power=Math.max(2,4-i)
 return t=>{
  if(t>=end)return path(keys,t*fps)
  const p=coast(launch,t)
  if(t<=launch.ignition)return p
  const u=(t-launch.ignition)/span
  const component=(d,v,n)=>u**n*(d+(1-u)*(n*d-v))
  p.x+=component(offset.x,impulse.x,power)
  p.y+=component(offset.y,impulse.y,power)
  p.z+=component(offset.z,impulse.z,2)
  return p
 }
}
function flightPath(i,t,launch){
 const sign=i%2?1:-1,lane=Math.floor(i/2)-1.5,w=lane*83
 if(t<muster){
  if(t>=arrive)return narnAt(t).add(formUp(i,t))
  const offset=formUp(i,arrive)
  if(t>=transfer)return rendezvous(T.MathUtils.smootherstep(t,transfer,arrive)).add(offset)
  const outbound=launch.track(t)
  if(t<=97.9)return outbound
  return outbound.lerp(rendezvous(0).add(offset),ease(t,97.9,transfer))
 }
 const release=releaseTime(i)
 if(t<=release)return inFormation(i,t)
 if(i>=5)return rescuePosition(i,t)
 if(i&&t>=246)return escort(i,t)
 const join=()=>[245,246,247].map(t=>[t,...escort(i,t).toArray()])
 // Two Furies fly past the lens towards the Centauri position, just
 // outside frame. They lead the other three over the bow, then swing
 // wide to rejoin the head of the convoy.
 if(i===1||i===4){
  const d=i===1?0:1
  return path([
   [release-.1,...inFormation(i,release-.1).toArray()],[release,...inFormation(i,release).toArray()],
   [200,1340+245*d,-320+168*d,9680+380*d],[205,-10230+142*d,713+139*d,10200+281*d],
   [208.33,-16188+61*d,1242-93*d,10987+176*d],[209.46,-17506+61*d,1424-60*d,11082+71*d],
   [209.94,-18070+61*d,1475-35*d,11130+15*d],
   [210.38,-18583+61*d,1495-16*d,11120-26*d],[210.86,-19129+67*d,1510+9*d,11120-64*d],
   bow(214,-286+262*d,335+89*d,1970+96*d),
   bow(216.6,-166+189*d,231-17*d,1170+75*d),
   bow(219.6,-153+166*d,133+36*d,441+72*d),
   bow(221.71,-187+204*d,177+37*d,-44+77*d),
   bow(223.7,-276+351*d,257+55*d,-529+94*d),
   [229,-22060+489*d,2480+d*237,14220+246*d],
   [235,-13610-820*d,3104-386*d,16720+130*d],...join()],t)
 }
 const at=(time,p,x,y,z)=>[time,p.x+x,p.y+y,p.z+z]
 // Cross the line of fire *ahead* of the bow. Maintain three different
 // elevations and nose-to-tail spacing all the way over the dorsal fin.
 const x=i===0?-110:i===2?128:-55,y=i===0?92:i===2?117:158,z=i===0?0:i===2?55:146
 return path([
  [release-.1,...inFormation(i,release-.1).toArray()],[release,...inFormation(i,release).toArray()],
  ...(i===0?[at(200.6,narnAt(200.6),-64,543,-282)]:[]),
  ...(i===2?[at(201,narnAt(201),576,-465,-281)]:[]),
  at(203,narnAt(203),510+w,i===2?-244:200+sign*125,292+lane*123),
  at(205,narnAt(205),420+w,i===2?-145:251+sign*146,423+lane*105),
  at(208,narnAt(208),286+w,435+sign*170,686+lane*163),
  // Establish a single inbound tangent well before the camera picks up
  // the lead element. Taper the spacing and braking into the bow pass.
  bow(213,x*.62-97,y+245,9800+z),
  bow(214.2,x*.53-42,y+210,5850+z),
  bow(215.3,x*.52-19,y+171,3310+z),
  bow(216.7,x*.65+16,y+96,1530+z),
  bow(217.8,x*.76+5,y+48,990+z),
  bow(219.6,x*1.13,y+16,620+z),
  bow(221.71,x,y,144+z),bow(223.7,x*.83,y+19,-434+z),
  ...(i?[[229,-23070+w,1640+sign*124,13600+w],[238,-17050+w,2540+sign*143,16230+w],...join()]:[
   bow(228,-186,292,-1284),bow(237,468,164,-1460),
   ...passes[0],
   bow(255,669,391,-2830),
   [269,-13830+w,830+sign*71,8630+w],[281,-1570+w,607+sign*65,790+w]])],t)
}
// Each pilot lines up on a fixed patch of the Primus, fires in pairs and
// pulls out before the target passes underneath. The Furies can translate
// independently of their noses. Times and aim points are in seconds/metres.
const strafingRuns=[
 // pilot, first shot, spacing, pairs, Centauri surface point
 [0,218.66,.354,8,-111,13.25,-14],
 [2,218.81,.332,10,145,8.21,-15],
 [1,218.97,.317,4,-133,10,-14],
 [4,219.10,.347,4,21,9.40,0],
 [3,219.27,.376,9,-55,12.12,0],
 [0,241.97,.289,3,145,5.16,90],
 [8,244.98,.331,3,-75,37.09,-44],
 [0,245.13,.295,3,0,18.78,-44],
 [10,245.27,.302,3,76,38.39,-76]
]
function planGunnery(all){
 const speed=1920
 for(const f of all)f.runs=[]
 for(const [i,start,cadence,count,x,y,z] of strafingRuns){
  const f=all[i],shots=[],end=start+cadence*(count-1)
  const position=t=>f.route?path(f.route,t):flightPath(i,t,f.launch)
  const target=t=>V(x,y,z).applyQuaternion(primusAttitude(t)).add(primusAt(t))
  function intercept(t,pos){
   // Match the player's rounds. Subtract the fighter's inherited
   // displacement from the lead point before pointing the guns.
   const drift=position(t+.036).sub(pos).divideScalar(.036)
   let aim=target(t),duration=0
   for(let j=0;j<5;j++){
    duration=pos.distanceTo(aim)/speed
    aim=target(t+duration).addScaledVector(drift,-duration)
   }
   return {aim,drift}
  }
  const run={start,end,shots,intercept}
  f.runs.push(run)
  for(let j=0;j<count;j++){
   const at=start+j*cadence,pos=position(at),{aim,drift}=intercept(at,pos)
   const q=firingAttitude(at,i,pos,aim)
   for(const side of [-1,1]){
    const upper=j%2===1
    const muzzle=furyMuzzle(side,upper)
    const origin=muzzle.clone().applyQuaternion(q).add(pos)
    // A parallel bore on either side of the canopy. Freeze the entire
    // flight line at release, even when seeking or switching cameras.
    const distance=pos.distanceTo(aim)+muzzle.z
    const duration=distance/speed
    const stop=V(0,0,-distance).applyQuaternion(q).add(origin).addScaledVector(drift,duration)
    shots.push({at,upper,side,origin,stop,duration,drift})
   }
  }
 }
}
function firingAttitude(t,i,pos,aim){
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(pos,aim,Y))
 return q.multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),bankAngle(t,i)))
}
const bankAngle=(t,i)=>.39*Math.sin(.78*t+i)+.27*Math.sin(t*.21+i)
function sorties(scene,bay){
 const fleet=[]
 const line=launchLine(bay)
 for(let i=0;i<7;i++){
  const o=parkedAurora(scene,i),launch=line.manifest[i]
  launch.track=launchTrack(launch,i)
  const track={active:false,id:'zeta'+i,label:'ZETA 0'+(i+1),point:o.position,att:o.quaternion,velocity:V(),radius:9}
  fleet.push({o,launch,track,drives:escortDrives(scene,o)})
 }
 const all=fleet.slice()
 for(let i=1;i<passes.length;i++){
  const o=parkedAurora(scene,all.length),route=relief(i)
  const track={active:false,id:'relief'+i,label:'COVER 0'+i,point:o.position,att:o.quaternion,velocity:V(),radius:9}
  all.push({o,track,route,launch:{at:route[0][0]},drives:escortDrives(scene,o)})
 }
 planGunnery(all)
 // A cut forward along the flight to the far limb, before the cutaway
 // to the Primus. Stage only the film insert here. move() samples the
 // continuous routes for piloting, the free camera and the flight map.
 const course=V(1,-.056,.013).normalize(),across=course.clone().cross(Y).normalize()
 const normal=across.clone().cross(course)
 const heading=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(V(),course,Y))
 // Metres along, above and across the course. Stagger each pair
 // independently while keeping a constant velocity across the wing.
 const formation=[
  [68,-4,0],
  [22,13,-47],  [16,-23,44],
  [-34,33,-90], [-30,-33,89],
  [-79,54,-139],[-84,-44,135]
 ]
 let passing=false
 function transit(age){
  passing=true
  const centre=course.clone().multiplyScalar(12550+596*age)
  const point=(x,y,z)=>centre.clone().addScaledVector(course,x).addScaledVector(normal,y).addScaledVector(across,z)
  for(const [i,{o,track}] of fleet.entries()){
   o.position.copy(point(...formation[i]))
   track.velocity.copy(course).multiplyScalar(596)
   o.quaternion.copy(heading)
   o.rotateZ(.22+.15*Math.sin(i*1.3+age*.316))
  }
  return point
 }
 function move(t){
  passing=false
  line.stage(t)
  for(const [i,{o,launch,track,route}] of all.entries()){
   const through=screen[i]&&t>=246&&escort(i,t).z>=gateCentre.z+throatDepth
   o.visible=track.active=t>=launch.at&&!through
   if(o.visible){
    const at=t
    o.position.copy(route?path(route,at):flightPath(i,at,launch))
    // Follow the armour's perspective contraction in the throat.
    const outbound=screen[i]&&t>246
    const scale=outbound?projectDeparture(o.position):1
    o.scale.setScalar(scale)
    const next=route?path(route,at+.036):flightPath(i,at+.036,launch)
    if(outbound)projectDeparture(next)
    track.velocity.subVectors(next,o.position).divideScalar(.036)
    const joined=ease(t,113,116.5)*(1-ease(t,releaseTime(i),releaseTime(i)+1.45))+(screen[i]?ease(t,242,245.6):0)
    if(t>=muster&&t<releaseTime(i)&&!sweeping(i,t))track.velocity.copy(narnVelocity(t))
    if(!route&&i>=5&&t>breakTime)o.quaternion.copy(rescueAttitude(i,t))
    else if(joined<1){
     o.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(track.velocity.clone().negate(),V(),Y))
     o.rotateZ(bankAngle(t,i))
     for(const run of all[i].runs){
      const {start,end,intercept}=run
      if(t<start-.94||t>end+.9)continue
      const lock=ease(t,start-.94,start)*(1-ease(t,end,end+.9))
      // Hold the last aim through the break so a passing target never
      // spins the fighter around to track back underneath its hull.
      const at=Math.min(t,end)
      const p=t<=end?o.position:route?path(route,end):flightPath(i,end,launch)
      o.quaternion.slerp(firingAttitude(at,i,p,intercept(at,p).aim),lock)
     }
    }
    // Thrusters carry the fighters sideways into their slots while the
    // noses stay pointed along the cruiser, even at zero relative speed.
    if(t>=arrive&&t<muster){
     const bank=(i%2?1:-1)*.29*Math.sin(pi*ease(t,arrive,113.8))
     o.quaternion.copy(narnAttitude(t)).multiply(squadronTurn)
     o.rotateY(-.25*Math.sin((i+1)*2)*Math.sin(pi*ease(t,arrive,115)))
     o.rotateZ(bank)
    }else if(joined>0)o.quaternion.slerp(narnAttitude(t).multiply(squadronTurn),joined)
    if(screen[i])o.rotateZ(.67*ease(t,245,248.8))
    if(!route&&t<2014/fps){
     // Hold a single bank into the exit bearing. The inherited sideways
     // velocity is not an instruction to turn back toward the station.
     const lead=(i<3?1983:1997+5*(i-3))/fps
     if(t<lead){
      const target=firingAttitude(lead,i,launch.track(lead),launch.track(lead+.036))
      target.slerp(o.quaternion,ease(t,lead-.46,lead))
      o.quaternion.copy(coastAttitude(launch,t)).slerp(target,ease(t,launch.ignition,lead))
     }
    }
   }
  }
 }
 function draw(t,fx,camera,fullDetail){
  line.lamps(t,fx)
  engineHit(t,fx)
  for(const [i,{o,launch,drives}] of all.entries()){
   if(!o.visible){drives(t,camera,0,false);continue}
   const d=camera.position.distanceTo(o.position)
   if(!fullDetail&&d>96000){drives(t,camera,0,false);continue}
   const convoy=screen[i]&&t>=246
   const power=(convoy?.62*Math.sqrt(o.scale.x):1)*(.87+.021*Math.sin(t*14+i))*ease(t-(launch.ignition??launch.at),0,.2)
     *(1-.55*ease(t,114,117)+.19*ease(t,141.66,145)+.36*ease(t,releaseTime(i),releaseTime(i)+1))
     *(i===5?1-ease(t,strikeTime,strikeTime+.26):1)
   const distant=fullDetail?0:ease(d,310,530)
   drives(t,camera,power*(1-distant),i===5&&t>=strikeTime,convoy?ease(t,246,248.8):0)
   // All scatter originates on a live nacelle. A single distant sprite
   // at the ship centre used to look like a fifth drive between the wings.
   const sweep=sweeping(i,t)&&d>150&&d<1850
   const strafe=i===0&&t>241.9&&t<243.72
   const pass=d>164&&(t>82.8&&t<88.338&&d<3900||d<3400&&(t>=arrive&&t<muster||t>=202.66&&t<255))
   if(convoy&&d>240&&power>0){
    const gain=ease(d,240,700)*power
    for(const side of [-1,1])for(const row of [-1,1]){
     const port=o.localToWorld(V(side*6.648,row*3.004,3.87))
     fx.glow(port,8*o.scale.x,0x83c8ff,2.4*gain)
    }
   }
   if(!convoy&&power>0&&(pass||sweep||strafe||distant)){
    const rear=V(0,0,1).applyQuaternion(o.quaternion)
    const facing=ease(rear.dot(camera.position.clone().sub(o.position).normalize()),-.12,.8)
    const gain=power*(pass?.64*facing:0)+distant*power*.53+
     (sweep?.61:0)+(strafe?.67*ease(t,241.9,242.29)*(1-ease(t,243.04,243.72)):0)
    if(gain>.01)for(const x of [-1,1])for(const y of [-1,1]){
     if(i===5&&t>=strikeTime&&x<0&&y>0)continue
     const nozzle=o.localToWorld(V(6.648*x,3.004*y,3.87))
     fx.glow(nozzle,Math.min(11,Math.max(4.6,d*.011)),0x76b7ff,gain)
    }
   }
   if((i===0||i>=7)&&t>=246.14&&t<249.34&&d<680){
    const gain=ease(t,246.14,247.58)*(1-ease(t,248.65,249.34))
    const rear=V(0,0,1).applyQuaternion(o.quaternion)
    const visible=ease(rear.dot(camera.position.clone().sub(o.position).normalize()),-.16,.71)
    const hot=power*gain*visible*(1-.72*ease(t,247.92,248.55))
    for(const side of [-1,1]){
     const pod=o.localToWorld(V(side*6.6,2.9,3))
     fx.glow(pod,14,0x68bcff,1.73*hot)
     fx.glow(pod,57,0x2c76ff,.53*hot)
    }
   }
   let flash=0
   for(const {start,end,shots} of all[i].runs){
    if(t<start||t>end+1)continue
    for(const {at,upper,side,origin,stop,duration,drift} of shots){
     const age=t-at
     if(age<0||age>Math.max(.09,duration))continue
     fx.bolt(origin,stop,age,duration,0x5fcfff,.092,.0012,drift)
     if(age<.09){
      const p=o.localToWorld(furyMuzzle(side,upper))
      const close=ease(d,18,65),fade=1-age/.09
      flash=Math.max(flash,1-ease(age,.041,.09))
      fx.glow(p,1.18+3.28*close,0x75ecff,(2.1+1.2*close)*fade)
      if(d<90)fx.light(p,0x50cfff,6,.071*fade)
     }
    }
   }
   all[i].o.fit.flash(flash)
  }
 }
 return {move,draw,fleet,all,transit,get passing(){return passing}}
}

function damage(scene){
 const scar=group(scene)
 const pebble=new T.DodecahedronGeometry(1)
 for(let i=0;i<67;i++){
  const p=V(-64-63*noise(i+93),383+noise(i+52)*3,76+41*noise(i+71))
  const o=mesh(scar,pebble,i%6?0x1d1718:mat(0x241813,{emissive:0xff4307}),...p.toArray())
  o.scale.set(3+10*noise(13+i),3.7,3+13*noise(i+87))
 }
 batch(scar)
 const parts=new T.InstancedMesh(pebble,new T.MeshStandardMaterial({color:0x585451,metalness:.45}),265)
 parts.frustumCulled=false;scene.add(parts)
 const piece=new T.Object3D()
 function debris(at,age,size,count,seed){
  if(age<0)return
  for(let j=0;j<count;j++){
   const i=j*18+seed,s=size*(.03+noise(i+3)**4)
   piece.position.set(noise(i)*2-1,noise(i+1)*2-1,noise(i+2)*2-1).multiplyScalar(size*(1.7+age*9)*(.21+noise(i+8))).add(at)
   piece.rotation.set(age*noise(i+4),age*noise(i+5),age*noise(i+11))
   piece.scale.set(s*.73,s*.28,s*1.7);piece.updateMatrix()
   parts.setMatrixAt(parts.count++,piece.matrix)
  }
 }
 return (t,P,fx)=>{
  scar.visible=t>=224.72
  parts.count=0
  debris(pier,t-224.83,3.5,44,164)
  debris(pier,t-226.85,6,53,933)
  debris(P.position,t-271.8,12,126,120)
  if(parts.count)parts.instanceMatrix.needsUpdate=true
  const blast=(o,x,y,z,start,r,life,s)=>fx.burst(o.localToWorld(V(x,y,z)),t-start,r,s,life)
  fx.burst(pier,t-226.49,134,68,2.32)
  if(t>226.36&&t<227.87){
   const f=ease(t,226.36,226.69)*(1-ease(t,226.86,227.87))
   const front=pier.clone().add(V(-37,-38,38))
   fx.glow(front,970,0xff6909,2.75*f);fx.glow(front,436,0xffe481,6*f);fx.light(front,0xff7114,418,2*f)
  }
  for(let i=0;i<8;i++){
   const s=228.6+i*1.72
   fx.burst(pier,t-s,13,99+i,1.1)
  }
  for(const [j,[at,x,y,z,size,duration]] of [
   // Dorsal surface points on the print. Above the final flash, the
   // expanding wreck supplies the remaining centres of detonation.
   [221.89,145,8.21,-15,55,2.1],[222.43,83,11.6,25,50,1.52],
   [239.88,-101,4.6,70,47,1.37],[240.24,-45,10.52,28,57,1.22],[240.95,7,18.78,-50,46,1.5],
   [241.68,109,15.7,-50,52,2.16],[242.37,57,11.87,4,74,1.95],[243.14,-66,8.88,167,51,1.73],
   [243.48,83,7.83,114,86,1.82],[245.52,105,16.12,-18,43,1.3],
   [246.18,76,38.39,-76,38,1.24],[246.32,89,18.81,-58,39,1.33],
   [259,125,11.98,-32,39,2],[261.7,85,28.01,-44,45,1.32],[264.93,148,4.49,-22,96,1.62],
   [266.14,74,29.7,-30,45,1.86],[268.1,64,13.12,63,46,1.75],[269.28,124,12.29,-28,84,1.14],
   [269.64,-51,22.23,-26,87,1.7],[270.53,-15,13.37,55,114,2.6],[271.43,44,7.28,5,200,2.9],
   [272.19,-68,24.97,-56,171,2.17],[272.93,46,8.02,20,235,2.7],[273.91,0,47,0,493,3.6],
   [274.72,-70,24,-35,298,3.61],[275.46,159,5,95,328,3.21],[275.12,-131,108,-108,302,2.95]
  ].entries())if(t>=at&&t<at+duration)blast(P,x,y,z,at,size,duration,j+27)
  if(t>=222&&t<273.95)for(let i=0;i<4;i++){
   const x=i%2?120:104
   if(i>1&&t<240)continue
   const point=P.localToWorld(V(i>1?-x:x,[2.22,4.55,17.53,13.51][i],12-i*17))
   fx.glow(point,40+12*Math.cos(t*13+i),0xff3d09,.95)
   fx.burst(point,(t+.3*i)%.86,12+4*i,92+i,.86)
  }
 }
}

export function makeStage(ctx,assets){
 const {world,rotor,space,stars,inputs,craft,grid}=ctx
 const scene=new T.Scene(),fx=fireworks(scene,inputs),sky=nightSky(scene,stars)
 const p=cruiser(scene,assets,false),n=cruiser(scene,assets,true),P=p.root,N=n.root
 const wing=sorties(scene,rotor.bay),hits=damage(scene),fire=crossfire(p)
 const gate=space.getObjectByName('Epsilon relay')
 const {sun,fill:wash,hemi:fill}=orbitalLights(scene)
 const open=breach(scene,stars,inputs.gateFlashes),out=vortex(scene,inputs.gateFlashes,true,gateCentre,wellDepth)
 const pierBreak=brokenPier(scene,rotor)
 const tracks=[p.track,n.track,...wing.all.map(f=>f.track)]
 const visible=(eye,track)=>track.active&&limbClearance(eye,track.point)>0
 const props={scene,p,n,P,N,grid,wing,fx,tracks,rotor,gate,start,fire,visible}
 // During the action the dark glazing clears only in muzzle flashes.
 const sharedFighters=[craft,...rotor.bay.cells.map(cell=>cell.fighter)]
 let restore,oldAngle,oldBay,fullDetail=false
 function enter(exporting=false){
  fullDetail=exporting
  for(const fighter of sharedFighters)fighter.fit.flash(0)
  // Zeta flies independently of the station detail controller. Three.js
  // would otherwise switch these LOD nodes back to proxies during render.
  for(const {o} of wing.all){
   o.autoUpdate=!fullDetail
   if(fullDetail)o.levels.forEach(({object},i)=>object.visible=i===0)
  }
  rotor.warPaint.value=1;grid.deploy()
  oldAngle=rotor.rotation.z;oldBay=rotor.bay.number
  restore=[world,gate,craft,space.getObjectByName('SA-23E thrust')].map(o=>attach(scene,o))
  rotor.bay.select(0);rotor.bay.reset()
 }
 function leave(){
  for(const fighter of sharedFighters)fighter.fit.restore()
  rotor.warPaint.value=0;rotor.gates.seal(0)
  pierBreak.restore()
  restore.reverse().forEach(fn=>fn());rotor.rotation.z=oldAngle
  grid.standby()
  rotor.bay.select(oldBay-1);rotor.bay.reset()
 }
 function move(t){
  rotor.rotation.z=phase(t)
  // The drive spins up after the order, then the bolt hits at 183.72.
  // Integrate a short acceleration ramp and hold cruise to the impact.
  const u=T.MathUtils.clamp((t-181.06)/2.66,0,1)
  const ramp=.16
  rotor.gates.lock.signal(t)
  rotor.gates.seal((u<ramp?u*u/(2*ramp):u-ramp/2)/(1-ramp/2))
  pierBreak.pose(t)
  P.position.copy(primusAt(t));N.position.copy(narnAt(t))
  p.track.velocity.subVectors(primusAt(t+.04),P.position).multiplyScalar(25)
  n.track.velocity.copy(narnVelocity(t))
  P.visible=t>=20.58;N.visible=t<clearGate
  P.quaternion.copy(primusAttitude(t))
  N.quaternion.copy(narnAttitude(t))
  props.energy=out(t>245?t-244.5:0,true,10.93)
  grid.move(t,P.position);wing.move(t)
  p.locate(t,P.position.clone().sub(start).dot(travel))
  n.locate(t,t<245?9999:gateCentre.z+throatDepth-N.position.z)
 }
 function effects(t,camera,film){
  fx.begin(camera)
  // Only the original flak insert has a cropped-out gate.
  gate.visible=!film||t<200.658||t>=202.66
  if(film)direct(props,t,camera)
  // Epsilon III blocks the key throughout the hold, rendezvous and
  // ignition. Fade the lighting locally so the station and Primus
  // cutaways stay sunlit and the free camera can follow the escort.
  const eclipse=(1-ease(camera.position.distanceTo(N.position),12000,48000))*
   (1-ease(t,147.08,150.75))
  const reflected=ease(t,262.11,264.03)*(1-ease(t,271.9,274.2))
  sun.intensity=3.78*(1-eclipse)
  wash.position.set(.32-.13*eclipse,.47+.35*eclipse,.79-1.51*eclipse)
  wash.intensity=wing.passing?1.66:.84-.23*eclipse+1.18*reflected
  fill.intensity=wing.passing?.51:.28-.065*eclipse+.68*reflected
  camera.updateMatrixWorld()
  // The film stage has its own lights. Keep the red wash fixed to
  // the tunnel, with a smaller light outside the two sliding plates.
  if(camera.position.distanceToSquared(V(0,0,80))<550*550){
   fx.light(rotor.localToWorld(V(0,0,923.28)),0xff151e,102,.72)
   fx.light(rotor.localToWorld(V(0,0,929.1)),0xff211b,55,.52)
  }
  open(t,fx);pierBreak.effects(t,fx)
  if(t>273.88&&t<276.9&&+inputs.effectsWar.value===2){
   const f=ease(t,273.88,274.34)*(1-ease(t,274.34,276.9))
   fx.glow(P.position,4010,0xffac46,4*f)
   fx.glow(P.position,2160,0xffffd6,6*f)
  }
  p.update(t,camera,fx,.87-.63*ease(t,25,32)-.23*ease(t,241,264),fullDetail)
  n.update(t,camera,fx,ease(t,141.31,141.72)*(1.19-.28*ease(t,141.74,142.48)+.013*Math.sin(t*11)),fullDetail)
  wing.draw(t,fx,camera,fullDetail)
  grid.fire(t,P.position,fx,camera.position)
  fire.draw(t,N,fx);hits(t,P,fx)
  if(t>255.4&&t<256.63)fx.glow(gateCentre.clone().add(V(0,0,wellDepth)),2330,0xff9878,3.7*Math.sin((t-255.4)/1.23*pi))
  // All objects, the planet and the background retain their own world axes.
  camera.updateMatrixWorld()
  sky(camera)
 }
 return {...props,enter,leave,move,effects,pierBreak,get fullDetail(){return fullDetail},get gatePower(){return props.energy}}
}
