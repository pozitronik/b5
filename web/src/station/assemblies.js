import {decks,captureZ,deckSite} from './profile.js'
import {T,V,pi,group,mesh,box,cyl,flat,beam,mat,canvas,batch} from '../render/model.js'

import {spineRefit} from './refit.js'
const sides=[-1,1],alloy=0x969599,satin=0xc9c6b8,carbon=0x1c202b,trim=0x484d58
const brass=mat(0xa77850,{metalness:.56,roughness:.49})
const pipe=mat(0xa6adb4,{metalness:.54,roughness:.36})
function light(color,power,phase){
 const m=new T.MeshBasicMaterial({color})
 m.color.multiplyScalar(power)
 if(phase!==undefined)m.userData.flash=phase
 return m
}
const warm=light(0xffde9a,1.8),cold=light(0xabddff,1.95),red=light(0xff3920,2.9,0),green=light(0x45ffae,2.5,.6)
function panel(text,number){
 const map=canvas(1024,256,(c,w,h)=>{
  c.fillStyle='#171e2c';c.fillRect(0,0,w,h)
  c.fillStyle='#d6ac54'
  for(let i=-1;i<25;i++){
   c.beginPath();c.moveTo(i*46,0);c.lineTo(i*46+25,0);c.lineTo(i*46,32);c.lineTo(i*46-25,32);c.fill()
  }
  c.fillRect(26,52,232,182);c.fillStyle='#1e2430';c.textAlign='center';c.font='bold 132px Arial';c.fillText(number,142,190,220)
  c.fillStyle='#efece1';c.font='bold 98px Arial';c.fillText(text,646,148,710)
  c.font='bold 42px monospace';c.fillText('B5   /   KEEP CLEAR   5 m',646,211,704)
 })
 return new T.MeshStandardMaterial({map,roughness:.7,emissiveMap:map,emissive:0x7f8087})
}
const hatch=panel('EVA LOCK','07')

export function systems(fixed,rotor,spine,around,materials,scale){
 const {steel,rim,blue,iron,dark,rust}=materials
 for(const [a,b] of decks)around(rotor,8,(g,i)=>{
  const n=Math.floor((b-a)/9)
  for(const s of sides){
   const x=s*1.68
   box(g,carbon,x,46.31,(a+b)/2,.8,.19,b-a)
   for(const k of sides){
    box(g,alloy,x+k*.39,46.52,(a+b)/2,.13,.42,b-a)
    cyl(g,k>0?brass:pipe,x+k*.157,46.46,(a+b)/2,.101,b-a,6,pi/2)
   }
   for(let j=0;j<n;j++){
    let z=a+4+j*9
    box(g,trim,x,46.68,z,.98,.22,.69)
    box(g,j%3?alloy:warm,x,46.81,z,.59,.089,.21)
   }
  }
  let u=group(g);u.rotation.z=pi/8
  for(let j=0;j<n;j++){
   let z=a+4.5+j*9
   box(u,trim,0,45.98,z,4.62,.29,8.98)
   box(u,(i+j)%6===0?rim:steel,0,46.16,z,4.41,.23,8.66)
   for(const s of sides)box(u,alloy,s*2.14,46.32,z,.14,.14,8.25)
   if(j%4!==1)continue
   box(u,carbon,0,46.34,z,3.61,.38,4.4)
   for(const [r,y,m,h] of [[1.63,46.63,trim,.52],[1.36,47,satin,.34],[1.12,47.23,carbon,.2],[.87,47.37,alloy,.18]])
    cyl(u,m,0,y,z,r,h,16)
   for(let l=0;l<8;l++){
    const p=group(u,0,47.37,z,l*pi/4)
    box(p,l%2?trim:rust,0,0,1.32,.43,.47,.53)
    box(p,l%2?cold:warm,0,.25,1.33,.18,.08,.25)
   }
   flat(u,hatch,0,47.469,z,1.23,.31,0,-pi/2)
  }
 })
 dorsal(fixed,spine,materials,scale)

}

