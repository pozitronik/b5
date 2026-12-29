import {T,V} from '../render/model.js'
import {captureZ,launchRadius,launchZ,finZ,banks,cargo,bowZ,rimFront} from '../station/profile.js'
import {stationNumeral} from '../station/structures.js'
import {stationSections,displacement,gardenSeam} from '../station/sections.js'

// The attachment points use the same longitudinal stations as the model.
// Sector boundaries are indicative. The reactor and the generator torus
// are separate landmarks at opposite ends of the aft service cylinder.
const sectors=[
 [
  ['Fusion reactor','Power section',-23,12,24],
  ['Radiator fins','Heat & communications',-65.7,116,finZ[1]],
  ['Cargo bays','Freight handling',-14,72,cargo[4]],
  ['Yellow Sector','Zero-G storage',-10,66,747],
  ['Docking bay','Rotating port',0,0,rimFront]
 ],
 [
  ['Grey Sector','Industrial zones',-27,-41,banks[0][0]+14],
  ['Brown Sector','Downbelow',-29,-30,507],
  ['Green Sector','Garden & diplomacy',-42,-24,banks[1][0]],
  ['Red Sector','Zócalo & residences',-47,-26,banks[2][0]],
  ['Cobra bays','Starfury launch',0,0,launchZ],
  ['Blue Sector','Crew quarters & C&C',-29,-20,bowZ(730)]
 ]
]
const noMotion=matchMedia('(prefers-reduced-motion: reduce)')
const plan=V(-8200,3250,1600),side=V(-21800,13600,20600)
const target=V(),up=V(),basis=new T.Matrix4()
export function layoutCamera(state,eye,look,camera,dt){
 const old=state.progress
 state.progress=noMotion.matches?Number(state.split):T.MathUtils.clamp(old+(state.split?1:-1)*dt/1.1,0,1)
 const k=state.spread=T.MathUtils.smoothstep(state.progress,0,1)
 eye.lerpVectors(plan,side,k)
 target.set(0,-275*k,-3070-275*k)
 up.set(-.13*(1-k),1,0)
 look.setFromRotationMatrix(basis.lookAt(eye,target,up))
 const halfHeight=T.MathUtils.lerp(Math.max(2580,4690/camera.aspect),Math.max(2450,4340/camera.aspect),k)
 camera.fov=T.MathUtils.radToDeg(2*Math.atan(halfHeight/eye.distanceTo(target)))
 return state.progress!==old
}

// Neither the flight hull nor its collision geometry is separated. The
// lights and defence grid have their own transforms in dock metres.
export function layoutPass({scale,space,world,rotor,grid,renderer,updateDetail,lamps,hemi,tracks}){
 const black=new T.Color(0x010204),hidden=[]
 const fittings=[{port:lamps,rolling:true},...grid.sites].map(({port,rolling})=>{
  const p=port.position
  const shift=scale*displacement(p.x/scale,captureZ+p.z/scale,!rolling)
  return {p,shift,saved:p.z}
 })
 let sections
 function hide(o){
  if(o.visible){hidden.push(o);o.visible=false}
 }
 return function drawLayout(spread,draw){
  const background=space.background,ambient=hemi.intensity,clipping=renderer.localClippingEnabled
  try{
   if(!spread){
    for(const c of tracks)hide(c.object)
    draw()
    return
   }
   if(!sections){
    // The previous frame can have a culled or repacked instance buffer.
    updateDetail(2160,1,false,true)
    sections=stationSections(rotor,scale)
   }
   for(const o of space.children){
    if(o!==world&&o!==lamps&&!o.isLight)hide(o)
   }
   hide(rotor.parent)
   sections.set(spread)
   space.add(sections.root)
   renderer.localClippingEnabled=true
   space.background=black
   hemi.intensity+=.76*spread
   for(const f of fittings){
    f.saved=f.p.z
    f.p.z+=f.shift*spread
   }
   draw(sections)
  }finally{
   if(sections?.root.parent){
    sections.root.removeFromParent()
    for(const f of fittings)f.p.z=f.saved
    world.updateWorldMatrix(true,true)
    renderer.localClippingEnabled=clipping
    hemi.intensity=ambient
    space.background=background
   }
   for(const o of hidden)o.visible=true
   hidden.length=0
  }
 }
}

