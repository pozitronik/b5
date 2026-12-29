import {loadModel} from '../resources.js'
import {T,pi,tau,group,box,cyl,beam,mesh,mat,lit,canvas,batch} from '../render/model.js'

import {GLTFLoader} from '../../vendor/three/GLTFLoader.js'
import {fitAurora} from './pilot.js'

// SA-23E exterior fallback, XYZ = span, height, length. All coordinates are metres.
// The longest dimension fore/aft includes the split engine deflectors.
export const dimensions=[17.87,8.08,9.56]
const sides=[-1,1],carbon=0x181c21,trim=0x43484b,lip=0xaba99f
const ink=mat(0x0e171d,{metalness:.27,roughness:.18,emissive:0x091a21,side:T.DoubleSide})
const silver=mat(0x939594,{metalness:.37,roughness:.58,side:T.DoubleSide})
const skin=new T.MeshStandardMaterial({
 map:canvas(1024,512,(c,w,h)=>{
  let state=78
  const roll=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  c.fillStyle='#434345';c.fillRect(0,0,w,h)
  for(let y=0;y<h;y+=64)for(let x=0;x<w;){
   const a=32*(1+Math.floor(roll()*5)),k=Math.floor(126+roll()*41)
   c.fillStyle='rgb('+k+','+k+','+(k-5)+')';c.fillRect(x+1,y+1,a-2,62)
   c.fillStyle='#dad8cd';c.fillRect(x+2,y+2,a-4,1)
   const grime=c.createLinearGradient(x,y,x,y+60)
   grime.addColorStop(0,'#1e182950');grime.addColorStop(1,'#33292300')
   c.fillStyle=grime;c.fillRect(x,y,a,60)
   if(a>70&&roll()<.28){
    c.fillStyle='#404145';c.fillRect(x+11,y+6,29,17)
    c.fillStyle='#989896';for(let j=0;j<5;j++)c.fillRect(x+13+j*5,y+7,2,14)
   }
   c.fillStyle='#353737'
   for(const i of [5,a-6])for(const j of [5,58])c.fillRect(x+i,y+j,2,2)
   x+=a
  }
 }),roughness:.66,metalness:.35,side:T.DoubleSide
})

// Keep every submesh in this metric assembly when the carrier is batched.
export function fixture(root){
 batch(root)
 const singles=[]
 root.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh)singles.push(o)})
 for(const o of singles){
  const item=new T.InstancedMesh(o.geometry,o.material,1)
  item.setMatrixAt(0,o.matrix)
  o.parent.add(item);o.removeFromParent()
 }
}

