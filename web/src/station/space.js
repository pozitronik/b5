import {T,V,pi,tau,rnd,group,mesh,box,flat,ball,cyl,ring,beam,batch,mat,lit,skin,canvas,label} from '../render/model.js'
import {plating,machinery,bowPaint} from './plating.js'
import {printBow} from './prints.js'
import {outfit} from './hardware.js'
import {moorings} from './ports.js'
import {terminal} from './terminal.js'
import {systems} from './assemblies.js'
import {cobraBay} from './cobra.js'
import {heatFins,dockingGates,stern} from './refit.js'
import {decks,power,drumProfile,spine,rimBack,transferDepth,captureZ} from './profile.js'
import {powerPlant,bow,galleries,habitat,cargoDeck,bridge} from './structures.js'
import {backdrop} from '../world/orbit.js'
export const lengthMetres=5*1609.344
// Aft annulus at 9, forward lamp extremity at 982.46.
export const scale=lengthMetres/(982.46-9)
function gallery(blue){
 const map=canvas(512,1536,c=>{
 c.scale(2,2)
 c.fillStyle=blue?'#394578':'#626369';c.fillRect(0,0,256,768)
 c.fillStyle='#36383f';c.fillRect(17,37,222,694)
 c.fillStyle=blue?'#43528c':'#74767b';c.fillRect(22,43,212,676)
 c.fillStyle='#4a4c57';c.fillRect(32,217,192,324)
 for(let j=0;j<15;j++){
 c.fillStyle=blue?'#4b5581':'#666874'
 c.fillRect(38,221+j*21,177,13)
 }
 for(const y of [66,567]){
 c.fillStyle='#535460';c.fillRect(45,y,159,127)
 c.fillStyle='#757981';c.fillRect(50,y+4,150,118)
 for(let j=0;j<4;j++){
 c.fillStyle='#454753';c.fillRect(54+j*36,y+22,22,59)
 c.fillStyle='#aaa599';c.fillRect(54+j*36,y+98,22,9)
 }}
 for(let j=0;j<1200;j++){
 c.fillStyle=j%2?'#22232b17':'#ffffff11';c.fillRect((j*43)%256,(j*421)%768,3+j%10,2+j%15)
 }
 c.fillStyle=blue?'#38426b4c':'#5f63684c';c.fillRect(0,0,256,768)
 // Fasteners and recessed servicing sockets. The markings are drawn into
 // the filtered surface so they fade out smoothly at distance.
 const stroke=(x,y,w,h,v)=>{c.fillStyle=v;c.fillRect(x,y,w,h)}
 for(let x of [20,221]){
  stroke(x,48,13,674,'#212534')
  stroke(x+1,48,4,674,'#aaaeb5')
  for(let i=0;i<14;i++){
   stroke(x-3,60+i*48,19,12,'#969aa5')
   stroke(x+1,62+i*48,11,6,'#353943')
  }
 }
 for(let j=0;j<15;j++){
  const y=221+j*21
  const g=c.createLinearGradient(0,y-1,0,y+16)
  g.addColorStop(0,'#abadb5');g.addColorStop(.26,blue?'#505b8c':'#777884');g.addColorStop(1,'#272937')
  stroke(40,y,175,17,g);stroke(49,y+3,158,2,'#c5c5c4')
  for(let x of [57,192])stroke(x,y+3,6,9,'#252a38')
 }
 for(const y of [66,567]){
  for(let j=0;j<4;j++){
   const x=54+j*36
   stroke(x,y+22,20,57,'#232532')
   stroke(x+3,y+27,14,41,'#6b6d77');stroke(x+3,y+27,4,41,'#aaaab1')
   stroke(x+4,y+72,12,3,j===1?'#f3b576':'#b0c0d1')
  }
  stroke(47,y+8,154,7,'#444554')
  for(let j=0;j<12;j++)stroke(48+j*12,y+9,6,5,'#cdb077')
  stroke(48,y+90,151,22,'#343641')
  c.fillStyle='#d6d6d6';c.font='bold 13px monospace';c.fillText(blue?'B5   04   ◀   AUX':'B5   02   ▶   SYS',57,y+106)
 }
 for(let x of [41,200]){
  stroke(x,198,11,14,'#d0cbbf');stroke(x,549,11,14,'#d0cbbf')
 }
 })
 return new T.MeshStandardMaterial({map,metalness:.22,roughness:.71,color:0xd8d8d8})
}
const serviceBlue=gallery(true),serviceGrey=gallery(false)
const hullGrey=plating(false),hullBlue=plating(true)
const steel=skin(0xa3a6ac,true),blue=skin(0x475ac6,true),iron=skin(0x525561),rim=skin(0xddd9cf),dark=skin(0x35313a),rust=skin(0xb43928),black=0x0b1017,white=lit(0xfff9df),red=lit(0xff3b23),ice=lit(0x84daff)
export function station(scene){
 const finish=m=>new T.MeshStandardMaterial({map:hullGrey.map,normalMap:hullGrey.normalMap,aoMap:hullGrey.aoMap,roughnessMap:hullGrey.roughnessMap,normalScale:new T.Vector2(.42,.42),color:m,roughness:.9,metalness:.26})
 const plates=new Map([[steel,hullGrey],[blue,hullBlue],[dark,finish(0x333441)],[iron,finish(0x515360)],[rim,finish(0xdedcd3)]])
 const finishes={steel,rim,blue,iron,dark}
 function replate(){
  const coating=new Map()
  for(const m of [...plates.keys(),rust])coating.set(m,machinery(m===blue?hullBlue:hullGrey,m.color))
  for(const c of [0x969599,0x484d58,0xc9c6b8,0x1c202b,0x696973,0x808ab6,0x727eae,0x777982,0x575863]){
   const m=mat(c)
   coating.set(m,machinery(hullGrey,m.color.clone().multiplyScalar(1.64)))
  }
  base.traverse(o=>{
   if(o.isMesh&&o.geometry.type==='BoxGeometry'&&coating.has(o.material))o.material=coating.get(o.material)
  })
 }
 const base=group(scene),fixed=group(base),rotor=group(base)
 base.scale.setScalar(scale);base.position.z=-925*scale
 function drum(p,m,a,b,r,t=r){
 const geo=new T.CylinderGeometry(t,r,b-a,256,1,true)
 if(plates.has(m)){
   const uv=geo.attributes.uv,repeats=Math.max(1,Math.round(tau*(r+t)/2/52))
   const length=Math.hypot(b-a,r-t)
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*repeats,(a+uv.getY(i)*length)/26)
   m=plates.get(m)||m
 }
 const o=mesh(p,geo,m,0,0,(a+b)/2);o.rotation.x=pi/2;return o
 }
 function around(p,n,fn){for(let i=0;i<n;i++){let g=group(p);g.rotation.z=tau*i/n;fn(g,i)}}
 function band(p,m,z,r,width){
 drum(p,m,z-width/2,z+width/2,r)
 const lip=new T.RingGeometry(r-.48,r,192)
 for(const s of [-1,1])mesh(p,lip,m,0,0,z+s*width/2).rotation.y=s<0?pi:0
 }
 function shell(p,a,r,parts){
 for(let [b,t,m] of parts){drum(p,m,a,b,r,t);a=b;r=t}
 }
 function sections(p,points){
  const [a,r]=points[0]
  shell(p,a,r,points.slice(1).map(([z,r,id])=>[z,r,finishes[id]]))
 }
 sections(fixed,power)
 sections(rotor,drumProfile)
 habitat(fixed,rotor,around,finishes,plates,band)
 rotor.warPaint={value:0}
 printBow(rotor,fixed,bowPaint(hullGrey,rotor.warPaint))
 for(let [a,b] of decks){
 around(rotor,8,(g,i)=>{
 const length=b-a,mid=(a+b)/2
 box(g,i%2?0x252d59:0x414651,0,45.78,mid,9.27,.86,length)
 box(g,0x3e424b,0,46.24,mid,2.48,.11,length)
 for(let s of [-1,1]){
 box(g,0x555960,s*4.59,46.04,mid,.24,.32,length)
 box(g,0x4b4e56,s*1.71,46.22,mid,.47,.11,length)
 box(g,0x515359,s*1.19,46.39,mid,.15,.11,length)
 }
 const step=length/12
 for(let j=0;j<12;j++){
 const z=a+step*(j+.5)
 for(let s of [-1,1]){
 const side=group(g,s*3.18,46.22,z)
 flat(side,i%2?serviceBlue:serviceGrey,0,.018,0,2.36,step-.11,0,-pi/2)
 }
 flat(g,serviceGrey,0,46.32,z,2.14,step-.16,0,-pi/2)
 if(j%3===0){
 box(g,0x58585b,0,46.41,z,2.73,.16,1.56)
 box(g,0x5f5f61,0,46.52,z,2.51,.09,1.04)
 }
 }
 })
 for(let z=a+4;z<b;z+=9)band(rotor,iron,z,46.125,.39)
 }
 function rift(){return rnd()<.4?rim:dark}
 bow(rotor,around,finishes,band)
 galleries(rotor,around,finishes)
 // The fixed bearing ends at the sleeve. The face, open panels, C&C and
 // the receiving lane share the same spin as the sphere behind them.
 shell(rotor,909,18,[[912.2,20.63,iron],[913.44,20.63,steel],[913.63,20.36,dark],
  [rimBack,20.36,iron]])
 mesh(rotor,new T.RingGeometry(20.31,21.27,192),dark,0,0,921.46)
 mesh(rotor,new T.RingGeometry(5.8,17,192),iron,0,0,924)
 band(rotor,iron,912.28,20.78,.37)
 terminal(rotor,around,scale)
 // After capture the red-lit lane continues to a recessed transfer well.
 box(rotor,0x2e1419,0,0,882,10.5,5.4,.69)
 const dock=captureZ-transferDepth/scale
 for(const s of [-1,1]){
  box(rotor,iron,0,s*2.65,890,10.55,.31,16)
  // Leave the full width of the eight-pack load clear of the walls.
  // Recess the transfer pockets far enough to take the outboard rails.
  const left=dock-1.84,right=dock+1.84
  for(const [a,b] of [[882,left],[right,898]])box(rotor,dark,s*5.1,0,(a+b)/2,.26,5.32,b-a)
  box(rotor,black,s*7.71,0,dock,.2,1.58,3.68)
  for(const edge of [-1,1]){
   box(rotor,dark,s*5.1,edge*1.69,dock,.26,1.94,3.68)
   box(rotor,iron,s*6.3,edge*.78,dock,2.68,.12,3.68)
   box(rotor,dark,s*6.3,0,dock+edge*1.77,2.68,1.55,.14)
   box(rotor,steel,s*4.87,edge*.79,dock,.36,.23,3.85)
   for(let i=-3;i<=3;i++)box(rotor,lit(0xffb46b),s*4.675,edge*.8,dock+i*.5,.048,.055,.29)
  }
  for(let i=0;i<4;i++){
   const slot=dock+(-9.6+6.4*i)/scale
   box(rotor,iron,s*5.55,-.62,slot,4,.26,.58)
   for(const k of [-1,1])box(rotor,steel,s*5.54,-.497,slot+k*.22,4,.08,.09)
  }
  for(let j=0;j<6;j++){
   if(j<4)box(rotor,lit(0xcd2921),s*4.83,0,884+j*2.2,.13,4.5,.29)
   else for(const k of [-1,1])box(rotor,lit(0xcd2921),s*4.83,k*1.65,884+j*2.2,.13,1.2,.29)
   box(rotor,lit(0xab231d),0,s*2.4,884+j*2.2,9.7,.09,.29)
  }
  for(let j=0;j<3;j++){
   box(rotor,0x752123,s*2.74,0,883+j*.24,4-j*.9,4.34-j,.16)
   box(rotor,lit(0xc02c21),s*(4.6-j*.53),0,883.2+j*.24,.15,4.12-j,.08)
  }
 }
 rotor.mooring=moorings(fixed,{dark,iron,rim,steel,rust,hullGrey,white})
 for(let i=1;i<spine.length;i++){
 let [a,y]=spine[i-1],[b,h]=spine[i]
 beam(fixed,iron,[0,y,a],[0,h,b],21,9);beam(fixed,steel,[0,y+4,a],[0,h+4,b],18,2)
 for(let s of [-1,1])beam(fixed,dark,[s*10,y,a],[s*10,h,b],3,5)
 }
 for(let z=376;z<860;z+=4){
 let i=spine.findIndex(([b])=>b>=z),[a,y]=spine[i-1],[b,h]=spine[i]
 box(fixed,rift(),0,y+(h-y)*(z-a)/(b-a),z,23,7,1)
 }
 cargoDeck(fixed,finishes,machinery(hullGrey,rim.color,rotor.warPaint))
 bridge(fixed,finishes)
 powerPlant(fixed,around,finishes,band)
 // Keep the legacy stream at the same point for sky and deck generation.
 for(let i=0;i<2048;i++)rnd()
 heatFins(fixed,finishes)
 stern(fixed,finishes)
 // Preserve the random sequence used by the v3.2 deck generator.
 for(let i=0;i<380*6;i++)rnd()
 systems(fixed,rotor,spine,around,{steel,blue,rim,iron,dark,rust},scale)
 outfit(fixed,rotor,spine,around,{steel,blue,rim,iron,dark,rust})
 replate()
 batch(fixed);batch(rotor);batch(rotor.mooring)
 function prune(o){
  for(let i=o.children.length-1;i>=0;i--){
   const child=o.children[i]
   if(child.isGroup){
    prune(child)
    if(!child.children.length)o.remove(child)
   }
  }
 }
 prune(base)
 rotor.fixed=fixed
 rotor.gates=dockingGates(rotor,finishes)
 rotor.bay=cobraBay(rotor,scale)
 return rotor
}
export function sky(scene){
 let g=group(scene)
 // An independent sequence keeps the sky repeatable across launches
 // without consuming extra random values from the geometry generator.
 let skySeed=2262
 const random=()=>((skySeed=Math.imul(skySeed,1664525)+1013904223>>>0)/4294967296)
 const coords=[],colors=[]
 for(let i=0;i<22000;i++){
 const z=2*random()-1,angle=tau*random(),r=Math.sqrt(1-z*z)
 const v=V(r*Math.cos(angle),r*Math.sin(angle),z).multiplyScalar(85000)
 coords.push(...v.toArray())
 let b=.11+rnd()**7*1.45;colors.push(b*(.6+rnd()*.6),b,b*(.8+rnd()*.8))
 }
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 backdrop(g,geo)
 return g
}

