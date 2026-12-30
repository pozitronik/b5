import {T,V,pi,tau,group,mesh,box,beam,cyl,ring,lit,canvas,batch} from '../render/model.js'
import {captureZ,spineHeight,cargo,supportRings} from './profile.js'
import {tagStation} from '../render/stability.js'

// The fixed rails break between modules, the rotating shells at their
// pressure rings. Both halves of a section travel the same distance.
export const gardenSeam=556
const joints=[
 {shell:supportRings[1],rail:supportRings[1],gap:80,r:16},
 {shell:443,rail:501,gap:49,r:48.4},
 {shell:gardenSeam,rail:(cargo[2]+cargo[3])/2,gap:80,r:49},
 {shell:698,rail:694,gap:68,r:53.2},
 {shell:811,rail:817,gap:72,r:37.5}
]
const offsets=[-joints.reduce((n,j)=>n+j.gap,0)/2]
for(const {gap} of joints)offsets.push(offsets.at(-1)+gap)

function section(z,rail,x){
 // The radiator carriers taper forward past the first cargo module.
 if(rail&&Math.abs(x)>47&&z>490&&z<552)return 1
 const i=joints.findIndex(j=>z<(rail?j.rail:j.shell))
 return i<0?joints.length:i
}
export function displacement(x,z,rail){
 return offsets[section(z,rail,x)]
}

// Share the actual hull meshes and paint. A straddling part has one
// draw on each side with opposite cut planes; no cut is made in flight.
function slices(root,rail,scale){
 return offsets.map((offset,i)=>{
  const frame=group(root),variants=new Map()
  const front=new T.Plane(V(0,0,-1)),back=new T.Plane(V(0,0,1))
  const planes=[]
  if(i>0)planes.push(back)
  if(i<joints.length)planes.push(front)
  const ends=joints.map(j=>((rail?j.rail:j.shell)-captureZ)*scale)
  function clip(m){
   if(!variants.has(m)){
    const paint=m.clone()
    paint.onBeforeCompile=m.onBeforeCompile
    paint.customProgramCacheKey=()=>m.customProgramCacheKey()
    paint.clippingPlanes=planes
    variants.set(m,paint)
   }
   return variants.get(m)
  }
  function place(amount,phase){
   frame.position.z=offset*amount
   frame.rotation.z=rail?0:phase
   if(i>0)back.constant=-ends[i-1]-frame.position.z*scale
   if(i<ends.length)front.constant=ends[i]+frame.position.z*scale
  }
  return {frame,clip,place}
 })
}
function distribute(source,parts,rail,exclude){
 const inv=source.matrixWorld.clone().invert(),local=new T.Matrix4(),m=new T.Matrix4()
 const bounds=new T.Box3()
 function visit(o){
  if(!o.visible||o===exclude||o.isLOD)return
  for(const child of o.children)visit(child)
  if(!o.isMesh)return
  const g=o.geometry,sets=new Map()
  if(!g.boundingBox)g.computeBoundingBox()
  local.multiplyMatrices(inv,o.matrixWorld)
  const n=o.isInstancedMesh?o.count:1
  for(let k=0;k<n;k++){
   if(o.isInstancedMesh){o.getMatrixAt(k,m);m.premultiply(local)}
   else m.copy(local)
   bounds.copy(g.boundingBox).applyMatrix4(m)
   const x=(bounds.min.x+bounds.max.x)/2
   const a=section(bounds.min.z,rail,x),b=section(bounds.max.z,rail,x)
   for(let j=a;j<=b;j++){
    // Keep a carrier that projects beyond the cut out of a clipped
    // instance batch, even when it shares the same paint and geometry.
    const key=2*j+Number(a!==b)
    if(!sets.has(key))sets.set(key,{part:parts[j],list:[],cut:a!==b})
    sets.get(key).list.push(m.clone())
   }
  }
  for(const {part,list,cut} of sets.values()){
   const material=cut?part.clip(o.material):o.material
   let copy
   if(list.length===1){
    copy=new T.Mesh(g,material)
    copy.matrixAutoUpdate=false;copy.matrix.copy(list[0])
   }else{
    copy=new T.InstancedMesh(g,material,list.length)
    list.forEach((matrix,k)=>copy.setMatrixAt(k,matrix))
   }
   part.frame.add(copy)
  }
 }
 visit(source)
}

const silver=0xbfc7d0,slate=0x58616f,graphite=0x282d39,black=0x0e121b,cream=0xf1e2c9
function radial(p,n,make){
 for(let i=0;i<n;i++){
  const g=group(p)
  g.rotation.z=tau*i/n
  make(g,i)
 }
}
function disk(p,m,z,r){
 return cyl(p,m,0,0,z-.22,r,.44,96,pi/2)
}

