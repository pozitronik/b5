import {readPacked} from '../assets.js'
import {T,V} from '../render/model.js'

// Signed distances and meshes share dimensions in the low-detail edition.
function block(w,h,d,centre){
 const mesh=new T.BoxGeometry(w,h,d).translate(0,0,centre)
 return {mesh,stub:true,at(x,y,z){
  return Math.max(Math.abs(x)-w/2,Math.abs(y)-h/2,Math.abs(z-centre)-d/2)
 }}
}

// The two distance grids also supply a recessed backing behind the GLB plates.
export async function readOmega(){
 const bytes=await readPacked('omega.bin')
 if(!bytes)return [block(116,100,1630,0),block(134,593,304,-146)]
 let cursor=0
 function take(Type,n){
  const start=cursor
  cursor+=n*Type.BYTES_PER_ELEMENT
  return new Type(start%Type.BYTES_PER_ELEMENT?bytes.slice(start,cursor):bytes,start%Type.BYTES_PER_ELEMENT?0:start,n)
 }
 function section(){
  const [ox,oy,oz,nx,ny,nz,nv,nf]=take(Int32Array,8)
  const data=take(Int8Array,nx*ny*nz)
  const mesh=new T.BufferGeometry()
  const points=Float32Array.from(take(Int16Array,nv*3),v=>v/16)
  mesh.setAttribute('position',new T.BufferAttribute(points,3))
  mesh.setIndex(new T.BufferAttribute(take(Uint16Array,nf*3),1))
  mesh.computeVertexNormals()
  function at(x,y,z){
   x=(x-ox)/3;y=(y-oy)/3;z=(z-oz)/3
   if(x<0||y<0||z<0||x>=nx-1||y>=ny-1||z>=nz-1)return 64
   const a=x|0,b=y|0,c=z|0
   x-=a;y-=b;z-=c
   const i=a+nx*(b+ny*c),j=i+nx*ny
   const row=k=>data[k]*(1-x)+data[k+1]*x
   return .5*((row(i)*(1-y)+row(i+nx)*y)*(1-z)+(row(j)*(1-y)+row(j+nx)*y)*z)
  }
  return {mesh,at}
 }
 return [section(),section()]
}

// Map an unbounded approach onto the finite length of the jump funnel.
// The local transverse scale is the derivative of the longitudinal map.
// Both reach 1 at the mouth, with no step in position, size or speed.
export const throat=1020
export function tunnelCentre(depth,opening){
 return depth>0?throat*(1-opening*(1-Math.tanh(depth/throat))):depth
}
export function projectExit(p,tunnel){
 if(!tunnel)return 1
 const z=p.z+tunnel.depth
 if(z<=0){p.z+=tunnel.depth-tunnel.centre;return 1}
 const u=Math.tanh(z/throat),scale=tunnel.opening*(1-u*u)
 p.x*=scale;p.y*=scale
 p.z=throat*(1-tunnel.opening*(1-u))-tunnel.centre
 return scale
}
function unprojectExit(p,tunnel){
 const z=p.z+tunnel.centre
 if(z<=0){p.z+=tunnel.centre-tunnel.depth;return 1}
 if(z>=throat||tunnel.opening<=0)return 0
 const u=1-(1-z/throat)/tunnel.opening
 if(u<0||u>=1)return 0
 const scale=tunnel.opening*(1-u*u)
 p.x/=scale;p.y/=scale
 p.z=throat*Math.atanh(u)-tunnel.depth
 return scale
}

