// The two transmission pods on sheets 1–3 and the carrier tips on sheet 6
// locate the fixed batteries. Counts and weapon assignments are estimates.
// Positions below use the station profile, converted once to dock metres.
import {T,V,pi,group,mesh,canvas} from '../render/model.js'
import {captureZ,deckSite,banks} from './profile.js'

export const weapons=[
 {name:'Pulse cannon',code:'H1',width:29,height:24.5,depth:58,hinge:2.12},
 {name:'Plasma cannon',code:'PL',width:40,height:15.1,depth:36},
 {name:'Interceptor',code:'P4',width:29,height:24.5,depth:38,hinge:2.93},
 {name:'Twin particle array',code:'TA',width:54,height:41,depth:35}
]

// Thin, non-emissive armour skins. The stencil is part of the face texture,
// so it mipmaps with the seam instead of flickering on a coplanar decal.
function coating(type,finish){
 const {code,width,height,hinge}=weapons[type]
 const base={side:'#3a3c49',top:'#666872',blue:'#303b78',iron:'#434552'}[finish]
 const map=canvas(768,512,(c,w,h)=>{
  c.fillStyle=base;c.fillRect(0,0,w,h)
  for(let j=0;j<8;j++)for(let i=0;i<10;i++){
   const x=i*77,y=j*64,n=(i*17+j*97+i*j*11)%31
   c.fillStyle=n%2?'#ffffff0b':'#140e2216';c.fillRect(x,y,76,63)
   c.fillStyle='#0808184a';c.fillRect(x,y,76,1);c.fillRect(x,y,1,63)
   c.fillStyle='#fffff828';c.fillRect(x+1,y+1,74,1)
   if(n%4===1){
    c.fillStyle='#08071750'
    for(let k=0;k<5;k++)c.fillRect(x+7,y+17+5*k,16+n,3)
   }
  }
  for(let i=1;i<2400;i++){
   c.fillStyle=i%3?'#e6e9ff0e':'#10121a16'
   c.fillRect(i*311%w,(i*i+61*i)%509,i%4?2:1+i%85,i%4?1+i%15:2)
  }
  c.strokeStyle='#161820';c.lineWidth=9
  c.strokeRect(4,4,w-8,h-8)
  if(!hinge){c.fillStyle='#161820';c.fillRect(w/2-4,0,8,h)}
  for(const s of [1,-1]){
   const x=s<0?36:w-36
   for(let j=0;j<6;j++){
    const y=48+j*83
    c.fillStyle='#212027';c.fillRect(x-6,y-3,12,6)
    c.fillStyle='#a1a4ac';c.fillRect(x-3,y-2,6,3)
   }
   for(const y of [23,h-27]){
    c.fillStyle='#c5b393';c.fillRect(x+(s<0?16:-69),y,53,4)
   }
  }
  // Distant covers retain the recognisable markings when the relief is
  // below a pixel. The close model uses the original enamel and locks.
  if(hinge){
   c.fillStyle='#242531';c.fillRect(169,84,430,344)
   c.fillStyle='#c8c5c9';c.fillRect(202,119,364,274)
   c.fillStyle='#90211c';c.font='bold 138px Arial';c.textAlign='center'
   c.fillText(code,384,361)
   if(type===0)for(const x of [282,486]){
    c.fillStyle='#393740';c.beginPath();c.arc(x,196,42,0,pi*2);c.fill()
    c.fillStyle='#aba6a4';c.beginPath();c.arc(x,196,21,0,pi*2);c.fill()
   }
   for(const x of [101,667]){
    c.fillStyle='#7b7980';c.fillRect(x-53,111,106,290)
    c.fillStyle='#383643'
    for(let i=-3;i<=3;i++)c.fillRect(x-39,248+i*24,78,12)
   }
   return
  }
  if(type===1){
   for(const x of [189,579]){
    c.fillStyle='#343440';c.fillRect(x-176,21,352,470)
    c.fillStyle='#8b8992'
    for(let i=-7;i<=7;i++)for(const y of [33,382])c.fillRect(x+i*22-5,y,10,97)
    for(const y of [176,302])c.fillRect(x-136,y,272,25)
   }
   return
  }
  c.save();c.translate(96,h-42);c.scale(height/width*1.5,1)
  c.font='bold 39px monospace';c.fillStyle='#cececa';c.fillText(code,0,0)
  c.fillStyle='#bd955a';c.fillRect(-16,-27,6,27);c.restore()
 })
 return new T.MeshStandardMaterial({map,metalness:.25,roughness:.78,bumpMap:map,bumpScale:.06})
}

