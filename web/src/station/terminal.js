import {T,pi,tau,group,mesh,box,cyl,beam,canvas,lit,flat,batch} from '../render/model.js'
import {commandPost,windowY,windowZ} from './command.js'
import {rimBack,rimFront,rimRadius,rimBore} from './profile.js'

// Work in the same local units as the docking drum. Positive Z faces the pilot.
const sides=[-1,1],slot=0x151317,steel=0x827c74,edge=0xb6b1a6,iron=0x534f4d,red=0x873731
function armour(){
 let state=2262
 const noise=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const map=canvas(2048,1024,(c,w,h)=>{
  c.fillStyle='#5b544b';c.fillRect(0,0,w,h)
  for(let y=0;y<h;y+=32)for(let x=0;x<w;){
   const u=32*(1+Math.floor(3*noise())),v=142+Math.floor(48*noise())
   c.fillStyle='rgb('+v+','+(v-6)+','+(v-20)+')';c.fillRect(x,y,u-.7,31.3)
   c.fillStyle='#fff6d426';c.fillRect(x,y,u,1)
   if(noise()<.28){
    c.fillStyle='#170e002b';c.fillRect(x+5,y+4,u-10,21)
    for(let j=0;j<3;j++)c.fillRect(x+9,y+8+j*5,u*.35,2)
   }else if(noise()<.4){
    c.fillStyle='#30252852';c.fillRect(x+3,y+2,2,2);c.fillRect(x+u-5,y+27,2,2)
   }
   x+=u
  }
  for(let i=0;i<75000;i++){
   c.fillStyle=i%2?'#19101516':'#fffadc15';c.fillRect(noise()*w,noise()*h,noise()*7,1)
  }
  for(const y of [72,450,726,934]){
   const g=c.createLinearGradient(0,y-45,0,y+24)
   g.addColorStop(0,'#2a170800');g.addColorStop(.64,'#2a17082a');g.addColorStop(1,'#2a170800')
   c.fillStyle=g;c.fillRect(0,y-45,w,69)
  }
 })
 return new T.MeshStandardMaterial({map,metalness:.19,roughness:.72,bumpMap:map,bumpScale:.012})
}
function path(points,shape=new T.Path()){
 shape.moveTo(...points[0])
 for(const p of points.slice(1))shape.lineTo(...p)
 shape.closePath()
 return shape
}
function throat(g,plate){
 const outer=[[5.92,4.57],[8.59,2.9],[8.59,-2.9],[5.92,-4.57],[-5.92,-4.57],[-8.59,-2.9],[-8.59,2.9],[-5.92,4.57]]
 const top=[[4.3,1.71],[2.45,1.71],[2.03,2.44],[-2.03,2.44],[-2.45,1.71],[-4.3,1.71]]
 const lip=path(outer,new T.Shape())
 lip.holes.push(path([...top,...top.map(([x,y])=>[-x,-y])]))
 // Split the lining at the drive slot. The outer collar and the
 // inboard coaming overlap the stored leaves from both directions.
 const finish=plate.clone()
 finish.vertexColors=true
 for(const [from,to] of [[924.07,lockZ-.575],[lockZ+.575,927.98]]){
  const shape=new T.ExtrudeGeometry(lip,{depth:to-from,bevelSize:.035,bevelThickness:.04,bevelSegments:1})
  const {uv,position,normal}=shape.attributes
  const tint=new T.BufferAttribute(new Float32Array(position.count*3),3)
  for(let i=0;i<position.count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
   const side=Math.abs(normal.getZ(i))<.45
   if(side&&Math.abs(x)<4.45&&Math.abs(y)<2.55){
    uv.setXY(i,(x+y)*.085,(z+from-924.07)*.12)
    tint.setXYZ(i,.112,.059,.072)
   }else if(side){
    uv.setXY(i,(x+y)/18,z/9)
    tint.setXYZ(i,.31,.28,.24)
   }else{
    uv.setXY(i,x/17.6+.5,y/9.5+.5)
    tint.setXYZ(i,.94,.94,.88)
   }
  }
  shape.setAttribute('color',tint)
  mesh(g,shape,finish,0,0,from).name='Docking collar'
 }
 for(const s of sides){
  const block=path([[4.42,4.57],[5.92,4.57],[8.59,2.9],[8.59,-2.9],[5.92,-4.57],[4.42,-4.57]],new T.Shape())
  mesh(g,new T.ExtrudeGeometry(block,{depth:1.15,bevelEnabled:false}),plate,0,0,lockZ-.575).scale.x=s
  box(g,slot,s*4.43,0,lockZ,.06,3.46,1.11)
  for(const k of sides){
   const z=lockZ+k*.613
   box(g,0x481c21,0,s*2.338,z,4.04,.134,.183)
   box(g,0x6b2928,0,s*2.268,z,3.83,.041,.066)
   box(g,0x401c1e,k*3.387,s*1.642,lockZ+s*.61,1.79,.084,.157)
   box(g,slot,s*4.189,0,z,.083,3.32,.142)
  }
 }
 for(let i=0;i<outer.length;i++){
  const a=outer[i],b=outer[(i+1)%outer.length]
  beam(g,iron,[...a,928],[...b,928],.24,.28)
 }
 for(const s of sides){
  box(g,slot,0,s*3.21,928.045,3.83,.54,.062)
  for(let j=-7;j<=7;j++)box(g,j%2?steel:iron,.247*j,s*3.21,928.12,.145,.54,.2,0,.14)
  box(g,steel,0,s*4.29,928.1,1.78,.5,.22)
  box(g,slot,0,s*4.29,928.219,.77,.135,.028)
  for(const k of sides){
   box(g,slot,s*3.01,k*4.39,928.16,3.95,.185,.11)
   for(let j=0;j<13;j++)box(g,j%4?steel:edge,s*(1.28+j*.29),k*4.4,928.26,.12,.32,.23)
   for(let j=0;j<4;j++){
    box(g,steel,s*(2.73+.363*j),k*1.87,928.155,.189,.32,.28)
    box(g,slot,s*(2.84+.363*j),k*1.83,928.055,.145,.24,.064)
   }
   // Four recessed rectangular pipe banks, distinct from the side hinges.
   const x=s*3.37,y=k*3.04
   box(g,slot,x,y,928.051,1.81,.92,.1)
   for(let i=0;i<6;i++){
    const a=.32-i*.13,b=i%3*.17
    box(g,i%2?edge:steel,x-.48+b/2,y+a,928.13,.71+b,.054,.085)
    box(g,i%2?steel:iron,x+.46+b/2,y+a,928.14,.8-b,.076,.096)
    box(g,iron,x-.089+b,y+a,928.157,.043,.116,.127)
   }
   for(let i=0;i<5;i++)box(g,steel,x-.28+.134*i,y,928.22,.055,.21,.048)
   box(g,iron,s*4.53,k*.93,928.05,.18,.97,.11)
   box(g,slot,s*4.48,k*1.45,928.14,.33,.21,.14)
  }
  // The open leaves attach outside these vertical machine wells.
  const x=s*6.15
  box(g,slot,x,0,928.055,2.25,3.72,.123)
  for(const a of [-.99,-.54,.86])box(g,a>0?edge:iron,x+s*a,0,928.24,.104,3.65,.39)
  for(let i=0;i<16;i++){
   box(g,i%3?steel:edge,x+s*.65,-1.62+.214*i,928.26,.36,.097,.32)
   beam(g,i%3?iron:steel,[x-s*.95,i*.206-1.63,928.2],[x-s*.58,i*.206-1.51,928.29],.07)
  }
  for(let i=-1;i<=1;i++){
   box(g,steel,x+s*.1,i*1.33,928.28,1.2,.2,.39)
   cyl(g,iron,x-s*.12,i*1.33,928.48,.124,.47,10,pi/2)
   for(let j=0;j<4;j++)box(g,j%2?iron:edge,x+s*.11,i*1.33-.44+j*.12,928.22,.77,.046,.084)
  }
 }
}
function lowerSupport(p,plate){
 // Local +Y points down the spoke after the half-turn about Z. Carry the
 // loads around the room using the two edge rails and a recessed back wall.
 const y=-windowY
 box(p,iron,0,5.82,924.64,5.44,2.91,1.374)
 box(p,plate,0,5.139,925.984,4.366,1.114,2.296)
 box(p,slot,0,4.944,927.166,4.02,.67,.26)
 for(let i=-5;i<=5;i++){
  box(p,iron,i*.354,4.951,927.298,.182,.788,.438,-.22)
  box(p,i%3?steel:edge,i*.354,5.316,927.389,.176,.16,.219)
 }
 box(p,plate,0,5.508,927.106,4.39,.344,.483)
 box(p,steel,0,5.68,927.189,2.55,.142,.376)
 box(p,slot,0,6.922,925.965,4.14,.538,1.74)
 box(p,iron,0,6.791,926.921,2.72,.203,.353)
 for(const s of sides){
  box(p,iron,s*1.902,5.865,926.006,1.63,2.724,1.546)
  box(p,plate,s*1.697,y,926.907,1.146,1.246,.662)
  box(p,steel,s*1.443,y+.156,windowZ+.315,.29,.773,.436)
  box(p,slot,s*1.426,y+.143,windowZ+.556,.226,.517,.08)
  box(p,edge,s*1.493,y-.205,windowZ+.504,.35,.358,.245)
  for(let k=0;k<6;k++){
   box(p,k%2?iron:steel,s*(.21+.331*k),5.488,927.364,.222,.14,.13)
   box(p,steel,s*1.993,5.81+.19*k,927.272,.277,.099,.12)
  }
  for(let k=0;k<4;k++)box(p,iron,s*(.197+k*.276),6.81,927.13,.167,.168,.24)
 }
}
// The print's solid door was cut away at the neck. Restore its projecting
// rim around the working cross. Each run ends at [z, radius, finish].
// The return on the inside leaves the red vane ring deep in the recess.
function dockingRim(g,around,plate){
 const profile=[
  [rimBack,20.36],[rimBack,22.81,.2],[922.28,rimRadius,.67],
  [922.69,rimRadius,.96],[922.81,22.69,.55],[923.02,22.69,.16],
  [923.15,22.88,.72],[926.97,22.62,1],[rimFront,22.39,1.06],
  [rimFront,rimBore,.79],[927.01,19.23,.63],[926.51,19.23,.32],
  [926.45,19.39,.14],[926.22,19.39,.11],[926.12,19.14,.32],
  [924.47,17.56,.55],[924.35,17.12,.28],[923.96,16.96,.23]
 ]
 const sectors=32,steps=sectors*8
 const pos=[],uv=[],normal=[],tone=[],index=[]
 let run=0
 for(let j=1;j<profile.length;j++){
  const [a,r]=profile[j-1],[b,h,value]=profile[j]
  const len=Math.hypot(b-a,h-r),base=pos.length/3
  for(let i=0;i<=steps;i++){
   const angle=tau*i/steps,x=-Math.sin(angle),y=Math.cos(angle)
   pos.push(r*x,r*y,a,h*x,h*y,b)
   uv.push(i*4/steps,run/26,i*4/steps,(run+len)/26)
   for(let k=0;k<2;k++){
    normal.push(x*(b-a)/len,y*(b-a)/len,(r-h)/len)
    tone.push(value,value*.987,value*.96)
   }
   const q=base+i*2
   if(i<steps)index.push(q,q+2,q+1,q+2,q+3,q+1)
  }
  run+=len
 }
 const shell=new T.BufferGeometry()
 shell.setIndex(index)
 for(const [name,data,n] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['color',tone,3]])
  shell.setAttribute(name,new T.Float32BufferAttribute(data,n))
 const enamel=plate.clone()
 enamel.color.setRGB(1.33,1.38,1.56)
 const finish=enamel.clone()
 finish.vertexColors=true
 mesh(g,shell,finish).name='Rotating docking rim'

 // A thin axial stiffener wraps over the front edge at each plate joint.
 // The small inset shoe between joints ends short of the lip.
 const section=[[923.03,22.7],[923.77,23.14],[926.85,23.12],[927.81,22.89],
  [927.81,21.76],[927.15,21.65],[926.87,22.42],[923.03,22.62]]
 const shape=new T.Shape(section.map(([z,r])=>new T.Vector2(rimFront-z,r-22)))
 const rib=new T.ExtrudeGeometry(shape,{depth:.48,bevelSegments:1,bevelSize:.045,bevelThickness:.045})
 rib.translate(0,0,-.24).rotateY(pi/2)
 const attr=rib.attributes
 for(let i=0;i<attr.uv.count;i++){
  const x=attr.position.getX(i),y=attr.position.getY(i),z=attr.position.getZ(i)
  attr.uv.setXY(i,.45+(z+x)/37,.6+(y+x)/19)
 }
 around(g,sectors,p=>{
  mesh(p,rib,enamel,0,22,rimFront)
  const half=group(p)
  half.rotation.z=pi/sectors
  box(half,iron,0,22.66,926.3,.89,.26,1.22,.069)
  box(half,edge,0,22.82,926.46,.74,.17,.81,.069)
  box(p,iron,0,19.22,926.77,.72,.27,.55)
  for(const s of sides){
   const lug=group(p)
   lug.rotation.z=s*pi/(2*sectors)
   box(lug,iron,0,18.36,925.39,.95,.26,1.66,-.76)
   box(lug,steel,0,18.23,925.54,.68,.18,1.15,-.76)
  }
 })
}
function drum(g,around,plate){
 // The lip sits on four struts against the recessed end of the cylinder.
 const rear=new T.Shape()
 rear.absarc(0,0,17.04,0,tau,false)
 rear.holes.push(path([[-5,-2.5],[-5,2.5],[5,2.5],[5,-2.5]]))
 const shell=new T.ShapeGeometry(rear,80)
 const {position,uv}=shell.attributes
 for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/23,position.getY(i)/12)
 mesh(g,shell,plate,0,0,923.97)
 for(const [a,b,z,m] of [[7.8,8.18,924.05,iron],[8.18,11.67,924.09,plate],[11.67,12,924.12,steel],[12,13.75,924.16,plate],[13.76,14.55,924.28,iron],[14.55,17.56,924.42,plate]]){
  const geo=new T.RingGeometry(a,b,112)
  const uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2,uv.getY(i)*4)
  mesh(g,geo,m,0,0,z)
 }
 around(g,64,(p,i)=>{
  box(p,steel,0,15.92,924.5,1.35,2.66,.28)
  box(p,iron,0,16.29,924.65,.84,1.68,.084)
  for(const s of sides)box(p,i%5?steel:edge,s*.31,16.21,924.71,.17,1.36,.106)
  box(p,0x522d2a,0,14.07,924.61,.58,1.14,.73)
  box(p,red,0,13.72,925.08,.24,1.98,1.17,.31)
  box(p,0x9c5647,0,13.69,925.69,.272,1.75,.094,.31)
 })
 around(g,4,(p,i)=>{
  const trench=!(i%2),w=trench?5.44:3.64
  const lower=i===2
  if(lower)lowerSupport(p,plate)
  // Seat each spoke in the inner wall of the raised rim.
  box(p,iron,0,lower?13.31:12,925.08,w,lower?12.48:15.1,2.4)
  box(p,trench?slot:plate,0,lower?13.3:12.225,926.32,w-.39,lower?12.46:14.61,.38)
  if(trench)for(let k=-2;k<=2;k++)box(p,steel,k*.73,18.17,926.82,.28,1.93,.7)
  for(const s of sides){
   box(p,plate,s*(w/2-.28),11.93,926.67,.57,15.14,1.22)
   box(p,steel,s*(w/2-.61),12.32,927,.108,14.16,.68)
   for(let j=0;j<26;j++)box(p,steel,s*(w/2+.048),5+j*.548,926.16,.158,.192,1.62)
   if(trench){
    for(let k=0;k<3;k++)box(p,[iron,steel,iron][k],s*(.74+k*.39),lower?11.93:11,926.64+k*.062,.116+k*.064,lower?9.83:11.69,.21)
    for(let j=lower?1:0;j<6;j++){
     const y=5.33+j*2.01
     box(p,iron,s*1.44,y,926.96,1.18,.197,.45)
     box(p,steel,s*1.87,y,927.17,.39,.28,.42)
     beam(p,iron,[s*.4,y,926.69],[s*.74,y+1.55,926.89],.146)
     for(let k=0;k<3;k++){
      box(p,k===2?steel:iron,s*(.85+.34*k),y+.41+.24*k,926.897,.36,.173,.224)
      box(p,k===2?iron:steel,s*1.786,y+.403+.44*k,927.167,.353,.193,.202)
     }
    }
   }
  }
  if(trench)for(const y of lower?[7.31,10.86,15.49]:[5.9,10.86,15.49]){
   box(p,iron,0,y,926.87,3.94,.66,.49)
   for(const s of sides){
    box(p,iron,s*.179,y+1.067,926.655,.147,1.907,.153)
    box(p,steel,s*.347,y+.58,926.877,.705,.152,.238)
    box(p,slot,s*.62,y+.902,926.989,.558,.411,.211)
    for(let j=0;j<3;j++)box(p,iron,s*.62,y+.788+j*.127,927.113,.437,.069,.106)
   }
   box(p,slot,0,y,927.14,2.42,.51,.12)
   for(let j=-4;j<=4;j++)box(p,steel,j*.263,y,927.23,.15,.35,.16)
  }
 })
}
function reveal(g){
 const frame=0x382125,liner=0x27191b,copper=0x64302d
 for(const s of sides){
  for(let j=0;j<6;j++){
   if(j===2||j===3)continue
   const z=924.26+j*.638
   box(g,frame,0,s*2.338,z,3.96,.111,.099)
   box(g,frame,s*4.21,0,z,.092,3.24,.116)
   for(const k of sides){
    box(g,liner,s*4.23,k*.84,z+.247,.1,1.25,.338)
    box(g,copper,s*4.158,k*.84,z+.19,.045,.86,.056)
    box(g,liner,s*.98,k*2.331,z+.265,1.65,.134,.376)
    box(g,j%2?frame:copper,s*.93,k*2.237,z+.27,1.29,.069,.139)
    box(g,frame,s*3.37,k*1.642,z,1.79,.048,.192)
    // Each bevel carries its own red engineering channel.
    beam(g,copper,[s*2.012,k*2.31,z],[s*2.32,k*1.73,z],.095)
   }
  }
  for(const k of sides){
   box(g,slot,s*.26,k*2.268,927.804,.458,.209,.298)
   box(g,iron,s*.416,k*2.279,927.938,.135,.2,.168,0,0,-s*k*.55)
   for(const z of [924.74,927.26])box(g,0x361c1e,s*4.11,k*1.41,z,.163,.19,1.29)
  }
 }
}
// Five flat-topped teeth, traced from the supplied interior view. Both
// slabs use the same contour so their slopes meet without a sawtooth gap.
const lockZ=925.95,stroke=2.815,halfWidth=4.395,rise=.295
const seam=[[-halfWidth,-rise]]
for(let i=-2;i<=2;i++){
 const x=i*1.594
 seam.push([x-.53,-rise],[x-.245,rise],[x+.245,rise],[x+.53,-rise])
}
seam.push([halfWidth,-rise])

