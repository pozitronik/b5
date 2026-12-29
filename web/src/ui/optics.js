import {T,V} from '../render/model.js'
export function photography(renderer,camera,exterior,$,bindRange){
 const panel=$('photoPanel'),eye=V(),look=new T.Quaternion()
 const lens=$('lens'),exp=$('lightEV'),focus=$('focusAt'),blur=$('aperture')
 let active=false,save=false,original,initial
 function output(el,text){
  el.parentElement.querySelector('output').value=text
  el.setAttribute('aria-valuetext',text)
  el.style.setProperty('--fill',100*(el.valueAsNumber-el.min)/(el.max-el.min)+'%')
 }
 const focalPlane=()=>10**(+focus.value/100)
 function update(){
  output(lens,lens.value+' mm')
  output(exp,(exp.value/10).toFixed(1)+' EV')
  output(focus,Math.round(focalPlane())+' m')
  output(blur,exterior.supported?blur.value+' px':'Requires float buffers')
  exterior.invalidate()
 }
 blur.disabled=!exterior.supported
 function reset(){
  lens.value=initial;exp.value=0;blur.value=0;focus.value=360
  update()
 }
 for(const el of [lens,exp,focus,blur]){
  bindRange(el)
  el.oninput=update
 }
 $('photoReset').onclick=reset
 $('take').onclick=()=>{save=true}
 function start(cockpit,att){
  active=true
  eye.copy(camera.position);look.copy(camera.quaternion)
  // Put the free lens behind the fighter instead of inside its physical mesh.
  if(cockpit)eye.add(V(0,3,24).applyQuaternion(att))
  original={zoom:camera.zoom,fov:camera.fov,exposure:renderer.toneMappingExposure}
  initial=Math.round(18/(Math.tan(camera.getEffectiveFOV()*Math.PI/360)*camera.aspect))
  reset();panel.hidden=false;document.body.classList.add('photo')
 }
 function stop(){
  panel.hidden=true;active=false;save=false;document.body.classList.remove('photo')
  camera.zoom=original.zoom;camera.fov=original.fov;camera.updateProjectionMatrix()
  renderer.toneMappingExposure=original.exposure;exterior.invalidate()
 }
 function apply(){
  camera.position.copy(eye);camera.quaternion.copy(look)
  camera.zoom=1
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(18/(+lens.value*camera.aspect)))
  camera.updateProjectionMatrix()
  renderer.toneMappingExposure=original.exposure*2**(+exp.value/10)
 }
 function capture(){
  if(!save)return
  save=false
  renderer.domElement.toBlob(blob=>{
   if(!blob)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob);a.download='Epsilon-III-'+Date.now()+'.png'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
  })
 }
 return {start,stop,apply,capture,eye,look,hide(){panel.hidden=!panel.hidden},
  wheel(d){lens.value=+lens.value*Math.exp(-d*.0015);update()},
  get active(){return active},get paused(){return active&&$('freeze').checked},
  get focus(){return focalPlane()},get aperture(){return blur.disabled?0:+blur.value}}
}
