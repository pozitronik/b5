import {T,V} from 'b5/src/render/model.js'
import {GLTFLoader} from 'b5/vendor/three/GLTFLoader.js'

const matte=new T.MeshStandardMaterial({color:0xb7c0cc,metalness:.13,roughness:.62,side:T.DoubleSide})
matte.shadowSide=T.BackSide
const rad=Math.PI/180
const cameras=[[35,28],[0,0],[180,0],[90,90],[90,0],[90,-90]]
const lensDistance=1200

// Use the exact buffers of the full-detail level. Neutral mode ignores all
// authored lighting, including baked AO, so imported raw files are comparable.
export async function packedHull(record){
 const response=await fetch(record.data)
 const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const [n,f]=new Uint32Array(data,0,2),bounds=new Float32Array(data,8,6)
 const quant=new Uint16Array(data,32,3*n),points=new Float32Array(3*n)
 for(let i=0;i<points.length;i++)points[i]=bounds[i%3]+bounds[3+i%3]*quant[i]/65535
 const g=new T.BufferGeometry(),index=(32+10*n+3)&~3
 g.setAttribute('position',new T.BufferAttribute(points,3))
 g.setAttribute('normal',new T.BufferAttribute(new Int8Array(data,32+6*n,n*3),3,true))
 g.setAttribute('sky',new T.BufferAttribute(new Uint8Array(data,32+9*n,n),1,true))
 g.setIndex(new T.BufferAttribute(new Uint32Array(data,index,3*f),1))
 if(record.finish)g.setAttribute('finish',new T.BufferAttribute(new Uint8Array(data,index+12*f,n),1))
 if(index+12*f+(record.finish?n:0)!==data.byteLength)throw Error('Unexpected hull record length.')
 const {alloy,hullMaps}=await import(record.paint)
 const model=new Hull(g,alloy(false,hullMaps()))
 model.align({axis:2,reverse:false,roll:0})
 return model
}

export async function importedHull({positions,glb}){
 const g=new T.BufferGeometry()
 if(glb){
  // Use only triangle positions in the GLB document. Never follow a URL
  // to a companion texture or other external file.
  const manager=new T.LoadingManager()
  manager.setURLModifier(url=>{
   if(!url.startsWith('blob:')&&!url.startsWith('data:'))throw Error('Use a self-contained GLB.')
   return url
  })
  const {scene}=await new GLTFLoader(manager).parseAsync(glb,'')
  scene.updateMatrixWorld(true)
  const parts=[]
  scene.traverse(o=>{if(o.isMesh)parts.push(o)})
  const count=parts.reduce((sum,m)=>sum+(m.geometry.index||m.geometry.attributes.position).count,0)
  positions=new Float32Array(3*count)
  let off=0
  const point=V()
  for(const part of parts){
   const {index,attributes:{position}}=part.geometry
   for(let i=0;i<(index||position).count;i++){
    point.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(part.matrixWorld)
    point.toArray(positions,off);off+=3
   }
   part.geometry.dispose()
   for(const m of [].concat(part.material)){m.map?.dispose();m.dispose()}
  }
 }
 if(!positions.length||positions.length%9||!positions.every(Number.isFinite))throw Error('No valid hull surfaces.')
 g.setAttribute('position',new T.BufferAttribute(positions,3))
 g.computeVertexNormals()
 const hull=new Hull(g,null)
 hull.align(hull.auto)
 return hull
}

