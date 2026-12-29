import {finZ,tanks,spineHeight} from './profile.js'
import {T,V,pi,tau,group,mesh,box,cyl,beam,flat,mat,lit,canvas,batch} from '../render/model.js'
import {blastLock} from './terminal.js'
const sides=[-1,1],silver=0xb7b8b6,graphite=0x252832,gunmetal=0x484d58,cream=0xd8d7cb,black=0x10121b
const nickel=mat(0xa7a7ab,{metalness:.54,roughness:.4})
const amber=lit(0xffc57e),ice=lit(0xb1e5ff)
const deckFinish=canvas(512,512,c=>{
 c.fillStyle='#c6c7c9';c.fillRect(0,0,512,512)
 for(let y=0;y<512;y+=128)for(let x=0;x<512;x+=256){
  c.fillStyle='#5f6065';c.fillRect(x,y,254,126)
  c.fillStyle=(x/256+y/128)%3?'#bdbfc3':'#abacb0';c.fillRect(x+3,y+3,249,121)
  c.fillStyle='#454753'
  for(let k=7;k<249;k+=48)for(const h of [8,118])c.fillRect(x+k,y+h,4,4)
  for(let k=0;k<8;k++)c.fillRect(x+167+k*8,y+7,4,23)
 }
})
const metal=new T.MeshStandardMaterial({map:deckFinish,color:0xc5c6c6,roughness:.54,metalness:.39})

// The side covers shield the ends. The recessed lock seals the tunnel.
const rootX=7.79,rootZ=928.84,reach=5.64,flare=.33
function cheekContact(x,y,z,angle){
 const u=(x-rootX)*Math.sin(angle)+(z-rootZ)*Math.cos(angle)
 const v=(x-rootX)*Math.cos(angle)-(z-rootZ)*Math.sin(angle)
 return u> -1.17&&u<reach+1.21&&Math.abs(v)<1.52&&Math.abs(y)<2.98-1.18*u/reach
}
export function dockingGates(rotor,finishes){
 const hinges=openPanels(rotor,finishes),lock=blastLock(rotor)
 let fraction=0,angle=flare
 function seal(value){
  if(value===fraction)return
  fraction=value
  lock.position(value)
  angle=flare-(flare+pi/2)*T.MathUtils.smoothstep(value,0,1)
  for(const [i,s] of sides.entries()){
   const wing=hinges[i]
   wing.rotation.y=s*angle
   wing.updateMatrix()
  }
 }
 function contact(x,y,z){
  return lock.contact(x,y,z)||cheekContact(x,y,z,angle)
 }
 return {seal,contact,lock,hinges,get fraction(){return fraction}}
}

function openPanels(rotor,{iron,steel,rim,dark}){
 // Compress only the longitudinal stations of the slotted panel pattern.
 const run=9.74,hinges=[]
 for(const s of sides){
  const x=s*rootX
  box(rotor,iron,x,0,928.36,1.6,4.09,1.38)
  const g=group(rotor,x,0,rootZ,s*flare)
  hinges.push(g)
  g.scale.z=reach/run
  const body=new T.BoxGeometry(.52,1,run)
  let a=body.attributes.position
  for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)*(2.74-2.52*a.getZ(i)/run))
  body.computeVertexNormals()
  const leaf=mesh(g,body,nickel,0,0,run*.5)
  leaf.name='Open panel '+s
  for(const k of sides){
   beam(g,rim,[0,k*1.994,0],[0,k*.736,run],.72,.184)
   beam(g,iron,[-s*.315,k*1.778,.29],[-s*.315,k*.574,run-.25],.106,.117)
   box(g,dark,0,k*1.78,.29,1.34,.67,1.8)
   cyl(g,silver,0,k*2.03,0,.673,.51,16)
   cyl(g,graphite,0,k*2.35,0,.4,.19,16)
   for(let i=0;i<4;i++)cyl(g,i%2?gunmetal:silver,0,k*(.34+.35*i),.1,.59,.31,16)
  }
  for(const side of sides){
   const u=side*.289
   for(let i=0;i<12;i++){
    const z=.95+i*.725,h=3.39-.247*z
    box(g,i%4?steel:rim,u,0,z,.09,h,.678)
    for(const k of sides){
     const r=h*.25
     box(g,i%3?silver:nickel,side*.351,k*r,z,.065,h*.397,.562)
     // Slotted inner faces catch light on the open wings viewed from the lane.
     if(side===-s){
      for(const v of [-.16,0,.16])box(g,graphite,side*.39,k*r,z+v,.023,.294*h,.072)
     }else box(g,graphite,side*.393,k*(r+.089*h),z-.14,.042,.065,.071)
    }
   }
   box(g,graphite,side*.404,0,5.07,.14,.23,8.81)
   box(g,cream,side*.487,0,5.07,.04,.097,8.54)
   for(const j of [1.4,4.3,7.2,9.37]){
    const h=3.82-.245*j
    box(g,gunmetal,side*.44,0,j,.17,h,.139)
    box(g,silver,side*.54,0,j,.065,h-.13,.082)
   }
  }
  box(g,dark,0,0,run,.72,1.51,.33)
  box(g,cream,0,0,run+.2,.58,1.34,.12)
  for(const k of sides)box(g,amber,0,k*.43,run+.282,.39,.24,.066)
  batch(g)
 }
 return hinges
}

