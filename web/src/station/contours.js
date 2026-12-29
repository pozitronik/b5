import {railHeight} from './ports.js'
import {captureZ,outline,finZ,spine,cargo,rimBack,rimFront,rimRadius,rimBore,vaneCount,supportRings,vaneRadius,disconnectZ} from './profile.js'
import {T,V,tau} from '../render/model.js'
import {planetCentre,planetRadius,gateCentre,gateBlade,vaneAngle,gatePitch} from '../world/orbit.js'
import {scale} from './space.js'
import {patrolEnd} from '../flight/patrol.js'
import {projectExit} from '../world/omega.js'

// Reduced line models in the same world frame as the flight scene. Draw
// structural cross sections, not triangle edges from the textured meshes.
function wire(){
 const parts=[[],[],[]]
 function path(points,ink=1){
  for(let i=1;i<points.length;i++)parts[ink].push(...points[i-1],...points[i])
 }
 function ring(x,y,z,r,n=12,ink=1){
  const pts=[]
  for(let j=0;j<=n;j++)pts.push([x+r*Math.cos(j*tau/n),y+r*Math.sin(j*tau/n),z])
  path(pts,ink)
 }
 function shell(stations,n=12,x=0,y=0,ink=1){
  for(const [z,r] of stations)ring(x,y,z,r,n,ink)
  for(let i=0;i<n;i++){
   const a=i*tau/n
   path(stations.map(([z,r])=>[x+r*Math.cos(a),y+r*Math.sin(a),z]),i%2?0:ink)
  }
 }
 function block(x,y,z,w,h,d,ink=1){
  const end=k=>[[-1,-1],[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j])=>[x+i*w/2,y+j*h/2,z+k*d/2])
  const a=end(-1),b=end(1)
  path(a,ink);path(b,ink)
  for(let i=0;i<4;i++)path([a[i],b[i]],ink)
 }
 return {path,shell,block,ring,parts}
}
function station(){
 const m=wire(),bow=wire()
 m.shell(outline.filter(([z],i)=>i%2===0||[9,43,110,143,275,277,376,450,541,613,687].includes(z)||z>758),16)
 for(const z of supportRings)m.ring(0,0,z,vaneRadius,18)
 for(let i=0;i<vaneCount;i++){
  const a=i*tau/vaneCount,x=-Math.sin(a),y=Math.cos(a)
  m.path([[16*x,16*y,143],[vaneRadius*x,vaneRadius*y,143],
   [vaneRadius*x,vaneRadius*y,275],[16*x,16*y,275]])
 }
 m.ring(0,0,disconnectZ,22,16,0)
 bow.shell([[rimBack,rimRadius],[rimFront,rimRadius-.51],[rimFront,rimBore],[924.4,17.12]],24)
 for(const a of [-1,1]){
  bow.block(0,a*12,925,5.2,15,1.6)
  bow.block(a*14,0,925,11,4.2,2)
  bow.block(a*9,0,934,1.8,7,10,2)
  m.block(a*10,railHeight,935,7,4,94,1)
  m.block(a*62,0,433,12,13,167)
  m.path([[a*20,0,284],[a*62,0,353],[a*30,0,353]])
  for(let j=0;j<3;j++)for(const s of [-1,1]){
   const x=a*(62+j*2),z=finZ[j]
   m.path([[x,0,z],[x,s*28,z-17],[x,s*150,z-6],[x,s*150,z+6],[x,s*28,z+17],[x,0,z]],2)
   for(let y=33;y<150;y+=27)m.path([[x,s*y,z-20+y*.093],[x,s*y,z+20-y*.093]],0)
  }
 }
 bow.block(0,0,927,14,7,3,2)
 bow.block(0,0,929,8,3.3,.7)
 for(const s of [-1,1])m.path(spine.map(([z,h])=>[0,h+5*s,z]))
 for(const z of cargo)m.block(0,65,z,35,17,19,0)
 m.block(0,33,918,29,25,7)
 for(let i=0;i<4;i++){
  const a=i*tau/4,p=(r,z)=>[r*Math.cos(a),r*Math.sin(a),z]
  bow.path([p(44,768),p(47,777),p(46,792)],0)
  for(const s of [-1,1]){
   const b=a+tau/8+s*.14
   bow.path([[33,811],[33,848],[42,875],[42,885],[35,894]]
    .map(([r,z])=>[r*Math.cos(b),r*Math.sin(b),z]))
  }
 }
 return [m.parts,bow.parts]
}
function gate(){
 const m=wire()
 for(let i=0;i<4;i++){
  const a=i*tau/4,u=Math.cos(a),v=Math.sin(a)
  const p=(x,y,z)=>[u*x-v*y,u*y+v*x,z]
  m.block(...p(0,770,0),92,92,2484,2)
  for(let n=-3;n<=3;n++){
   const z=gatePitch*n
   m.block(...p(0,770,z),120,120,107)
   for(const s of [-1,1]){
    const fin=gateBlade.map(([d,w])=>p(s*(46+d*Math.cos(vaneAngle)),761-d*Math.sin(vaneAngle),z+w))
    m.path([...fin,fin[0]])
   }
  }
 }
 return m.parts
}
function omega(){
 const m=wire(),wheel=wire()
 m.block(0,0,-580,175,176,224,2)
 m.block(0,0,-506,168,139,90)
 for(const s of [-1,1]){
  const x=80*s
  m.path([[x,-72,-692],[x,-196,-689],[x,-156,-544],[x,-75,-495],[x,-72,-692]],2)
  m.path([[x,-196,-689],[-x,-196,-689]])
  m.path([[x,92,-551],[x,173,-550],[x,173,-544]])
  m.path([[x,0,-528],[s*136,0,-528]])
  m.path([[x*.36,-131,-689],[x*.36,-131,-857]])
  for(const k of [-1,1])m.shell([[487,39],[648,46],[754,45],[835,35]],8,s*50,k*45)
  wheel.block(0,s*157,-149,167,278,321,2)
  for(let j=0;j<4;j++)wheel.block(0,s*(100+j*60),-149,181,26,338)
 }
 m.shell([[-495,74],[-329,58],[-324,76],[27,76],[32,60],[350,76],[480,111]],8)
 m.block(0,0,489,198,201,65,2)
 return [m.parts,wheel.parts]
}
// SA-23E in metres, nose along -Z. Keep the nacelles and four wings
// legible even when the complete textured model is only a few pixels wide.
function aurora(){
 const m=wire()
 m.shell([[-5.2,.68],[-2,1.36],[2.45,.92]],5)
 for(const i of [-1,1])for(const j of [-1,1]){
  const p=(x,y,z)=>[x*i,y*j,z]
  m.path([p(.7,.45,-2.6),p(6.77,2.99,-1.45),p(6.77,2.99,2.2),p(.7,.45,1.15)])
  m.path([p(1.1,1,-2),p(6.45,3.35,-1.3),p(1.1,1,1.05)])
  m.block(...p(6.77,2.99,.46),1.74,1.58,6.4)
  m.path([p(7.44,3.42,-1.8),p(9,4.45,2.85),p(7.44,3.42,2.1)])
 }
 return m.parts
}

