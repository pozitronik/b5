import {T,V} from './model.js'

// Group opaque, rigid shadow casters by station section. Their depth pass
// needs only positions and indices. Keep independent rotating and stationary
// matrices and leave the opening doors, pilots and moving carriers live.
export function batchShadows(space,world,rotor){
 const chunks=new Map(),proxies=new T.Group()
 const inv=new T.Matrix4(),local=new T.Matrix4(),m=new T.Matrix4(),v=V(),at=V()
 world.updateWorldMatrix(true,true)
 const fixed=rotor.parent.children.find(c=>c!==rotor)
 for(const frame of [fixed,rotor]){
  inv.copy(frame.matrixWorld).invert()
  function add(o){
   if(o===rotor.bay.bearing)return
   // All objects outside the moving bay are rigid within their own frame.
   if(o!==rotor)o.matrixAutoUpdate=false
   for(const child of o.children)add(child)
   if(!o.isMesh||!o.castShadow)return
   const mat=o.material,g=o.geometry
   if(mat.alphaTest||mat.transparent||mat.shadowSide!=null||mat.displacementMap)return
   g.computeBoundingSphere()
   if(!o.isInstancedMesh&&g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis()<24&&!o.name)return
   local.multiplyMatrices(inv,o.matrixWorld)
   const count=o.isInstancedMesh?o.userData.casters:1
   const pos=g.attributes.position,idx=g.index
   for(let i=0;i<count;i++){
    if(o.isInstancedMesh){o.getMatrixAt(i,m);m.premultiply(local)}
    else m.copy(local)
    at.copy(g.boundingSphere.center).applyMatrix4(m)
    const key=frame.id+'/'+mat.side+'/'+Math.floor(at.z/140)
    if(!chunks.has(key))chunks.set(key,{frame,side:mat.side,xyz:[],indices:[]})
    const {xyz,indices}=chunks.get(key),base=xyz.length/3
    for(let j=0;j<pos.count;j++){
     v.fromBufferAttribute(pos,j).applyMatrix4(m);xyz.push(v.x,v.y,v.z)
    }
    const flipped=m.determinant()<0
    for(let j=0,end=idx?idx.count:pos.count;j<end;j+=3){
     const a=base+(idx?idx.getX(j):j),b=base+(idx?idx.getX(j+1):j+1),c=base+(idx?idx.getX(j+2):j+2)
     indices.push(a,flipped?c:b,flipped?b:c)
    }
   }
   o.castShadow=false
   o.userData.packedShadow=true
  }
  add(frame)
 }
 const materials=new Map()
 for(const {frame,side,xyz,indices} of chunks.values()){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setIndex(indices);geometry.computeBoundingSphere()
  if(!materials.has(side))materials.set(side,new T.MeshBasicMaterial({side}))
  const proxy=new T.Mesh(geometry,materials.get(side))
  proxy.name='Station shadow'
  proxy.matrixAutoUpdate=proxy.matrixWorldAutoUpdate=false
  proxy.matrixWorld=frame.matrixWorld
  proxy.castShadow=true
  // Never submit coloured triangles. Three performs the shadow pass
  // after assembling its normal render list, using the same geometry.
  geometry.setDrawRange(0,0)
  proxy.onBeforeShadow=()=>{geometry.drawRange.count=Infinity}
  proxy.onAfterShadow=()=>{geometry.drawRange.count=0}
  proxies.add(proxy)
 }
 space.add(proxies)
 return proxies
}
