// Shared movable batteries for the flight model and the 2259 replay.
import {T,V,pi,group,box,beam,cyl,ring,batch,lit,mat,canvas,flat,mesh} from '../render/model.js'
import {gridSites,hullCutouts} from './gridSites.js'
const sides=[-1,1],ease=(v,a,b)=>T.MathUtils.smoothstep(v,a,b)
export const primusCease=6102*1001/24000
export const ceaseFire=primusCease
export function defenceGrid(world,rotor,scale){
 // Keep the weapons in dock metres, separate from the scaled hull batches.
 const scene=new T.Group()
 scene.name='Defence grid'
 world.attach(scene)
 const turn=group(scene),sites=gridSites(scene,turn,scale)
 const recess=hullCutouts(rotor.fixed,rotor,sites)
 const wear=canvas(512,512,c=>{
  c.fillStyle='#dadada';c.fillRect(0,0,512,512)
  for(let i=0;i<480;i++){
   const u=i*177%512,v=(i*i+13*i+57)%511
   c.fillStyle=i%2?'#231d1817':'#fff3e82b'
   c.fillRect(u,v,2+i%71,1+i%9)
  }
  for(let i=0;i<14000;i++){
   c.fillStyle=i%3?'#180e0923':'#ffffff41'
   c.fillRect(7351*i%521,(i*i+113*i)%509,1+i%4,2)
  }
  for(const k of [2,505,116,392]){
   c.fillStyle='#292a3063';c.fillRect(0,k,512,3)
   c.fillStyle='#ffffff33';c.fillRect(0,k+3,512,2)
  }
 })
 const metal=color=>mat(color,{map:wear,bumpMap:wear,bumpScale:.095,metalness:.49,roughness:.61})
 const dark=metal(0x24232a),steel=metal(0x767f8d),silver=metal(0xa1a4ac),iron=metal(0x515161),red=metal(0x732e32)
 const hazard=mat(0xffffff,{map:canvas(512,64,c=>{
  c.fillStyle='#211f22';c.fillRect(0,0,512,64);c.fillStyle='#b6a04f'
  for(let x=-64;x<540;x+=32){c.beginPath();c.moveTo(x,0);c.lineTo(x+15,0);c.lineTo(x+52,64);c.lineTo(x+37,64);c.fill()}
 })})
 const panels=mat(0xbec1cc,{emissive:0x34313f,bumpMap:wear,bumpScale:.053,map:canvas(512,512,c=>{
  c.fillStyle='#6b6873';c.fillRect(0,0,512,512)
  for(let j=0;j<16;j++)for(let i=0;i<9;i++){
   const g=188+Math.round(45*Math.sin(i*31+j*15))
   c.fillStyle='rgb('+g+','+g+','+g+')';c.fillRect(i*58,j*32,57,31)
   c.fillStyle='#ffffff41';c.fillRect(i*58,j*32,55,1)
   c.fillStyle='#382d2021';c.fillRect(i*58,j*32,56,3)
   for(let t=0;t<5;t++)c.fillRect(i*58+t*9+3,j*32+2,2,2)
   if((7*i+3*j)%8===2){
    c.fillStyle='#29293475';c.fillRect(i*58+4,j*32+10,26,14)
    for(let t=0;t<5;t++)c.fillRect(i*58+7,j*32+11+t*2.7,21,1.2)
   }
  }
 })})
 // Machined profiles are swept along Z. Sharing profiles lets batch()
 // instance a full run of collars, cooling fins or staples in one draw.
 const profiles=new Map(),black=mat(0x04050b,{roughness:.94}),copper=metal(0x83574a)
 const chrome=mat(0xc2c9d6,{metalness:.56,roughness:.28,map:wear})
 function plate(p,m,x,y,z,w,h,d,r=.35,b=.1){
  const key=[w,h,d,r,b].join()
  if(!profiles.has(key)){
   const s=new T.Shape(),l=w/2-r,t=h/2-r
   s.absarc(l,t,r,0,pi/2);s.absarc(-l,t,r,pi/2,pi)
   s.absarc(-l,-t,r,pi,1.5*pi);s.absarc(l,-t,r,1.5*pi,2*pi);s.closePath()
   const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:2,curveSegments:6})
   const uv=g.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/w+.5,uv.getY(i)/h+.5)
   profiles.set(key,g.translate(0,0,-d/2))
  }
  return mesh(p,profiles.get(key),m,x,y,z)
 }
 function hose(p,m,r,...points){
  const path=new T.CatmullRomCurve3(points.map(q=>V(...q)))
  mesh(p,new T.TubeGeometry(path,18,r,8,false),m)
 }
 function rod(p,m,x,y,z,r,len,t=1,n=32){
  return cyl(p,m,x,y,z,r,len,n,pi/2,t)
 }
 function bolts(p,x,y,z,r,n=12,size=.15,m=silver){
  for(let j=0;j<n;j++){
   const a=j*pi*2/n
   rod(p,m,x+r*Math.cos(a),y+r*Math.sin(a),z,size,.15,1,6)
  }
 }
 function coupling(p,x,y,z,r){
  rod(p,dark,x,y,z,r,.83)
  rod(p,steel,x,y,z+.51,r*.99,.33,.89)
  rod(p,black,x,y,z+.7,r*.75,.14)
  ring(p,chrome,x,y,z+.79,r*.75,.088,32)
  rod(p,iron,x,y,z+.81,r*.37,.23,.8)
  bolts(p,x,y,z+.95,r*.49,8,.088)
 }
 // Compact liners end at the aperture. All external plating, including
 // the closed lids, belongs to the hull. Nothing builds up the silhouette.
 function lineWell(mount,{width:w,height:h,depth:d}){
  box(mount,black,0,0,-d,w+2,h+2,1.5)
  for(const s of sides){
   box(mount,iron,s*(w/2+.48),0,-d/2,1.1,h+2,d-.55)
   box(mount,gunmetal,0,s*(h/2+.48),-d/2,w,1.1,d-.55)
   box(mount,steel,s*(w/2-.11),0,-.85,.32,h,1.21)
   box(mount,steel,0,s*(h/2-.11),-.85,w,.32,1.21)
   for(let j=-3;j<=3;j++){
    const x=j*(w-4)/6,y=j*(h-3)/6
    box(mount,j%2?dark:iron,x,s*(h/2-.16),-d*.5,.66,.36,d-3.4)
    box(mount,dark,s*(w/2-.13),y,-d*.5,.31,.52,d-3.4)
    rod(mount,silver,x,s*(h/2-.12),-.23,.118,.15,1,6)
   }
   for(let j=0;j<3;j++)box(mount,steel,s*(w/2-.18),0,-4.1-j*6.7,.41,h,.37)
   for(const k of sides)flat(mount,hazard,w*.32*k,s*(h/2-.18),-.15,w*.27,.32)
  }
  batch(mount)
 }

 // Box-section ribs and actuators are on the inside of the armour.
 function underLeaf(p,{width:w,height:h,hinge},s){
  const inner=group(p,0,hinge?-h/2:0,-.69)
  inner.rotation.y=pi
  const span=s?w/2:w
  plate(inner,iron,0,0,0,span-.94,h-1.08,.41,.54)
  plate(inner,dark,0,0,.28,span-1.82,h-1.93,.33,.46)
  for(const k of sides){
   const x=k*(span/2-2.88)
   plate(inner,steel,x,0,.46,3.18,h-3.4,.3,.3)
   for(let j=-4;j<=4;j++)box(inner,gunmetal,x,j*(h-6)/8,.73,2.51,.57,.33)
   for(const v of sides)rod(inner,red,x,v*(h/2-2.15),.82,.35,.27,1,8)
  }
  const mid=span-10.24
  for(const k of sides){
   plate(inner,steel,0,k*(h/2-2.19),.57,mid,1.74,.51,.35)
   for(let j=-6;j<=6;j++)box(inner,j%3?dark:copper,j*mid/14,k*(h/2-2.19),.91,.31,1.24,.22,0,0,.27)
  }
  for(let i=-2;i<=2;i++){
   const x=i*mid/5
   box(inner,iron,x,0,.7,.51,h-6,.44)
   for(const k of sides)rod(inner,silver,x,(h/2-3.7)*k,.98,.15,.26,1,6)
  }
  if(hinge){
   for(const k of sides){
    const fork=group(inner,k*7.34,h/2-1.3,.76)
    for(let j=-2;j<=2;j++)cyl(fork,j%2?steel:gunmetal,j*.82,0,0,.84,.77,16).rotation.z=pi/2
    for(const v of sides)beam(fork,steel,[v*.87,-.21,.27],[v*.87,-5.5,-.15],.55,.62)
   }
  }else for(const k of sides){
   const piston=group(inner,0,k*1.6,.98,pi/2)
   rod(piston,silver,0,0,0,.31,mid-.14)
   rod(piston,iron,0,0,s*1.93,.58,mid*.51)
  }
  batch(p)
 }
 const enamel=mat(0xd6d5dd,{map:wear,metalness:.17,roughness:.54,emissive:0x251d26})
 const stencils=['H1','P4'].map(text=>{
  const map=canvas(768,720,(c,w,h)=>{
   c.fillStyle='#d2d1d6';c.fillRect(0,0,w,h)
   c.fillStyle='#292730';c.fillRect(0,0,w,24)
   for(const k of [false,true]){
    c.save();if(k){c.translate(w,h);c.rotate(pi)}
    c.fillStyle='#211f1d';c.fillRect(0,0,w,27);c.fillRect(0,0,27,h)
    c.fillStyle='#c4b674'
    for(let i=0;i<w;i+=30){
     for(let a=0;a<27;a++){c.fillRect(i+a,a,15,1);c.fillRect(a,i+a,1,15)}
    }
    c.restore()
   }
   c.fillStyle='#912119';c.font='bold 359px Arial';c.textAlign='center'
   c.fillText(text,w/2,626)
   c.fillStyle='#6a636477'
   for(let y=50;y<680;y+=47)c.fillRect(24,y,w-48,1)
   for(let x=56;x<w-40;x+=82)c.fillRect(x,26,1,667)
   for(let i=0;i<1850;i++){
    c.fillStyle=i%2?'#ffffff19':'#221e1b24'
    c.fillRect(i*617%w,i*i*37%719,i%3===1?1:3+i%107,i%3===1?85:3+i%17)
   }
  })
  return new T.MeshStandardMaterial({map,bumpMap:wear,bumpScale:.04})
 })
 // The original H1, P4 and plasma shutters. Seat the face in the cutout
 // with the clevis pin on the real hinge axis, keeping the spine flush.
 function pulseCover(port,hinge){
  plate(hinge,black,0,-12,0,28,23.34,1.61,1.92,.32)
  plate(hinge,steel,0,-12,.97,26.7,22,1.1,1.41,.56)
  plate(hinge,dark,0,-12,1.68,16.2,18.97,.68,1.11,.48)
  plate(hinge,enamel,0,-12.86,2.43,13.5,13.37,.71,.58,.25)
  flat(hinge,stencils[0],0,-12.86,3.07,13.49,13.13)
  for(const h of sides){
   const y=-12.55+h*9.25
   plate(hinge,black,0,y,2.18,13.2,1.89,.64,.47)
   for(let k=-15;k<=15;k++)box(hinge,k%3?copper:red,k*.394,y,2.56,.214,1.34,.14,0,0,.24)
  }
  for(const s of sides){
   const x=s*3.83
   coupling(hinge,x,-9.62,3.16,2.12)
   rod(hinge,copper,x,-9.62,4.16,.58,.23)
   // A pair of clevis hangers carry the face between four fixed shoes.
   // The pins run across the port and stay put while the shield lifts.
   const hook=group(hinge,s*7.77,-.22,2.81)
   for(const h of sides){
    const pin=s*(7.64+h*4.92)
    plate(port,iron,pin,11.88,1.53,4.56,5.62,4.2,.38)
    plate(port,panels,pin,11.55,3.82,4.08,5.28,1.1,.22)
    for(let j=-1;j<=1;j++)box(port,j?red:enamel,pin,11.17+j*.48,4.41,3.73,.175,.094)
    for(const k of sides)rod(port,steel,pin+k*1.42,13.27,4.42,.17,.2,1,6)
    const tine=group(hook,h*1.17)
    plate(tine,dark,0,-1.47,.41,.81,4.84,1.44,.34)
    beam(tine,iron,[0,-3.47,.58],[0,-6.37,-.77],.93,1.24)
    plate(tine,steel,0,-1.46,1.22,.44,3.09,.24,.17)
    for(let j=0;j<4;j++)box(tine,black,0,-1-j*.57,1.381,.55,.22,.17)
    rod(hinge,red,s*7.25,-12.91+h*6.65,2.71,.85,.38)
    rod(hinge,silver,s*7.25,-12.91+h*6.65,2.97,.45,.21,1,6)
   }
   cyl(hook,steel,0,0,.32,1.08,6.4,20).rotation.z=pi/2
   cyl(hook,black,0,0,.32,.91,7.26,16).rotation.z=pi/2
   for(let j=-2;j<=2;j++)cyl(hook,dark,j*.71,0,.32,1.24,.37,20).rotation.z=pi/2
   const cheek=group(hinge,s*10.46,-12.87,2.37,s*.195)
   plate(cheek,red,0,0,0,4.67,13.1,.44,.83)
   plate(cheek,enamel,0,0,.31,4.34,12.81,.31,.61)
   plate(cheek,red,0,.4,.54,2.37,8.47,.09,.21)
   plate(cheek,panels,0,.4,.67,2.08,8.21,.08,.17)
   box(cheek,red,0,-2.61,.74,4.03,.23,.068)
  }
  for(let j=0;j<6;j++)box(hinge,iron,0,-8.14-j*.51,3.29,2.56,.27,.23)
 }
 function interceptorCover(mount,door){
  plate(door,iron,0,-12.25,-.29,28.52,23.87,.78,.89,.12)
  plate(door,panels,0,-12.25,.22,27.9,23.41,.27,.78)
  plate(door,dark,0,-12.25,.51,14.72,14.27,.37,.6)
  flat(door,stencils[1],0,-12.25,.845,13.49,13.13)
  for(let j=-3;j<=3;j++){
   box(door,gunmetal,j*3.89,-12.25,-.84,.53,22.9,.36)
   cyl(mount,j%2?iron:steel,j*3.9,12.27,.58,.61,3.77,16).rotation.z=pi/2
  }
  for(const s of sides){
   box(mount,steel,s*14.75,0,.1,1,25,.38)
   box(mount,steel,0,s*12.62,.1,29,.91,.38)
   flat(mount,hazard,0,s*12.64,.31,27,.54)
   for(let j=-4;j<=4;j++)rod(mount,steel,14.7*s,j*2.45,.32,.18,.12,1,6)
   plate(door,steel,s*10.64,-12.25,.56,5.21,15.6,.19,.34)
   for(let j=-3;j<=3;j++)box(door,iron,s*10.64,-12.25+j*.81,.71,3.68,.42,.11)
   for(const k of sides)box(door,red,s*10.64,-12.25+k*6,.71,4.18,.23,.09)
  }
 }
 function grille(door,s){
  plate(door,iron,0,0,-.14,19.66,14.77,.78,1.04,.11)
  plate(door,dark,0,0,.31,18.98,13.99,.26,.83)
  // Outer grille slats run across the door, the two banks above and
  // below the actuator recess run along it.
  for(const k of sides)for(let j=0;j<12;j++){
   box(door,silver,(j*1.16-8.97)*s,5.22*k,.71,.53,3.08,.57,0,-.22)
  }
  for(let j=-3;j<=3;j++)box(door,steel,7.67*s,j*1.27,.76,3.37,.62,.74,.24)
  plate(door,steel,-1.77*s,0,.77,14.23,7.89,.84,.54)
  box(door,dark,-1.77*s,0,1.26,12.16,6.43,.18)
  box(door,iron,-1.77*s,0,1.37,12.16,.44,.24)
  for(const k of sides){
   box(door,panels,2.6*s,k*1.63,1.46,3.42,2.37,.47)
   box(door,steel,-8.72*s,k*3.95,1,2.07,1.14,.93)
   for(const h of sides){
    const axle=group(door,-3.35*s,k*1.65+.48*h,1.54,s*pi/2)
    rod(axle,silver,0,0,0,.22,8.35)
    rod(axle,iron,0,0,2.93,.46,2.92)
   }
  }
 }
 // The covers are independent of the lifts. The exposed fittings on an
 // open lid follow its hinge or slide, while the hinge shoes stay put.
 function restoreCover(site){
  const {face,type,shutters}=site
  const detail=site.detail=group(face)
  detail.visible=false
  if(type===3)return
  const post=group(detail)
  for(const leaf of shutters){
   const {door,s,skin}=leaf
   skin.name='Sealed hatch'
   const front=leaf.front=group(door)
   front.visible=false
   if(type===0){
    // The original pin centre was at (0,-.22,3.13) in shield space.
    post.position.set(0,.32,-3.4)
    const shield=group(front,0,.22,-3.13)
    pulseCover(post,shield)
    box(front,black,0,-12.25,-4.21,29,24.5,.22)
   }else if(type===2){
    const shield=group(front,0,0,-.67)
    post.position.z=-.15
    interceptorCover(post,shield)
    // Close the narrow perimeter seam inside the plate, clear of the ribs.
    box(front,iron,0,-12.25,-1.13,29,24.5,.1)
   }else{
    grille(group(front,0,0,-1.81),s)
    box(front,black,0,0,-2.52,20,15.1,.21)
    flat(post,hazard,0,s*8,.09,40,.65)
   }
   batch(front)
  }
  batch(detail)
 }
 const seat=4.55
 function liftPlate(pivot,struts){
  const lift=group(pivot,0,0,-seat)
  plate(lift,dark,0,0,-2.83,39.19,14.23,5.92,.83,.15)
  plate(lift,gunmetal,0,0,.25,38.98,14.09,.36,.69)
  plate(lift,iron,0,0,.47,25.73,12.59,.38,.39)
  for(const s of sides){
   const x=s*16.46
   plate(lift,dark,x,0,.58,5.79,12.62,.33,.47)
   for(const k of sides)for(let j=-3;j<=3;j++)
    box(lift,steel,x+.68*j,k*4.36,.93,.25,2.89,.37)
   box(lift,iron,s*17.42,0,1,3.97,4.96,1.22)
   for(let j=-2;j<=2;j++)box(lift,silver,18.12*s,j*.91,1.7,2.15,.24,.24)
   box(lift,dark,6*s,-5.39,1.07,8.95,1.48,1)
   for(let j=-3;j<=3;j++)box(lift,iron,6*s+j*1.05,-5.39,1.61,.46,1.26,.52)
   // Outboard pistons are fixed to the carriage. The short links
   // between their heads and the jacket follow elevation and recoil.
   const pin=group(lift,s*15.79,0,seat)
   rod(pin,gunmetal,0,0,3.04,1.67,12.84)
   plate(pin,iron,0,0,8.36,4.65,5.74,2.48,1.04,.19)
   rod(pin,steel,0,0,10.21,1.68,1.53,.94)
   ring(pin,iron,0,0,10.95,1.44,.16,32)
   rod(pin,dark,0,0,11.01,1.15,.18)
   rod(pin,iron,0,0,11.13,.87,.19,.88)
   for(const k of sides){
    beam(pin,gunmetal,[s*.45,k*4.81,-3.71],[0,k*2.14,8.45],1.38,1.25)
    beam(pin,iron,[-s*3.58,k*4.43,-3.7],[0,k*2.75,8.45],.83,.88)
    const a=V(s*15.79,k*1.98,8.42),b=V(s*9.41,k*1.62,9.88)
    rod(pin,gunmetal,-s*1.21,k*1.74,9.38,.51,1.12)
    rod(pin,steel,-s*1.21,k*1.74,9.97,.23,.18,1,6)
    struts.push({a,b,link:box(pivot,iron,0,0,0,1.17,1.31,1)})
   }
  }
  // The rectangular heel fills the socket behind the elevating body.
  plate(lift,gunmetal,0,0,2.6,25,10.28,3.52,.75)
  batch(lift)
 }
 // The rim, cooling jacket and lining all share one open bore.
 function oval(p,m,z,d,r,hole,b=.08){
  const shape=new T.Shape(),inner=new T.Path()
  function trace(q,r){
   q.absarc(3.82,0,r,-pi/2,pi/2)
   q.absarc(-3.82,0,r,pi/2,1.5*pi)
   q.closePath()
  }
  trace(shape,r);trace(inner,hole)
  shape.holes.push(inner)
  const g=new T.ExtrudeGeometry(shape,{depth:d,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:20})
  const uv=g.attributes.uv
  const pos=g.attributes.position
  for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)+10)*.05,pos.getZ(i)/16)
  mesh(p,g,m,0,0,z)
 }
 const charge=mat(0x090b11,{emissive:0x68e279,emissiveIntensity:0,roughness:1,metalness:.95,
  emissiveMap:canvas(512,512,c=>{
   const g=c.createLinearGradient(0,0,512,0)
   const values=[.14,.48,.92,.34,.29,.36,.26,.38,.32,.89,.26]
   values.forEach((v,i)=>{
    g.addColorStop(i/10,'hsl(0 0% '+v*100+'%)')
   })
   c.fillStyle=g;c.fillRect(0,0,512,512)
   const falloff=c.createLinearGradient(0,0,0,512)
   falloff.addColorStop(0,'#000b');falloff.addColorStop(.69,'#0000');falloff.addColorStop(1,'#0008')
   c.fillStyle=falloff;c.fillRect(0,0,512,512)
  })})
 function broadBore(p){
  const jacket=group(p);jacket.scale.y=.79
  plate(jacket,gunmetal,0,0,1.65,20.9,11.72,3.11,1.91,.15)
  plate(jacket,black,0,0,3.14,16.56,9.46,.36,4.67,.06)
  oval(jacket,gunmetal,3.3,14.49,4.67,4.01,.064)
  oval(jacket,charge,3.34,14.46,3.96,3.85,.018)
  oval(jacket,gunmetal,14.46,3.41,5.04,4.76,.08)
  oval(jacket,gunmetal,17.93,.31,4.92,4.28,.048)
  oval(jacket,iron,17.93,.32,4.25,3.86,.035)
  // Two longitudinal lobes with three shallow straps and a centre
  // seam. The cheek arms carry the load back to the flat lift plate.
  for(const s of sides){
   for(const k of sides){
    for(let j=0;j<3;j++)
     plate(jacket,dark,s*3.47,k*4.78,5.1+3.07*j,6.44,1.1,1.28,.51,.09)
    for(let j=0;j<6;j++)box(jacket,steel,s*(.64+.57*j),5.99*k,2.28,.21,.48,1.57)
   }
   rod(p,gunmetal,s*9.85,0,7.91,1.18,12.93)
   box(p,iron,s*9.41,0,9.88,2.56,4.38,4.2)
   rod(p,copper,s*9.85,0,11.93,1.13,5.57)
   rod(p,iron,s*9.85,0,14.79,1.09,.43,.85)
   rod(p,dark,s*9.85,0,15.06,.76,.24)
   hose(p,iron,.54,[s*8.29,.3,16.51],[s*8.92,.16,15.32],[s*10,.02,12.92])
   hose(p,dark,.38,[s*9.29,1.1,9.52],[s*11.86,1.52,8.48],[s*12.76,.97,6.24],[s*12.76,.81,-2])
  }
 }
 function cannon(p,heavy,tips){
  // Independent jackets, retaining bands, recessed throats and heat shields.
  for(const s of sides)for(const k of sides){
   const x=s*(heavy?5.71:4.85),y=k*(heavy?3.11:3.67)
   const l=heavy?17.36:24.5,r=heavy?2.16:.96
   const tube=group(p,x,y)
   plate(tube,steel,0,0,1.47,heavy?7.21:6.01,5.31,6.73,.94,.18)
   plate(tube,dark,0,0,4.86,heavy?6.78:5.21,4.88,.67,.86,.11)
   rod(tube,iron,0,0,5.2,2.36,1.26,.87)
   if(!heavy){
    rod(tube,silver,0,0,6.69,1.52,2.84,.74)
    rod(tube,iron,0,0,14.76,.79,16.5)
    for(let i=0;i<10;i++){
     const a=i*pi/5
     rod(tube,i%3?steel:dark,.83*Math.cos(a),.83*Math.sin(a),14.79,.083,16.2,1,8)
    }
    for(const h of sides)rod(tube,chrome,1.86*h,0,3.51,.18,5.47)
    for(let j=0;j<3;j++)ring(tube,chrome,0,0,5.96+j*.63,1.46-j*.09,.104,24)
   }else{
    rod(tube,iron,0,0,8.52,r,8.67)
    for(let j=0;j<6;j++)plate(tube,j%2?dark:steel,0,0,-2-j*.94,6.99,4.83,.74,.38)
    rod(tube,steel,0,0,12.42,r,2.51)
    for(let j=0;j<3;j++)ring(tube,dark,0,0,11.6+j*.41,r,.177,32)
    for(let j=0;j<3;j++)ring(tube,steel,0,0,5.45+.47*j,r,.14,32)
    for(const h of sides){
     rod(tube,chrome,h*2.53,0,4.23,.25,8.54)
     plate(tube,iron,h*2.91,0,2.05,.64,2.17,9.5,.23)
     for(let j=0;j<6;j++)box(tube,dark,h*3.25,0,4.57-j*.73,.21,1.44,.3)
    }
   }
   rod(tube,heavy?dark:iron,0,0,l-r*1.39,r*1.15,r*1.84,.96)
   rod(tube,red,0,0,l-r*1.46,r*1.154,r*.27,.998)
   if(heavy){
    // A short rifled return behind the rim leaves a real dark recess.
    mesh(tube,new T.CylinderGeometry(r*.99,r*1.08,1.23,40,1,true),dark,0,0,l-.615).rotation.x=pi/2
    mesh(tube,new T.CylinderGeometry(r*.855,r*.855,1.06,40,1,true),bore,0,0,l-.53).rotation.x=pi/2
    mesh(tube,new T.RingGeometry(r*.855,r*.99,40),iron,0,0,l)
    rod(tube,black,0,0,l-.966,r*.86,.09)
   }else{
    rod(tube,dark,0,0,l-.44,r*1.081,.9,.916)
    rod(tube,black,0,0,l+.021,r*.86,.09)
   }
   ring(tube,iron,0,0,l+.094,r*.87,.127,32)
   ring(tube,iron,0,0,l+.047,r*.99,.071,32)
   if(!heavy)bolts(tube,0,0,l+.09,1.06,10,.1,steel)
   tips.push(V(x,y,l+.3))
  }
  if(heavy){
   plate(p,iron,0,0,3,4.32,5.54,9.73,1.19,.22)
   plate(p,steel,0,2.46,6.6,4.45,.35,7.77,.14,.06).rotation.x=.44
   plate(p,iron,0,0,9.28,4.35,1.98,1.8,.37)
   for(let j=-2;j<=2;j++)box(p,dark,j*.71,.02,10.21,.45,1.32,.29)
   for(const s of sides){
    const x=s*8.29
    for(const k of sides){
     plate(p,iron,x,k*3,-3.65,1.21,3.87,6.82,.29)
     rod(p,silver,x+s*.71,k*3.63,1.82,.18,8.17)
     rod(p,iron,x+s*.67,k*3.63,5.27,.26,2.76)
    }
   }
   for(let i=-2;i<=2;i++)box(p,dark,i*.7,0,8.13,.31,2.62,.33)
   for(const s of sides)for(let i=0;i<7;i++)box(p,steel,0,s*2.88,1.7+i*.74,3.33,.35,.41)
  }else{
   for(const s of sides){
    const x=s*8.01
    coupling(p,x,0,4.73,3.71)
    for(let i=0;i<24;i++){
     const a=i*pi/12
     box(p,i%2?steel:silver,x+3.46*Math.cos(a),3.46*Math.sin(a),4,.97,.54,2.92,0,0,a)
    }
    hose(p,black,.31,[x,0,5.88],[x,0,7.81],[x,-2.16,8.52],[x,-4.93,5.12],[x,-4.46,-1.7])
    hose(p,chrome,.113,[x+.35,0,5.88],[x+.35,0,7.81],[x+.35,-2.16,8.52],[x+.35,-4.93,5.12],[x+.35,-4.46,-1.7])
   }
  }
 }
 function cradle(p,deck){
  const ram=group(p);if(deck)ram.rotation.x=-pi/2
  if(deck){
   // Open A-frames, a low turntable and exposed elevation hydraulics.
   rod(ram,iron,0,0,-14.2,10.78,1.92,1,12)
   rod(ram,dark,0,0,-8.15,3.11,10,1,16)
   for(let j=0;j<5;j++)ring(ram,iron,0,0,-10.3+j*.79,3.09,.18,24)
   for(const s of sides)for(const k of sides){
    const x=s*4.93,y=k*4.84
    rod(ram,steel,x,y,-10.45,.71,4.74)
    rod(ram,chrome,x,y,-6.97,.36,3.82)
    rod(ram,iron,x,y,-8.25,.86,.52)
   }
   for(let j=-4;j<=4;j++)box(ram,gunmetal,j*1.64,0,-12.8,.64,14,.94)
   for(const s of sides){
    const x=s*9.25
    for(const k of sides){
     beam(ram,gunmetal,[x,k*8.8,-12.15],[x,k*1.12,-.45],1.17,1.32)
     beam(ram,steel,[x+s*.74,k*8.8,-12.15],[x+s*.74,k*1.12,-.45],.23,.68)
     beam(ram,iron,[x,k*8.8,-12.15],[x,0,-7.91],.77,.75)
     rod(ram,dark,x,k*8.8,-12.88,1.32,3.1)
     beam(ram,dark,[x,k*9,-12.5],[x,-k*9,-12.5],1.35,1.06)
    }
    rod(ram,steel,x,0,-9,.93,6.62);rod(ram,chrome,x,0,-4,.55,5.12)
    for(const k of sides){
     beam(ram,chrome,[x+s*1.11,0,-1.15],[x+s*.94,k*6.47,-11.37],.37,.42)
     const journal=group(ram,x,k*7.69,-11.44,s*pi/2)
     rod(journal,iron,0,0,0,1.06,3.2)
     ring(journal,steel,0,0,1.71,.79,.13,16)
     rod(journal,black,0,0,1.71,.6,.08)
    }
    hose(ram,black,.31,[x,0,1],[x+s*1.73,-1.65,-4],[x+s*1.23,-4,-8],[x,-4,-13])
    const axle=group(ram,x,0,0,s*pi/2)
    rod(axle,dark,0,0,0,2.46,2.74)
    coupling(axle,0,0,1.38,1.83)
    bolts(axle,0,0,1.42,2.08,12,.17)
   }
   batch(ram);return
  }
  rod(ram,dark,0,0,-15,7.46,27)
  for(let j=0;j<12;j++){
   const a=j*pi/6
   rod(ram,j%3?steel:dark,7.62*Math.sin(a),7.62*Math.cos(a),-14.11,.44,21.22)
  }
  for(let j=0;j<6;j++)ring(ram,j%2?steel:iron,0,0,-6-j*4.36,8.12,.62,40)
  for(let i=0;i<36;i++){
   const a=i*pi/18
   // The hinge shoes reach down to y=8.91. Terminate the radial fins
   // below the shoes and above the sill, including their half-width.
   // Keep the inboard end of each fin seated on the same hub.
   const dy=Math.sin(a),dx=Math.cos(a)
   const limit=(dy>0?8.62:11.12)-.585*Math.abs(dx)
   const length=Math.min(6.37,limit/Math.max(.01,Math.abs(dy))-6.205)
   const r=6.205+length*.5
   box(ram,i%3?steel:iron,r*dx,r*dy,-5.27,length,1.17,2.46,0,.11,a)
  }
  for(const s of sides){
   const x=s*11.18
   plate(ram,iron,x,0,-3.32,1.97,8.66,11.54,.82,.28)
   for(const k of sides){
    const strut=group(ram,x,2.96*k,-6.5)
    strut.rotation.x=k*.053
    rod(strut,iron,0,0,-2,.73,12.38)
    rod(strut,chrome,0,0,-10,.48,8.97)
    for(let i=0;i<4;i++)ring(strut,i===1?red:silver,0,0,-7+i*.62,.76,.099,24)
    hose(ram,k===1?dark:copper,.22,[x,k*3.2,1.1],[x+s*1.51,k*3.92,-.7],[x+s*1.62,k*4.48,-5.88],[x*.78,k*5.37,-10.32],[x*.54,k*3.15,-13.07])
   }
   const axle=group(ram,x,0,0,s*pi/2)
   rod(axle,dark,0,0,0,4.12,2.73)
   rod(axle,steel,0,0,1.44,3.89,.7,.84)
   coupling(axle,0,0,1.72,2.4)
   bolts(axle,0,0,1.85,2.96,16,.21)
  }
  batch(ram)
 }
 // The sight line comes down onto the two roofs. +Y is deck up, and
 // each head's +Z is its own bore axis, also used for the pulse traces.
 const gunmetal=metal(0x393238),nickel=metal(0xa9a2a8)
 const roof=mat(0x434149,{map:wear,emissive:0x19141d,metalness:.26})
 const wall=mat(0x827a81,{map:wear,emissive:0x2a232c,metalness:.24})
 const socketGrey=mat(0x77777d,{map:panels.map,emissive:0x413d48,emissiveMap:panels.map,bumpMap:wear,bumpScale:.07})
 const inside=new T.CylinderGeometry(.862,.862,8.12,32,1,true)
 const bore=mat(0x030207,{side:T.BackSide,roughness:.96})
 const lip=new T.RingGeometry(.856,1.14,40)
 function twinAssembly(port){
  const twins=group(scene),heads=[]
  const pitch=13,face=9.35
  // A recessed elevator seals the opening from below. Its turntable only
  // unlocks once the two swivel bearings are clear of the deck.
  const elevator=group(port),table=group(elevator)
  table.rotation.x=-pi/2
  plate(table,gunmetal,0,0,-2,52.83,39.76,4,1.31,.12)
  plate(table,socketGrey,0,0,.05,52.42,39.38,.41,1.19,.12)
  rod(table,black,0,0,.38,18.9,.67,1,64)
  rod(table,iron,0,0,.76,18.1,.49,1,64)
  ring(table,steel,0,0,.96,17.77,.28,80)
  for(let j=0;j<60;j++){
   const a=j*pi/30
   box(table,j%3?gunmetal:steel,16.95*Math.cos(a),16.95*Math.sin(a),1.06,.96,.72,.26,0,0,a)
  }
  for(const s of sides){
   for(let j=-6;j<=6;j++){
    box(table,gunmetal,s*22,j*2.61,.37,6.67,2.23,.31)
    box(table,steel,s*22,j*2.61,.59,5.42,.72,.22)
    for(const k of sides)rod(table,nickel,s*22+k*2.81,j*2.61,.61,.21,.28,1,6)
   }
   for(const k of sides)rod(table,dark,s*17,k*12,-10,2.76,15)
  }
  batch(elevator)
  const race=group(twins,0,-11,-6.34)
  race.rotation.x=-pi/2
  rod(race,gunmetal,0,0,0,15.87,1,1,64)
  plate(race,iron,0,0,.72,44,18.51,1.02,6.77,.17)
  for(const s of sides){
   const yaw=s<0?-.3205:.223
   const base=group(twins,s*pitch,0,0)
   const plinth=group(base,0,-9.6,-6.34)
   plinth.rotation.x=-pi/2
   plate(plinth,socketGrey,0,0,0,18.25,22.2,1.45,.41)
   rod(plinth,black,0,0,1.87,8.04,2.29,1,32)
   ring(plinth,steel,0,0,2.24,8.03,.24,32)
   for(let j=-4;j<=4;j++){
    box(plinth,iron,j*1.9,-9.61,1.1,1.27,2.65,1.06)
    box(plinth,dark,j*1.9,-9.9,1.66,.56,1.16,.14)
   }
   const pivot=group(),muzzles=[]
   pivot.position.copy(V(0,0,-6.34).applyQuaternion(base.quaternion).add(base.position))
   const o=group(pivot,0,0,6.34)
   heads.push({pivot,yaw,muzzles})
   // A deep, nearly cubical casing with one comb along its forward edge.
   plate(o,roof,0,0,-6.36,13.48,13.32,12.46,.29,.13)
   plate(o,steel,0,0,-.44,13.61,13.47,.73,.22,.12)
   plate(o,wall,0,0,.025,12.92,11.67,.3,.18,.04)
   for(const h of sides){
    box(o,dark,h*6.27,0,.33,.57,9.69,.49)
    for(let i=-3;i<=3;i++)box(o,steel,h*6.27,i*1.42,.46,.61,.52,.26)
    for(let j=-3;j<=3;j++)box(o,gunmetal,h*6.8,-2.3,j*1.32-6.57,.44,6.53,.57)
   }
   for(let j=-4;j<=4;j++){
    box(o,j%3?steel:nickel,j*1.43,5.88,.32,.74,1.45,1.17)
    box(o,silver,j*1.43,6.95,-.87,.96,.79,1.85)
   }
   plate(o,iron,0,6.87,-7.16,4.66,5.62,.4,.23).rotation.x=-pi/2
   box(o,dark,0,7.15,-7.16,3.74,.26,4.86)
   for(const h of sides){
    box(o,steel,h*.95,7.42,-6.81,.69,.37,3.23)
    box(o,nickel,h*.95,7.72,-7.79,.91,.25,.56)
    plate(o,steel,h*4.86,6.7,-7.03,3.47,.42,8.11,.14)
    box(o,dark,h*4.58,6.97,-7.05,3.03,.39,7.9)
    for(let j=0;j<6;j++)box(o,iron,h*4.6,7.23,-9.92+j*1.15,2.49,.24,.58)
    for(let j=0;j<2;j++){
     const x=h*(1.16+j*5.59)
     box(o,iron,x,3.31,-7,.74,6.6,8.76)
     box(o,steel,x,6.92,-5.42,.8,.35,3.66)
    }
    for(const k of sides){
     const x=h*2.68,y=k*2.47-.35
     rod(o,dark,x,y,.39,2.22,.53)
     rod(o,steel,x,y,1.02,1.98,.86,.86)
     rod(o,black,x,y,1.65,1.51,.64)
     mesh(o,inside,bore,x,y,face-4.08).rotation.x=pi/2
     for(let j=0;j<12;j++){
      const a=j*pi/6
      rod(o,j%2?gunmetal:nickel,x+1.03*Math.cos(a),y+1.03*Math.sin(a),5.38,.157,7.94,1,8)
     }
     for(const z of [1.47,2.04,2.37,7.76,8.36,9.17])ring(o,z===2.04?dark:steel,x,y,z,1.19,.154,28)
     mesh(o,lip,nickel,x,y,face)
     for(let j=0;j<8;j++){
      const a=j*pi/4
      box(o,nickel,x+1.34*Math.cos(a),y+1.34*Math.sin(a),8.47,.62,.23,1.79,0,0,a)
     }
     muzzles.push(V(x,y,face+.05).add(o.position))
    }
   }
  }
  batch(twins)
  for(const {pivot} of heads){batch(pivot);twins.add(pivot)}
  return {elevator,pivot:twins,heads}
 }
 // Each shaft owns its moving parts. Profiles, materials and the
 // procedural textures stay shared across all copies of a weapon.
 function mechanism(site){
  restoreCover(site)
  const {port,shutters,type}=site
  const well=group(site.face)
  lineWell(well,site.spec)
  const leaves=shutters.map(({door,s})=>{
   const underside=group(door,0,0,[-4.15,-2.49,-1.88,0][type])
   if(type!==2)underLeaf(underside,site.spec,s)
   return underside
  })
  const base={site,port,shutters,well,leaves}
  if(type===3)return {...base,...twinAssembly(port)}
  const pivot=group(port),barrels=group(pivot),tips=[],struts=[]
  if(type===1){
   liftPlate(pivot,struts)
   broadBore(barrels);tips.push(V(0,0,18.47))
  }else{
   cradle(pivot,type===2)
   plate(barrels,iron,0,0,-.35,19.28,12.47,4.19,2.32,.41)
   cannon(barrels,type===2,tips)
  }
  batch(barrels)
  return {...base,pivot,barrels,tips,struts}
 }
 const mechanisms=sites.map(site=>{
  site.rig=mechanism(site)
  return site.rig
 })
 // The replay operates the original four positions only.
 const banks=mechanisms.slice(0,3),array=mechanisms[3]
 const {pivot:twins,heads}=array
 function shutters(rig,open){
  const {site,well,pivot,leaves}=rig
  const moving=open>0
  well.visible=pivot.visible=moving
  if(rig.elevator)rig.elevator.visible=moving
  const {width,hinge}=site.spec
  for(const [j,{door,s}] of rig.shutters.entries()){
   leaves[j].visible=moving
   if(s){
    // Unlock inward, then travel into pockets under the adjacent plating.
    door.position.z=-1.16*ease(open,0,.18)
    door.position.x=s*(width/4+(width/2+.67)*ease(open,.18,1))
   }else door.rotation.x=-hinge*open
  }
 }
 const liftAxis=V(0,1,0)
 const swivel=new T.Quaternion()
 function raiseTwins(rig,lift,train,bearing){
  const {site,port,elevator,pivot:twins,heads}=rig
  elevator.position.y=-24.55+24.31*lift
  twins.quaternion.copy(port.quaternion).multiply(swivel.setFromAxisAngle(liftAxis,site.bearing*bearing))
  twins.position.set(0,12.4+elevator.position.y,6.34).applyQuaternion(twins.quaternion).add(port.position)
  for(const {pivot,yaw} of heads)pivot.rotation.set(0,yaw*train,0,'YXZ')
 }
 function aimBank(rig,lift,train,enemy=null,t=0){
  const {port,pivot,barrels,struts,site:{type:i}}=rig
  if(i===2)pivot.position.y=-20.5+34.1*lift
  else if(i===1)pivot.position.z=-25+(25+seat)*lift
  else pivot.position.z=-33+41.8*lift
  const lock=enemy?(t===null?1:ease(t,167.2,169.73)):0
  const aim=lock?port.worldToLocal(enemy.clone()).sub(pivot.position).normalize():null
  const sweep=i===1?ease(t,161.9,166.9):0
  const yaw=(i===2?-pi/2:0)*(1-train)+train*T.MathUtils.lerp(
   [enemy ? .07:.42,.143-.32*sweep,-1.78][i],aim?Math.atan2(aim.x,aim.z):0,lock)
  const pitch=T.MathUtils.lerp([.032,.094-.155*sweep,enemy ? .012:-.16][i],aim?-Math.asin(aim.y):0,lock)
  if(i===2)pivot.rotation.y=yaw
  barrels.rotation.set((i===2?-pi*.5:0)*(1-train)+train*pitch,i===2?0:yaw,0,'YXZ')
  let recoil=0
  if(enemy&&t!==null)for(const [idx,start,count,interval] of volleys){
   if(idx!==i||t<start||t>start+count*interval+.46)continue
   const a=t-start-Math.min(count-1,Math.floor((t-start)/interval))*interval
   recoil+=ease(a,0,.043)*(1-ease(a,.043,Math.min(.41,interval)))
  }
  barrels.position.set(0,0,-recoil*[1.19,.32,1.62][i]).applyQuaternion(barrels.quaternion)
  if(i===1)for(const {a,b,link} of struts){
   const end=b.clone().applyQuaternion(barrels.quaternion).add(barrels.position)
   link.position.copy(a).lerp(end,.5)
   link.scale.z=a.distanceTo(end)
   link.quaternion.setFromUnitVectors(V(0,0,1),end.sub(a).normalize())
  }
 }
 function actuate(rig,open,lift,train,enemy,t){
  shutters(rig,open)
  if(rig.site.type===3)raiseTwins(rig,lift,train,enemy?ease(t,135.28,136.52):train)
  else aimBank(rig,lift,train,enemy,t)
 }
 // Reversible clock for both movie seeking and inspection. The lift starts
 // after unlocking, and traverse waits for the moving parts to clear the lip.
 const timings=[
  [127.67,128.96,129.51,130.09],
  [130.014,130.59,131.34,132.01],
  [132.201,132.88,133.2,133.64],
  [133.3,134.18,135.28,136.52]
 ]
 function move(t,enemy){
  turn.rotation.z=rotor.rotation.z
  const frame=t*24000/1001
  charge.emissiveIntensity=1.03*ease(frame,3148,3164)*(1-ease(frame,3167,3188))
  for(const [i,[start,clear,raised,end]] of timings.entries()){
   const rig=mechanisms[i]
   const train=i===3?ease(frame,5091,5132):ease(t,raised,end)
   actuate(rig,ease(t,start,clear),ease(t,clear,raised),train,enemy,t)
  }
 }
 // Record the world pose at the instant each twin-array round leaves.
 // Seeking backwards or opening a different hatch never bends an old shot.
 const pulses=Array.from({length:9},(_,i)=>{
  const start=(5088+6*i-i%2)*1001/24000-.004
  raiseTwins(array,1,ease(start*24000/1001,5091,5132),1)
  const rays=[]
  for(const [bank,{pivot,muzzles}] of heads.entries()){
   const column=(i+1-bank)%2
   const axis=pivot.getWorldDirection(V())
   for(const k of [0,1])rays.push({p:pivot.localToWorld(muzzles[2*column+k].clone()),axis})
  }
  return {start,rays}
 })
 const volleys=[
  [2,199.53,3,.334],[1,234.96,3,.667],[2,236.44,2,.607],[0,237.53,10,.1668],
  [0,240.3,6,.166],[1,241.67,2,.666],[2,243,5,.3],[0,246,5,.166],
  [1,249.2,1,1],[2,252,4,.332]
 ]
 function fire(t,enemy,fx,eye){
  // Fixed lights in the service recess. No light rides the film camera.
  const close=t>211&&t<216&&twins.position.distanceTo(eye)<160
  if(close){
   fx.light(twins.localToWorld(V(-29,13,-33)),0xff2918,70,.18)
   fx.light(twins.localToWorld(V(28,31,6)),0xe6edf7,97,.21)
  }
  else for(const {port,barrels} of banks){
   const fade=1-ease(port.getWorldPosition(V()).distanceTo(eye),55,110)
   if(fade>0)fx.light(port.localToWorld(V(t>234?27:-19,26,37)),0xe2dcfc,102,.63*fade)
  }

  if(t>=ceaseFire)return
  // Inner columns fire together, followed by both outer columns. The
  // original alternates two- and three-frame flashes at the cut.
  if(t>212&&t<215.91){
   for(const {start,rays} of pulses){
    const f=t-start
    if(f<0||f>1.41)continue
    const flash=f<.112?.45+.55*Math.sin(pi*f/.123):0
    if(flash)fx.light(twins.localToWorld(V(0,5,14)),0xffa554,32,.53*flash)
    for(const {p,axis} of rays){
     const range=p.distanceTo(enemy)
     const run=404*f+(range-404*1.41)*(Math.max(0,f-.134)/1.276)**2
     const head=p.clone().addScaledVector(axis,run)
     const tail=p.clone().addScaledVector(axis,Math.max(0,run-15.89))
     const radius=Math.max(.71,head.distanceTo(eye)*.00067)
     fx.line(tail,head,radius,0xff5406,1.03)
     fx.line(tail,head,radius*.57,0xff9d14,1.25)
     if(flash){
      const lip=p.clone().addScaledVector(axis,.75)
      fx.glow(lip,14,0xff652c,1.53*flash)
      fx.glow(lip,5,0xffbc69,2.98*flash)
      fx.glow(lip,28,0xffb07c,.32*flash*flash)
     }
    }
   }
  }
  for(const [idx,start,count,interval] of volleys){
   if(t<start||t>start+interval*count+2.5)continue
   const {barrels,tips}=banks[idx]
   for(let i=0;i<count;i++){
    const age=t-start-i*interval
    if(age<0||age>2.5)continue
    const color=idx===1?0x47ff53:0x65baff
    const countShots=idx===2?4:1
    for(let j=0;j<countShots;j++){
     const tip=barrels.localToWorld(tips[(i+j)%tips.length].clone())
     const end=enemy.clone().add(V(62*Math.sin(start+i),19*Math.sin(i*7),32*Math.cos(i*5)))
     if(age<.148){
      const gain=(1-age/.148)**2
      fx.glow(tip,idx===1?87:44,color,7*gain)
      fx.glow(tip,29,0xe7ffff,7*gain)
      if(!j)fx.light(tip,color,66,gain*.87)
     }
     fx.bolt(tip,end,age,1.37,color,idx===1?3.46:2)
    }
   }
  }
 }
 // Flight commands survive camera changes. A replay borrows these sites
 // for its own clock without writing any of the pilot's commands or phases.
 let selection=null,last=0,azimuth=0,elevation=0
 let level=0
 function readiness(value){level=value}
 const commanded=site=>level===2||level===1&&site.type===2
 function deploy(){
  for(const rig of mechanisms)actuate(rig,0,0,0)
  charge.emissiveIntensity=0
 }
 function standby(){
  deploy()
  flight(0)
 }
 function reset(){
  level=0
  for(const site of sites){
   site.wanted=site.held=false
   site.progress=0
  }
  selection=null;last=0
  standby()
 }
 function inspect(index=last){
  last=(index+sites.length)%sites.length
  selection=sites[last]
  const k=selection.type
  azimuth=[-1.97,2.12,-2.11,2.42-selection.bearing][k]
  elevation=[.89,1.04,.73,.84][k]
 }
 function cycle(delta){inspect(last+delta)}
 function toggle(){if(!commanded(selection))selection.wanted=!selection.wanted}
 function orderAll(value){
  for(const site of sites)if(!commanded(site))site.wanted=value
 }
 function restAim(){
  for(const {rig,progress} of sites)if(progress===1)actuate(rig,1,1,1)
 }
 // The replay has its own pointing timeline. In flight only fully raised,
 // outward-facing batteries may acquire a target. Return a real muzzle.
 function trainOn(site,point,round,out){
  const {rig,progress,held}=site
  if(progress<1||held)return false
  const local=site.face.worldToLocal(out.copy(point))
  if(local.z<.26*local.length())return false
  if(site.type===3){
   const {pivot,muzzles}=rig.heads[round%2]
   const aim=pivot.parent.worldToLocal(out.copy(point)).sub(pivot.position)
   pivot.rotation.set(-Math.asin(aim.y/aim.length()),Math.atan2(aim.x,aim.z),0,'YXZ')
   pivot.localToWorld(out.copy(muzzles[Math.floor(round/2)%muzzles.length]))
  }else{
   aimBank(rig,1,1,point,null)
   rig.barrels.localToWorld(out.copy(rig.tips[round%rig.tips.length]))
  }
  return true
 }
 const viewUp=V(),focus=V(),orientation=new T.Matrix4()
 function survey(gap,dx,dy,eye,look){
  const {face,type,progress}=selection
  const lift=ease(progress,.39,.78)
  azimuth-=dx
  elevation=T.MathUtils.clamp(elevation+dy,.29,1.53)
  const reach=[78,66,79,99][type],high=ease(gap,.36,.58)
  // Follow the radial frame under the fixed bridge within its actual gap.
  const r=reach*Math.cos(elevation)*high+36*(1-high)
  eye.set(Math.sin(azimuth)*r*high,Math.cos(azimuth)*r*high-36*(1-high),
    T.MathUtils.lerp(11,reach*Math.sin(elevation),high))
  focus.set(0,[2,0,-3,0][type]*lift,[12,6,9,6][type]*lift)
  face.localToWorld(eye);face.localToWorld(focus)
  viewUp.set(0,1,0).transformDirection(face.matrixWorld)
  look.setFromRotationMatrix(orientation.lookAt(eye,focus,viewUp))
 }
 function caption(){
  const {progress,held}=selection
  const wanted=selection.wanted||commanded(selection)
  const stage=held&&wanted?'Spine clearance':progress===0?'Sealed':progress===1?'Deployed':wanted?'Opening':'Closing'
  return (last+1)+' / '+sites.length+'   ·   '+selection.spec.name+'   ·   '+selection.name+
   '   ·   '+stage+'\n← →  Mount     '+(commanded(selection)?'Alert control':'Space  '+(wanted?'Retract':'Deploy'))+'     Drag  Orbit     H  Hide     V  Resume'
 }
 function flight(dt,dx,dy,eye,look){
  turn.rotation.z=rotor.rotation.z
  if(!eye)selection=null
  else if(!selection)inspect()
  for(const site of sites){
   const wanted=site.wanted||commanded(site)
   if(!wanted&&!site.progress&&site!==selection)continue
   // Clear the fixed truss during every crossing, including off-camera.
   const {port,rolling,rig}=site
   const angle=rolling?Math.atan2(port.position.x,port.position.y)-turn.rotation.z:pi
   const gap=Math.acos(Math.cos(angle))
   site.held=rolling&&gap<.68
   const goal=wanted&&!site.held?1:0
   const step=T.MathUtils.clamp(goal-site.progress,-dt/2.45,dt/2.45)
   if(step||dt===0){
    const t=site.progress+=step
    actuate(rig,ease(t,0,.39),ease(t,.39,.78),ease(t,.78,1))
   }
   if(site===selection)survey(gap,dx,dy,eye,look)
  }
 }
 const centre=V()
 function detail(eye,fullDetail){
  for(const site of sites){
   if(site.type===3)continue
   const near=site.rig.pivot.visible||fullDetail||
    site.port.getWorldPosition(centre).distanceToSquared(eye)<1200**2
   // The reveal around a closed panel needs the same liner as an open one.
   site.detail.visible=site.rig.well.visible=near
   for(const {front,skin} of site.shutters){
    front.visible=near
    skin.visible=!near
   }
  }
  recess()
 }
 // Bare hull contacts remain with the station. Only the aperture rim,
 // moving cover and exposed mechanism add to its flight envelope.
 const local=V()
 function contact(p){
  const boxHit=(o,x,y,z,w,h,d)=>{
   o.worldToLocal(local.copy(p))
   return Math.abs(local.x-x)<w+5&&Math.abs(local.y-y)<h+5&&Math.abs(local.z-z)<d+5
  }
  for(const {site,pivot,barrels,heads} of mechanisms){
   if(!pivot.visible||Math.abs(p.z-site.port.position.z)>88)continue
   const {width,height,hinge}=site.spec
   if(hinge&&boxHit(site.shutters[0].door,0,-height/2,-1,width/2,height/2,1.4))return true
   if(boxHit(site.face,0,0,0,width/2,height/2,1))return true
   if(barrels){
    if(boxHit(barrels,0,0,8,11,7,site.type===0?17:12)||
       boxHit(site.face,0,0,4,11,10,6))return true
   }else for(const head of heads)if(boxHit(head.pivot,0,0,3,8,8,13))return true
  }
  return false
 }
 standby()
 return {move,fire,banks,twins,heads,sites,standby,deploy,reset,detail,contact,root:scene,turn,
  inspect,cycle,toggle,orderAll,trainOn,restAim,flight,caption,readiness}
}