export function gridSites(root,turn,scale){
 const sites=[],surfaces=new Map(),skins=new Map()
 const at=(x,y,z)=>V(x,y,z-captureZ).multiplyScalar(scale)
 const rotation=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
 function add(type,name,centre,orientation,finish,radius=0,rolling=false,bearing=0){
  const spec=weapons[type],{width:w,height:h,hinge}=spec
  const port=group(rolling?turn:root),face=group(port)
  port.position.copy(centre);port.quaternion.copy(orientation)
  port.name=spec.name+' / '+name
  // P4 and the paired turrets stand on a deck (+Y). All hatch frames
  // have +Z pointing out of the skin, with the hinge at the top.
  if(type===2||type===3)face.rotation.set(-pi/2,type===2?-pi/2:0,0,'YXZ')
  const finishKey=type+finish
  if(!surfaces.has(finishKey))surfaces.set(finishKey,coating(type,finish))
  const shutters=[]
  for(const s of hinge?[0]:[-1,1]){
   const door=group(face,s*w/4,s?0:h/2,0)
   const key=[type,radius,s].join()
   if(!skins.has(key)){
    const g=new T.BoxGeometry(s?w/2:w,h,.7,1,radius?12:1,1)
    const {position,uv}=g.attributes
    for(let i=0;i<position.count;i++){
     // The long edge follows Z, the short edge follows the drum.
     const y=position.getY(i)
     const sag=radius?radius-Math.sqrt(radius*radius-y*y):0
     position.setZ(i,position.getZ(i)-.25-sag)
     if(s)uv.setX(i,uv.getX(i)*.5+(s>0?.5:0))
    }
    g.computeVertexNormals()
    skins.set(key,g)
   }
   const skin=mesh(door,skins.get(key),surfaces.get(finishKey),0,s?0:-h/2,0)
   shutters.push({door,s,skin})
  }
  sites.push({type,name,port,face,rolling,spec,shutters,bearing,
   wanted:false,held:false,progress:0})
 }
 // First four are the actual 2259 firing positions, also the first four
 // inspection stops. The opposite bank shares the same panel breaks.
 for(const s of [-1,1]){
  const side=s<0?'Port':'Starboard',wall=rotation(0,s*pi/2,0)
  const sidePod=(z,where)=>{
   // Keep the full width of the retracted plasma leaves inside the
   // side panel without entering the adjacent pulse shaft.
   add(0,side+where,at(s*19.44,63,z+4.91),wall,'side')
   add(1,side+where,at(s*19.44,63,z-1.94),wall,'side')
  }
  sidePod(659,' · Forward pod')
  add(2,side+' · Cargo pier',V(...deckSite).setX(s*Math.abs(deckSite[0])),
    rotation(-.05,0,0).multiply(rotation(0,s<0?0:pi,0)),'top')
  add(3,side+' · Forward pod',at(s*8.85,69.745,659),rotation(0,0,0),'top',0,false,s*1.05)
  sidePod(482,' · Aft pod')
  const slope=Math.atan2(14,37)
  const normal=V(s*Math.cos(slope),0,Math.sin(slope))
  const tip=at(s*(72-14*19.5/37),0,517.5).addScaledVector(normal,2.5*scale)
  const along=rotation(0,-s*slope,-s*pi/2).multiply(rotation(0,pi/2,0))
  add(3,side+' · Radiator carrier',tip,along,'iron',0,false,-pi/2)
  add(2,side+' · Reactor collar',at(s*42.3,0,116.6),rotation(0,0,-s*pi/2),'iron',42.3*scale)
 }
 // Halfway between an axial stringer and a service run, at 90° intervals.
 for(const [type,index,label] of [[0,2,'Red Sector'],[2,1,'Central belt']]){
  const [z,r]=banks[index]
  for(let j=0;j<4;j++){
   const angle=(37.5+j*90)*pi/180
   const q=rotation(0,0,angle)
   const p=at(0,r,z).applyQuaternion(q)
   if(type===0)q.multiply(rotation(-pi/2,-pi/2,0))
   add(type,label+' · '+(j+1),p,q,'blue',r*scale,true)
  }
 }
 return sites
}

// Only batches close to active shafts need a cutaway material. Pack all
// active transforms into one uniform array. Closing one of two identical guns
// must leave the other aperture open, even when they rotate together.
export function hullCutouts(fixed,rotor,sites){
 const parts=[],variants=new Map(),inverse=new T.Matrix4()
 const count={value:0}
 const matrices=sites.map(()=>new T.Matrix4())
 function clipped(m){
  if(variants.has(m))return variants.get(m)
  const well=m.clone()
  well.customProgramCacheKey=()=>m.customProgramCacheKey()+'-grid'
  well.onBeforeCompile=(shader,renderer)=>{
   m.onBeforeCompile(shader,renderer)
   shader.uniforms.gridWell={value:matrices}
   shader.uniforms.gridCount=count
   shader.vertexShader='varying vec3 gridPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    gridPoint=(mvPosition.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);`)
   shader.fragmentShader='varying vec3 gridPoint; uniform mat4 gridWell['+sites.length+']; uniform int gridCount;\n'+shader.fragmentShader.replace(/void main\s*\(\s*\)\s*\{/, `void main(){
    for(int i=0;i<gridCount;i++){
     vec3 q=(gridWell[i]*vec4(gridPoint,1.)).xyz;
     if(all(lessThan(abs(q),vec3(1.))))discard;
    }`)
  }
  variants.set(m,well)
  return well
 }
 for(const node of [fixed,rotor]){
  node.updateWorldMatrix(true,true)
  node.traverse(o=>{
   if(!o.isMesh||!o.material.isMeshStandardMaterial&&!o.material.isMeshBasicMaterial)return
   const bounds=o.isInstancedMesh?o:o.geometry
   if(!bounds.boundingSphere)bounds.computeBoundingSphere()
   const sphere=bounds.boundingSphere.clone().applyMatrix4(o.matrixWorld)
   const known=sites.filter(site=>site.rolling===(node===rotor)&&sphere.distanceToPoint(site.port.position)<72)
   if(known.length)parts.push({o,original:o.material,known})
  })
 }
 function locate(site,m){
  const {width,height,depth}=site.spec
  site.face.updateWorldMatrix(true,false)
  // Clip from the floor up through the outer skin and its seam.
  m.makeScale(2/width,2/height,2/(depth+2))
  m.elements[14]=(depth-2)/(depth+2)
  m.multiply(inverse.copy(site.face.matrixWorld).invert())
 }
 return ()=>{
  let dirty=false,n=0
  for(const site of sites){
   const cut=site.rig.well.visible
   if(cut!==site.cut){site.cut=cut;dirty=true}
   if(cut)locate(site,matrices[n++])
  }
  count.value=n
  if(!dirty)return
  for(const {o,original,known} of parts){
   o.material=known.some(a=>a.cut)?clipped(original):original
  }
 }
}
