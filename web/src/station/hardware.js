import {decks,banks} from './profile.js'
import {pi,group,box,cyl,beam,lit} from '../render/model.js'

// Exterior fittings in the same station units as the section profiles.
// +Z is forward and +Y points toward the fixed spine.
export function outfit(fixed,rotor,spine,around,{steel,blue,rim,iron,dark,rust}){
 const both=[-1,1],coal=0x1c202b,silver=0x969599,slate=0x484d58,ivory=0xc9c6b8
 const amber=lit(0xffbf74),frost=lit(0xc5e7ff)
 function bearing(g,x,y,z,r){
  cyl(g,coal,x,y,z,r,.53,12)
  cyl(g,silver,x,y+.32,z,r*.86,.23,12)
  cyl(g,slate,x,y+.49,z,r*.66,.17,12)
  cyl(g,coal,x,y+.61,z,r*.44,.13,12)
  box(g,silver,x,y+.76,z,r*.45,.18,r*.77)
 }
 // Small flush optics. The full defence mounts are recessed on the spine.
 function tracker(g,x,y,z){
  cyl(g,slate,x,y+.14,z,.77,.33,12)
  cyl(g,silver,x,y+.35,z,.62,.14,12)
  cyl(g,coal,x,y+.44,z,.49,.09,12)
  box(g,amber,x,y+.51,z,.25,.061,.14)
 }
 // Axial service channels and paired access galleries, fitted tangent to
 // the cylinder. Leave broad regions of relatively clean silver plating.
 for(const [a,b] of decks){
  const n=Math.floor((b-a)/9)
  around(rotor,8,(g,i)=>{
   for(let j=0;j<n;j++){
    const z=a+8.5+9*j
    if(j%3===0){
     for(const s of both){
      box(g,0x5b5e69,s*3.62,46.42,z,1.68,.51,2.64)
      box(g,coal,s*3.62,46.72,z,1.29,.2,1.94)
      box(g,silver,s*3.62,46.89,z,1.08,.21,1.32)
      box(g,j%2?frost:amber,s*3.62,46.98,z+.46,.74,.16,.16)
     }
    }
    if(j===1||j===n-2)bearing(g,0,46.54,z,1.21)
   }
   const bank=group(g);bank.rotation.z=pi/8
   for(let j=0;j<n-1;j++){
    const z=a+8.5+9*j
    if((i+j)%4!==1){
     const row=group(bank)
     row.rotation.z=((i+j)%2?.12:-.12)
     box(row,0x70717c,0,45.99,z,5.93,.29,1.21)
     box(row,0x424655,0,46.16,z,5.72,.15,.85)
     for(let k=-4;k<=4;k++){
      let light=(k+i+j)%4?((k+j)%5?0x969dab:0xc3ac85):0x5b5f67
      box(row,light,k*.59,46.26,z,.31,.08,.34)
     }
     for(let s of both)box(row,silver,0,46.18,z+s*.55,5.79,.13,.19)
    }
    if((j+i)%3===0){
     const u=group(bank);u.rotation.z=.211
     box(u,slate,0,46.02,z,3.45,.32,6.68)
     box(u,silver,0,46.21,z,3.04,.23,6.11)
     box(u,coal,0,46.36,z+.88,2.64,.16,3.29)
     for(let k=-2;k<=2;k++)box(u,slate,0,46.52,z+.88+k*.57,2.46,.18,.31,-.19)
     bearing(u,0,46.42,z-1.62,1)
    }
   }
   for(const s of both){
    let u=group(bank);u.rotation.z=s*.246
    const len=9*(n-1)
    for(let k of both)box(u,k===1?0x858894:0x656873,k*.32,46.14,a+4+len/2,.45,.45,len)
    for(let j=0;j<n;j++)box(u,silver,0,46.41,a+4+j*9,1.54,.41,.87)
   }
  })
 }
 for(const [z,r] of banks){
  around(rotor,12,(g,i)=>{
   g.rotation.z+=pi/12
   for(let s of both){
    box(g,0x303a75,0,r+.03,z+s*7.6,4.52,.35,12.63)
    box(g,0x808ab6,0,r+.22,z+s*7.6,3.96,.18,12.11)
    for(let j=0;j<4;j++){
     let p=z+s*(3.1+3*j)
     box(g,j===1?slate:0x454e94,0,r+.36,p,3.42,.21,2.58)
     box(g,j===1?ivory:0x727eae,0,r+.51,p,2.59,.15,j===1?.79:1.94)
    }
   }
   for(let s of both)box(g,silver,0,r+.16,z+s*.44,3.61,.47,.38)
   if(i%3===1)tracker(g,0,r+.46,z+10)
  })
 }
 // Paired dorsal utility runs, with a break for the finned banks.
 for(let j=1;j<spine.length;j++){
  const [a,y]=spine[j-1],[b,h]=spine[j]
  for(let s of both){
   for(let k of both)beam(fixed,k>0?steel:iron,[s*(8.02+k*.48),y+5.14,a],[s*(8.02+k*.48),h+5.14,b],.71)
   for(let z=a+3;z<b;z+=7.51){
    const height=y+(h-y)*(z-a)/(b-a)
    box(fixed,slate,s*8.04,height+5.33,z,2.26,1.34,1.19)
    box(fixed,silver,s*8.04,height+6.01,z,1.71,.35,.73)
   }
  }
 }
 // Box girder with recessed service runs beneath the six cargo cradles.
 // Frame only the exposed spans. The broad forward cheeks cover the truss.
 for(let j=1;j<spine.length;j++){
  const [a,y]=spine[j-1],[b,h]=spine[j]
  const n=Math.ceil((b-a)/11),d=(b-a)/n,r=(h-y)/n
  for(let s of both){
   const x=s*11.5
   beam(fixed,coal,[x,y,a],[x,h,b],1.31,8.41)
   for(let k of both)beam(fixed,steel,[x,y+k*4.29,a],[x,h+k*4.29,b],1.7,.71)
   for(let i=0;i<n;i++){
    const z=a+d*i,t=y+r*i
    box(fixed,iron,s*12.29,t,z,.57,7.68,.59)
    for(let k=-1;k<=1;k++)beam(fixed,slate,[s*12.3,t+2*k,z+.4],[s*12.3,t+r+2*k,z+d-.4],.52,1.59)
   }
  }
 }
 // Side yokes and elevated anchor of the spine, triangular in profile.
 for(let j=0;j<3;j++){
  const g=group(fixed,0,0,-28);g.rotation.z=(j-1)*pi/2
  const top=j===1?62:63
  beam(g,blue,[0,19,310],[0,top,381],14.3,9.6)
  beam(g,blue,[0,36,376],[0,top,392],15,12.2)
  beam(g,blue,[0,top,379],[0,top,402],15.4,10.3)
  for(const s of both){
   beam(g,steel,[s*6.16,22.1,309],[s*6.16,top+4.36,381],1.67,2.56)
   beam(g,iron,[s*5.91,37.75,372],[s*5.91,top-4.15,368],2.15)
   beam(g,iron,[s*5.91,33.1,365],[s*5.91,top-9,372],1.67)
   for(let k=0;k<9;k++){
    const z=315.2+7.22*k,y=19+(z-310)*(top-19)/71
    box(g,k===3?steel:blue,s*7.38,y,z,.89,8.34,7.36,-.554)
    box(g,0x373f72,s*7.89,y,z,.23,5.8,5.53,-.554)
   }
  }
  for(let k=0;k<11;k++){
   const z=312+k*6.17,y=19+(z-310)*(top-19)/71
   box(g,iron,0,y+5.65,z,9.98,1.34,6.31,-.55)
   box(g,slate,0,y+6.46,z,8.74,.83,4.94,-.55)
   for(let s of both)box(g,k%2?steel:rim,s*2.36,y+6.92,z,3.3,.64,3.92,-.55)
  }
  bearing(g,0,top+5.44,388,5.84)
  if(j!==1)tracker(g,0,top+5.46,397)
 }
}
