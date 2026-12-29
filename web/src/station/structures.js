import {T,pi,tau,group,mesh,beam,box,cyl,lit,mat,canvas,flat} from '../render/model.js'
import {cargo,decks,galleryPitch,hatchRadius,tanks,spineHeight,bowZ,bowScale,vaneCount,supportRings,vaneRadius,disconnectZ,banks} from './profile.js'

const sides=[-1,1],pearl=0xc9c6b8,alloy=0x969599,slate=0x484d58,black=0x1c202b
const profiles=new Map()
// A ruled, flat-sided plate. Repeated tapers share geometry when batched.
function taper(g,m,x,y,z,w,h,d,tipW,tipH,offset=0){
 const key=[tipW/w,tipH/h,offset/h].join()
 let geo=profiles.get(key)
 if(!geo){
  geo=new T.BoxGeometry()
  const a=geo.attributes.position
  for(let i=0;i<a.count;i++)if(a.getZ(i)>0){
   a.setX(i,a.getX(i)*tipW/w)
   a.setY(i,(a.getY(i)*tipH+offset)/h)
  }
  geo.computeVertexNormals()
  profiles.set(key,geo)
 }
 const o=mesh(g,geo,m,x,y,z)
 o.scale.set(w,h,d)
 return o
}
// Sweep a closed profile around Z. The return edge forms the inside of
// the hoop, visible both between the vanes and down the service sockets.
const races=new Map()
function annulus(g,m,z,r,depth,width,n=96){
 const key=[r,depth,width,n].join()
 if(!races.has(key)){
  const h=width/2,d=Math.min(.15,depth*.25,width*.21)
  const path=[[r-depth,-h],[r-d,-h],[r,-h+d],[r,h-d],[r-d,h],[r-depth,h],[r-depth,-h]]
  const profile=path.map(([x,y])=>new T.Vector2(x,y))
  races.set(key,new T.LatheGeometry(profile,n))
 }
 const o=mesh(g,races.get(key),m,0,0,z)
 o.rotation.x=pi/2
 return o
}
const nickel=mat(0x9097a4,{roughness:.42,metalness:.46})
const oxide=mat(0x985640,{roughness:.63,metalness:.39})
// A single rounded vessel mesh for each reservoir, with ellipsoidal heads
// and narrow hoops where a saddle picks up the pressure shell.
const vessel=new T.LatheGeometry([[0,-1],[.49,-.973],[.83,-.918],[.966,-.845],[1,-.78],
 [1,.78],[.966,.845],[.83,.918],[.49,.973],[0,1]].map(([x,y])=>new T.Vector2(x,y)),16)