function visibleArm(phase){
 const step=Math.PI/2,angle=phase+Math.PI*1.25-step*Math.round(phase/step)
 return [launchRadius*Math.cos(angle),launchRadius*Math.sin(angle)]
}

const five=stationNumeral()
function chartEmblem(ctx,x,y,w){
 ctx.save()
 ctx.translate(x,y);ctx.scale(w/1000,w/1000)
 const gold=ctx.createLinearGradient(0,0,0,567)
 gold.addColorStop(0,'#e4ac36');gold.addColorStop(.16,'#fff3ac')
 gold.addColorStop(.47,'#d29629');gold.addColorStop(.84,'#f7df83');gold.addColorStop(1,'#fff5c6')
 ctx.lineWidth=12;ctx.strokeStyle='#6e532e';ctx.stroke(five)
 ctx.fillStyle=gold;ctx.fill(five)
 // Reuse the lettering across the gold numeral, including its dark outline.
 ctx.drawImage(document.getElementById('emblem'),0,221,1000,107,0,221,1000,107)
 ctx.restore()
}

function cutaway(ctx,camera,W,H,scale,phase,state){
 const u=Math.min(W/1500,H/850)
 ctx.save()
 ctx.globalAlpha=T.MathUtils.smoothstep(state.progress,.67,1)
 chartEmblem(ctx,W-373*u,46*u,310*u)
 const project=(x,y,z,rail)=>{
  const dz=displacement(x,z,rail)*state.spread
  const p=V(x*scale,y*scale,(z+dz-captureZ)*scale).project(camera)
  return [W*(1+p.x)/2,H*(1-p.y)/2]
 }
 function print(s,x,y,size,colour,weight){
  ctx.font=weight+' '+size*u+'px Segoe UI, Arial'
  ctx.fillStyle=colour;ctx.shadowColor='#000';ctx.shadowBlur=5*u
  ctx.fillText(s,x,y);ctx.shadowBlur=0
 }
 function label(row,i,dx,dy,align='left'){
  let [s,sub,x,y,z]=sectors[row][i]
  if(z===launchZ)[x,y]=visibleArm(phase)
  if(row===1&&i===0){x=-65;y=-3;z=finZ[0]}
  if(row===1&&i===2){x=28;y=-30;z=gardenSeam-24;sub='The Garden'}
  if(row===0&&i===1){x=66;y=130;z=finZ[2]}
  const [a,b]=project(x,y,z,row===0&&i!==4)
  const px=a+dx*u,py=Math.min(b+dy*u,H-109*u)
  ctx.strokeStyle='#97bdcfaa';ctx.lineWidth=u*1.1
  ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(px,py+(dy<0?35:-24)*u);ctx.stroke()
  ctx.beginPath();ctx.arc(a,b,2.7*u,0,Math.PI*2);ctx.fillStyle='#fff0ce';ctx.fill()
  ctx.textAlign=align
  print(s,px,py,20,'#f9fafc',700)
  print(sub,px,py+21*u,15,'#b8ccdb',550)
 }
 label(0,0,-55,108)
 label(0,1,63,-31)
 label(0,2,52,-71)
 label(0,3,45,-69)
 label(0,4,68,-178,'right')
 label(1,0,-72,116,'right')
 label(1,1,-57,182,'right')
 label(1,2,38,150,'center')
 label(1,3,-73,113,'center')
 label(1,4,-88,82,'center')
 label(1,5,88,84,'center')
 ctx.textAlign='left'
 print('BABYLON 5',55*u,H-143*u,27,'#fff2c8',750)
 print('Earth Alliance diplomatic station',55*u,H-114*u,19,'#f9fafc',650)
 print('Epsilon III    /    Epsilon Eridani',55*u,H-83*u,16,'#b8ccdb',500)
 print('5 miles    ·    8,046.72 m',55*u,H-57*u,16,'#b8ccdb',500)
 ctx.textAlign='right'
 print('L   Return to previous view       F2   Views',W-54*u,H-42*u,16,'#b9d9e8',500)
 ctx.restore()
}