const tile=new T.MeshStandardMaterial({
 color:0xb6c3ff,roughness:.69,metalness:.16,
 map:canvas(1024,4096,(c,w,h)=>{
  let n=71
  const rnd=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
  c.fillStyle='#0b1228';c.fillRect(0,0,w,h)
  for(let y=0;y<h;y+=64)for(let x=0;x<w;x+=64){
   let k=92+rnd()*26
   c.fillStyle='rgb('+(k*.339)+','+(k*.54)+','+k+')'
   c.fillRect(x+2,y+2,60,60)
   c.fillStyle='#09184276';c.fillRect(x+2,y+2,60,4)
   c.fillStyle='#9dacdf46';c.fillRect(x+1,y+62,63,1.21)
   for(let a=0;a<6;a++){
    c.fillStyle='#536eb924';c.fillRect(x+a*10+4,y+6,4,53)
   }
   if(y%256===0){
    c.fillStyle='#0e1c47';c.fillRect(x,y,64,5)
    c.fillStyle='#7e9fc3';c.fillRect(x+14,y+.6,18,1.12)
   }
  }
  for(let i=0;i<4;i++){
   const x=i*256
   c.fillStyle='#050d29df';c.fillRect(x,0,5,h)
   c.fillStyle='#7788bc5f';c.fillRect(x+5,0,2,h)
  }
 })
})
tile.userData.heatRadiator=true
function bladeGeometry(outline,depth){
 const shape=new T.Shape(outline.map(([w,h])=>new T.Vector2(w,h)))
 shape.closePath()
 const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
 geo.translate(0,0,-depth/2)
 const {uv,position:p}=geo.attributes
 for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/33,(p.getY(i)-24)/127)
 geo.rotateY(-pi/2)
 return geo
}
const frame=bladeGeometry([[-5.8,150.64],[-3.54,150.64],[-3.21,149.06],[3.21,149.06],[3.54,150.64],[5.8,150.64],[17.33,31.8],[11.46,23.45],[8.02,23.45],[5,26.2],[-5,26.2],[-8.02,23.45],[-11.46,23.45],[-17.33,31.8]],2.69)
const inset=bladeGeometry([[-4.36,143.62],[4.36,143.62],[15.42,32.2],[11.1,26.48],[8.54,26.48],[5.11,29],[-5.11,29],[-8.54,26.48],[-11.1,26.48],[-15.42,32.2]],2.86)
const sidePanel=mat(0xc5c5c6,{metalness:.37,roughness:.49})
export function finContact(x,y,z){
 if(z<337||z>551||x<48||x>78)return false
 const h=Math.abs(y)
 if(h<8&&z>345&&x<77-Math.max(0,z-499)*.43)return true
 for(let j=0;j<3;j++){
  const d=Math.abs(z-finZ[j]),off=Math.abs(x-62-j*2)
  if(h<16&&off<9&&d<22)return true
  if(h>=16&&h<25&&d<8.36&&off<6.18)return true
  if(h>=23&&h<152&&d<18.72-.097*Math.max(0,h-31)&&off<3.15)return true
 }
 return false
}
// Each fin has its own bearing. Two opposed journals sit across the
// spindle, with the supply and return pipes outboard of the pivots.
function finJoint(g,{steel,iron,dark}){
 cyl(g,graphite,0,19.41,0,3.49,9.28,24)
 for(const y of [15.68,16.46,22.33,23.13])cyl(g,nickel,0,y,0,3.81,.41,24)
 for(const s of sides){
  const cheek=group(g)
  if(s<0)cheek.rotation.y=pi
  box(cheek,iron,3.68,19.14,0,1.57,7.43,5.85)
  for(const [x,r,d,m] of [[4.39,2.84,.68,steel],[4.76,2.34,.34,graphite],[4.99,1.87,.36,nickel],[5.16,1.29,.22,dark]])
   cyl(cheek,m,x,19.55,0,r,d,20).rotation.z=pi/2
  for(let j=0;j<8;j++){
   const a=j*pi/4
   cyl(cheek,silver,4.97,19.55+2.04*Math.sin(a),2.04*Math.cos(a),.18,.24,6).rotation.z=pi/2
  }
  box(cheek,graphite,5.3,19.55,0,.13,.41,1.94)
  // Telescoping jack with a clevis at each end.
  beam(cheek,iron,[0,14.93,7],[0,20.34,4.72],1.79,1.6)
  beam(cheek,nickel,[0,19.32,5.17],[0,23.52,3.28],.91,.9)
  for(const [y,z] of [[15.27,6.85],[23.06,3.48]])cyl(cheek,alloyMetal,0,y,z,.81,2.72,12).rotation.z=pi/2
  for(const q of sides){
   const x=q*2.1
   cyl(cheek,gunmetal,x,17.37,6.37,.52,6.23,10)
   for(const y of [15.91,19.11,20.49])cyl(cheek,nickel,x,y,6.37,.63,.34,10)
   beam(cheek,nickel,[x,20.39,6.37],[x,23.79,4.18],.77,.77)
   box(cheek,iron,x,20.61,6.34,.92,.78,.92)
  }
 }
}
export function heatFins(fixed,materials){
 const {iron,steel,rim,dark}=materials
 for(const s of sides){
  beam(fixed,steel,[s*38,0,350],[s*64,0,362],14)
  // The pods taper down to a narrow tip just outside the rotating skin.
  beam(fixed,iron,[s*63,0,346],[s*63,0,500],10,13)
  beam(fixed,iron,[s*66,0,498],[s*53,0,540],11,9)
  beam(fixed,dark,[s*72,0,498],[s*58,0,535],5,8)
  for(const k of sides){
   beam(fixed,steel,[s*69,k*8.8,498],[s*54,k*3.7,544],5,2.52)
   beam(fixed,rim,[s*73,k*5.4,498],[s*55,k*3.7,544],1.42,1.26)
  }
  for(let j=0;j<6;j++){
   if(j===3)continue // twin array sits in the carrier, clear of the blades
   const z=500+5.76*j
   box(fixed,alloyMetal,s*(74.5-2.03*j),0,z,1.6,9-j*.58,2.4,0,-s*.34)
  }
  for(let j=0;j<3;j++){
   const z=finZ[j],x=s*(62+j*2)
   box(fixed,iron,x,0,z,13,24,41.98)
   box(fixed,steel,x+s*6.73,0,z,1.47,21,40)
   box(fixed,dark,x+s*7.64,0,z,.66,9.32,39.9)
   for(const k of sides){
    const g=group(fixed,x,0,z)
    if(k<0)g.rotation.z=pi
    box(g,steel,0,12.56,0,14.16,3.21,18.57)
    box(g,iron,0,14.52,0,11.71,1.52,11.63)
    finJoint(g,materials)
    box(g,iron,0,25.7,0,7.12,6.32,9.28)
    mesh(g,frame,sidePanel).name='Radiator frame'
    mesh(g,inset,tile).name='Heat radiator'
    for(let i=-2;i<=2;i++){
     box(g,silver,0,146.56,1.33*i,3.12,5.34,.68)
     box(g,cream,0,25.69,1.73*i,7.67,6.15,.65)
     box(g,nickel,0,14.57,2.96*i,14.73,.78,1.41)
    }
    for(let t of sides){
     box(g,graphite,0,149.81,t*4.41,2.97,.61,1.37)
     box(g,ice,0,150.39,t*4.41,1.35,.24,.72)
     for(let r of sides){
      beam(g,silver,[r*1.35,32.07,t*16.31],[r*1.35,149.3,t*5.23],.42,.83)
      beam(g,nickel,[r*1.37,32.51,t*15.6],[r*1.37,143.43,t*4.86],.21,.22)
      for(let m=0;m<13;m++){
       const y=34.5+m*9.18,b=16.29-(y-32)*.0946
       box(g,gunmetal,r*1.55,y,t*b,.12,.14,.91,-t*.094)
       box(g,silver,r*1.63,y+.23,t*b,.11,.27,.74,-t*.094)
      }
     }
    }
    for(const u of sides){
     box(g,iron,u*7.41,8.17,0,1.49,6.81,40.67)
     box(g,dark,u*8.23,8.41,0,.39,5.43,38.5)
     // Recessed pipe runs terminate at the root manifold. The two
     // opposed clips are shared by the upper and lower carrier skins.
     for(const a of sides){
      const y=8.34+a*1.15
      cyl(g,a>0?nickel:alloyMetal,u*8.46,y,0,.52,36,10,pi/2)
      for(const z of [-13,-5.6,5.6,13])cyl(g,gunmetal,u*8.46,y,z,.64,.65,10,pi/2)
     }
     box(g,iron,u*8.52,8.35,0,.92,5.29,6.77)
     for(let a=-2;a<=2;a++)box(g,steel,u*9.09,8.4,1.14*a,.54,4.18,.61)
     for(const v of sides)box(g,steel,u*8.5,8.41,16.91*v,.39,5.55,.71)
     box(g,steel,u*8.64,4.71,0,.84,1.38,41)
    }
   }
   box(fixed,graphite,x+s*8.26,0,z,.54,8.2,41)
   if(j===1){
    for(let i=0;i<14;i++)box(fixed,steel,x+s*8.83,0,z-19.3+i*2.96,.88,7.18,1.33,.346)
   }else if(j===2){
    for(let i=0;i<7;i++)box(fixed,silver,x+s*8.8,0,z+1.22+i*2.84,.73,7.22,1.12)
   }
   if(j!==1)for(let i=-1;i<=1;i++)box(fixed,steel,x+s*8.78,i*2.47,z+(j?-10:4),.98,1.26,j?17:27)
  }
 }
}
const alloyMetal=0x797b80