function shutterGeometry(sign,offset,limit,depth){
 const edge=seam.map(([x,y])=>[x,y+sign*offset])
 const back=limit?[[halfWidth,limit],[-halfWidth,limit]]:
   [[halfWidth,1.77],[2.48,1.77],[2.06,2.51],[-2.06,2.51],[-2.48,1.77],[-halfWidth,1.77]]
 const outline=path([...edge,...back.map(([x,y])=>[x,sign*y])],new T.Shape())
 const geom=new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false})
 const {position,uv}=geom.attributes
 for(let j=0;j<uv.count;j++)uv.setXY(j,position.getX(j)/9+.5,.5+position.getY(j)/5.2)
 return geom.translate(0,0,-depth/2)
}

function blastPlate(parent,sign,metal){
 const leaf=group(parent,0,sign*stroke,lockZ)
 const core=mesh(leaf,shutterGeometry(sign,0,0,.55),metal.edge)
 core.name=sign>0?'Upper blast plate':'Lower blast plate'
 const belt=shutterGeometry(sign,.047,.628,.096)
 const trim=shutterGeometry(sign,.082,.552,.024)
 for(const f of sides){
  mesh(leaf,belt,metal.band,0,0,f*.32)
  mesh(leaf,trim,metal.wear,0,0,f*.379)
  // Continuous reinforcing strap and raised armour on both faces.
  box(leaf,metal.band,0,sign*.667,f*.31,8.76,.094,.1)
  for(let j=-2;j<=2;j++){
   const h=Math.abs(j)===2?.93:j===0?1.74:1.02
   const x=j*1.72
   box(leaf,metal.face,x,sign*(.753+h/2),f*.319,1.663,h,.095)
   box(leaf,metal.wear,x,sign*(.798+h/2),f*.381,1.48,h-.178,.041)
   box(leaf,metal.band,x-.759,sign*(.765+h/2),f*.395,.057,h-.087,.105)
   for(const k of sides){
    box(leaf,metal.edge,x+k*.535,sign*.92,f*.41,.176,.16,.036)
    box(leaf,metal.band,x+k*.535,sign*.92,f*.435,.108,.093,.022)
   }
  }
  for(const s of sides){
   box(leaf,metal.face,s*1.41,sign*2.106,f*.333,1.043,.715,.114)
   box(leaf,metal.band,s*1.44,sign*2.13,f*.398,.81,.46,.051)
   box(leaf,metal.edge,s*3.45,sign*1.283,f*.408,1.13,.309,.036)
   for(let j=-2;j<=2;j++)box(leaf,metal.band,s*3.45+j*.194,sign*1.283,f*.434,.122,.206,.025)
  }
 }
 batch(leaf)
 return leaf
}