const jacket=canvas(512,1024,(c,w,h)=>{
 c.fillStyle='#777a81';c.fillRect(0,0,w,h)
 for(let j=0;j<8;j++)for(let i=0;i<8;i++){
  const x=i*64,y=j*128
  c.fillStyle=['#c3c3bf','#acacaa','#b2b2b3','#a1a1a5','#999aa1'][(i+3*j+i*j)%5]
  c.fillRect(x+1,y+3,63,125)
  c.fillStyle='#d2d2cf';c.fillRect(x+2,y+4,61,2)
  if(i%3===1){
   c.fillStyle='#424553';c.fillRect(x+16,y+9,32,16)
   c.fillStyle='#b7bbc2';c.fillRect(x+18,y+10,19,10)
   c.fillStyle='#975935';c.fillRect(x+16,y+27,32,6)
  }
 }
 for(const y of [164,293,502,717,846]){
  c.fillStyle='#565963';c.fillRect(0,y,w,14)
  c.fillStyle='#cccac1';c.fillRect(0,y+2,w,5)
  for(let i=0;i<w;i+=12)c.fillRect(i,y+8,3,3)
 }
 for(let i=0;i<6600;i++){
  c.fillStyle=i%2?'#ededdf27':'#20273224'
  c.fillRect(i*73%w,i*i*23%1019,1+i%38,1+i%4)
 }
})
const tankAlloy=new T.MeshStandardMaterial({map:jacket,bumpMap:jacket,bumpScale:.035,metalness:.36,roughness:.52})
function reservoir(g,m,x,y,z,r,l){
 const tank=mesh(g,vessel,m,x,y,z)
 tank.scale.set(r,l/2,r);tank.rotation.x=pi/2
 for(const s of sides){
  cyl(g,slate,x,y,z+s*l*.313,r*1.055,r*.29,16,pi/2)
  cyl(g,nickel,x,y,z+s*l*.313,r*1.092,r*.125,16,pi/2)
  cyl(g,slate,x,y,z+s*l*.502,r*.58,r*.36,12,pi/2)
 }
}
// A common shield covers the three jettison tubes and central service
// coupling. The recess is kept behind it. Z = 9 is the aftmost surface.
export const stationNumeral=()=>new Path2D('M355.2 10H707l-16.4 119.2H487.3v104.6L359.1 180zM505 147.3C642.5 150 720.2 248.4 720.2 353c0 112.5-93.7 203.5-216.3 203.5-118.8 0-216.7-93.8-216.7-206.3h120c0 42.5 41.3 93.2 96.9 93.2 57 0 97.2-49.3 97.2-93.8 0-56.5-47.5-90.6-96.5-90.6V147.3z')
function reactorShield(p,around,{steel,iron,dark}){
 const map=canvas(1024,1024,(c,w,h)=>{
  c.fillStyle='#747681';c.fillRect(0,0,w,h)
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){
   const x=i*64,y=j*64,n=(i*97+j*17+i*j*61)%11
   c.fillStyle=['#929298','#9a999e','#959598','#9e9c9e','#939397'][n%5]
   c.fillRect(x,y,63,63)
   c.fillStyle='#ffffff35';c.fillRect(x+2,y+2,58,1)
   if(n<4){
    c.fillStyle='#21243032';c.fillRect(x+4,y+4,54,31)
    c.fillStyle='#cac7c66b';c.fillRect(x+6,y+6,50,27)
    for(let s=0;s<4;s++)c.fillRect(x+6,y+40+s*4,21,2)
   }
  }
  c.translate(w/2,h/2)
  // A worn stencil following the rear view of the Lost Tales station.
  // The numeral is the same silhouette as in the bundled babylon5.svg.
  c.save()
  function disc(r,ink){
   c.fillStyle=ink;c.beginPath();c.arc(0,0,r,0,tau);c.fill()
  }
  c.globalAlpha=.86
  disc(422,'#24212a');disc(405,'#b1a041');disc(387,'#393439')
  for(let i=0;i<3;i++){
   c.beginPath();c.moveTo(0,0);c.arc(0,0,389,-2*pi/3,-pi/3);c.closePath()
   c.fillStyle='#baaa4c';c.fill();c.rotate(tau/3)
  }
  disc(133,'#2d2931');disc(95,'#b3a451')
  c.save();c.scale(1.07,1.015);c.translate(-504,-284)
  const emblem=stationNumeral()
  c.lineJoin='round';c.lineWidth=37;c.strokeStyle='#312e33';c.stroke(emblem)
  c.fillStyle='#d3d0bd';c.fill(emblem);c.restore()
  c.restore()
  let seed=528
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<51000;i++){
   c.fillStyle=i%3?'#11172639':'#d4cfc34a'
   c.fillRect(rand()*w-w/2,rand()*h-h/2,1+rand()**4*14,1+rand()*3)
  }
  for(const r of [174,406,456,489]){
   c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=3;c.strokeStyle='#191a23ad';c.stroke()
  }
  for(let i=0;i<12;i++){
   c.fillStyle='#201e25af';c.fillRect(-1.6,-508,3.2,508)
   c.fillStyle='#c7c3ba5f';c.fillRect(1.6,-508,1.6,508)
   for(let j=0;j<10;j++){
    c.rotate(tau/120)
    c.fillStyle='#393937';c.fillRect(-4,-478,8,8)
    c.fillStyle='#c4c7c5';c.fillRect(-3,-478,6,5)
   }
  }
 })
 const metal=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.016,roughness:.69,metalness:.28,color:0xe0dcd5})
 const shield=mesh(p,new T.CircleGeometry(13.65,128),metal,0,0,9.12)
 shield.name='Reactor service shield';shield.rotation.y=pi
 annulus(p,black,9.38,14.16,1.12,.4,128)
 annulus(p,steel,9.27,13.59,.35,.49,128)
 annulus(p,iron,9.26,11.92,.94,.52,128)
 for(const r of [11.47,11.95])annulus(p,nickel,9.14,r,.12,.23,128)
 // Concentric courses turn down into the recessed back plate. The
 // wider straps use the same profile as the twelve curved panels.
 const curve=[[14.2,11.58],[14.93,10.32],[16.12,9.64],[17.84,9.32],
  [19.4,9.24],[21.39,9.39],[22.98,9.85],[24.04,10.57],[24.68,11.78]]
 function arc(width,offset,n){
  const path=curve.map(([r,z])=>new T.Vector2(r,z-offset))
  return new T.LatheGeometry(path,n,pi-width/2,width)
 }
 const panel=arc(pi/6-.044,0,14),strap=arc(.069,.22,4),trim=arc(.009,.24,2)
 around(p,12,g=>{
  mesh(g,strap,iron).rotation.x=pi/2
  for(const s of sides){
   const edge=group(g);edge.rotation.z=s*.028
   mesh(edge,trim,nickel).rotation.x=pi/2
  }
  const tile=group(g);tile.rotation.z=pi/12
  mesh(tile,panel,steel).rotation.x=pi/2
  box(g,dark,0,11.37,9.11,1.38,1.01,.18)
  box(g,alloy,0,11.4,9.06,.89,.69,.12)
  for(const s of sides)box(g,black,s*.26,11.43,9.028,.12,.34,.045)
 })
}
function serviceCap(p,around,materials){
 const {steel,iron,dark}=materials
 const plate=new T.Shape()
 plate.absarc(0,0,14.18,0,tau,false)
 // All three tubes have real cutouts. The refuelling fitting is coaxial.
 function socket(x,y,r,main){
  const hole=new T.Path()
  hole.absarc(-x,y,r,0,tau,true)
  plate.holes.push(hole)
  const g=group(p,x,y,9.46)
  annulus(g,steel,.39,r+.49,.64,.76,40)
  annulus(g,black,1.89,r,.34,3.32,40)
  annulus(g,nickel,1.16,r-.24,.22,.4,40)
  cyl(g,dark,0,0,3.57,r,.33,40,pi/2)
  annulus(g,iron,3.17,r*.71,.51,.71,32)
  if(main){
   cyl(g,slate,0,0,1.91,1.47,2.61,24,pi/2)
   annulus(g,pearl,.55,1.32,.61,.56,24)
   cyl(g,black,0,0,.48,.74,.27,24,pi/2)
  }else{
   cyl(g,iron,0,0,3.02,r*.42,.6,12,pi/2)
   box(g,black,0,0,2.65,.16,2.45,.16)
  }
  around(g,12,(q,i)=>{
   box(q,i%3?alloy:oxide,0,r+.21,.31,.4,.41,.62)
   if(i%3===0)box(q,nickel,0,r-.49,2.15,.49,.49,1.48)
  })
 }
 socket(0,0,3.06,true)
 for(let i=0;i<3;i++)socket(8.94*Math.sin(i*tau/3),8.94*Math.cos(i*tau/3),3.42,false)
 const face=new T.ShapeGeometry(plate,40),uv=face.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,.5+uv.getX(i)/29,.5+uv.getY(i)/29)
 mesh(p,face,iron,0,0,9.48).rotation.y=pi
 annulus(p,steel,9.47,14.46,.66,.79)
 reactorShield(p,around,materials)
}
export function powerPlant(p,around,materials,band){
 const {steel,rim,iron,dark}=materials
 serviceCap(p,around,materials)
 for(const [z,r,w,m] of [[11.8,26.3,.57,rim],[35.6,26.37,.83,steel],[38,26.16,1.3,iron],
  [45,16.9,1.6,rim],[65,16.84,.52,dark],[85,16.84,.52,dark],[105,16.95,1.6,rim],
  [113,42.55,.6,steel],[120,42.61,1.4,rim],[141,18.37,.93,rim],[277,23.55,.87,rim],
  [285,23.55,.78,rim],[332,36.15,1.3,rim],[355,36.3,1.37,rim]])band(p,m,z,r,w)
 around(p,12,(g,i)=>{
  // Register the recess midway between adjacent spokes. A tangent
  // offset would leave the housing at the angle of the preceding rib.
  const seat=group(g);seat.rotation.z=pi/12
  box(seat,iron,0,20.5,9.35,2.74,1.78,.46)
  box(seat,steel,0,20.5,9.16,2.41,1.49,.21)
  box(seat,dark,0,20.5,9.065,1.48,.77,.096)
  if(i%2){
   box(g,iron,0,26.03,24,5.51,.53,12.8)
   for(let j=-2;j<=2;j++)box(g,rim,0,26.42,24+j*2.21,5.4,.53,1.39)
  }else for(const s of sides)cyl(g,steel,s*1.25,26.28,24,.73,19,8,pi/2)
  for(let j=-1;j<=1;j++)box(g,iron,j*2.1,26.13,34.2,1.14,.41,1.24)
 })
 // Recessed maintenance runs on the first, slender cylinder.
 around(p,6,g=>{
  box(g,dark,0,16.45,75.3,8.66,.61,48)
  for(const s of sides)box(g,rim,s*4.31,16.32,75.3,.66,.88,49)
  for(let j=-2;j<=2;j++)cyl(g,steel,j*1.48,16.75,75,.55,46,8,pi/2)
  for(let j=0;j<9;j++)box(g,j%3?rim:iron,0,17.36,71+j*2.15,8,.67,1.33)
  for(const z of [51,54,64,93,98])box(g,steel,0,17.1,z,8.65,1.09,1.31)
 })
 // Eighteen radial valve chests on the two faces of the flared manifold.
 around(p,18,(g,i)=>{
  // The back of the flared manifold rises 2 units over a radius
  // change of 20.8. Incline the bed and all three covers together.
  const bed=group(g,0,29.4,109)
  bed.rotation.x=Math.atan2(2,20.8)
  box(bed,dark,0,0,-.26,4.81,17.2,.71)
  for(const s of sides)box(bed,steel,s*2.19,0,-.58,.39,17.54,.79)
  for(const k of [-1,0,1]){
   const y=k*4.38
   box(bed,slate,0,y,-.71,3.83,3.84,.58)
   box(bed,steel,0,y,-1.04,3.49,3.42,.48)
   box(bed,iron,0,y,-1.31,2.62,.81,.21)
  }
  const f=group(g,0,35.23,128.75);f.rotation.x=.49
  box(f,iron,0,.36,0,8.15,1.97,12.15)
  box(f,steel,0,1.63,0,7.05,1.24,9.71)
  for(let k=-2;k<=2;k++)box(f,k%2?rim:slate,0,2.39,k*1.58,6,.58,.95)
 })
 // Six deep blades and three continuous, double-flanged support hoops.
 for(const z of supportRings){
  annulus(p,iron,z,vaneRadius-.32,2.93,2.38)
  for(const s of sides)annulus(p,nickel,z+s*1.11,vaneRadius+.18,2.26,.49)
 }
 around(p,vaneCount,g=>{
  box(g,iron,0,16.34,208,3.65,1.1,138)
  box(g,steel,0,19.6,208,1.47,7.53,138)
  box(g,rim,0,23.36,208,2.41,.72,138)
  box(g,slate,0,23.74,208,1.28,.16,137)
  for(const s of sides){
   box(g,alloy,s*.79,21.49,208,.26,.56,135)
   cyl(g,nickel,s*2.03,17.12,208,.49,134,10,pi/2)
  }
  for(const z of [145,...supportRings,273]){
   box(g,iron,0,19.18,z,3.45,6.37,2.06)
   for(const s of sides){
    beam(g,steel,[s*.98,22.63,z],[s*4.24,15.67,z],.94,1.24)
    box(g,alloy,s*1.31,22.79,z,1.19,1.86,1.31)
   }
  }
  const bay=group(g);bay.rotation.z=pi/vaneCount
  // The dark channels between the blades expose the coolant circuit.
  box(bay,black,0,15.71,209,10.1,.86,132)
  for(const s of sides){
   const x=s*2.57
   cyl(bay,nickel,x,17.62,209,.62,136,10,pi/2)
   cyl(bay,slate,s*5.43,15.79,209,.76,134,10,pi/2)
   for(const z of [156,190.5,229.5,263]){
    const length=z<171||z>249?21:30
    reservoir(bay,tankAlloy,x,17.62,z,2.08,length)
    for(const k of sides)box(bay,iron,x,15.81,z+k*.313*length,4.41,1.71,1.23)
   }
  }
  for(const z of supportRings){
   box(bay,slate,0,18.53,z,8.72,4.71,1.13)
   for(const s of sides)box(bay,alloy,s*3.8,18.64,z,1.1,5.24,1.51)
  }
 })
 // Keep the separation seam clear between clamps on the two flanges.
 annulus(p,black,disconnectZ,21.89,.49,1.91)
 for(const k of sides)annulus(p,steel,disconnectZ+k*1.84,23.36,1.18,.74)
 around(p,12,g=>{
  g.rotation.z+=pi/12
  for(const k of sides){
   box(g,iron,0,23.12,disconnectZ+k*2.44,4.14,1.21,2.37)
   box(g,k>0?alloy:oxide,0,23.78,disconnectZ+k*2.24,3.14,.24,1.74)
  }
  beam(g,iron,[0,18,286],[0,27,330],4.21,4.36)
  beam(g,dark,[0,21,286],[0,30,330],3.35,1.91)
 })
 around(p,16,(g,i)=>{
  box(g,i%2?slate:dark,0,35.46,345,12.78,1.28,19)
  for(const s of sides)box(g,steel,s*6.39,35.59,345,.76,.94,18.9)
  for(let j=-1;j<=1;j++)box(g,iron,0,36.26,345+6.1*j,12.65,.35,.6)
 })
}

