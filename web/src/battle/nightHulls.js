import {shipModel,unpack} from '../render/packed.js'
// Coordinates are metres, +Y dorsal and +Z forward.
// Only decode the four indexed meshes and prepare the surface maps on the first screening.
import {taper,depthGain,tunnelScale} from './nightRoute.js'
import {alloy,hullMaps,primusDrives} from './nightPaint.js'
import {T,V,pi,group,mesh,box,ring,mat,batch,canvas} from '../render/model.js'

function assemble(ships){
 return {geometry:ships.flatMap(s=>[s.near,s.far]),maps:hullMaps(),volumes:ships.map(s=>s.contains)}
}
export async function loadCruisers(){
 return assemble(await Promise.all([shipModel('primus'),shipModel('gquan')]))
}

// The isolated viewer needs only the Centauri record.
export function decodeCruisers(data){
 return assemble([unpack(data,'primus')])
}

// Break the actual hull along irregular sections. Chunks share the original
// vertex buffers, but carry individual index buffers, spin and momentum.
function fragments(parent,source,material){
 const root=group(parent),pos=source.attributes.position,idx=source.index.array
 const pieces=new Map()
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i],b=idx[i+1],c=idx[i+2]
  const z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3,x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3
  const key=12*Math.floor((z+13*Math.sin(.045*x))/83)+Math.floor((x+.17*z+8*Math.sin(z*.08))/74)
  if(!pieces.has(key))pieces.set(key,[])
  pieces.get(key).push(a,b,c)
 }
 const chunks=[]
 for(const [id,tri] of pieces){
  const g=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr)
  g.setIndex(tri)
  const centre=V()
  for(const i of tri){centre.x+=pos.getX(i);centre.y+=pos.getY(i);centre.z+=pos.getZ(i)}
  centre.divideScalar(tri.length)
  const pivot=group(root,...centre.toArray())
  mesh(pivot,g,material,...centre.clone().negate().toArray())
  const v=centre.clone().multiplyScalar(.29).add(V(32*Math.sin(51*id),63*Math.cos(27*id),37*Math.sin(id*5+2)))
  // A handful of fast fragments overtake the camera during the pullback.
  if(id%6===0)v.multiplyScalar(2.1)
  else v.multiplyScalar(2.12)
  const axis=V(Math.sin(id+2),Math.cos(1.7*id),Math.sin(id-7)).normalize()
  chunks.push({pivot,v,axis,centre,spray:id%6===0,speed:.26+.55*Math.abs(Math.sin(id*83))})
 }
 return age=>{
  root.visible=age>=0
  if(root.visible)for(const {pivot,centre,v,axis,speed,spray} of chunks){
   pivot.position.copy(centre).addScaledVector(v,age)
   if(spray){
    const outward=V(-560,804,425).applyQuaternion(parent.quaternion.clone().invert())
    pivot.position.addScaledVector(outward,age)
   }
   pivot.quaternion.setFromAxisAngle(axis,speed*age)
  }
 }
}