export function layout(ctx,camera,W,H,scale,phase,state){
 const u=Math.min(W/1500,H/850)
 const unit=v=>v*u
 if(state.progress>.5)return cutaway(ctx,camera,W,H,scale,phase,state)
 const pad=unit(64)
 const gold='#ffe4a2'
 ctx.save()
 const shade=ctx.createLinearGradient(0,0,0,H)
 for(const [offset,alpha] of [[0,.91],[.17,.67],[.38,0],[.63,0],[.84,.7],[1,.93]])shade.addColorStop(offset,'rgba(2,7,17,'+alpha+')')
 ctx.fillStyle=shade;ctx.fillRect(0,0,W,H)
 function print(s,x,y,size,colour,weight=500){
  ctx.font=weight+' '+unit(size)+'px Segoe UI, Arial'
  ctx.fillStyle=colour;ctx.shadowColor='#000';ctx.shadowBlur=unit(5)
  ctx.fillText(s,x,y);ctx.shadowBlur=0
 }
 ctx.textAlign='left'
 print('BABYLON 5',pad,unit(57),29,gold,700)
 print('STATION LAYOUT     /     2262',pad+unit(208),unit(56),16,'#b4e4f2',600)
 ctx.textAlign='right'
 print('5 MILES     ·     8,046.72 m',W-pad,unit(56),18,'#e4f4fc',600)
 ctx.textAlign='left'
 print('EPSILON III     /     INTERSTELLAR ALLIANCE',pad,H-unit(42),15,'#95baca',600)
 ctx.textAlign='right'
 print('L   Return to previous view       F2   Views',W-pad,H-unit(42),16,'#b9d9e8')
 ctx.globalAlpha=T.MathUtils.smoothstep(Math.abs(state.progress-.5),.16,.5)
 const project=(x,y,z)=>{
  const p=V(x*scale,y*scale,(z-captureZ)*scale).project(camera)
  return [W*(1+p.x)/2,H*(1-p.y)/2]
 }
 const [top,bottom]=sectors
 for(const [row,dir] of [[top,1],[bottom,-1]]){
  row.forEach(([s,sub,x,y,z],i)=>{
   if(z===launchZ)[x,y]=visibleArm(phase)
   const [a,b]=project(x,y,z)
   const fraction=(i+.5)/row.length
   const tx=pad*.46+(W-pad*.92)*fraction,ty=dir===1?unit(113):H-unit(122)
   const line=ty+unit(dir===1?41:-24)
   if(a<0||a>W||dir*(b-line)<unit(5))return
   const rise=Math.min(unit(18),Math.abs(b-line)*.25)
   ctx.strokeStyle='#99dbe4b5';ctx.lineWidth=Math.max(1,unit(1.3))
   ctx.beginPath();ctx.moveTo(tx,line);ctx.lineTo(tx,line+dir*rise);ctx.lineTo(a,b-dir*rise);ctx.lineTo(a,b);ctx.stroke()
   ctx.beginPath();ctx.arc(a,b,unit(4.5),0,Math.PI*2);ctx.fillStyle=gold;ctx.fill()
   ctx.strokeStyle='#151b24';ctx.stroke()
   ctx.textAlign='center'
   print(s,tx,ty,21,'#f6f7fa',650)
   print(sub,tx,ty+unit(24),16,'#a9cedd')
  })
 }
 ctx.restore()
}