// A common flush door skin. Keep the release stripes and dog bolts in
// the mipmapped face instead of adding a row of bright raised studs.
const escapeLeaf=new T.MeshStandardMaterial({roughness:.77,metalness:.25,map:canvas(256,192,(c,w,h)=>{
 c.fillStyle='#232838';c.fillRect(0,0,w,h)
 c.fillStyle='#717887';c.fillRect(5,5,w-10,h-10)
 c.fillStyle='#343946';c.fillRect(12,12,w-24,h-24)
 for(const x of [21,132]){
  c.fillStyle='#999eaa';c.fillRect(x,18,103,156)
  c.fillStyle='#777d8b';c.fillRect(x+4,23,95,147)
  for(let j=0;j<7;j++)for(const k of [8,88]){
   c.fillStyle='#383d48';c.fillRect(x+k,32+21*j,6,6)
  }
 }
 c.fillStyle='#282c39';c.fillRect(76,74,104,42)
 for(let j=0;j<6;j++){
  c.fillStyle=j%2?'#ba905d':'#6b6252';c.fillRect(80+j*16,79,12,32)
 }
})})
function shoulder(q,{iron,steel,rim,dark}){
 const head=group(q,0,41.78,bowZ(728.45))
 // Use the level section of the casting behind the split tip. The two
 // outer recesses flank a common scanner, well ahead of the launch cut.
 box(head,slate,0,.05,0,14.41,.25,7.26)
 box(head,iron,0,.15,0,5.86,.37,6.23)
 cyl(head,black,0,.29,0,2.69,.24,32)
 cyl(head,nickel,0,.39,0,2.28,.22,32)
 cyl(head,slate,0,.55,0,1.96,.22,32)
 cyl(head,dark,0,.68,0,1.65,.13,32)
 for(const s of sides){
  const pad=group(head,s*5.06,0,0)
  box(pad,steel,0,.22,0,4.14,.22,5.69)
  box(pad,black,0,.34,0,3.81,.11,5.09)
  flat(pad,escapeLeaf,0,.398,0,3.53,4.89,0,-pi/2)
  for(const k of sides){
   box(pad,rim,k*1.83,.44,0,.31,.34,4.22)
   box(pad,iron,0,.42,k*2.47,3.72,.36,.32)
   box(head,alloy,k*1.76,.42,s*2.39,1.49,.26,.44)
  }
  box(head,alloy,s*1.44,.71,0,.31,.21,1.63)
  box(head,iron,s*2.94,.31,s*2.76,.49,.31,1.44)
 }
 box(head,nickel,0,.79,0,2.66,.21,.31,0,.51)
 // Forward-pointing communications pickup in the fork, within its tips.
 taper(head,steel,0,-.29,3.76,2.55,1.11,2.13,1.36,.73,-.26)
 cyl(head,slate,0,-.56,4.95,.55,1.05,12,pi/2)
 cyl(head,nickel,0,-.56,6.64,.16,3.14,8,pi/2)
 cyl(head,alloy,0,-.56,8.17,.27,.47,8,pi/2)
}