export function cruiser(scene,assets,narn){
 const root=group(scene),hull=group(root),fit=group(root),paint=alloy(narn,assets.maps)
 const n=narn?2:0
 const near=mesh(hull,assets.geometry[n],paint),far=mesh(hull,assets.geometry[n+1],paint)
 const inside=assets.volumes[narn?1:0],test=V()
 const inverse=new T.Matrix4()
 function contains(q){
  if(!track.active||q.distanceToSquared(root.position)>track.radius**2*1.5)return false
  test.copy(q).applyMatrix4(inverse)
  // Invert the same monotonic compression as the vertex shader. A fighter
  // crossing the unoccupied part of the funnel must not hit an invisible hull.
  const sign=narn?-1:1,limit=narn?taper:1050,warp=paint.userData.u.warp.value
  const shift=narn?depthGain:0,z=warp+sign*test.z+shift
  if(z<=0)return false
  if(z<limit+shift){
   let lo=0,hi=limit
   for(let i=0;i<12;i++){
    const mid=(lo+hi)/2
    if((mid+shift)*T.MathUtils.smoothstep(mid,0,limit)<z)lo=mid
    else hi=mid
   }
   const inv=(hi+shift)/z
   test.x*=inv;test.y*=inv;test.z=(hi-warp)*sign
  }
  return inside(test)
 }
 const split=narn?null:fragments(root,assets.geometry[0],paint)
 // Primus_standard already has hollow, rounded rectangular nozzles.
 // Keep the two pairs of flares on the planes of their separate lips.
 const jets=narn?[[0,37,-535],[-47,-44,-535],[47,-44,-535]]:
  [-1,1].flatMap(s=>primusDrives.map(j=>[s*j.x,0,j.z,j.width]))
 const hot=new T.Color(0xffccf0)
 // The Narn drive ignites deep inside a fluted bell. The centre comes up
 // ahead of its walls, followed by broad, overlapping pink-white scatter.
 const aperture=narn?new T.MeshBasicMaterial({map:canvas(512,512,(c,w,h)=>{
  const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2)
  for(const [r,col] of [[0,'#ffffff'],[.35,'#fbeefa'],[.75,'#cda5bf'],[.93,'#815c70'],[1,'#291528']])g.addColorStop(r,col)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  c.translate(256,256)
  for(let j=0;j<48;j++){
   c.rotate(pi/24);c.fillStyle=j%3?'#2b182416':'#ffecf133';c.fillRect(149,-3,106,6)
  }
 })}):null
 // Plasma fills the *outer* mouth on ignition. The luminous surface
 // shares the nozzle plane and perspective, including its foreshortening.
 const plasma=narn?new T.MeshBasicMaterial({transparent:true,depthWrite:false,
  map:canvas(256,256,c=>{
   const g=c.createRadialGradient(128,128,0,128,128,128)
   for(const [r,alpha] of [[0,1],[.76,.98],[.91,.91],[.96,.76],[1,0]])
    g.addColorStop(r,'rgba(255,237,241,'+alpha+')')
   c.fillStyle=g;c.fillRect(0,0,256,256)
  })}):null
 const ribs=narn?new T.MeshBasicMaterial({transparent:true,depthWrite:false,
  map:canvas(1024,128,c=>{
   const g=c.createLinearGradient(0,0,0,128)
   g.addColorStop(0,'#ffd9cfd9');g.addColorStop(.8,'#f7b59364');g.addColorStop(1,'#4b243000')
   c.fillStyle=g
   for(let x=0;x<1024;x+=32)c.fillRect(x+3,0,26,128)
  })}):null
 if(narn)for(const [x,y,z] of jets){
  const radius=25
  for(let i=0;i<6;i++)ring(fit,i%2?0x48434a:0x221f29,x,y,z+i*2.1,radius*1.12,1.4)
  const bell=group(fit,x,y,z-2)
  const throat=mesh(bell,new T.CircleGeometry(radius,64),aperture)
  throat.rotation.y=pi
  mesh(bell,new T.CircleGeometry(29.6,64),plasma,0,0,-19.78).rotation.y=pi
  mesh(bell,new T.CylinderGeometry(28.4,30,34,64,1,true),ribs,0,0,-1.6).rotation.x=-pi/2
  const lining=mat(0x706371,{side:T.DoubleSide,metalness:.43,emissive:0x0b0507})
  const wall=mesh(bell,new T.CylinderGeometry(radius,radius*1.13,18,64,1,true),lining,0,0,-9)
  wall.rotation.x=pi/2
  for(let j=0;j<32;j++){
   const a=j*pi/16
   box(bell,j%2?0x494451:0x817580,26.8*Math.cos(a),26.8*Math.sin(a),-9,.76,1.81,18,0,-.17,a)
  }
  ring(bell,0x332736,0,0,-18,28.2,1.3,64)
  ring(bell,0x756167,0,0,-19,28.2,.54,64)
 }
 const lamps=[]
 if(narn)lamps.push(V(-47,-91.9,-321),V(47,-91.9,-321))
 if(!narn){
  for(const d of [-1,1]){
   lamps.push(V(d*51.039,2.962,367.61),V(d*25.96,7.99,147.13))
   for(const h of [-1,1])lamps.push(V(d*74.797,h*65.19,-64.15))
  }
 }
 if(narn)batch(fit)
 root.name=narn?'G’Tok':'Primus'
 const track={id:narn?'gquan':'primus',label:narn?"NARN  /  G'TOK":'CENTAURI  /  PRIMUS',hostile:!narn,radius:narn?700:367.5,point:root.position,att:root.quaternion,velocity:V()}
 function locate(t,warp){
  root.updateWorldMatrix(true,false)
  inverse.copy(root.matrixWorld).invert()
  track.active=root.visible&&(narn||t<273.8)
  paint.userData.u.warp.value=warp
 }
 function update(t,camera,fx,power,fullDetail=false){
  const warp=paint.userData.u.warp.value
  const age=t-273.8
  const broken=!narn&&age>=0
  if(split)split(age)
  const dist=camera.position.distanceTo(root.position)
  near.visible=fullDetail||dist<(narn?10400:8100)
  far.visible=!near.visible
  hull.visible=!broken
  // The rear bells share the shader's projection at the engine plane.
  const bellScale=narn?tunnelScale(warp+535):1
  if(narn){
   fit.scale.setScalar(bellScale)
   fit.position.z=(warp+depthGain)*(1-bellScale)
  }
  fit.visible=!broken&&(narn?bellScale>.002:warp>1400)
  paint.userData.u.burn.value=narn?0:T.MathUtils.smoothstep(t,221.95,223)
  const ignition=narn?T.MathUtils.smoothstep(power,.1,.85)*(1-T.MathUtils.smoothstep(t,145.4,146.3)):0
  if(narn){
   aperture.color.copy(hot).multiplyScalar(power*power*5.4+.006)
   plasma.opacity=ignition
   plasma.color.setRGB(1.27*power,.95*power,.83*power)
   ribs.opacity=ignition*.76
  }
  else paint.userData.u.drive.value=broken?0:power
  if(!root.visible||dist>96000||!fit.visible)return
  // Limit optical diffusion to nearby stern views. The small lift
  // along a viewing ray must never bring an aft lamp through the hull.
  const aft=V(0,0,-1).applyQuaternion(root.quaternion)
  const gain=T.MathUtils.smoothstep(aft.dot(camera.position.clone().sub(root.position).normalize()),.02,.8)
  const stern=narn?gain*(1-T.MathUtils.smoothstep(dist,1100,2000)):0
  for(const p of lamps){
   const f=narn?tunnelScale(warp-p.z):1
   const q=p.clone().multiplyScalar(f)
   if(narn)q.z+=(warp+depthGain)*(1-f)
   root.localToWorld(q)
   if(stern)q.lerp(camera.position,.12*stern*f)
   if(narn)fx.glow(q,Math.max(53,dist*.0036)*f,0xff3319,2*f)
   else{
    const size=T.MathUtils.clamp(camera.position.distanceTo(q)*.009,3.4,18)
    fx.glow(q,size,0xff482d,1.82)
    fx.glow(q,size*.28,0xffc082,2.45)
   }
  }
  if(power<.02)return
  for(const jet of jets){
   const f=bellScale
   const at=root.localToWorld(V(jet[0]*f,jet[1]*f,(jet[2]-(narn?3:.24))*f+(warp+depthGain)*(1-f)))
   const size=(narn?25:jet[3])*f
   if(narn){
    const lip=at.clone().addScaledVector(aft,18*f)
    const transit=T.MathUtils.smoothstep(t,250.3,252.1)
    const light=power*(.11+.89*gain)*(1-.43*transit)*Math.sqrt(f)
    // Sample the diffusion along the lens ray, clear of the metal lip.
    if(ignition>0)lip.lerp(camera.position,.095*ignition*stern)
    fx.glow(lip,size*(2.8+power*2),0xffd9ef,(1.74-1.52*ignition)*light)
    fx.glow(lip,size*(10+1.4*ignition),0xf6befa,light*(.71-.47*ignition))
    if(ignition)fx.glow(lip,size*8.9,0xffd2b3,light*.15*ignition)
    if(t>249)fx.glow(lip,size*6,0xe0f8ff,light*.91)
    fx.glow(lip,size*24,0xbd93ff,light*(.32-.21*transit-.081*ignition))
    if(f===1&&dist<2000){
     const spill=lip.clone().addScaledVector(aft,28)
     if(ignition)spill.lerp(root.localToWorld(V(jet[0]*2,jet[1]*3,-510)),ignition)
     fx.light(spill,0xffc3db,136+162*ignition,power*(.29+.22*ignition))
    }
    continue
   }
   const intensity=power*(.16+.84*gain)
   fx.glow(at,size*(7+12*gain),0x4887ff,intensity*2.7)
   fx.glow(at,size*5.4,0x51dfff,intensity*2.8)
   fx.glow(at,size*2.3,0xd5f4ff,intensity*3.1)
   fx.line(at,at.clone().addScaledVector(aft,size*(.6+power*1.33)),size*.62,0x82d6ff,power*.68)
  }
 }
 return {root,hull,near,track,locate,update,contains}
}