const clearance=10.6
export function collisionField(grids,hull,wheel){
 const inverse=new T.Quaternion(),previousQ=new T.Quaternion(),previous=V(),origin=V()
 const now=hull.userData.tunnel,prior={},tunnel={}
 let angle=0,previousAngle=0,onDrum=false
 const local=V(),normal=V(),point=V()
 function setFrame(f){
  origin.lerpVectors(previous,hull.position,f)
  inverse.slerpQuaternions(previousQ,hull.quaternion,f).invert()
  angle=T.MathUtils.lerp(previousAngle,wheel.rotation.z,f)
  tunnel.depth=T.MathUtils.lerp(prior.depth,now.depth,f)
  tunnel.opening=T.MathUtils.lerp(prior.opening,now.opening,f)
  tunnel.centre=tunnelCentre(tunnel.depth,tunnel.opening)
 }
 function distance(p){
  if(p.distanceToSquared(origin)>940*940)return 64
  local.subVectors(p,origin).applyQuaternion(inverse)
  const scale=unprojectExit(local,tunnel)
  if(!scale||Math.abs(local.z)>875||local.x*local.x+local.y*local.y>350*350)return 64
  const body=grids[0].at(local.x,local.y,local.z)
  const c=Math.cos(angle),s=Math.sin(angle)
  const drum=grids[1].at(c*local.x+s*local.y,c*local.y-s*local.x,local.z)
  onDrum=drum<body
  return scale*Math.min(body,drum)
 }
 function save(){
  previous.copy(hull.position);previousQ.copy(hull.quaternion)
  previousAngle=wheel.rotation.z
  Object.assign(prior,now)
 }
 function resolve(p,v){
  let changed=false
  for(let iter=0;iter<16;iter++){
   const d=distance(p)
   if(d>=clearance)break
   const step=1.6
   for(const k of ['x','y','z']){
    point.copy(p);point[k]+=step
    const a=distance(point)
    point[k]-=2*step;normal[k]=a-distance(point)
   }
   if(normal.lengthSq()<1e-7)normal.set(1,0,0).applyQuaternion(hull.quaternion)
   normal.normalize()
   p.addScaledVector(normal,Math.min(38,clearance+.28-d))
   const closing=normal.dot(v)
   if(closing<0)v.addScaledVector(normal,-closing)
   changed=true
  }
  return changed
 }
 return {
  begin(){save()},
  end(continuous){
   if(!continuous)save()
   setFrame(1)
  },
  contact(p){return distance(p)<clearance},
  // Only used on N while inside the funnel. Mesh raycasts would test the
  // undeformed GLB. Return a material point so the lock grows with the hull.
  pick(ray){
   const centre=point.subVectors(origin,ray.origin).dot(ray.direction)
   if(centre< -940||ray.distanceSqToPoint(origin)>940*940)return
   const step=Math.max(.12,1.5*now.opening*(1-Math.tanh(Math.max(0,now.depth-857)/throat)**2))
   for(let d=Math.max(.05,centre-940);d<=centre+940;d+=step){
    if(distance(ray.at(d,point))>0)continue
    const root=onDrum?wheel:hull
    if(onDrum)local.applyAxisAngle(V(0,0,1),-angle)
    return {root,point:local.clone(),distance:d}
   }
  },
  sweep(p,v){
   if(p.distanceToSquared(hull.position)>1100*1100)return false
   // Sample the moving surface, even when the pilot makes no control input.
   const travel=Math.max(previous.distanceTo(hull.position),Math.abs(prior.depth-now.depth))+
    325*Math.abs(wheel.rotation.z-previousAngle)+900*previousQ.angleTo(hull.quaternion)
   const n=Math.min(96,Math.max(1,Math.ceil(travel/2)))
   let changed=false
   for(let i=1;i<=n;i++){
    setFrame(i/n)
    if(resolve(p,v))changed=true
   }
   return changed
  },
  boom(p,eye){
   if(p.distanceToSquared(origin)>1100*1100)return
   const n=Math.ceil(eye.distanceTo(p))
   for(let i=1;i<=n;i++){
    if(distance(point.lerpVectors(p,eye,i/n))<2){
     eye.lerpVectors(p,eye,Math.max(0,i-2)/n);return
    }
   }
  }
 }
}