class Hull {
 constructor(g,paint){
  this.mesh=new T.Mesh(g,matte)
  this.mesh.castShadow=this.mesh.receiveShadow=true
  this.paint=paint
  this.faces=(g.index||g.attributes.position).count/3
  g.computeBoundingBox()
  this.extent=g.boundingBox.getSize(V()).toArray()
  if(!this.extent.every(v=>v>0&&Number.isFinite(v)))throw Error('Choose a 3D mesh with length, beam and height.')
  this.mid=g.boundingBox.getCenter(V())
  // The tail tapers to the centre, the opposite end has two widely spaced
  // lance tips. Compare the span of the last 8% at either end.
  const [long,wide]=[0,1,2].sort((a,b)=>this.extent[b]-this.extent[a])
  const p=g.attributes.position.array,c=this.mid.toArray(),end=[0,0]
  for(let i=0;i<p.length;i+=3){
   const z=p[i+long]-c[long]
   if(Math.abs(z)>.42*this.extent[long]){
    const dir=z>0?1:0
    end[dir]=Math.max(end[dir],Math.abs(p[i+wide]-c[wide]))
   }
  }
  this.auto={axis:long,reverse:end[0]>end[1],roll:0}
 }
 align({axis,reverse,roll}){
  this.options={axis,reverse,roll}
  const dims=this.extent,scale=735/dims[axis]
  const vertical=[0,1,2].filter(k=>k!==axis).sort((a,b)=>dims[a]-dims[b])[0]
  const y=V().setComponent(vertical,1),z=V().setComponent(axis,reverse?-1:1)
  const basis=new T.Matrix4().makeBasis(V().crossVectors(y,z),y,z).transpose()
  const m=this.mesh
  m.quaternion.setFromRotationMatrix(basis)
  m.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),roll*Math.PI/2))
  m.scale.setScalar(scale)
  m.position.copy(this.mid).multiplyScalar(-scale).applyQuaternion(m.quaternion)
  m.updateMatrix()
  this.size=V(...dims).multiplyScalar(scale).applyQuaternion(m.quaternion).toArray().map(Math.abs)
 }
}

// The stencil records coverage by A. Draw B once outside it, then inside.
// This is a geometric silhouette difference, independent of lighting and depth.
function mask(color,func,op){
 return new T.MeshBasicMaterial({color,side:T.DoubleSide,depthTest:false,depthWrite:false,
  stencilWrite:true,stencilRef:1,stencilFunc:func,stencilZPass:op})
}
const masks=[mask(0xefbe85,T.AlwaysStencilFunc,T.ReplaceStencilOp),
 mask(0x69d8cc,T.NotEqualStencilFunc,T.KeepStencilOp),mask(0x505f77,T.EqualStencilFunc,T.KeepStencilOp)]