// Reorient the visible cap toward the pilot. Rebuild the rings only
// when a change of altitude moves the horizon appreciably.
const north=V(0,1,0)
let lastHorizon=-1,globe
function planet(eye){
 const horizon=Math.acos(Math.min(1,planetRadius/eye.distanceTo(planetCentre)))
 if(Math.abs(lastHorizon-horizon)<.0001)return globe
 lastHorizon=horizon
 const m=wire(),r=planetRadius
 const at=(a,b)=>[r*Math.sin(a)*Math.cos(b),r*Math.sin(a)*Math.sin(b),r*Math.cos(a)]
 for(let i=0;i<40;i++)m.path(Array.from({length:13},(_,j)=>at(horizon*j/12,tau*i/40)),0)
 for(let i=1;i<=6;i++)m.path(Array.from({length:81},(_,j)=>at(horizon*i/6,tau*j/80)),i===6?1:0)
 globe=m.parts
 return globe
}
function capital(narn){
 const w=wire()
 if(narn){
  w.shell([[-540,55],[-340,99],[-60,210],[130,184],[670,42]],6)
  for(const s of [-1,1])w.path([[s*80,0,-654],[s*395,0,-168],[s*190,0,-61],[s*80,0,-654]],2)
 }else{
  w.shell([[-350,4],[-103,31],[0,49],[186,32]],6)
  for(const s of [-1,1]){
   w.path([[s*70,0,-165],[s*225,0,0],[s*108,0,129],[s*56,0,367],[s*30,0,45],[s*70,0,-165]],2)
   w.path([[s*80,75,-48],[s*80,-75,-48]])
  }
 }
 return w.parts
}
const centauri=capital(false),narnCruiser=capital(true)
const [b5,rotating]=station(),relay=gate(),[hull,drum]=omega(),fury=aurora()
const courier=wire(),ranger=wire(),sharlin=wire(),raider=wire()
courier.shell([[-21,3],[-15,5.2],[17,5.2]],8)
ranger.shell([[-129,.4],[-93,14],[-34,7],[26,17],[77,10],[129,.4]],6)
sharlin.shell([[-800,3],[-550,42],[-348,155],[-16,226],[177,163],[529,78],[800,.5]],8)
raider.shell([[-10,.25],[0,1.7],[6,1.5]],5)
for(const d of [-1,1]){
 courier.block(d*6,0,-1,5,8,25)
 for(const k of [-1,1])courier.ring(d*3.8,k*2.6,19,2,6)
 ranger.path([[10*d,5,65],[33*d,5,54],[61*d,0,18],[60*d,0,-30],[52*d,0,-8],[9*d,-5,-39],[21*d,-5,-6],[50*d,2,8],[25*d,8,27],[10*d,5,13]])
 raider.path([[0,0,-7],[11*d,-1,6],[0,0,6],[7*d,-.4,4],[0,0,-5]])
 sharlin.path([[110*d,-147,-280],[154*d,-397,-28],[246*d,-942,419],[154*d,-460,413],[111*d,-120,325]])
}
sharlin.path([[0,178,-270],[0,464,51],[0,942,419],[0,465,360],[0,160,310]])
const stationMatrix=new T.Matrix4().makeScale(scale,scale,scale).setPosition(0,0,-captureZ*scale)
const gateMatrix=new T.Matrix4().makeTranslation(...gateCentre.toArray())
const view=new T.Matrix4(),transform=new T.Matrix4(),model=new T.Matrix4(),rotate=new T.Matrix4()
const a=V(),b=V(),size=V()