// A lit strip of parkland wrapping the inside of the rotating cylinder.
// Its map is cylindrical, with the long axis of the habitat along V.
function waterline(u){return .62+.113*Math.sin(u*tau*4)+.047*Math.sin(u*tau*9)}
function garden(){
 const map=canvas(2048,512,(c,w,h)=>{
  let seed=2262
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  c.fillStyle='#ced779';c.fillRect(0,0,w,h)
  for(let i=0;i<2200;i++){
   c.fillStyle=['#cde47b','#eddd8f','#abc364','#a7b639','#799742'][i%5]
   c.fillRect(rand()*w,rand()*h,rand()*62,rand()*39)
  }
  for(let i=0;i<9200;i++){
   const x=rand()*w,y=rand()*h
   if(Math.sin(x*.021)+Math.sin(y*.03)<.36)continue
   c.beginPath();c.fillStyle=rand()<.6?'#587b30':'#8da640'
   c.arc(x,y,rand()*7+1,0,tau);c.fill()
  }
  function path(width,color,f){
   c.lineWidth=width;c.strokeStyle=color;c.beginPath()
   for(let x=0;x<=w;x+=4)c.lineTo(x,f(x))
   c.stroke()
  }
  const river=x=>h*waterline(x/w)
  path(43,'#e8dda6',river);path(33,'#377d98',river);path(28,'#6ecad9',river)
  // A circumferential path makes the curvature visible between the avenues.
  path(10,'#778449',()=>h*.19);path(6,'#f4e6bd',()=>h*.19)
  for(let i=0;i<8;i++){
   c.save();c.translate(i*w/8-5,0)
   c.fillStyle='#fcf4c3';c.fillRect(0,-34,12,h+70)
   for(let j=0;j<60;j++){
    const x=rand()*52+9,y=rand()*171+3
    c.fillStyle=j%3?'#ebddad':'#929b79';c.fillRect(x,y,rand()*17,rand()*9)
   }
   c.restore()
  }
 })
 return new T.MeshBasicMaterial({map,vertexColors:true,color:0xbad1b7})
}

// U goes around the drum. V runs from the rear bulkhead to the lip.
// Down is radially outwards, so all relief rises towards the axis.
function parkland(ground,r,depth){
 const segments=192,rows=64
 const vertices=[],uv=[],colours=[],faces=[]
 function surface(u,v){
  const a=u*tau
  const river=Math.abs(v-waterline(u))
  const hill=(.64+.32*Math.sin(9*a+31*v)+.32*Math.cos(24*a-22*v))*
   T.MathUtils.smoothstep(river,.03,.15)*T.MathUtils.smoothstep(Math.min(v,1-v),0,.09)
  return {radius:r-hill,z:-depth+(depth-1.25)*v,hill}
 }
 for(let j=0;j<=rows;j++)for(let i=0;i<=segments;i++){
  const u=i/segments,v=j/rows,a=u*tau
  const {radius,z,hill}=surface(u,v)
  vertices.push(radius*Math.sin(a),radius*Math.cos(a),z)
  uv.push(u,1-v)
  const shade=.17+.83*T.MathUtils.smoothstep(v,0,.52)-.78*T.MathUtils.smoothstep(v,.84,1)
  const tone=shade*(.84+hill*.25)
  colours.push(tone,tone,tone)
  const k=j*(segments+1)+i
  if(i<segments&&j<rows)faces.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1)
 }
 const terrain=new T.BufferGeometry()
 for(const [name,a,n] of [['position',vertices,3],['uv',uv,2],['color',colours,3]])terrain.setAttribute(name,new T.Float32BufferAttribute(a,n))
 terrain.setIndex(faces);terrain.computeVertexNormals()
 mesh(ground,terrain,garden()).name='Garden floor'
 const tree=new T.IcosahedronGeometry(1,0),leaves=[0x3d6f30,0x4b8039,0x749347].map(lit)
 const buildings=[0x9b8a74,cream,silver],glazing=lit(0x60959d)
 let seed=273
 function random(){seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296}
 // Eight meridians connect the river bridges and residential terraces.
 for(let i=0;i<8;i++){
  const u=i/8,f=group(ground)
  f.rotation.z=-u*tau
  const bank=surface(u,waterline(u))
  box(f,cream,0,bank.radius-.72,bank.z,1.05,.29,5.3)
  for(const sign of [-1,1]){
   box(f,slate,sign*.46,bank.radius-.91,bank.z,.07,.21,5.1)
   box(f,silver,0,bank.radius-.29,bank.z+sign*2.33,.86,1.37,.32)
   box(f,cream,0,bank.radius-.35,bank.z+sign*3.7,1.05,.3,2.3,-sign*.31)
  }
  for(let j=0;j<22;j++){
   const s=u+(.006+random()*.022)*(j%2?1:-1)
   const v=.08+random()*.85
   if(Math.abs(v-waterline(s))<.084||Math.abs(v-.19)<.025)continue
   const {radius,z}=surface(s,v),b=group(ground)
   b.rotation.z=-s*tau
   const h=.7+random()**2*4,w=.59+random()*.69
   box(b,buildings[j%3],0,radius-h/2+.21,z,w,h+.53,1.2)
   box(b,glazing,0,radius-h+.31,z,w+.04,.42,1.23)
   box(b,cream,0,radius-h-.06,z,w+.11,.21,1.27)
  }
  for(let j=0;j<20;j++){
   const s=u+.033+random()*.06,v=waterline(s)+(j%2?1:-1)*(.06+random()*.19)
   for(let k=0;k<6;k++){
    const a=s+.012*random(),b=v+.062*random()
    if(b>.96||Math.abs(b-.19)<.02||Math.abs(b-waterline(a))<.048)continue
    const {radius,z}=surface(a,b),d=.21+random()*.47
    mesh(ground,tree,leaves[k%3],(radius-.12)*Math.sin(a*tau),(radius-.12)*Math.cos(a*tau),z).scale.set(d,d,d*.87)
   }
  }
 }
}