// Flight fittings over the rotating STL, from the aft seam to the forward
// shoulder of the sphere. Keep the gaps under the long castings open.
export function bow(rotor,around,materials,band){
 const {steel,rim,iron,dark}=materials
 // Drive surface inside the stationary sleeve (bore radius 21.09).
 // This is exposed when the bearing lifts away in the structural view.
 const race=mat(0x9ba6b3,{metalness:.44,roughness:.42,emissive:0x19232e})
 annulus(rotor,race,917.78,20.71,.48,6.06,128)
 for(const z of [914.92,917.76,920.61])annulus(rotor,nickel,z,20.86,.4,.42,128)
 around(rotor,36,g=>{
  for(const s of sides)box(g,slate,0,20.68,917.76+s*1.4,.46,.42,2.35)
 })
 band(rotor,iron,758.39,54.12,.57)
 around(rotor,4,g=>{
  // Recessed anchors beneath the four short shoulder vanes.
  for(const s of sides){
   box(g,iron,s*2.34,43.53,bowZ(651),1.4,4.72,7.83)
   box(g,slate,s*2.38,45.26,bowZ(651),1.94,.74,8.12)
  }
  // Stepped recess between the swept edges of the short plate.
  taper(g,slate,0,44.92,bowZ(643.1),10.55,1.67,8.1,7.16,1.42,1.1)
  for(let j=0;j<4;j++)box(g,alloy,0,45.73+j*.25,bowZ(641+j*1.24),8.61-j*.91,.48,.83,-.16)
  // A row of black expansion bellows at each cardinal point. The other
  // four load paths are the actual printed diagonals, 45 degrees away.
  box(g,black,0,19.55,bowZ(693),5.4,2.5,35.75)
  for(const s of sides){
   // Axial elevator guides in the shadow of the bellows.
   box(g,slate,s*4.63,19.21,bowZ(692),1.68,1.81,39.61)
   cyl(g,alloy,s*4.63,20.15,bowZ(692),.35,39.78,10,pi/2)
   for(const z of [679,692,705])box(g,iron,s*4.62,20.22,bowZ(z),2.14,.74,1.61)
  }
  // Eleven pairs in each clear quadrant of the printed sphere belt.
  for(let i=-5;i<=5;i++)for(const s of sides){
   const a=group(g);a.rotation.z=i*pi/30
   const pad=group(a,0,s<0?36.08:36.2,bowZ(s<0?728.28:730.88))
   pad.rotation.x=s<0?-.071:.02
   box(pad,slate,0,-.036,0,2.81,.31,2.44)
   flat(pad,escapeLeaf,0,.127,0,2.76,2.39,0,-pi/2)
  }
  for(let j=0;j<12;j++){
   const z=bowZ(681.3+2.09*j)
   box(g,slate,0,20.78,z,5.65,1.36,1.26)
   box(g,black,0,21.42,z,5.28,.52,.82)
  }
  const q=group(g);q.rotation.z=pi/4
  // Matching clevis seats and two short saddles land the flared shoes
  // on the curved skin. No changes to the castings' original span.
  box(q,iron,0,31.21,bowZ(676.7),13.4,8.35,2.32)
  box(q,slate,0,31.26,bowZ(677.7),12.52,6.4,.82)
  // The middle of the casting opens into the launch gallery.
  for(const j of [0,4]){
   const z=bowZ(683.1+j*4.15)
   box(q,iron,0,33.37,z,5.37,.29,5.22)
   box(q,black,0,33.52,z,4.54,.15,5.05)
   box(q,alloy,0,33.59,z,4.16,.19,4.89)
   box(q,slate,0,33.71,z-.17,3.25,.12,2.8)
   for(let k=-1;k<=1;k++)box(q,steel,0,33.78,z-.19+k*.83,2.81,.13,.38)
  }
  const shoe=group(q,0,37.09,bowZ(714.15))
  shoe.rotation.x=-.29
  taper(shoe,iron,0,-.1,0,4.19,.83,21.94,9.59,.89,.15)
  taper(shoe,steel,0,.36,0,3.3,.44,21.05,8.69,.49,.17)
  for(let j=0;j<7;j++)box(shoe,alloy,0,.69+j*.025,-9.36+j*3.03,2.66+j*.85,.16,2.49)
  box(shoe,black,0,.96,5.71,4.52,.23,3.63)
  for(let j=-3;j<=3;j++)box(shoe,iron,0,1.11,5.71+j*.46,4.08,.21,.27,-.28)
  shoulder(q,materials)
  for(const s of sides){
   box(q,iron,s*4.63,35.6,bowZ(729),3.17,3.83,14.95)
   box(q,dark,s*4.63,35.32,bowZ(729),3.67,1.85,15.45)
   beam(q,slate,[s*6.01,28.83,bowZ(682)],[s*6.01,28.83,bowZ(701)],.67,.85)
   for(const z of [681.4,701.6]){
    box(q,steel,s*6.03,30.13,bowZ(z),.76,4.92,2.03)
    box(q,iron,s*6.44,30.1,bowZ(z),.35,3.21,1.06)
   }
  }
 })
 // Grey crenellations around the blue shoulder. Narrow, swept cooling
 // ribs converge on the base of the stationary collar.
 around(rotor,72,(g,i)=>{
  const f=group(g,0,30.67*bowScale,bowZ(671))
  f.rotation.x=.415
  box(f,iron,0,.14,0,1.71,.49,3.71)
  box(f,i%4?alloy:rim,0,.37,0,1.17,.24,3.26)
  box(f,slate,0,.49,0,.57,.16,2.58)
  beam(g,steel,[0,28.95,bowZ(747.8)],[0,20.34,bowZ(754.05)],.29,.85)
  if(i%3===0)box(g,lit(0xb5eaff),0,54.21,757.99,.49,.29,.38)
 })
}

