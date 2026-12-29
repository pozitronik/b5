// A real break at the seam just forward of the transverse saddle.
// The travelling section carries its original lights, guides and plates.
import {T,V,mesh,group,box,beam,cyl,batch,pi} from '../render/model.js'
import {fractureZ,fracturedCasing,mooringContact} from '../station/ports.js'
import {noise} from './nightEffects.js'
const release=226.89
export function brokenPier(scene,rotor){
 const arm=rotor.mooring,base=arm.parent,full=arm.shell.geometry
 const [root,tip]=fracturedCasing(),shell=mesh(arm,tip,arm.shell.material)
 const centre=V(-10.6,49.3,951.5),axis=V(-.29,-.87,.33).normalize()
 const inverse=new T.Matrix4(),probe=V(),cut=V(-11.7,49.16,fractureZ)
 const torn=[]
 for(const s of [1,-1]){
  const end=group(s===1?base:arm,-11.73,49.38,fractureZ)
  torn.push(end)
  box(end,0x131316,0,0,s*.1,10.31,5.67,.33)
  for(let i=-4;i<=4;i++){
   const x=i*1.17
   box(end,0x544e50,x,0,s*.36,.12,5.54,.32)
   for(const k of [-1,1]){
    beam(end,0x3a393c,[x,k*2.69,0],[x+.63,k*.05,s*.65],.13)
    const n=147+i*19+k
    box(end,i%2?0x4c4d52:0x24222b,x,k*2.72,s*.27,1.14,.18,1.82+noise(n)*2,.37*noise(n),s*.15,k*.13)
    for(let j=0;j<3;j++){
     const a=noise(n+j*3)
     cyl(end,j===0?0x776756:0x37313a,x+j*.15,k*(.43+a*1.56),s*.45,.08+.09*a,1.35+a*2.4,9,pi/2+.41*k*a)
    }
   }
  }
  batch(end)
 }
 let loose=false
 function pose(t){
  const dt=Math.max(0,t-release)
  loose=dt>0
  shell.visible=loose;arm.shell.geometry=loose?root:full
  for(const end of torn)end.visible=loose
  arm.quaternion.setFromAxisAngle(axis,.128*dt)
  arm.position.copy(centre).applyQuaternion(arm.quaternion).negate().add(centre)
  arm.position.addScaledVector(probe.set(-7.23,-3.28,5.14),dt)
  arm.updateMatrix()
  arm.updateWorldMatrix(true,false)
  inverse.copy(arm.matrixWorld).invert()
 }
 function effects(t,fx){
  const dt=t-release
  if(!loose||dt>13)return
  for(const [i,end] of torn.entries()){
   const point=end.localToWorld(V())
   const f=Math.exp(-dt*.31)
   fx.glow(point,117,0xff510c,1.6*f)
   for(let j=0;j<19;j++){
    const n=389*i+j*15
    const p=end.localToWorld(V((noise(n)-.5)*9.3,(noise(n+1)-.5)*4.98,(i?-1:1)*.85))
    const speed=V(noise(n+2)-.65,noise(n+3)-.8,(i?-1:1)*noise(n+5)).multiplyScalar(29+noise(n+9)*92)
    const age=(dt+noise(n+6))%1.19
    fx.line(p.clone().addScaledVector(speed,age),p.clone().addScaledVector(speed,age+.084),.33,0xff9728,f*4)
    if(j<5)fx.burst(p,age,9+f*14,n,1.19)
   }
  }
 }
 function contact(q){
  if(!loose)return false
  probe.copy(q).applyMatrix4(inverse)
  return probe.z>=fractureZ-.6&&probe.x<0&&mooringContact(-probe.x,probe.y,probe.z)
 }
 pose(0)
 return {pose,effects,restore:()=>pose(0),contact,
  gone:(x,z)=>loose&&x<0&&z>=fractureZ,point:()=>arm.localToWorld(cut.clone()),get loose(){return loose}}
}