// The garden sits entirely aft of the break. Its end plate travels
// forward with the adjacent shell, leaving an open bearing at the cut.
function gardenDrum(g,r){
 g.name='Garden drum'
 const wall=42,depth=58
 parkland(g,wall,depth)
 disk(g,graphite,-depth,wall+1)
 for(const k of [6,16,25,33,41.5])ring(g,slate,0,0,-depth,k,.52,96)
 radial(g,48,(f,i)=>{
  box(f,slate,0,37,-depth+.24,3.9,6,.55)
  box(f,i%3?black:lit(0xffe6aa),0,38,-depth+.62,2.5,.38,.27)
 })
 // The axial lighting trunk ends just inside the opening.
 const length=depth-3
 cyl(g,graphite,0,0,-depth+length/2,1.6,length,24,pi/2)
 radial(g,4,f=>box(f,lit(0xffecc5),0,1.59,-depth+length/2,.82,.33,length))
 for(const z of [-3.6,-16,-29,-42,-55])ring(g,slate,0,0,z,1.82,.35,24)
 disk(g,slate,-2.9,1.85)
 disk(g,black,-2.8,1.12)
 mesh(g,new T.RingGeometry(wall-.2,r,192),graphite,0,0,-.65)
 mesh(g,new T.CylinderGeometry(wall,wall,1.5,192,1,true),new T.MeshBasicMaterial({color:graphite,side:T.BackSide}),0,0,-.76).rotation.x=pi/2
 for(const k of [wall,r-2.3,r-.62])ring(g,silver,0,0,-.58,k,.49,128)
 radial(g,72,(f,i)=>{
  box(f,i%3?slate:silver,0,wall+2.35,-.42,3.34,3.58,.51)
  box(f,i%4?black:lit(0xa4daff),0,wall+2.35,-.14,2.12,1.56,.22)
 })
}

function gardenCap(g,r){
 g.name='Green Sector cap'
 g.rotation.y=pi
 disk(g,graphite,0,r)
 for(const k of [9,24,38,40])ring(g,slate,0,0,.18,k,.61,96)
 radial(g,24,f=>{
  box(f,slate,0,24,.51,1.68,29,1.1)
  box(f,silver,0,35,1.08,.92,5,.28)
 })
 disk(g,slate,.67,8.6)
 ring(g,silver,0,0,.7,4.8,.58,48)
}

