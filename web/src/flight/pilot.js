// SA-23E pressure suit. Dimensions in metres in the RedFox cockpit, looking
// along -Z. Navy flight kit from the scramble at 00:52, helmet shell
// and neck lock from the cockpit insert (4272). Bake the small cabin
// lights into one shared vertex-colour mesh for the entire flight.
import {T,V,pi,canvas} from '../render/model.js'

let suit
function crewModel(){
 const xyz=[],rgb=[],indices=[]
 const key=V(-.55,.85,-.82).normalize(),port=V(.9,.16,-.52).normalize()
 const shell=0x515865,dark=0x191920,chrome=0x929eaa,rubber=0x070912,red=0x942321
 const navy=0x122952,panels=0x1b3664,seams=0x0c1b36,smoke=0x071020
 function part(g,tint,x,y,z,rx=0,ry=0,rz=0){
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
  const {position:p,normal:n}=g.attributes,base=xyz.length/3
  const normal=V(),colour=new T.Color(tint)
  for(let i=0;i<p.count;i++){
   normal.fromBufferAttribute(n,i)
   const face=Math.max(0,normal.dot(key)),side=Math.max(0,normal.dot(port))
   const under=Math.max(0,-normal.y)*Math.max(0,-normal.z)
   const a=.22+.96*face
   xyz.push(p.getX(i),p.getY(i),p.getZ(i))
   if(tint===smoke){
    // The smoked shield reflects the pale overhead strip and the blue
    // console. Keep it opaque when seen through the canopy's glass.
    const x=normal.x,y=normal.y,edge=x*x
    const brow=Math.exp(-1800*(y-.42+.17*edge-.05*x)**2)*(.55+.45*x)
    const dash=Math.exp(-58*(y+.36-.08*x)**2)*Math.max(0,1-1.7*edge)
    rgb.push(.0015+.015*edge+.06*brow+.002*dash+.024*side**4,
     .003+.009*edge+.095*brow+.022*dash,
     .008+.025*edge+.15*brow+.073*dash)
   }else{
    const cloth=tint===navy||tint===panels||tint===seams
    rgb.push(colour.r*(a+1.48*side)+(cloth?.006:.029)*side,colour.g*(a+.06*side+.28*under),
     colour.b*(a*1.12+.65*under)+.022*under)
   }
  }
  for(const j of g.index.array)indices.push(base+j)
  g.dispose()
 }
 const oval=(c,x,y,z,w,h,d,rx=0,rz=0)=>
  part(new T.SphereGeometry(1,16,10).scale(w,h,d),c,x,y,z,rx,0,rz)
 const disc=(c,x,y,z,r,h,rz=0)=>part(new T.CylinderGeometry(r,r,h,28),c,x,y,z,0,0,rz)
 const strip=(c,x,y,z,w,h,d,rz=0)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,0,0,rz)
 // Soft pressure suit, ribbed seal and a four-point shoulder harness.
 oval(navy,0,-.038,.07,.265,.377,.16,-.16)
 for(const s of [-1,1]){
  // The SA-23E uses a standing flight cradle. The knee pads sit just
  // behind the lower panes. Bridle straps run back into the support.
  oval(navy,s*.128,-.518,.044,.118,.325,.147,.2)
  oval(seams,s*.142,-.931,.025,.105,.316,.122,-.21)
  oval(panels,s*.141,-.75,-.064,.104,.117,.074)
  strip(0x161821,s*.16,-.395,-.088,.045,.344,.028,.17*s)
  oval(panels,s*.226,.058,.04,.12,.168,.135,.1,.31*s)
  oval(seams,s*.316,-.118,-.032,.084,.205,.089,.36,.25*s)
  oval(navy,s*.309,-.21,-.219,.077,.208,.081,1.17,.28*s)
  oval(dark,s*.26,-.136,-.39,.067,.102,.069,.27)
  strip(rubber,s*.13,.021,-.077,.075,.38,.052,-.33*s)
  strip(0x88837c,s*.13,.021,-.105,.041,.36,.006,-.33*s)
  strip(chrome,s*.121,-.003,-.12,.078,.044,.022,-.33*s)
 }
 strip(dark,0,-.114,-.106,.168,.084,.038)
 strip(0xb84f29,0,-.114,-.13,.078,.056,.017)
 disc(rubber,0,.219,0,.155,.152)
 for(let j=0;j<4;j++)disc(0x39363d,0,.171+j*.022,0,.165,.009)
 disc(chrome,0,.263,0,.194,.048)
 disc(dark,0,.29,0,.202,.032)
 disc(red,0,.255,0,.196,.008)
 // Hemispherical shell, ear cups and a sealed, deeply tinted faceplate.
 oval(dark,0,.444,.039,.18,.176,.172)
 part(new T.SphereGeometry(1,32,14,0,2*pi,0,1.23).scale(.199,.204,.219),shell,0,.48,0,-.18)
 part(new T.SphereGeometry(1,28,12,0,pi,.91,1.55).scale(.198,.202,.216),shell,0,.48,0)
 const glass=new T.SphereGeometry(1,42,24,pi+.25,pi-.5,.89,1.43)
 part(glass.scale(.18,.191,.24),smoke,0,.444,-.01)
 for(const s of [-1,1]){
  oval(rubber,.131*s,.419,-.077,.038,.124,.081,.18)
  for(const [x,r,c] of [[.156,.09,dark],[.174,.08,shell],[.192,.064,0x272a38],[.209,.026,red]])
   disc(c,s*x,.473,.004,r,.021,pi/2)
  strip(rubber,.154*s,.382,-.089,.03,.16,.054,.13*s)
  oval(dark,.123*s,.607,-.086,.046,.019,.062,0,-.64*s)
  oval(red,.123*s,.614,-.093,.024,.014,.037,0,-.64*s)
  for(let i=0;i<4;i++)strip(chrome,s*.128,.317+i*.008,-.165,.031,.003,.009)
 }
 // Practical reflections from the red warning strip and blue instrument
 // cluster on the curved outer bubble.
 for(const side of [-1,1]){
  const line=new T.CatmullRomCurve3([V(.104*side,.534,-.169),
   V(.121*side,.485,-.184),V(.129*side,.441,-.177)])
  part(new T.TubeGeometry(line,9,.003,5),side>0?0xff4631:0x70a6cb,0,0,0)
 }
 // Upper gasket and projecting chin bar wrap the face opening.
 for(const [y,z,r,c] of [[.548,-.006,.016,dark],[.321,-.018,.028,dark],[.304,-.014,.007,chrome]]){
  const arc=new T.TorusGeometry(.177,r,6,24,pi).scale(1,1.29,1)
  part(arc,c,0,y,z,-pi/2+(y>.5?.12:.025))
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.setIndex(indices)
 const body=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 body.name='Zeta pressure suit'
 body.position.set(0,0,-4.203)
 return body
}