// Follow the blue cylinder in polar coordinates. The forward plates lap
// over the aft plates with a stepped tongue between the service channels.
// Collect all three belts into one draw per finish, including the bevels.
function armour(rotor,plates,{blue,steel,iron}){
 const skins=new Map()
 function strip(m,a,b){
  if(!skins.has(m))skins.set(m,{xyz:[],uv:[],indices:[]})
  const {xyz,uv,indices}=skins.get(m),n=xyz.length/3
  for(const [angle,r,z,repeats] of [a[0],b[0],b[1],a[1]]){
   xyz.push(-r*Math.sin(angle),r*Math.cos(angle),z)
   uv.push((.5+angle/tau)*repeats,z/26)
  }
  indices.push(n,n+1,n+2,n,n+2,n+3)
 }
 for(const [z,r] of banks){
  const repeats=Math.round(tau*r/52)
  for(let j=0;j<24;j++){
   // Four hatches on each armed belt sit directly on the old shell.
   const hatch=z!==banks[0][0]&&j%6===2
   const start=j*pi/12+(j%2?2.53:1.12)/r
   const end=(j+1)*pi/12-(j%2?1.12:2.53)/r
   let prev
   for(const t of [0,.025,.18,.205,.35,.5,.65,.795,.82,.975,1]){
    const angle=start+(end-start)*t,lip=t>.18&&t<.82?1.94:0
    const lower=-8.83+lip,upper=8.83-lip
    const h=t===0||t===1?-.11:0
    // Both large plates run under the short end caps. Leave a deep
    // channel at each joint and a clear reveal around a closed lid.
    const edge=(d,f)=>[angle,r+d+h,z+f,repeats]
    const profile=[
     edge(.13,-14.64),edge(.54,-14.32),edge(.54,lower-.22),edge(.17,lower),
     edge(.17,lower+.53),edge(.32,lower+.67),edge(.32,-3.14),edge(.18,-2.87),
     edge(.18,2.87),edge(.32,3.14),edge(.32,upper-.67),edge(.17,upper-.53),
     edge(.17,upper),edge(.54,upper+.22),edge(.54,14.32),edge(.13,14.64)]
    if(prev)for(let k=0;k<profile.length-1;k++){
     if(hatch&&k===7)continue
     const seam=hatch&&(k===6||k===8)||t===.025||t===1
     strip(k===3||k===11?steel:seam?iron:blue,[prev[k],prev[k+1]],[profile[k],profile[k+1]])
    }
    prev=profile
   }
  }
 }
 for(const [m,{xyz,uv,indices}] of skins){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  mesh(rotor,g,plates.get(m)).name='Interlocking habitat armour'
 }
}
export function habitat(fixed,rotor,around,materials,plates,band){
 const {steel,rim,iron,dark}=materials
 // A dark annular clearance between a fixed outer race and the rotating
 // boss. Both end faces are closed when the assemblies are viewed apart.
 cyl(fixed,dark,0,0,374.8,34,.44,96,pi/2)
 annulus(fixed,steel,372.42,39.8,3.8,2.56,128)
 annulus(fixed,black,373.71,38.92,3.31,.68,128)
 cyl(rotor,iron,0,0,376.47,39,.94,96,pi/2)
 annulus(rotor,rim,375.94,38.83,2.12,.57,128)
 annulus(rotor,steel,375.71,34.4,2,.9,128)
 around(rotor,48,g=>{
  box(g,iron,0,35.36,375.79,2.68,1.68,.54)
  box(g,alloy,0,35.36,375.45,1.91,.68,.24)
 })
 armour(rotor,plates,materials)
 for(const [z,r] of banks){
  around(rotor,12,g=>{
   box(g,iron,0,r+.09,z,1.89,.51,29.51)
   for(const s of sides){
    box(g,rim,s*.74,r+.41,z,.33,.23,29.41)
    box(g,steel,0,r+.41,z+s*10.53,1.13,.32,7.72)
   }
  })
  for(const s of sides){
   band(rotor,iron,z+s*15.92,r+.29,2.22)
   for(const d of [14.98,16.99])band(rotor,rim,z+s*d,r+.61,.53)
  }
 }
 // Seat each row on the local taper. Flush access leaves share a dark
 // circumferential channel instead of projecting above the silhouette.
 for(const [z,r,slope] of [[391,48.25,.125],[444,48,-1/3],[548,48.1,.3],
    [604,48.2,-.1],[695,52,.5],[755,54,0]]){
  around(rotor,48,(g,i)=>{
   const pad=group(g,0,r+.08,z)
   pad.rotation.x=-Math.atan(slope)
   box(pad,iron,0,0,0,5.95,.34,2.9)
   box(pad,black,0,.18,0,5.55,.12,2.46)
   for(const s of sides){
    box(pad,i%4?alloy:steel,s*1.31,.25,0,2.49,.15,2.06)
    box(pad,rim,0,.31,s*1.33,5.98,.25,.28)
   }
   if(i%3===0)box(pad,lit(0xb5eaff),0,.34,0,.34,.16,.48)
  })
 }
}