// Small equipment is modelled directly in metres. This keeps a guard rail
// or receiver from being multiplied by the station's 8.266 m scale.
const commMounts=[382,478,681,781,844]
const trimMetal=0x68686d
function antenna(g){
 box(g,graphite,0,.15,0,9.4,.58,11.36)
 box(g,metal,0,.53,0,8.96,.23,10.87)
 box(g,gunmetal,0,.81,0,7.23,.62,9.39)
 for(const s of sides){
  for(let j=-3;j<=3;j++)box(g,graphite,s*2.55,1.1,j*1.14,1.48,.27,.74)
  const x=s*3.76
  cyl(g,graphite,x,1.05,-3.89,.49,1.65,12)
  cyl(g,nickel,x,2.89,-3.89,.18,3.18,8)
  cyl(g,gunmetal,x,5.13,-3.89,.083,1.51,8)
  box(g,amber,x,5.94,-3.89,.19,.21,.19)
 }
 cyl(g,black,0,1.26,0,2.92,.61,20)
 cyl(g,silver,0,1.78,0,2.42,.59,20)
 for(let i=0;i<18;i++){
  const p=group(g,0,1.68,0,tau*i/18)
  box(p,nickel,0,0,2.59,.45,.4,.34)
  cyl(p,black,0,.237,2.62,.086,.092,6)
 }
 const turn=group(g,0,2.12,0,.81)
 for(let s of sides){
  box(turn,gunmetal,s*1.71,.98,0,.54,2.51,1.23)
  cyl(turn,nickel,s*2.01,2.04,0,.72,.53,16).rotation.z=pi/2
 }
 const head=group(turn,0,2.04,0)
 head.rotation.x=-1.04
 box(head,graphite,0,0,0,6.56,.57,4.21)
 for(let j=-3;j<=3;j++){
  box(head,nickel,j*.91,-.47,0,.56,.47,3.8)
  for(let k=-2;k<3;k++)box(head,(k+j)%3?metal:trimMetal,j*.906,.339,k*.79,.84,.16,.71)
 }
 for(const s of sides){
  box(head,cream,0,.23,s*2.19,6.87,.37,.21)
  for(let k of sides)beam(head,gunmetal,[s*3,.3,k*1.79],[s*.36,2.51,k*.35],.092)
 }
 box(head,gunmetal,0,2.58,0,1.26,.52,1.31)
 for(const s of sides){
  for(let i=-2;i<=2;i++){
   box(head,gunmetal,s*3.36,.47,i*.75,.24,.31,.48)
   box(head,silver,s*3.36,.64,i*.75,.17,.06,.31)
  }
  beam(turn,nickel,[s*1.61,.4,1.52],[s*1.61,2.19,.02],.19)
 }
 for(let i=-2;i<=2;i++)box(head,graphite,i*.22,3.073,0,.124,.09,.93)
 box(head,nickel,0,2.91,0,.93,.26,.94)
}
export function spineRefit(mount,{steel,rim,dark,iron},scale){
 const make=(z,name,builder)=>{
  const f=mount(z)
  box(f,iron,0,1.9,0,5.05,.79,4.21)
  box(f,steel,0,2.36,0,4.88,.21,3.99)
  const g=group(f,0,2.46,0)
  g.name='Audit '+name+' '+z
  g.scale.setScalar(1/scale)
  builder(g)
 }
 for(const z of commMounts)make(z,'antenna',antenna)
 // The service blocks flank paired tanks and leave the centre line free.
 for(const z of [415,450,705,744]){
  const f=mount(z)
  for(let j=-2;j<=2;j++){
   const a=j*1.42
   box(f,iron,0,2.36,a,21.84,5.73,1.02)
   box(f,steel,0,5.4,a,18.35,1.14,1.02)
   for(let s of sides)box(f,rim,s*9.35,4.31,a,1.18,3.67,1.04,0,0,s*.53)
  }
 }
 for(const z of [470,693,797]){
  const f=mount(z)
  box(f,iron,0,1.61,0,17.28,3.26,15.23)
  box(f,steel,0,3.59,0,15.22,1.07,14.49)
  for(const s of sides){
   box(f,graphite,s*8.64,1.69,0,.37,2.01,12.6)
   for(let j=-4;j<=4;j++)box(f,silver,s*8.92,1.69,j*1.3,.41,1.71,.48)
   box(f,dark,s*5.27,4.21,0,3.36,.23,12.14)
   for(let j=-4;j<=4;j++)box(f,silver,s*5.27,4.41,j*1.2,2.98,.27,.62)
  }
 }
}
export function spineContact(x,y,z){
 if(z<=345||z>=897||x>24||y<37)return false
 if(z>783&&z<859&&x<22.7&&y<62){
  // The swept sides of the bridge flare away from the shoulder vanes.
  const shoulder=Math.max(0,Math.min(1,(821-z)/36))
  if(y>=45.9+2.8*shoulder&&x>=5.5+5.2*shoulder)return true
 }
 if((Math.abs(z-482)<27||Math.abs(z-659)<27)&&y>=54&&y<74&&x<21.3)return true
 if(z>=503&&z<=635&&y>=54&&y<76&&x<Math.min(23.9,23.9-(y-56)*.37))return true
 if(x>14)return false
 const top=spineHeight(z)
 const tank=tanks.some(t=>Math.abs(z-t)<23)
 const instrument=x<1.32 && commMounts.some(t=>Math.abs(z-t)<2.1)
 const cover=[470,693,797].some(t=>Math.abs(z-t)<9)
 const height=tank?14.3:cover?11:instrument?9.05:8.1
 return y<top+height&&y>top-6.8
}

export function stern(fixed,{steel,rim,iron,dark}){
 // Triangular yokes at the transitions to the fixed side pods and spine.
 for(let j=-1;j<=1;j++){
  const g=group(fixed,0,0,-28);g.rotation.z=j*pi/2
  box(g,iron,0,62,389,18.61,13.56,26.07)
  box(g,steel,0,68.86,389,17.77,.79,24.02)
  box(g,dark,0,69.42,389,15.96,.46,21.92)
  box(g,iron,0,69.79,389,14.69,.38,20.86)
  for(let k=-2;k<=2;k++)box(g,steel,0,70.14,389+k*4.1,14.19,.51,3.69)
  for(const s of sides){
   for(let i=-4;i<=4;i++)box(g,steel,s*9.47,62+i*1.22,389,.85,.62,24.71)
   beam(g,rim,[5.13*s,28,310],[5.13*s,67.62,375],1.12,1.88)
  }
  beam(g,graphite,[0,27.9,310],[0,67.72,375],9.04,1.32)
  for(let i=0;i<9;i++)box(g,iron,0,29.21+i*4.47,311.23+i*7.34,6.76,1.37,4.6,-.55)
 }
}