// The two blue side monitors sit between the glazing and the harness.
// Drop their bezels as well as the luminous quads. The other instruments
// and the 2262 player cockpit keep their original geometry and materials.
const trimmed=new WeakMap()
function clearMonitors(source,first,end){
 if(trimmed.has(source))return trimmed.get(source)
 const index=source.index?.array??Array.from({length:source.attributes.position.count},(_,i)=>i)
 const copy=source.clone()
 copy.setIndex([...index.slice(0,first*3),...index.slice(end*3)])
 trimmed.set(source,copy)
 return copy
}

// The painted top panels have a serial baked into both the original
// albedo and the roughness texture. Retain the machined normal map and
// ambient occlusion. Use one shared bare-metal finish for the whole wing.
let aluminium
function barePanels(){
 const map=canvas(1536,1536,(c,w,h)=>{
  let seed=2259
  const rand=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  c.fillStyle='#969798';c.fillRect(0,0,w,h)
  for(let j=0;j<16;j++){
   let x=0
   while(x<w){
    const length=48*(1+Math.floor(rand()*4))
    c.fillStyle='rgba(18,23,29,.28)';c.fillRect(x,j*96,length,96)
    const value=135+Math.round(20*rand())
    c.fillStyle='rgb('+value+','+(value+1)+','+(value+2)+')'
    c.fillRect(x+1,j*96+1,length-1,95)
    c.fillStyle='rgba(255,255,255,.19)';c.fillRect(x+2,j*96+2,length-4,1)
    for(const edge of [x+5,x+length-6])for(const y of [5,91]){
     c.fillStyle='rgba(39,41,45,.59)';c.fillRect(edge,j*96+y,2,2)
    }
    x+=length
   }
  }
  for(let i=0;i<16000;i++){
   c.fillStyle=rand()<.5?'rgba(40,35,31,.074)':'rgba(242,240,231,.096)'
   c.fillRect(rand()*w,rand()*h,1+rand(),1+rand()**4*59)
  }
 })
 map.flipY=false
 return map
}
const finishes=[0xe4e5e7,0xc5c8cb,0xd0ceca,0xf2f0ec,0xc5cad4,0xdadbd7,0xc5c3bf,
 0xdddfdf,0xbfc4cb,0xe4e1dc,0xd1d4d7]

// Install once per exterior. The cockpit view is built from the unmodified
// instrument meshes before this step. Never mutate the shared GLB template.
export function fitAurora(fighter,slot){
 const cabin=fighter.isLOD?fighter.levels[0].object:fighter
 const panes=[]
 fighter.traverse(m=>{
  if(!m.isMesh||!m.material.isMeshStandardMaterial)return
  const base=m.material,name=base.name
  if(name==='4interior')m.geometry=clearMonitors(m.geometry,16588,17312)
  if(name==='8displays')m.geometry=clearMonitors(m.geometry,0,16)
  if(!['0wingtop','1wingbot','3corehull','2engines','material_0'].includes(name))return
  const mat=base.clone()
  if(name==='material_0'){
   mat.color.setHex(0x070e1a)
   mat.opacity=.36;mat.roughness=.37
   panes.push(m)
  }else{
   const shade=finishes[slot%finishes.length]
   if(name==='0wingtop'){
    mat.map=aluminium??=barePanels()
    mat.roughnessMap=mat.metalnessMap=null
    mat.metalness=.28
    mat.roughness=.53+.036*((slot*5)%7)
    mat.color.setHex(shade)
   }else{
    mat.color.lerp(new T.Color(shade),name==='1wingbot'?.76:.38)
   }
  }
  m.material=mat
 })
 if(cabin.userData.detailed)cabin.add((suit??=crewModel()).clone())
 // Engine spill can clone a pane's material. Follow the actual mesh.
 function opacity(value){for(const pane of panes)pane.material.opacity=value}
 return {flash:amount=>opacity(1-.87*amount),restore:()=>opacity(.36)}
}