function sheet(g,m,points){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
 geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals()
 mesh(g,geo,m)
}
function fuselage(f){
 const loop=(w,h,z,cy)=>[[w,0],[.54*w,h],[-.54*w,h],[-w,0],[-.46*w,-h],[.46*w,-h]].map(([x,y])=>[x,y+cy,z])
 const nose=loop(.243,.205,-4.246,.055),rim=loop(.916,1.187,-3.32,-.069)
 const shoulder=loop(1.33,1.44,-1.87,0),aft=loop(1.49,1.32,.42,0)
 for(let i=0;i<6;i++){
  const j=(i+1)%6
  for(const [a,b,m] of [[nose,rim,ink],[rim,shoulder,skin],[shoulder,aft,skin]]){
   sheet(f,m,[a[i],a[j],b[j],b[i]])
   beam(f,lip,a[i],a[j],.067)
   beam(f,i%3?lip:trim,a[i],b[i],a===nose?.087:.053)
  }
  beam(f,trim,aft[i],aft[j],.08)
 }
 box(f,trim,0,.053,-4.235,.411,.366,.13)
 box(f,carbon,0,.053,-4.291,.29,.149,.017)
 cyl(f,trim,0,0,.43,1.31,.21,6,pi/2)
 cyl(f,skin,0,0,.58,.88,.14,12,pi/2)
 box(f,trim,0,-1.47,-1.31,.71,.37,3.24)
 for(const s of sides){
  for(const t of sides){
   const x=s*(t>0?1.37:.89),y=t*(t>0?.89:1.15)
   box(f,trim,x,y,-1.53,.6,.43,2.48)
   cyl(f,skin,x,y,-2.21,.252,1.69,12,pi/2)
   cyl(f,carbon,x,y,-3.22,.177,.59,12,pi/2)
   cyl(f,lip,x,y,-3.51,.161,.071,12,pi/2)
   cyl(f,0x07090c,x,y,-3.55,.121,.024,12,pi/2)
   for(let j=0;j<4;j++)cyl(f,trim,x,y,-2.91+.16*j,.286,.066,12,pi/2)
   cyl(f,carbon,x,y,.46,.193,.21,12,pi/2)
  }
  beam(f,trim,[.78*s,.15,-1.39],[2.61*s,1.37,-1.65],.19,.23)
  beam(f,trim,[.78*s,-.18,-1.77],[2.51*s,-1.38,-1.33],.19,.23)
 }
}
function wing(p,s,t){
 // The two spars converge toward the nacelle. Open bracing on the leading edge.
 const at=(x,y,z)=>[s*x,t*y,z]
 const a=at(.51,1.29,-2.96),b=at(6.44,2.66,-.89),c=at(6.44,2.66,1.64),d=at(.51,1.29,.52)
 const top=v=>[v[0],v[1]+.218*t,v[2]]
 const bottom=v=>[v[0],v[1]-.218*t,v[2]]
 sheet(p,skin,[top(a),top(b),top(c),top(d)])
 sheet(p,skin,[bottom(a),bottom(b),bottom(c),bottom(d)])
 const lerp=(u,v,k)=>u.map((x,i)=>x+(v[i]-x)*k)
 for(const [u,v] of [[a,b],[d,c]]){
  beam(p,carbon,u,v,.28,.34)
  for(const edge of [top,bottom])beam(p,lip,edge(u),edge(v),.093,.056)
  for(let n=1;n<13;n++){
   const mid=lerp(u,v,n/13)
   box(p,trim,...mid,.11,.46,.33,0,-.32*s,.23*s*t)
  }
 }
}
function engine(g,s,t){
 const x=s*6.49,y=t*2.63
 const pod=group(g,x,y,0)
 cyl(pod,skin,0,0,.02,.89,3.72,20,pi/2,1.13)
 for(const k of sides){
  cyl(pod,trim,0,0,k*1.89,.996,.35,20,k*pi/2,.89)
  cyl(pod,carbon,0,0,k*2.116,.87,.24,20,k*pi/2,.78)
  cyl(pod,0x090b10,0,0,k*2.256,.64,.057,20,pi/2)
  cyl(pod,trim,0,0,k*2.29,.36,.05,16,pi/2)
  cyl(pod,k<0?carbon:lit(0x61889d),0,0,k*2.327,.24,.032,16,pi/2)
  for(let i=0;i<16;i++){
   const q=group(pod);q.rotation.z=i*tau/16
   box(q,i%2?trim:lip,0,.85,k*2.079,.136,.111,.493,.48*k)
   box(q,trim,0,.511,k*2.29,.067,.31,.041)
  }
 }
 for(const angle of [t===1?0:pi,-s*pi/2]){
  const q=group(pod);q.rotation.z=angle
  cyl(q,skin,0,.87,-.66,.62,.584,12,0,.65)
  cyl(q,trim,0,1.248,-.66,.386,.239,12,0,.85)
  cyl(q,carbon,0,1.382,-.66,.278,.056,12)
  for(let i=-2;i<=2;i++)box(q,lip,i*.1,1.224,-.995+.033*Math.abs(i),.043,.18,.09)
 }
 // Paired vectoring vanes split outside the engine. Tips establish the span.
 for(const k of sides){
  const root=[s*.72,t*(.19+k*.31),1.31],elbow=[s*1.88,t*(.43+k*.32),3.88]
  const tip=[s*2.445,t*(.64+k*.29),5.26]
  const offset=(p,a)=>[p[0],p[1]+a*k*t,p[2]]
  const top=offset(elbow,.4)
  sheet(pod,skin,[root,elbow,top,offset(root,.59)])
  sheet(pod,silver,[elbow,tip,offset(tip,.18),top])
  beam(pod,trim,offset(root,.053),offset(elbow,.071),.095)
  beam(pod,trim,offset(root,.54),offset(elbow,.355),.081)
  for(let i=0;i<6;i++)box(pod,trim,s*(.82+.154*i),t*(.227+.031*i+k*.55),1.58+.36*i,.155,.246,.15)
  const r=[-s*.55,-t*(.45+k*.15),1.52],e=[-s*1.41,-t*(.69+k*.19),3.88]
  sheet(pod,skin,[r,e,offset(e,.14),offset(r,.38)])
  beam(pod,trim,r,e,.07)
 }
}
let template
// The source GLB is RedFox's SA-23E (CC BY 4.0). See SOURCES.md. The
// browser build keeps the source proportions and normalizes span once.
export async function loadStarfury(){
 const gltf=await loadModel(new GLTFLoader(),'starfury.glb')
 const frame=group(null)
 // RedFox exports the nose along +X. Our flight attitude looks down -Z.

 const axis=group(frame,0,0,0,pi/2)
 axis.add(gltf.scene)
 const bounds=new T.Box3().setFromObject(axis,true)
 const ratio=dimensions[0]/bounds.getSize(new T.Vector3()).x
 axis.scale.setScalar(ratio)
 axis.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-ratio)
 const seen=new Set()
 frame.traverse(o=>{
  if(!o.isMesh||seen.has(o.material))return
  const m=o.material
  seen.add(m)
  // The flight scene has no environment cubemap. Leave enough diffuse
  // response to see bare alloy in planet light.
  m.metalness*=.69
  if(m.transparent){m.depthWrite=false;m.opacity=.33;m.color.setHex(0x27405c)}
  if(m.emissiveMap)m.emissiveIntensity=m.name==='2engines'?.045:Math.min(2.5,m.emissiveIntensity)
  for(const map of [m.map,m.normalMap,m.roughnessMap,m.emissiveMap]){
   if(map)map.anisotropy=8
  }
 })
 fixture(frame)
 frame.userData.detailed=true
 template=frame
}
// At a few dozen pixels across, the four engines, canopy and crossed wings
// carry the shape. Keep the full model for nearby inspections and the player.
export function parkedAurora(parent,slot=0){
 const lod=new T.LOD(),near=aurora(lod),far=group(lod)
 box(far,0x98948c,0,-.14,-1.77,1.98,2.54,5.95)
 box(far,0x202738,0,.025,-4.87,1.42,1.51,.87)
 for(const s of sides)for(const t of sides){
  box(far,0xb4afa4,s*3.56,t*1.981,-.47,6.914,.317,3.35,0,-s*.27,t*s*.324)
  cyl(far,0x817c73,s*6.77,t*2.995,.914,1.047,5.75,10,pi/2)
  cyl(far,carbon,s*6.77,t*2.995,-1.993,.434,.083,10,pi/2)
  box(far,0x999994,s*7.69,t*3.02,3.812,2.284,.172,2.964)
 }
 fixture(far)
 lod.addLevel(near,0)
 lod.addLevel(far,390,.14)
 lod.fit=fitAurora(lod,slot)
 parent.add(lod)
 return lod
}
export function aurora(parent){
 if(!template){
  template=group(null)
  fuselage(template)
  for(const s of sides)for(const t of sides){
   wing(template,s,t);engine(template,s,t)
  }
  fixture(template)
 }
 const craft=template.clone(true);parent.add(craft);return craft
}