export function galleries(rotor,around,{steel,blue,rim,iron,dark}){
 for(const [a,b] of decks)around(rotor,8,(g,i)=>{
  // Raised strings of pale plates above a narrow blue trench. Supports
  // alternate along the edges and leave a shadow line under both rails.
  const d=galleryPitch([a,b])
  for(const s of sides){
   box(g,dark,s*2.74,46.47,(a+b)/2,.71,.49,b-a)
   box(g,steel,s*2.74,47.14,(a+b)/2,.56,.74,b-a)
  }
  for(let z=a+d/2,j=0;z<b;z+=d,j++){
   box(g,iron,0,47.36,z,5.49,.64,d-.19)
   if(j%3===1){
    // Evacuation doors sit below the coaming, in the stringer itself.
    box(g,black,0,47.71,z,4.41,.21,d-1.05)
    for(const s of sides){
     box(g,alloy,s*.97,hatchRadius,z,1.79,.17,d-1.41)
     box(g,steel,s*2.38,47.94,z,.62,.78,d-.29)
     box(g,rim,0,47.96,z+s*(d/2-.41),4.55,.64,.55)
     box(g,oxide,s*.47,47.94,z,.48,.11,.28)
    }
   }else{
    box(g,(i+j)%5?steel:rim,0,47.93,z,5.07,.58,d-.42)
    box(g,alloy,0,48.25,z,4.12,.31,d-1.14)
   }
   for(const s of sides){
    box(g,steel,s*3.06,47.47,z+1,1.36,1.92,1.13)
    box(g,blue,s*4.51,46.13,z,1.04,.37,d-.29)
   }
  }
 })
}