export function contours(c,s){
 // Widen the common projection during sorties so both flanks fit on
 // the scope. The pilot's optical view and targeting ray stay unchanged.
 const formation=s.wingmen.some(w=>w.active)
 const spread=formation?T.MathUtils.smoothstep(patrolEnd-s.wingTime,0,1.4):0
 const focal=561-146*spread,cy=355-63*spread
 const layers=Array.from({length:5},()=>new Path2D())
 // The scope and the exterior use the same depth mapping inside the gate.
 function draw(lines,matrix,tunnel=null,mode=0,outline=null){
  for(let k=0;k<3;k++){
   const p=outline??layers[mode===1?Math.max(0,k-1):mode===2?k>0?4:3:k],v=lines[k]
   for(let i=0;i<v.length;i+=6){
    a.fromArray(v,i);b.fromArray(v,i+3)
    if(tunnel){projectExit(a,tunnel);projectExit(b,tunnel)}
    a.applyMatrix4(matrix);b.applyMatrix4(matrix)
    if(a.z> -2&&b.z> -2)continue
    if(a.z> -2)a.lerp(b,(-2-a.z)/(b.z-a.z))
    if(b.z> -2)b.lerp(a,(-2-b.z)/(a.z-b.z))
    const x=384-focal*a.x/a.z,y=cy+focal*a.y/a.z
    const u=384-focal*b.x/b.z,w=cy+focal*b.y/b.z
    if((x<0&&u<0)||(y<0&&w<0)||(x>768&&u>768)||(y>512&&w>512))continue
    p.moveTo(x,y);p.lineTo(u,w)
   }
  }
 }
 view.makeRotationFromQuaternion(s.inverse)
 view.setPosition(s.port)
 model.lookAt(s.ship,planetCentre,north).setPosition(planetCentre)
 draw(planet(s.ship),transform.multiplyMatrices(view,model))
 draw(b5,transform.multiplyMatrices(view,stationMatrix))
 draw(rotating,transform.multiply(rotate.makeRotationZ(s.stationAngle)))
 draw(relay,transform.multiplyMatrices(view,gateMatrix),null,s.gateEnergy||s.target?.visible&&s.target.position.distanceTo(gateCentre)<3100?1:0)
 if(s.gateEnergy>0){
  const jump=wire()
  jump.ring(0,0,0,617*s.gateEnergy,52,2)
  jump.ring(0,0,96*s.gateEnergy,496*s.gateEnergy,48,0)
  draw(jump.parts,transform)
 }
 if(s.target?.visible){
  model.makeRotationFromQuaternion(s.target.quaternion).setPosition(s.target.position)
  transform.multiplyMatrices(view,model)
  const tunnel=s.target.userData.tunnel
  draw(hull,transform,tunnel,2)
  draw(drum,transform.multiply(rotate.makeRotationZ(s.target.children[0].rotation.z)),tunnel,2)
 }
 c.fillStyle='#010905';c.fillRect(0,0,768,512)
 c.fillStyle='#2b673d'
 for(let x=24;x<768;x+=90)c.fillRect(x,0,2,512)
 for(let y=30;y<512;y+=90)c.fillRect(0,y,768,2)
 c.lineJoin='round';c.lineCap='round'
 for(let i=0;i<5;i++){
  c.strokeStyle=['#4d9e41','#b5ed48','#eeff87','#16c443','#61ff62'][i]
  c.lineWidth=[1.75,2.45,3.1,1.7,2.35][i]
  if(i){c.shadowColor=i>=3?'#14fa41':'#96ff29';c.shadowBlur=4}
  c.stroke(layers[i]);c.shadowBlur=0
 }
 // Fleet and exercise contacts use the same eye-space projection as the wireframes.
 for(const a of s.localTracks??[]){
  if(!a.active)continue
  model.makeRotationFromQuaternion(a.att).setPosition(a.point)
  const magnification=a.transitScale??1
  if(magnification<1)model.scale(size.setScalar(magnification))
  transform.multiplyMatrices(view,model)
  const e=transform.elements,z=-e[14]
  if(z<=0)continue
  const x=384+e[12]*focal/z,y=cy-e[13]*focal/z
  if(x<86||x>682||y<86||y>458)continue
  const locked=a.id===s.contact?.id
  c.strokeStyle=locked?'#ffca52':a.hostile?'#ff6044':'#baa5ff'
  // Distant contacts resolve to diamonds. Show an oriented frame once
  // the vessel spans enough pixels for the curved body to read clearly.
  const radius=focal*a.radius*magnification/z
  if(radius>16){
   const outline=new Path2D()
   const lines=a.id==='primus'?centauri:a.id==='gquan'?narnCruiser:a.hostile?raider.parts:a.id==='ranger'?ranger.parts:a.id==='minbari'?sharlin.parts:a.radius===9?fury:courier.parts
   draw(lines,transform,null,0,outline)
   c.lineWidth=1.85;c.stroke(outline)
   if(!locked)continue
  }
  c.lineWidth=locked?5:3
  const r=Math.min(32,Math.max(8,radius))
  c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();c.stroke()
  if(locked)c.strokeRect(x-r-6,y-r-6,r*2+12,r*2+12)
 }
 if(!formation)return
 // Render last so a fighter over the station is still distinguishable.
 // The selected contact is inked on top even in the single-file lane.
 let count=0,normal,selected
 for(const wing of s.wingmen){
  if(!wing.active)continue
  count++
  const locked=s.contact?.id===wing.id
  const pen=locked?(selected??=new Path2D()):(normal??=new Path2D())
  model.makeRotationFromQuaternion(wing.att).setPosition(wing.point)
  transform.multiplyMatrices(view,model)
  const e=transform.elements,depth=-e[14]
  let dx=e[12]*focal,dy=-e[13]*focal
  if(depth<=0&&Math.abs(dx)+Math.abs(dy)<.001)dy=1
  // Clamp to the inset of the chamfered glass. The pointer remains on
  // the correct side when a contact crosses behind the pilot.
  const edge=Math.max(Math.abs(dx)/268,dy>0?dy/(441-cy):-dy/(cy-104))
  if(depth<=edge){
   const x=384+dx/edge,y=cy+dy/edge
   const length=Math.hypot(dx,dy),u=dx/length,v=dy/length
   pen.moveTo(x-17*u+12*v,y-17*v-12*u)
   pen.lineTo(x,y)
   pen.lineTo(x-17*u-12*v,y-17*v+12*u)
   continue
  }
  const x=384+dx/depth,y=cy+dy/depth
  if(depth>3&&depth<195){
   // Bound the outline at very close range to keep adjacent tracks legible.
   if(depth<36)transform.scale(size.setScalar(depth/36))
   draw(fury,transform,null,0,pen)
  }else{
   for(const j of [-1,1]){
    pen.moveTo(x-15,y-9*j);pen.lineTo(x+15,y+9*j)
    pen.moveTo(x+15*j,y-11);pen.lineTo(x+15*j,y-5)
    pen.moveTo(x+15*j,y+5);pen.lineTo(x+15*j,y+11)
   }
  }
  if(locked){
   const r=Math.max(28,Math.min(136,11*focal/depth+8))
   for(const j of [-1,1]){
    pen.moveTo(x+j*(r-9),y-r*.68);pen.lineTo(x+j*r,y-r*.68)
    pen.lineTo(x+j*r,y+r*.68);pen.lineTo(x+j*(r-9),y+r*.68)
   }
  }
 }
 function trace(path,ink){
  if(!path)return
  c.strokeStyle='#02130f';c.lineWidth=11;c.stroke(path)
  c.strokeStyle=ink;c.lineWidth=5;c.stroke(path)
 }
 trace(normal,'#62fff2');trace(selected,'#ffbf50')
 c.fillStyle='#011512ed';c.fillRect(282,33,204,44)
 c.fillStyle='#62fff2';c.textAlign='center';c.textBaseline='middle'
 c.font='bold 32px Consolas, monospace';c.fillText('WING × '+count,384,56)
}
