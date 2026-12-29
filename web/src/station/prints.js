import {readPacked} from '../assets.js'
import {shipModel,unpack} from '../render/packed.js'
import {T,group,mesh,box} from '../render/model.js'
import {bowScale,bowOrigin,launchStation,bowOutline} from './profile.js'
import {organicSkin} from '../world/minbari.js'

const visitors=new Map()
let bow,collar,rotatingHit,bearingHit
export async function readPrints(){
 const [station,sharlin,whiteStar]=await Promise.all([
  readPacked('station.bin'),shipModel('sharlin'),shipModel('whitestar')
 ])
 visitors.set('sharlin',sharlin)
 visitors.set('whiteStar',whiteStar)
 if(station){
  ;({bow,collar,rotatingHit,bearingHit}=unpack(station,'station'))
  cutLaunchSlots(bow)
 }
}

// Cut the four wells once in the printed casting, including the raised
// ribs crossing each slot. Split the actual triangles so depth, ray casts
// and shadows all see the same opening. Keep the original inner face.
function cutLaunchSlots(g){
 const {position:p,zone}=g.attributes,src=g.index.array,index=[]
 const cols=Object.entries(g.attributes).map(([key,a])=>({key,a,tail:[]}))
 const half=1.035,end=4.96
 const width=i=>(Math.abs(p.getX(i))-Math.abs(p.getY(i)))*Math.SQRT1_2
 const vertex=i=>[width(i),p.getZ(i)-launchStation,...cols.flatMap(({a})=>{
  const k=i*a.itemSize
  return Array.from(a.array.subarray(k,k+a.itemSize))
 })]
 function keep(poly){
  if(poly.length<3)return
  const start=p.count+cols[0].tail.length/3
  for(const v of poly){
   let j=2
   for(const {a,tail} of cols)for(let i=0;i<a.itemSize;i++)tail.push(v[j++])
  }
  for(let i=2;i<poly.length;i++)index.push(start,start+i-1,start+i)
 }
 // Fold all four quadrants onto the same diagonal. The original units
 // here are the print's, before bowScale and the station's metre scale.
 for(let k=0;k<src.length;k+=3){
  const a=src[k],b=src[k+1],c=src[k+2]
  if(zone.getX(a)!==1||Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<launchStation-end||
    Math.min(p.getZ(a),p.getZ(b),p.getZ(c))>launchStation+end||
    Math.min(width(a),width(b),width(c))>half||Math.max(width(a),width(b),width(c))< -half||
    (Math.abs(p.getX(a))+Math.abs(p.getY(a)))*Math.SQRT1_2<24){
   index.push(a,b,c);continue
  }
  let poly=[vertex(a),vertex(b),vertex(c)]
  for(const [coord,sign,limit] of [[0,1,half],[0,-1,half],[1,1,end],[1,-1,end]]){
   if(!poly.length)break
   const outer=[],inner=[]
   let v=poly.at(-1),d=v[coord]*sign-limit
   for(const w of poly){
    const e=w[coord]*sign-limit
    if((d>0)!==(e>0)){
     const t=d/(d-e),cut=v.map((x,i)=>x+t*(w[i]-x))
     inner.push(cut);outer.push(cut)
    }
    if(e>0)outer.push(w)
    else inner.push(w)
    v=w;d=e
   }
   keep(outer);poly=inner
  }
 }
 for(const {key,a,tail} of cols){
  const data=new a.array.constructor(a.array.length+tail.length)
  data.set(a.array);data.set(tail,a.array.length)
  g.setAttribute(key,new T.BufferAttribute(data,a.itemSize,a.normalized))
 }
 g.setIndex(index)
}

export function allianceShip(space,name){
 const {near,far,contains}=visitors.get(name)
 const root=group(space),lod=new T.LOD(),large=name==='sharlin'
 const paint=organicSkin(large)
 lod.addLevel(new T.Mesh(near,paint),0)
 lod.addLevel(new T.Mesh(far,paint),large?5600:880,.12)
 root.add(lod)
 root.userData.contains=contains
 return root
}

// The two files share the same origin. Transform once for both meshes.
// Each complete assembly is a single draw, with its actual bounds. This
// avoids culling individual off-centre braces at the parent origin.
export function printBow(rotor,fixed,coat){
 if(!bow){
  const profile=bowOutline.map(([z,r])=>new T.Vector2(r,z))
  const shell=new T.LatheGeometry(profile,80).rotateX(Math.PI/2)
  mesh(rotor,shell,0x46568e).name='Blue Sector sphere and braces'
  for(const x of [-1,1])for(const y of [-1,1])
   box(rotor,0x8992a5,20*x,20*y,bowOrigin+694*bowScale,7,8,50,0,0,x*y*Math.PI/4)
  box(fixed,0x868c99,0,51,886,16,5,85).name='Dock bearing and pier'
  return
 }
 const hub=mesh(rotor,bow,coat,0,0,bowOrigin)
 const pier=mesh(fixed,collar,coat,0,0,bowOrigin)
 hub.scale.setScalar(bowScale)
 pier.scale.copy(hub.scale)
 hub.name='Blue Sector sphere and braces'
 pier.name='Dock bearing and pier'
}

export function bowContact(x,y,z,spin){
 const u=x/bowScale,v=y/bowScale,w=(z-bowOrigin)/bowScale
 if(!bow){
  const i=bowOutline.findIndex(([end])=>end>=z)
  if(i<1)return false
  const [z0,r0]=bowOutline[i-1],[z1,r1]=bowOutline[i],r=Math.hypot(x,y)
  return r<=T.MathUtils.lerp(r0,r1,(z-z0)/(z1-z0))&&(w<744||r>18)
 }
 if(bearingHit(u,v,w))return true
 const c=Math.cos(spin),s=Math.sin(spin)
 const a=u*c+v*s,b=v*c-u*s
 // Four cardinal cable channels and lift guides, then the shallow scanner
 // seats on the diagonal arms. Coordinates here are in print units.
 if(w>676&&w<708&&Math.min(Math.abs(a),Math.abs(b))<5.16&&Math.max(Math.abs(a),Math.abs(b))<17.8)return true
 if(w>724&&w<736&&Math.abs(Math.abs(a)-Math.abs(b))*Math.SQRT1_2<6.44&&
    (Math.abs(a)+Math.abs(b))*Math.SQRT1_2<34.36)return true
 return rotatingHit(a,b,w)
}