export function cargoDeck(fixed,{steel,rim,dark,iron},hatch=rim){
 const shape=new T.BoxGeometry(),a=shape.attributes.position
 for(let i=0;i<a.count;i++)a.setX(i,a.getX(i)*(.8333-a.getY(i)/3))
 shape.computeVertexNormals()
 // The centre catwalk is continuous through the gaps between the six
 // cradles. The ivory skins end on either side of its recessed tread.
 const mid=(cargo[0]+cargo.at(-1))*.5,run=cargo.at(-1)-cargo[0]+20
 box(fixed,black,0,73.54,mid,4.08,.37,run)
 for(const s of sides){
  box(fixed,iron,s*1.94,73.98,mid,.38,1.22,run)
  cyl(fixed,nickel,s*1.55,74.02,mid,.19,run,8,pi/2)
 }
 for(const z of cargo){
  mesh(fixed,shape,dark,0,65,z).scale.set(40,17,19.63)
  mesh(fixed,shape,iron,0,65,z).scale.set(41,17.57,17.91)
  for(let j=-5;j<=5;j++)box(fixed,j%4?slate:alloy,0,73.85,z+j*1.98,2.49,.24,1.76)
  for(const s of sides){
   box(fixed,steel,s*7.73,74.04,z,11.13,.82,17.74)
   box(fixed,rim,s*7.26,74.52,z,9.86,.41,14.53)
   box(fixed,iron,s*4.25,74.76,z,2.76,.28,11.81)
   box(fixed,black,s*4.25,74.92,z,2.18,.19,11.04)
   for(let j=-6;j<=6;j++)box(fixed,alloy,s*4.25,75.04,z+j*.81,2.22,.21,.36,-.32)
   for(const k of sides){
    box(fixed,slate,s*8.88,74.76,z+k*3.04,5.17,.15,5.42)
    box(fixed,steel,s*8.88,74.88,z+k*3.04,4.79,.13,4.95)
   }
   const door=group(fixed,s*17.15,65,z)
   door.rotation.z=s*.367
   box(door,dark,s*.38,0,0,1.08,18.33,17.78)
   box(door,steel,s*1.03,0,0,.87,17.76,17.27)
   box(door,hatch,s*1.51,0,0,.43,16.58,16.11)
   for(const k of sides){
    box(door,alloy,s*1.78,0,k*7.72,.26,15.94,.38)
    box(door,pearl,s*1.82,k*7.81,0,.32,.53,15.89)
    for(let j=-1;j<=1;j++)box(door,iron,s*1.78,k*6.32,4.84+j*1.06,.18,.53,.48)
    // Two magnetic shoes per sill, each tied back into the cradle by
    // a clevis in the inter-module gap. Keep the centre of the door clear.
    const grip=group(door,s*1.3,0,k*8.73)
    box(grip,black,0,0,0,1.27,15.21,1.94)
    box(grip,iron,s*.67,0,0,.43,13.45,1.69)
    for(const e of sides){
     box(grip,dark,s*.31,e*5.31,-k*1.27,1.36,3.49,4.25)
     box(grip,steel,s*1.12,e*5.31,-k*1.14,.75,2.72,3.91)
     box(grip,oxide,s*1.56,e*5.31,-k*2.31,.19,2.49,.88)
     cyl(grip,black,s*1.56,e*5.31,0,.85,.53,12).rotation.z=pi/2
     cyl(grip,nickel,s*1.85,e*5.31,0,.49,.18,12).rotation.z=pi/2
    }
    box(fixed,iron,k*7.9,69,z+s*9.96,6.3,5.5,1.61)
    box(fixed,slate,k*7.9,72.68,z+s*9.96,5.59,2.26,1.24)
    box(fixed,alloy,k*7.9,73.94,z+s*9.96,4.28,.36,1.11)
   }
   box(door,slate,s*1.83,0,0,.28,15.63,.22)
   for(const h of [-6.8,6.8])box(door,iron,s*1.79,h,0,.25,.36,14.4)
  }
 }
 for(const z of tanks){
  const g=group(fixed,0,spineHeight(z)+7,z)
  // Two large receivers, two smaller service bottles and a common header.
  for(const s of sides){
   reservoir(g,tankAlloy,s*7,.92,0,4.82,24.26)
   reservoir(g,nickel,s*1.28,3.32,0,1.08,20.81)
   for(const k of sides){
    box(g,iron,s*7,-1.48,k*7.57,10.42,4.01,1.98)
    box(g,steel,s*11.93,.75,k*7.57,.91,5.37,1.9)
    cyl(g,slate,s*7,.92,k*12.88,1.54,2.07,16,pi/2)
    beam(g,iron,[s*7,.92,k*13.43],[s*1.28,3.32,k*11.11],1.47,1.45)
   }
   cyl(g,nickel,s*12.08,1.53,0,.43,18.76,10,pi/2)
  }
 }
}

