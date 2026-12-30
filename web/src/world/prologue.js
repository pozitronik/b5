import {T,V,group} from '../render/model.js'
import {parkedAurora} from '../flight/aurora.js'

// Draw representative poses behind the opaque title. A material compile alone
// misses textures, vertex arrays and shadow variants outside the first frustum.
// At 10 s all three detailed fighters cross the lens. Finish on the opening
// pose so neither the last preview nor its temporal history can leak through.
export const previews={
 full:[0,3.96,4,5.85,7.96,8,9.1,10,10.55,11.96,12,16.65,0],
 short:[16.65,12]
}

export function prologue(space,camera,invalidate){
 const team=group(space)
 const fighters=[0,1,2].map(i=>parkedAurora(team,i))
 team.visible=false
 const home=V(4110,1600,4240),direction=V(2.9,.29,-1).normalize()
 const pose=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(V(),direction,V(0,1,0)))
 let last=-1
 function frame(t,flyby,lens){
  const shot=Math.min(3,Math.floor(t/4))
  if(shot!==last){last=shot;invalidate()}
  const u=(t-shot*4)/4
  const aspect=Math.max(1,1.58/camera.aspect)
  camera.zoom=1
  team.visible=shot===2&&flyby
  if(shot===0){
   camera.position.set(1070+u*410,345+260*u,-9250+1700*u)
   camera.lookAt(0,0,-7120+480*u);camera.rotateZ(-.23+u*.15);camera.fov=40*aspect
  }else if(shot===1){
   camera.position.set(1510-370*u,788+360*u,-5290+2740*u)
   camera.lookAt(60,224,-3570+770*u);camera.rotateZ(.27-.47*u);camera.fov=51*aspect
  }else if(shot===2){
   camera.position.set(-650+960*u,187+99*u,844-230*u)
   camera.lookAt(0,0,-95);camera.rotateZ(-.13+.15*u);camera.fov=38*aspect
   // A loose chevron crosses in front of the docking sphere.
   for(let i=0;i<fighters.length;i++){
    const f=fighters[i],a=4*u-2
    f.position.set(-150+298*a-32*i,211+30*a+(i-1)*12,650-103*a-i*13)
    f.quaternion.copy(pose);f.rotateZ(.24+.17*i)
   }
  }else{
   const e=T.MathUtils.smoothstep(t,12,16.65)
   camera.position.set(2680,440,1520).lerp(home,e)
   camera.lookAt(0,130-2000*e,-2010);camera.rotateZ(.25*(1-e))
   camera.fov=T.MathUtils.lerp(38*aspect,lens,e)
  }
  camera.fov=Math.min(112,camera.fov)
  camera.updateProjectionMatrix()
  return .06+.94*T.MathUtils.smoothstep(t,14.46,16.53)
 }
 return {frame,clear(){team.visible=false;last=-1}}
}
