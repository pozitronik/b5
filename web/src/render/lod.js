import {T,V} from './model.js'

// The visible instances occupy a packed prefix, often a small fraction of
// the station. Keep one contiguous upload per batch. Three clears ranges
// after an upload, but a culled batch can still have a pending edit.
function upload(matrices,first,last){
 const start=first*16,end=(last+1)*16
 const pending=matrices.updateRanges[0]
 if(pending){
  const stop=Math.max(end,pending.start+pending.count)
  pending.start=Math.min(start,pending.start)
  pending.count=stop-pending.start
 }else matrices.addUpdateRange(start,end-start)
 matrices.needsUpdate=true
}

// Project the two largest dimensions of each part. Keep a copy of the full
// instance buffer, including off-screen parts, so the bounds never contract.
export function detailController(root,camera,rotor,grid){
 const visible=new T.Frustum(),clip=new T.Matrix4(),viewProjection=new T.Matrix4(),frustum=new T.Frustum()
 const bay=rotor.bay,hardware=new Map()
 // Do not repack hidden mechanisms or the closed launch gallery each frame.
 function gated(branch){
  if(branch)branch.traverse(o=>hardware.set(o,branch))
 }
 gated(bay.gear)
 for(const {rig,shutters,detail} of grid.sites){
  gated(detail);gated(rig.well);gated(rig.pivot);gated(rig.elevator)
  for(const leaf of rig.leaves)gated(leaf)
  for(const {front} of shutters)gated(front)
 }
 const craft=[],sets=[],singles=[],inverse=new T.Matrix4(),eye=V(),m=new T.Matrix4(),s=V(),extent=V()
 root.updateWorldMatrix(true,true)
 root.traverse(o=>{
  if(o.isLOD&&o.name==='Parked SA-23'){
   o.autoUpdate=false;craft.push(o)
  }
  if(!o.isMesh)return
  o.geometry.computeBoundingBox()
  o.geometry.boundingBox.getSize(extent)
  const metres=V().setFromMatrixScale(o.matrixWorld).x
  if(!o.isInstancedMesh){
   o.geometry.computeBoundingSphere()
   const radius=o.geometry.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis()
   if(radius<24&&!o.name)singles.push([o,radius*1200,hardware.get(o)])
   return
  }
  o.computeBoundingSphere()
  const total=o.count,casters=o.userData.casters??0,start=o.userData.packedShadow?0:casters
  if(start===total)return
  const limit=new Float32Array(total),radii=new Float32Array(total),original=o.instanceMatrix.array.slice()
  for(let i=start;i<total;i++){
   o.getMatrixAt(i,m)
   s.setFromMatrixScale(m).multiply(extent)
   const a=Math.max(s.x,s.y,s.z),b=Math.max(0,s.x+s.y+s.z-a-Math.min(s.x,s.y,s.z))
   // Long cable runs stay intact longer than rivets. Preserve powered lamps.
   const pixels=o.material.isMeshBasicMaterial?.89:1.68
   radii[i]=Math.sqrt(a*a+b*b)*.78+.1
   const size=Math.sqrt(a*Math.max(b,.18*a))
   limit[i]=i<casters?Infinity:Math.max(.06/metres,size/pixels)**2
  }
  o.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const order=new Int32Array(total).fill(-1),sizes=new Float32Array(total)
  sets.push({o,total,start,limit,radii,original,order,sizes,gate:hardware.get(o)})
 })
 return function detail(height,quality,cull=true,fullDetail=false){
  grid.detail(camera.position,fullDetail)
  camera.updateWorldMatrix(true,false)
  viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  visible.setFromProjectionMatrix(viewProjection)
  const factor=height*camera.projectionMatrix.elements[5]*.5*quality
  // A sealed launch cell hides the carriers and fighters during flybys.
  // Keep close inspections, launch and the exposed shutters fully active.
  root.updateWorldMatrix(true,true)
  const nearBay=eye.setFromMatrixPosition(bay.root.matrixWorld).distanceToSquared(camera.position)<105*105
  bay.gear.visible=nearBay||bay.doors.open>0||bay.doors.departing
  for(const ship of craft){
   if(fullDetail){
    ship.levels.forEach(({object},i)=>object.visible=i===0)
    continue
   }
   ship.levels[1].distance=Math.max(170,.41*factor)
   ship.update(camera)
  }
  for(const [o,range,gate] of singles){
   if(gate&&!gate.visible)continue
   eye.setFromMatrixPosition(o.matrixWorld)
   o.visible=fullDetail||eye.distanceTo(camera.position)<range*factor/935
  }
  for(const set of sets){
   const {o,total,start,limit,radii,original:src,order,sizes,gate}=set
   if(gate&&!gate.visible)continue
   if(cull&&!start&&!visible.intersectsObject(o)){o.visible=false;o.count=0;continue}
   eye.copy(camera.position).applyMatrix4(inverse.copy(o.matrixWorld).invert())
   frustum.setFromProjectionMatrix(clip.multiplyMatrices(viewProjection,o.matrixWorld))
   const planes=frustum.planes
   const dst=o.instanceMatrix.array
   let n=start,first=total,last=-1
   for(let i=start;i<total;i++){
    const k=i*16
    const x=src[k+12]-eye.x,y=src[k+13]-eye.y,z=src[k+14]-eye.z
    const d=x*x+y*y+z*z,r=fullDetail?Infinity:limit[i]*factor*factor
    if(d>=r)continue
    if(cull){
     let outside=false
     for(let j=0;j<6;j++){
      const p=planes[j],v=p.normal
      if(v.x*src[k+12]+v.y*src[k+13]+v.z*src[k+14]+p.constant < -radii[i]){
       outside=true;break
      }
     }
     if(outside)continue
    }
    const slot=n++,j=slot*16
    // Subpixel transition within the last 32% of the visibility range.
    let t=Math.min(1,(1-d/r)*1.86)
    t=t*t*(3-2*t)
    // Most visible parts stay at full scale. Reuse their previous matrix
    // and avoid a GPU buffer upload if the entire batch stayed unchanged.
    t=Math.fround(t)
    if(order[slot]===i&&sizes[slot]===t)continue
    order[slot]=i;sizes[slot]=t
    if(last<0)first=slot
    last=slot
    for(let l=0;l<12;l++)dst[j+l]=src[k+l]*t
    dst[j+12]=src[k+12];dst[j+13]=src[k+13];dst[j+14]=src[k+14];dst[j+15]=1
   }
   o.count=n;o.visible=n>0
   if(last>=0)upload(o.instanceMatrix,first,last)
  }
 }
}