// Receding circular floor plates and cutaway rooms. The industrial
// levels get broader openings and warm service lighting.
function galleries(g,r,depth,industrial){
 const decks=industrial?3:5,rooms=industrial?32:48
 const amber=lit(0xffb259),warm=lit(0xffebbd),cool=lit(0x94cbdf)
 for(let j=0;j<decks;j++){
  const base=r*(.35+.6*j/decks),h=r*.60/decks
  const z=depth*(.38+.59*j/decks)
  const floor=mesh(g,new T.RingGeometry(base,base+h,128),graphite,0,0,z-1.08)
  floor.name='Gallery '+(j+1)
  ring(g,j%2?slate:silver,0,0,z,base,.42,128)
  const band=group(g)
  band.rotation.z=(j%2)*pi/rooms
  radial(band,rooms,(f,i)=>{
   const width=tau*(base+.5*h)/rooms
   const y=base+h*.49
   box(f,i%8?slate:silver,-width*.48,y,z,.29,h,2.4)
   box(f,(i+j)%7?black:slate,0,y,z-.63,width*.83,h*.66,.65)
   if((i+3*j)%5!==1){
    const m=industrial?amber:(i+2*j)%7<3?warm:cool
    box(f,m,0,y+.08*h,z-.16,width*(i%3?.61:.35),.41,.39)
   }
   if(!(i%4))box(f,slate,0,y-h*.16,z+.37,width*.73,h*.32,1.09)
  })
 }
}
function openDrum(g,r,depth,liner){
 const wall=new T.CylinderGeometry(r,r,depth,128,1,true)
 mesh(g,wall,liner,0,0,depth/2).rotation.x=pi/2
 for(const z of [0,depth*.55,depth]){
  ring(g,graphite,0,0,z,r,.97,128)
  ring(g,silver,0,0,z+.38,r+.6,.46,128)
 }
 radial(g,12,f=>box(f,slate,0,r-.45,depth/2,.81,1.37,depth))
}
function bulkhead(g,index,r,gap){
 const copper=lit(0xe98f52),lamps=lit(0xfff2b1),ice=lit(0x9cdaff)
 disk(g,graphite,0,r)
 ring(g,silver,0,0,.03,r-.68,.72,128)
 if(index===0){
  // Expose the six coolant runs and the central transfer pipe.
  disk(g,slate,.41,12.1);disk(g,black,.61,10.3)
  radial(g,6,f=>{
   box(f,slate,0,18,10,1.58,6,21)
   box(f,silver,0,20.4,10,2,.76,21)
   // Slender tie rods converge at the central coupling. The receiving
   // half projects back out of the other end of the shaft.
   beam(f,slate,[0,20.4,20],[0,14,43],.94,1.3)
   beam(f,silver,[0,14,43],[0,10,43],1.2,1.52)
   cyl(f,slate,0,14,43,1.7,3.1,12,pi/2)
   cyl(f,black,0,14,44.5,1.08,.68,12,pi/2)
   cyl(f,slate,0,9,7.5,2.19,15,12,pi/2)
   cyl(f,black,0,9,15,1.7,.3,12,pi/2)
   for(const z of [2,11,15])ring(f,silver,0,9,z,2.1,.31,16)
  })
  cyl(g,graphite,0,0,12,5.3,24,32,pi/2)
  ring(g,silver,0,0,24,5.2,.65,48)
  disk(g,slate,43,11.48)
  radial(g,3,f=>{
   cyl(f,graphite,0,6.3,32,3.53,22,24,pi/2)
   ring(f,silver,0,6.3,43.2,3.6,.57,24)
   cyl(f,black,0,6.3,43.1,3.1,.34,24,pi/2)
  })
  ring(g,silver,0,0,43,11.42,.64,48)
  return
 }
 const hangar=index===4
 const depth=hangar?gap*.29:11
 const radius=r-4.2
 openDrum(g,radius,depth,new T.MeshBasicMaterial({color:hangar?0xaa4e21:0x394051,side:T.BackSide}))
 disk(g,black,.25,radius-2)
 disk(g,slate,.38,radius*.77)
 disk(g,graphite,.57,radius*.61)
 if(!hangar)galleries(g,radius,depth,index===1)
 else radial(g,48,(f,i)=>{
  box(f,0xea963a,0,radius*.87,1.21,3,radius*.13,1.8)
  box(f,lamps,0,radius*.9,2.22,1.84,1.36,.38)
  box(f,i%2?slate:black,0,radius*.57,1.26,1.66,radius*.18,1)
 })
 // Bearing race, access galleries and hardpoints on the exposed lip.
 radial(g,72,(f,i)=>{
  box(f,i%3?slate:silver,0,radius,depth+.34,2.9,3.3,.85)
  box(f,i%4?black:ice,0,radius,depth+.88,1.72,1.69,.36)
 })
 for(const s of [-1,1])ring(g,silver,0,0,depth+.9,radius+s*1.75,.44,128)
 const hub=hangar?8.5:11
 const z=depth+(hangar?6:21)
 cyl(g,slate,0,0,z/2,hub,z,48,pi/2)
 radial(g,12,f=>{
  box(f,graphite,0,hub,z/2,1.3,.9,z-.5)
  box(f,silver,0,hub+.55,z/2,.43,.38,z-.5)
 })
 for(let j=1;j<=5;j++)ring(g,j%2?graphite:silver,0,0,z*j/5,hub,.57,48)
 disk(g,black,z+.36,hub*.86)
 ring(g,silver,0,0,z+.42,hub*.6,.56,48)
 radial(g,hangar?6:3,f=>{
  const width=3.31
  box(f,graphite,0,radius/2,depth-1.1,width,radius,2.65)
  box(f,silver,0,radius/2,depth+.38,width*.75,radius,.42)
  for(let i=0;i<6;i++){
   const y=hub+1+(radius-hub)*i/6
   box(f,i%2?slate:graphite,0,y,depth+.74,width,.87,.47)
  }
  if(hangar){
   beam(f,slate,[0,hub,2],[0,radius-2,depth-2],width*.58,.95)
   box(f,graphite,0,radius-3.7,depth-1,width*1.48,6.8,4.2)
   box(f,lamps,0,radius-3.7,depth+1.23,width*.69,3.6,.43)
   for(const s of [-1,1]){
    box(f,lamps,s*2.27,radius-1,depth/2,1.57,1.6,depth)
    box(f,copper,s*4.38,radius-1,depth/2,1.71,1.6,depth)
   }
  }
 })
 if(hangar){
  radial(g,24,(f,i)=>{
   box(f,i%3?lamps:copper,0,radius*.68,3,3.4,11.5,1)
   box(f,cream,0,radius-1.54,depth/2,.89,1.25,depth)
   box(f,i%3?copper:lamps,0,radius-3.5,depth/2,1.62,1.1,depth-1)
  })
 }
}
function* cutFaces(fixed,turn){
 const faces=[]
 for(const [i,{shell,rail,r,gap}] of joints.entries()){
  const parts=i?turn:fixed
  for(const sign of [-1,1]){
   const j=i+(sign<0?1:0)
   const face=group(parts[j].frame,0,0,shell)
   if(shell===gardenSeam){
    if(sign<0)gardenCap(face,r)
    else gardenDrum(face,r)
   }else if(sign<0){
    face.rotation.y=pi
    disk(face,graphite,0,r);ring(face,silver,0,0,.4,r-1,.96,128)
    if(i){
     for(const k of [.33,.65,.91])ring(face,slate,0,0,.82,r*k,.63,96)
     radial(face,24,(f,k)=>{
      box(f,slate,0,r*.62,.92,1.6,r*.65,1.7)
      box(f,k%3?silver:cream,0,r*.88,1.95,.72,r*.12,.37)
      box(f,graphite,0,r*.56,1.83,2.84,5,1)
     })
    }
    if(!i)radial(face,6,f=>{
     box(f,slate,0,19,10,1.66,6.2,21.5)
     box(f,silver,0,21.6,10,2.36,.71,21.5)
     box(f,graphite,0,18.68,19,2.4,6.85,2.16)
    })
   }else bulkhead(face,i,r,gap)
   batch(face)
   tagStation(face,i?face:null)
   // Only extension pieces grow with the gap. Both Garden halves are rigid.
   if(shell!==gardenSeam)faces.push(face)
   yield
   if(!i)continue
   const end=group(fixed[j].frame,0,spineHeight(rail),rail)
   if(sign<0)end.rotation.y=pi
   box(end,slate,0,0,.19,21.9,9.3,.83)
   box(end,black,0,0,.77,19.96,7.82,.41)
   for(const s of [-1,1]){
    box(end,graphite,0,s*4.6,1,22,.97,2.1)
    box(end,silver,s*10.67,0,1,.75,9.15,2.28)
    for(const x of [3.44,7.68])ring(end,slate,s*x,0,1.1,1.79,.6,16)
   }
   faces.push(end)
  }
 }
 return faces
}

export function* stationSections(rotor,scale){
 const root=group(),fixed=slices(root,true,scale),turn=slices(root,false,scale)
 root.name='Axial sections'
 root.position.z=-captureZ*scale;root.scale.setScalar(scale)
 rotor.parent.updateWorldMatrix(true,true)
 distribute(rotor.fixed,fixed,true)
 distribute(rotor.mooring,fixed,true)
 distribute(rotor,turn,false,rotor.bay.gear)
 yield
 const faces=yield* cutFaces(fixed,turn)
 function set(amount){
  for(const pair of [fixed,turn])for(const part of pair)part.place(amount,rotor.rotation.z)
  for(const face of faces)face.scale.z=amount
 }
 return {root,fixed,turn,set}
}