// Fixed transmission housings either side of the cargo deck. The wide
// instrument bridge tapers down to the central pier over the docking port.
export function bridge(fixed,{steel,iron,rim,dark}){
 for(const z of [482,659]){
  const f=group(fixed,0,62,z)
  for(const s of sides){
   const u=group(f);u.rotation.y=s<0?pi:0
   taper(u,iron,0,0,12.8,36,13,26,24,9,-1.4)
   taper(u,steel,0,5.61,12.8,34,2.54,26,23,1.43,-3.27)
   for(const k of sides){
    beam(u,rim,[k*17.44,5.3,0],[k*12,2.2,25.41],.7,.66)
    for(let j=0;j<5;j++)beam(u,slate,[k*17.93,-5+j*2.2,0],[k*12,-5+j*1.54,25.41],.64,1)
   }
  }
  box(f,steel,0,.34,0,38,14.81,16)
  for(const s of sides){
   box(f,black,s*19.07,1,0,.74,10.96,14.14)
   // Keep the centre of the side plating clear for two inset shutters.
   // The vertical stiffeners terminate at the upper and lower sills.
   for(let k=-2;k<=2;k++)for(const row of sides){
    box(f,alloy,s*19.6,1+row*3.98,k*2.64,.86,2.21,1.98)
    box(f,iron,s*20.11,1+row*4.18,k*2.64,.38,1.28,1.26)
   }
   // The forward pod also carries two flush roof apertures.
   const high=z===659?7.43:10.2
   for(const k of sides)beam(f,steel,[s*18.54,7.2,k*7.8],[s*(z===659?17.7:14),high,0],z===659?.81:2.25,z===659?.48:2.48)
  }
 }
 taper(fixed,steel,0,65,779,26,13,32,24,6,-7)
 taper(fixed,rim,0,71.47,779,25,.64,32,23,.85,-10.24)
 // Two broad, faceted wings with a dark recessed central panel.
 for(const s of sides){
  const f=group(fixed,s*13.5,53.52,821)
  taper(f,iron,0,1,-18,5,9.42,36,16,13,-1)
  box(f,iron,0,0,4,16,13,9)
  taper(f,iron,0,0,23.67,16,13,30.35,4,8.76,-2.42)
  for(const [z,x,y,Z,X,Y] of [[-36,2.5,1,0,8,0],[0,8,0,8.5,8,0],[8.5,8,0,39,2,-2.42]]){
   for(let k=-2;k<=2;k++){
    const p=[s*x,y+k*(x===8?2.41:1.77),z],q=[s*X,Y+k*(X===8?2.41:1.77),Z]
    beam(f,k===2||k===-2?rim:k===1?slate:dark,p,q,1.15,k===2||k===-2?.88:1.88)
   }
   box(f,steel,s*x,y,z,1.81,x===8?12.22:9.5,1.49)
  }
  for(let k=-3;k<=3;k++)box(f,steel,s*(6.43-Math.abs(k)*1.1),6.47-Math.abs(k)*.36,4+k*8.48,2.2,.56,7.91)
 }
}
