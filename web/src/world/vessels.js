import {T,V,pi,tau,group,mesh,box,beam,ball,cyl,ring,lit,mat,canvas} from '../render/model.js'
import {mergeGeometries} from '../../vendor/three/BufferGeometryUtils.js'

// Common ship convention: metres, bow along -Z. Bake the fittings into one
// buffer per material. Copies share buffers and do not create more textures.
const templates=new Map()
// Bake grime, seams and fasteners just once, independently of hull RNG.
const panels=canvas(768,384,(c,w,h)=>{
 let seed=1701
 const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
 c.fillStyle='#454551';c.fillRect(0,0,w,h)
 for(let i=0;i<8;i++)for(let j=0;j<6;j++){
  const x=i*96,y=j*64
  c.fillStyle='hsl(215,8%,'+(66+rand()*25)+'%)';c.fillRect(x+1,y+1,94,62)
  c.fillStyle='#fffb';c.fillRect(x+2,y+2,93,1);c.fillRect(x+3,y+1,1,61)
  c.fillStyle='#2427366b';c.fillRect(x+12,y+8,65,2)
  if(rand()<.42){
   c.fillRect(x+7,y+14,80,36)
   for(let k=0;k<6;k++){
    c.fillStyle='#242a34';c.fillRect(x+12,y+16+k*5,70,4)
    c.fillStyle='#a4a7b3';c.fillRect(x+12,y+17+k*5,70,1)
   }
  }
  for(let k=0;k<7;k++){c.fillStyle='#28292b8e';c.fillRect(x+9+k*12,y+56,2,3)}
 }
 for(let i=0;i<7800;i++){
  c.fillStyle=i%2?'#fffded14':'#09091b1a'
  c.fillRect(rand()*w,rand()*h,rand()*4,rand()*15)
 }
})
export function industrial(color){return new T.MeshStandardMaterial({map:panels,bumpMap:panels,bumpScale:.036,color,metalness:.36,roughness:.56})}
const alloy=industrial(0xbabfce),rail=industrial(0x454a57),gold=industrial(0xd39156),blue=industrial(0x3c5981)
const cyan=lit(0x81edff),honey=lit(0xffcf7f),red=lit(0xff4228)
export function combine(root){
 root.updateMatrixWorld(true)
 const parts=new Map()
 root.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  if(o.material.map===panels&&o.geometry.type==='BoxGeometry'){
   const uv=g.attributes.uv,n=g.attributes.normal,{x,y,z}=o.scale
   for(let i=0;i<uv.count;i++){
    const width=Math.abs(n.getX(i))>.5?z:x
    const height=Math.abs(n.getY(i))>.5?z:y
    uv.setXY(i,uv.getX(i)*Math.max(.125,width/32),uv.getY(i)*Math.max(.16667,height/16))
   }
  }
  g.applyMatrix4(o.matrixWorld)
  if(!parts.has(o.material))parts.set(o.material,[])
  parts.get(o.material).push(g)
 })
 root.clear()
 for(const [m,gs] of parts){
  const merged=mergeGeometries(gs,false)
  merged.computeBoundingSphere()
  mesh(root,merged,m)
  for(const g of gs)g.dispose()
 }
 return root
}
// Sections are [longitudinal, horizontal centre, vertical centre, radii...].
function loft(root,m,sections,dir='z'){
 const p=[],uv=[],idx=[],n=28
 for(let j=0;j<sections.length;j++){
  const [z,x,y,a,b]=sections[j]
  for(let i=0;i<=n;i++){
   const u=i*tau/n,X=x+Math.cos(u)*a,Y=y+Math.sin(u)*b
   if(dir==='x')p.push(z,Y,X)
   else if(dir==='y')p.push(X,z,Y)
   else p.push(X,Y,z)
   uv.push(i/n,j/(sections.length-1))
   const k=i+j*(n+1)
   if(i&&j)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(idx);geo.computeVertexNormals()
 mesh(root,geo,m)
}
function nozzle(g,x,y,z,r){
 cyl(g,rail,x,y,z,r,r*1.75,16,pi/2)
 ring(g,alloy,x,y,z+r*.85,r*.91,r*.081,24)
 cyl(g,cyan,x,y,z+r*.9,r*.69,.15*r,16,pi/2)
}
function liner(g,pods){
 // Small modular cargo ferry sized for the stepped central threshold.
 cyl(g,alloy,0,0,0,5.2,34,12,pi/2)
 cyl(g,rail,0,0,-18,4.84,6,12,pi/2,.67)
 cyl(g,blue,0,0,-21,3.24,1.4,12,pi/2,.84)
 for(let k=0;k<12;k++){
  const a=group(g);a.rotation.z=k*pi/6
  box(a,alloy,0,4.5,-18,1.83,.35,5,.26)
  box(a,rail,0,4.83,-17,1.45,.25,2.74,.25)
  box(a,k%3?honey:cyan,0,5.03,-16.5,1.1,.26,.45,.24)
  box(a,rail,0,5.21,-.75,.54,.32,28)
 }
 for(let j=-5;j<=5;j++)box(g,honey,j*.48,.9,-21.76,.36,.52,.1)
 for(const s of [-1,1]){
  for(let i=0;i<4;i++){
   const z=-10+6.4*i
   const pack=pods?group(null):g
   if(pods){pack.userData={unload:s,slot:i};pods.push(pack)}
   box(pack,rail,6*s,0,z,4.8,7.4,6)
   box(pack,i===1?blue:gold,7*s,0,z,3.65,6.91,5.6)
   for(let j=-2;j<=2;j++)box(pack,alloy,s*8.87,0,z+j, .1,6.94,.11)
   if(!i)ball(pack,s>0?cyan:red,s*8.84,2.9,-12.4,.32)
  }
  beam(g,rail,[s*5,4,-13],[s*5,4,17],.65,.63)
  for(const t of [-1,1])nozzle(g,s*3.8,t*2.6,17.5,1.92)
  for(let j=0;j<9;j++)box(g,honey,s*5.32,1.2,-14+j*.32,.4,.42,.17)
 }
 for(let j=-3;j<=3;j++)ring(g,rail,0,0,j*5,5.26,.21,20)
}
function raider(g){
 const rusty=mat(0x983821),obsidian=mat(0x343540)
 loft(g,alloy,[[-10,0,0,0,0],[-3,0,.3,1.3,1.2],[2,0,0,2,1.76],[6,0,0,1.64,1.24],[6.2,0,0,0,0]])
 ball(g,blue,0,1.24,-.6,1.05,1,2.51)
 for(const s of [-1,1]){
  beam(g,rusty,[0,0,-6],[s*11,-1,6],3.8,.92)
  beam(g,obsidian,[0,0,-3],[s*9,-1,6],3.3,.84)
  beam(g,alloy,[s*1.5,0,6],[s*11,-1,6],1.32,.74)
  box(g,obsidian,s*7,-.6,1.65,.75,1.4,7)
  box(g,rusty,s*8,0,4,.45,4,3,-.43,0,s*.28)
  nozzle(g,s*1.37,0,5.9,1.05)
  box(g,red,s*7,-.6,-1.87,.53,.49,.3)
 }
}
export function vessel(parent,kind){
 if(!templates.has(kind)){
  const g=group(null)
  if(kind==='ferry'){
   const pods=[]
   liner(g,pods);combine(g)
   for(const pack of pods)g.add(combine(pack))
   // A sliding tongue nests between each pair of fixed runners in
   // the berth. The ship and the gallery share this frame only at rest.
   for(const side of [-1,1]){
    const tray=group(null)
    tray.userData.transfer=side;tray.visible=false
    for(let i=0;i<4;i++){
     const z=-9.6+i*6.4
     box(tray,alloy,side*13.5,-3.874,z,27,.29,2.46)
     for(let k=0;k<12;k++)box(tray,rail,side*(1+2.25*k),-3.749,z,.72,.078,2.25)
     box(tray,gold,side*.45,-4.05,z,.87,.63,2.66)
    }
    g.add(combine(tray))
   }
  }else{
   const build={liner,raider}[kind]
   build(g);combine(g)
  }
  templates.set(kind,g)
 }
 const ship=templates.get(kind).clone()
 ship.userData.transport=kind==='liner'||kind==='ferry'
 parent.add(ship)
 return ship
}
export function contact(obj,id,label,size){
 const c={object:obj,id,label,radius:size,active:false,point:obj.position,att:obj.quaternion,velocity:V()}
 obj.visible=false
 return c
}
// Voxel hulls for imported ships, local cargo envelopes for the long
// transports, and the combat radius for fighters. All inputs are in metres.
const probe=V(),inverseShip=new T.Quaternion()
export function touchesShip(c,p,clearance=0){
 if(!c.active)return false
 const radius=c.radius??9,scale=c.object?.scale.x??1
 const d=p.distanceToSquared(c.point)
 if(scale<=0||d>((2*radius+11)*scale)**2)return false
 const hull=c.object?.userData
 if(!hull?.contains&&!hull?.transport)return d<((radius+clearance)*scale)**2
 probe.subVectors(p,c.point).applyQuaternion(inverseShip.copy(c.att).invert()).divideScalar(scale)
 if(hull.contains)return hull.contains(probe)
 if(clearance)return Math.abs(probe.z)<25&&Math.hypot(probe.x,probe.y)<14
 return Math.abs(probe.z)<22&&Math.hypot(probe.x,probe.y)<5.4||
  Math.abs(probe.z)<13&&Math.abs(probe.x)<9&&Math.abs(probe.y)<3.8
}
const motion=V(),up=V(0,1,0),origin=V(),attitude=new T.Matrix4()
export function pilot(c,p,tangent,dt,bank=0){
 if(c.active&&dt>0)c.velocity.subVectors(p,c.point).divideScalar(dt)
 else c.velocity.setScalar(0)
 if(c.velocity.length()>1550)c.velocity.setScalar(0)
 c.point.copy(p)
 motion.copy(tangent).normalize()
 if(motion.lengthSq())c.att.setFromRotationMatrix(attitude.lookAt(origin,motion,up))
 c.object.rotateZ(bank)
 c.object.visible=c.active=true
}
export function stow(c){c.object.visible=c.active=false;c.velocity.setScalar(0)}