export class Comparison {
 constructor(canvas){
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,stencil:true})
  this.renderer.autoClear=false
  this.renderer.shadowMap.type=T.PCFShadowMap
  this.scene=new T.Scene()
  this.hemi=new T.HemisphereLight(0xfff4fa,0xb3bfdc,1.22)
  this.scene.add(this.hemi)
  this.suns=[]
  for(const [x,y,z,c,p] of [[-.56,.92,.73,0xffebd4,3.1],[.5,.29,-.8,0xa4c1ff,2.5],[.8,-.28,.35,0xffc4c7,.82]]){
   const light=new T.DirectionalLight(c,p);light.position.set(x,y,z);this.scene.add(light)
   this.suns.push(light)
  }
  const key=this.suns[0]
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{left:-385,right:385,top:385,bottom:-385,near:30,far:1060})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias=-.00018;key.shadow.normalBias=.32
  this.ortho=new T.OrthographicCamera(-1,1,1,-1,1,3000)
  this.lens=new T.PerspectiveCamera(31,1,1,3000)
  this.models=[null,null]
  this.mode='pair';this.perspective=false;this.finish='paint';this.split=.5
  this.zoom=1;this.dx=0;this.dy=0
  this.preset(0)
 }
 preset(index){
  this.index=index
  const [az,el]=cameras[index]
  this.az=az*rad;this.el=el*rad
  this.fit()
 }
 basis(){
  const a=this.az,e=this.el
  const right=V(Math.cos(a),0,-Math.sin(a))
  const back=V(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e))
  return [right,V().crossVectors(back,right),back]
 }
 fit(){
  const basis=this.basis(),p=V()
  const limits=new T.Box2()
  for(const model of this.models){
   if(!model)continue
   const m=model.mesh,points=m.geometry.attributes.position
   const matrix=new T.Matrix4().makeBasis(...basis).transpose().multiply(m.matrix)
   // Bound the projected vertices of BOTH hulls in a single coordinate
   // system. Do not independently fit, which conceals proportion changes.
   const step=Math.max(1,Math.floor(points.count/250000))
   for(let i=0;i<points.count;i+=step){
    p.fromBufferAttribute(points,i).applyMatrix4(matrix)
    const gain=this.perspective?lensDistance/(lensDistance-p.z):1
    p.x*=gain;p.y*=gain
    limits.expandByPoint(p)
   }
  }
  const range=limits.getSize(new T.Vector2()),mid=limits.getCenter(new T.Vector2())
  this.extent=limits.isEmpty()?new T.Vector2(735,400):range
  this.dx=mid.x;this.dy=mid.y;this.zoom=1
 }
 changeZoom(factor,x=0,y=0){
  const old=this.zoom
  this.zoom=T.MathUtils.clamp(old*factor,.35,24)
  const offset=(1-old/this.zoom)*this.units
  this.dx+=x*offset;this.dy+=y*offset
 }
 render(width,height,ratio,stacked){
  const renderer=this.renderer,pair=this.mode==='pair'
  const W=2*Math.round(width*ratio/2),H=2*Math.round(height*ratio/2)
  if(W<2||H<2)return
  if(renderer.domElement.width!==W||renderer.domElement.height!==H)renderer.setSize(W,H,false)
  const w=pair&&!stacked?W/2:W,h=pair&&stacked?H/2:H
  const aspect=w/h
  const frame=Math.max(this.extent.x/(aspect*.89),this.extent.y/.73,1)/this.zoom
  this.units=frame*ratio/h
  const x=frame*aspect/2,y=frame/2
  const camera=this.perspective?this.lens:this.ortho
  if(this.perspective){
   camera.aspect=aspect;camera.fov=2*Math.atan(y/lensDistance)/rad
  }else Object.assign(camera,{left:-x,right:x,top:y,bottom:-y})
  camera.setViewOffset(w,h,this.dx*h/frame,-this.dy*h/frame,w,h)
  const basis=this.basis()
  camera.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(...basis))
  camera.position.copy(basis[2]).multiplyScalar(lensDistance)
  renderer.setScissorTest(false)
  renderer.clear(true,true,true)
  const draw=(model,material)=>{
   if(!model)return
   const m=model.mesh
   m.material=material||(this.finish==='paint'&&model.paint)||matte
   this.scene.add(m)
   renderer.render(this.scene,camera)
   this.scene.remove(m)
  }
  const [a,b]=this.models
  const studio=this.finish==='clay'
  this.renderer.shadowMap.enabled=studio&&this.mode!=='diff'
  this.hemi.intensity=studio ? .47 : 1.22
  this.suns[0].position.set(-.56,studio ? .51 : .92,.73).setLength(540)
  this.suns[1].intensity=studio ? .9 : 2.5
  this.suns[2].intensity=studio ? .26 : .82
  renderer.setViewport(0,0,w,h)
  if(pair){
   if(stacked)renderer.setViewport(0,h,w,h)
   draw(a)
   renderer.setViewport(stacked?0:w,0,w,h)
   draw(b)
  }else if(this.mode==='diff'){
   draw(a,masks[0]);draw(b,masks[1]);draw(b,masks[2])
  }else{
   const cut=Math.round(this.split*W)
   renderer.setScissorTest(true)
   renderer.setScissor(0,0,cut,H);draw(a)
   renderer.setScissor(cut,0,W-cut,H);draw(b)
   renderer.setScissorTest(false)
  }
 }
}