function cornerLamps(rotor){
 const panel=group(rotor)
 // A small red lens and a soft halo in the reveal, with no approach
 // markers in space. The two banks share materials across four corners.
 const map=canvas(80,80,c=>{
  const a=c.createRadialGradient(40,40,0,40,40,40)
  for(const [r,k] of [[0,.96],[.16,.54],[.35,.17],[.65,.043],[1,0]])
   a.addColorStop(r,'rgba(255,255,255,'+k+')')
  c.fillStyle=a;c.fillRect(0,0,80,80)
 })
 const lamps=[]
 for(const [x,y,z] of [[1.768,2.102,926.93],[4.013,1.356,927.69]]){
  const bulb=new T.MeshBasicMaterial({color:0xff4231})
  const halo=new T.MeshBasicMaterial({color:0xff3626,map,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  lamps.push({bulb,halo})
  for(const sx of sides)for(const sy of sides){
   const X=sx*x,Y=sy*y
   box(panel,0x27191b,X,Y+sy*.088,z-.09,.23,.299,.241)
   cyl(panel,steel,X,Y,z+.039,.093,.083,18,pi/2)
   cyl(panel,bulb,X,Y,z+.094,.067,.039,18,pi/2)
   // Only the lamp housing and lens obstruct the approach. The glow
   // extends over the wing clearance at the edges of the docking lane.
   const glow=flat(panel,halo,X,Y,z+.128,.97,.97)
   glow.raycast=()=>{}
  }
 }
 batch(panel)
 return t=>{
  for(const [i,{bulb,halo}] of lamps.entries()){
   const wave=.5+.5*Math.cos(tau*(t*.86-i*.5))
   const v=wave**5
   bulb.color.setRGB(.36+8*v,.006+1.61*v,.004+.86*v)
   halo.opacity=.04+1.17*v
  }
 }
}

export function blastLock(rotor){
 const plate=armour()
 function paint(color,emissive){
  const finish=plate.clone()
  finish.color.setHex(color);finish.emissive.setHex(emissive)
  return finish
 }
 const metal={edge:paint(0x35252a,0x1a0303),band:paint(0x8f6060,0x410608),
  face:paint(0x64373a,0x330506),wear:paint(0xba7771,0x540907)}
 const moving=group(rotor)
 const plates=sides.map(s=>blastPlate(moving,s,metal))
 const signal=cornerLamps(rotor)
 let gap=stroke
 function position(fraction){
  gap=(1-fraction)*stroke
  for(const [i,leaf] of plates.entries()){
   leaf.position.y=sides[i]*gap
   leaf.updateMatrix()
  }
 }
 function contact(x,y,z){
  if(Math.abs(z-lockZ)>1.54||gap===stroke||x>5.45)return false
  // The fighter is wider than a tooth pitch. Over the full span the
  // two crests set the clearance, even when its centre is in a notch.
  return Math.abs(y)+.78>=gap-rise
 }
 return {position,contact,signal,moving,plates,z:lockZ}
}

function hangar(g){
 // Diffuse, red-lit recesses. Grazing highlights from the unshadowed
 // film sun would otherwise turn the lane into a bright white floor.
 const paints=new Map()
 function lining(color,...args){
  if(!paints.has(color))paints.set(color,new T.MeshLambertMaterial({color,emissive:0x280204}))
  box(g,paints.get(color),...args)
 }
 for(const s of sides){
  lining(0x33171a,0,s*2.67,910.65,10.23,.32,27.5)
  lining(0x381c21,s*5.16,0,910.65,.32,5.34,27.5)
  for(let i=0;i<11;i++){
   const z=923.11-2.46*i
   lining(0x6b2e30,s*4.92,0,z,.24,4.98,.29)
   lining(0x58282c,0,s*2.45,z,9.73,.17,.29)
   for(const a of sides){
    lining(i%2?0x613032:0x4e2728,a*2.22,s*2.47,z-1.16,3.86,.14,1.81)
    lining(0x1d1519,a*2.26,s*2.381,z-1.13,2.75,.059,.78)
    lining(0x401d23,s*4.91,a*1.19,z-1.24,.28,1.82,1.96)
    if(!(i%3)){
     box(g,lit(0xd73436),s*4.742,a*1.3,z-1.22,.063,1.49,.075)
     box(g,lit(0xd33a31),a*2.4,s*2.32,z-1.12,1.11,.06,.086)
    }
   }
  }
 }
}
export function terminal(g,around,scale){
 const plate=armour()
 dockingRim(g,around,plate)
 drum(g,around,plate)
 commandPost(g,scale,plate)
 throat(g,plate)
 reveal(g)
 hangar(g)
}
