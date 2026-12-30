import {T} from './model.js'
import {mergeGeometries} from '../../vendor/three/BufferGeometryUtils.js'
import {readPacked} from '../assets.js'

// Indexed geometry, sky visibility and hit volumes from tools/assets.
// Read one file per craft so absent resources never shift record boundaries.
export function unpack(bytes,kind){
 const centauri=kind==='primus'
 let cursor=0
 function take(Type,n){
  const a=new Type(bytes,cursor,n)
  cursor+=n*Type.BYTES_PER_ELEMENT
  return a
 }
 if(centauri&&String.fromCharCode(...take(Uint8Array,4))!=='B5P2')
  throw Error('Rebuild Primus with python -m tools.assets.battle --geometry-only')
 function geometry(){
  const [n,faces]=take(Uint32Array,2)
  const limits=take(Float32Array,6),raw=take(Uint16Array,3*n)
  const v=new Float32Array(3*n)
  for(let i=0;i<3*n;i+=3)for(let j=0;j<3;j++)v[i+j]=limits[j]+raw[i+j]*limits[j+3]/65535
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(v,3))
  g.setAttribute('normal',new T.BufferAttribute(take(Int8Array,3*n),3,true))
  g.setAttribute('sky',new T.BufferAttribute(take(Uint8Array,n),1,true))
  cursor=(cursor+3)&~3
  g.setIndex(new T.BufferAttribute(take(Uint32Array,3*faces),1))
  if(centauri){
   g.setAttribute('finish',new T.BufferAttribute(take(Uint8Array,n),1))
   cursor=(cursor+3)&~3
  }
  g.computeBoundingSphere()
  return g
 }
 function plated(){
  const g=geometry(),n=g.attributes.position.count
  const uv=take(Int16Array,2*n)
  g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(uv,t=>t/4096),2))
  g.setAttribute('zone',new T.BufferAttribute(take(Uint8Array,n),1))
  cursor=(cursor+3)&~3
  return g
 }
 function volume(packed=false){
  const [nx,ny,nz]=take(Uint32Array,3)
  const [pitch,x,y,z]=take(Float32Array,4)
  const mask=take(Uint8Array,packed?Math.ceil(nx*ny*nz/8):nx*ny*nz)
  cursor=(cursor+3)&~3
  function occupied(u,v,w){
   const a=Math.round((u-x)/pitch),b=Math.round((v-y)/pitch),c=Math.round((w-z)/pitch)
   if(a<0||a>=nx||b<0||b>=ny||c<0||c>=nz)return false
   const i=(a*ny+b)*nz+c
   return packed?!!(mask[i>>3]&(1<<(i&7))):!!mask[i]
  }
  return packed?occupied:point=>occupied(point.x,point.y,point.z)
 }
 const result=kind==='station'?
  {bow:plated(),collar:plated(),rotatingHit:volume(true),bearingHit:volume(true)}:
  {near:geometry(),far:geometry(),contains:volume()}
 if(cursor!==bytes.byteLength)throw Error('Unexpected size for '+kind)
 return result
}

// Each row is a centre and three radii in metres. Keep fallback silhouettes,
// material inputs, damage fragments and collision tests in the same frame.
const hulls={
 sharlin:[[0,0,0,145,190,800],[0,0,-72,48,765,165],[0,0,40,230,77,335]],
 whitestar:[[0,0,0,31,28,129],[0,0,-18,106,12,57],[0,0,-60,42,46,48]],
 primus:[[0,0,0,93,62,367],[0,0,-32,206,32,144],
  ...[-1,1].flatMap(s=>[[s*61,0,-48,29,33,141],[s*83,0,-49,23,24,110]])],
 gquan:[[0,0,120,108,94,580],[0,0,-97,409,38,244],[0,29.55,-370,34,34,168],
  ...[-1,1].flatMap(s=>[[s*205,0,-62,56,67,475],[s*96,0,-411,14,10,289],
    [s*38.43,-36.68,-370,34,34,168]])]
}
function placeholder(kind){
 const parts=hulls[kind]
 const g=mergeGeometries(parts.map(([x,y,z,a,b,c])=>
  new T.SphereGeometry(1,28,16).scale(a,b,c).translate(x,y,z)))
 const count=g.attributes.position.count
 g.setAttribute('sky',new T.BufferAttribute(new Uint8Array(count).fill(224),1,true))
 if(kind==='primus')g.setAttribute('finish',new T.BufferAttribute(new Uint8Array(count),1))
 g.computeBoundingSphere()
 const contains=p=>parts.some(([x,y,z,a,b,c])=>
  ((p.x-x)/a)**2+((p.y-y)/b)**2+((p.z-z)/c)**2<=1)
 return {near:g,far:g,contains}
}

export async function shipModel(kind){
 const bytes=await readPacked(kind+'.bin')
 return bytes?unpack(bytes,kind):placeholder(kind)
}