const fuselage=skin(0xb2b2a2),canopy=mat(0x225063,{roughness:.19,metalness:.4})
// Preserve the original hangar display in the separate walking scene.
export function fighter(parent){
 const f=group(parent)
 cyl(f,iron,0,0,.32,1.68,3.4,8,pi/2,.78)
 cyl(f,fuselage,0,0,-1.54,1.29,.65,6,pi/2,1.25)
 let glass=cyl(f,canopy,0,0,-2,1,.77,6,pi/2,1.36);glass.scale.z=1.26
 for(let i=0;i<6;i++){
 let a=i*pi/3,b=a+pi/3
 let tip=t=>[Math.sin(t),Math.cos(t)*1.26,-2.42]
 beam(f,rim,tip(a),tip(b),.095)
 beam(f,rim,tip(a),[Math.sin(a)*1.23,Math.cos(a)*1.56,-1.66],.07)
 beam(f,iron,tip(a),[0,0,-2.45],.075)
 }
 for(let s of [-1,1])for(let k of [-1,1]){
 const x=s*7,y=k*2.95,a=s*k*.35
 let wing=group(f,s*4,k*1.89,0);wing.rotation.z=a
 box(wing,fuselage,0,0,0,6.42,.67,2.79)
 box(wing,dark,0,0,-1.41,6.22,.43,.1)
 for(let j=-6;j<=6;j++){
 box(wing,iron,j*.46,0,-1.48,.08,.5,.14)
 box(wing,iron,j*.46,0,1.4,.24,.58,.17)
 }
 box(wing,rust,s*2.25,0,0,.38,.69,2.82)
 box(wing,iron,0,k*.34,1,6.4,.12,.29)
 beam(f,iron,[s*.64,k*.14,0],[s*3,k*1.61,0],.32,.39)
 let pod=group(f,x,y,0)
 cyl(pod,fuselage,0,0,0,.95,3.42,24,pi/2)
 for(let j of [-1,1]){
 cyl(pod,iron,0,0,1.89*j,.94,.74,16,pi/2*j,.77)
 cyl(pod,black,0,0,2.28*j,.68,.1,24,pi/2)
 ring(pod,rim,0,0,2.31*j,.71,.055)
 ring(pod,j===1?ice:iron,0,0,2.35*j,.46,.048)
 for(let m=0;m<12;m++){
 let g=group(pod);g.rotation.z=tau*m/12
 box(g,dark,0,.88,1.96*j,.1,.085,.63,-j*.18)
 box(g,iron,0,.43,2.35*j,.058,.39,.04)
 }
 }
 for(let n=0;n<2;n++){
 let t=group(pod);t.rotation.z=n?-s*pi/2:k===1?0:pi
 cyl(t,iron,0,1,0,.56,.92,12,0,.58);cyl(t,black,0,1.49,0,.29,.09,16)
 }
 for(let j of [-1,1]){
 let fin=group(pod,j*.31,k*1,1.8)
 box(fin,iron,0,0,0,.12,1.56,2.33,k*-.58)
 box(fin,rim,0,k*.62,.48,.15,.09,1.72,k*-.58)
 }
 ball(pod,red,s*.92,0,.74,.08)
 }
 batch(f);return f
}