function dorsal(p,spine,{steel,rim,dark,iron,rust},scale){
 function mount(z){
  const i=spine.findIndex(([b])=>b>=z)
  const [a,y]=spine[i-1],[b,h]=spine[i]
  const g=group(p,0,y+(h-y)*(z-a)/(b-a)+5,z)
  g.rotation.x=Math.atan2(y-h,b-a)
  return g
 }
 // Branching supply lines in a central channel with removable covers.
 for(let i=1;i<spine.length;i++){
  const [a,y]=spine[i-1],[b,h]=spine[i]
  if(a>=498&&b<=640)continue
  const g=mount((a+b)*.5),length=Math.hypot(b-a,h-y)
  box(g,carbon,0,.06,0,12.9,.25,length)
  for(const s of sides){
   box(g,steel,s*5.92,.86,0,1.41,1.94,length)
   for(let k=0;k<3;k++)cyl(g,k===1?brass:pipe,s*(1+1.51*k),.65,0,.55,length,8,pi/2)
   for(let n=0;n<length-4;n+=7.2){
    let z=n-length*.5+3.4
    // Mirrored vent covers over the two interceptor wells.
    const hatchZ=captureZ+deckSite[2]/scale
    if(Math.abs((a+b)/2+z-hatchZ)<2.36){
     const x=s*Math.abs(deckSite[0])/scale
     z=(hatchZ-(a+b)/2-1.81*Math.sin(g.rotation.x))/Math.cos(g.rotation.x)
     box(g,iron,x,1.36,z,5.69,.57,4.98)
     box(g,trim,x,1.71,z,5.31,.16,4.66)
     for(const k of sides){
      box(g,steel,x+k*2.17,1.86,z,.74,.28,4.51)
      box(g,rim,x,1.83,z+k*2.07,3.59,.16,.41)
      for(let j=-3;j<=3;j++)box(g,iron,x+k*2.17,2.02,z+j*.55,.45,.091,.25)
     }
     continue
    }
    box(g,iron,s*3,1.19,z,5.79,.61,1.11)
    if(n%23<12){
     box(g,alloy,s*3,1.57,z,5.38,.35,4.72)
     box(g,trim,s*3,1.79,z,4.24,.21,3.84)
     for(let k=-2;k<=2;k++)box(g,k===2?rim:steel,s*3,2.02,z+.66*k,3.93,.34,.4,-.3)
    }
   }
  }
 }
 spineRefit(mount,{steel,rim,dark,iron,rust},scale)
}
export function pod(parent){
 const g=group(parent)
 box(g,trim,0,0,0,2.58,2.55,3.16)
 box(g,0xc29043,0,.13,0,2.86,2.32,2.6)
 box(g,carbon,0,.16,-1.64,2.24,1.71,.41)
 cyl(g,alloy,0,.23,-1.89,.68,.19,12,pi/2)
 cyl(g,carbon,0,.23,-2.02,.52,.13,12,pi/2)
 cyl(g,cold,0,.23,-2.12,.27,.11,12,pi/2)
 for(let s of sides){
  cyl(g,trim,s*1.52,-.5,0,.52,2.8,10,pi/2)
  cyl(g,alloy,s*1.52,-.5,1.34,.59,.58,10,pi/2)
  cyl(g,carbon,s*1.52,-.5,1.65,.39,.1,10,pi/2)
  beam(g,alloy,[s*1.26,.46,-1],[s*2.07,.1,-2.25],.26)
  beam(g,trim,[s*2.07,.1,-2.25],[s*1.7,-.69,-3.02],.21)
  box(g,warm,s*1.03,.89,-1.85,.29,.21,.21)
 }
 box(g,red,0,1.36,0,.35,.26,.35)
 return g
}

// Flight-deck markings share a surface with the inset tie-downs and welds.
