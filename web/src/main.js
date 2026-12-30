import {readPrints,bowContact} from './station/prints.js'
import {captureZ,envelope as profile,portProfile,rimContact} from './station/profile.js'
import {T,V,pi,tau,group} from './render/model.js'
import {batchShadows} from './render/shadows.js'
import {startFrames,hasFrameLimit} from './render/frames.js'
import {sightlines} from './flight/targets.js'
import {patrolEnd,followWing} from './flight/patrol.js'
import {omega,detachAt} from './station/cobra.js'
import {arrivalScene} from './world/arrival.js'
import {viewMenu} from './ui/views.js'
import {engineEffects} from './flight/engines.js'
import {hasAsset} from './assets.js'
import {aurora,loadStarfury} from './flight/aurora.js'
import {fitAurora} from './flight/pilot.js'
import {finContact,spineContact} from './station/refit.js'
import {station,sky,scale} from './station/space.js'
import {mooringContact,railHeight} from './station/ports.js'
import {windowY,windowZ} from './station/command.js'
import {layout,layoutCamera,layoutPass} from './ui/layout.js'
import {rooms,decks,locate,free,centre,waypoints,eye} from './station/decks.js'
import {exteriorPass,prepareShadows} from './render/stability.js'
import {effects} from './render/effects.js'
import {traffic,gateContact,gateCentre,gateRange,planetDirection,planetCentre,planetRadius,sunlight,orbitalLights,spaceFar} from './world/orbit.js'
import {detailController} from './render/lod.js'
import {flightDeck} from './flight/cockpit.js'
import {climate} from './world/climate.js'
import {touchesShip} from './world/vessels.js'
import {operations} from './world/operations.js'
import {stationReadiness} from './flight/readiness.js'
import {defenceGrid} from './station/defenceGrid.js'
import {sortie,intercept} from './flight/sortie.js'
import {photography} from './ui/optics.js'
import {headTracker} from './flight/tracking.js'
import {prologue,previews} from './world/prologue.js'
import {instruments} from './ui/hud.js'
const $=id=>document.getElementById(id),view=$('view'),glass=$('glass'),ctx=glass.getContext('2d'),menu=$('menu')
// Map the pointer to the visible track in CSS pixels. Neither render
// resolution nor the scale of the WebGL canvas enters this calculation.
function showRange(el){
 const n=el.valueAsNumber
 const text=el.id==='fov'?n+'°':el.id==='exp'||el.id==='nightVolume'?n+'%':String(n)
 el.parentElement.querySelector('output').value=text
 el.setAttribute('aria-valuetext',text)
 el.style.setProperty('--fill',100*(n-el.min)/(el.max-el.min)+'%')
}
function bindRange(el){
 const [minus,plus]=el.parentElement.querySelectorAll('button')
 let pointer=null,start
 function set(n){
  const old=el.value
  el.valueAsNumber=Math.round(n)
  if(el.value!==old)el.dispatchEvent(new Event('input',{bubbles:true}))
 }
 function step(delta){
  const before=el.value
  set(el.valueAsNumber+delta)
  if(el.value!==before)el.dispatchEvent(new Event('change',{bubbles:true}))
 }
 if(minus)minus.onclick=()=>step(-1)
 if(plus)plus.onclick=()=>step(1)
 function slide(e){
  const box=el.getBoundingClientRect()
  const u=T.MathUtils.clamp((e.clientX-box.left-8)/Math.max(1,box.width-16),0,1)
  set(+el.min+u*(el.max-el.min))
 }
 el.onpointerdown=e=>{
  if(el.disabled||e.button!==0||!e.isPrimary||pointer!==null)return
  e.preventDefault()
  el.focus({preventScroll:true})
  pointer=e.pointerId;start=el.value
  el.setPointerCapture(pointer)
  slide(e)
 }
 el.onpointermove=e=>{if(e.pointerId===pointer)slide(e)}
 el.onpointerup=e=>{if(e.pointerId===pointer)slide(e)}
 el.onlostpointercapture=e=>{
  if(e.pointerId!==pointer)return
  pointer=null
  if(el.value!==start)el.dispatchEvent(new Event('change',{bubbles:true}))
 }
}
const preferences=window.b5Preferences
const inputs=Object.fromEntries(Array.from(document.querySelectorAll('[data-option]'),el=>[el.id,el]))
for(const el of preferences.controls){
 const id=el.id
 if(el.type==='range'){bindRange(el);showRange(el)}
 el.oninput=()=>{
  preferences.record(el)
  if(id==='aa')preferences.restart(el)
  else if(id==='inertia')setInertia()
  else if(id==='vsync')$('fpsTarget').hidden=!hasFrameLimit(el.value)
  else if(el.type==='range'){
   showRange(el)
   if(id==='fov'){
    presetFov=null
    camera.fov=el.valueAsNumber;camera.updateProjectionMatrix()
    exterior.invalidate()
   }else if(id==='exp'){
    renderer.toneMappingExposure=el.valueAsNumber/100
    exterior.invalidate()
   }
   // Flight reads mouse sensitivity directly on the next frame.
  }else if(inputs[id])exterior.invalidate()
  else resize()
  if(ready&&(id==='stabilize'||id==='shadows'))prepareLayout()
 }
}
$('fpsTarget').hidden=!hasFrameLimit($('vsync').value)
const context=view.getContext('webgl2',{antialias:$('aa').checked,alpha:false})
if(!context){$('prompt').textContent='WebGL 2 unavailable. Enable browser graphics acceleration.';throw Error('WebGL 2 required')}
const renderer=new T.WebGLRenderer({canvas:view,context,logarithmicDepthBuffer:true})
renderer.toneMapping=T.ACESFilmicToneMapping
const shaded=effects(renderer)
const camera=new T.PerspectiveCamera(),space=new T.Scene(),world=group(space)
const {sun,fill,hemi}=orbitalLights(space)
sun.target.position.set(0,0,-3650);space.add(sun.target)
sun.position.set(5000,7000,-650)
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=2.3;sun.shadow.bias=-.00012
Object.assign(sun.shadow.camera,{left:-4300,right:4300,bottom:-3200,top:3200,near:800,far:16000})
sun.shadow.camera.updateProjectionMatrix()
renderer.shadowMap.type=T.PCFSoftShadowMap
$('prompt').textContent='Loading Starfury and station…'
const insigniaReady=$('emblem').decode()
const printed=readPrints()
let highDetailFighter=false
if(hasAsset('models/starfury.glb'))try{
 await loadStarfury()
 highDetailFighter=true
}catch(error){console.warn('Using the built-in Starfury mesh.',error)}
await Promise.all([insigniaReady,printed])
// Let the compositor present the title before synchronous geometry creation.
if(window.b5Opening)await new Promise(resolve=>requestAnimationFrame(resolve))
const rotor=station(world),stars=sky(space),craft=aurora(space)
const cabin=highDetailFighter?flightDeck(craft):null
craft.fit=fitAurora(craft,rotor.bay.player)
const engines=engineEffects(space,craft,highDetailFighter)
const build='v'+document.documentElement.dataset.build
$('build').textContent=build
world.position.z=(925-captureZ)*scale
// Keep the C&C lamps in the light list when the hull is off screen. Their
// metric frame turns with the terminal, independent of the upper pier.
const portLights=group(space),lamps=[]
rotor.traverse(o=>{if(o.isLight)lamps.push(o)})
for(const light of lamps)portLights.attach(light)
prepareShadows(world,scale)
const exterior=exteriorPass(renderer,space,camera,world,rotor,$('aa').checked)
if(!exterior.supported){$('stabilize').checked=false;$('stabilize').disabled=true}
const moveTraffic=traffic(space,world,stars,scale)
const casterBatches=batchShadows(space,world,rotor)
const grid=defenceGrid(world,rotor,scale)
const condition=stationReadiness(rotor,grid)
const wingTime=()=>Math.max(release,condition.time)
const updateDetail=detailController(world,camera,rotor,grid)
let parts=0
world.traverse(o=>{if(o.isMesh)parts+=o.isInstancedMesh?o.count:1})
const arrival=arrivalScene(space,renderer,camera,()=>$('stabilize').checked&&exterior.supported,inputs.gateFlashes)
const skyDome=stars.getObjectByName('Inertial sky')
const orbit=climate(sun,fill,hemi,stars,inputs,rotor,renderer)
const head=headTracker(inputs,$('headStatus'))
const photo=photography(renderer,camera,exterior,$,bindRange)
const ops=operations(space,inputs),battle=sortie(space,inputs,{ops,grid,condition,rotor,impactAt})
const serviceDrone=space.getObjectByName('Inspection drone')
const drawLayout=layoutPass({scale,space,world,rotor,grid,renderer,updateDetail,lamps:portLights,hemi,tracks:[...ops.tracks,{object:battle.arena}]})
const scenes=prologue(space,camera,()=>exterior.invalidate())
const localTracks=[...ops.tracks,...battle.tracks]
const gateTrigger=2000
const contacts={localTracks,ops,space,world,rotor,arrival,craft,camera,windowAt:V(0,windowY*scale,(windowZ-captureZ)*scale)}
const nav=sightlines(contacts),cameraNav=sightlines(contacts)
let pending=false,entered=false,retryAt=0
function resetArrival(){
 entered=false;arrival.stop()
}
function prepareArrival(){
 if(pending||arrival.ship||performance.now()<retryAt)return
 pending=true
 arrival.load().catch(error=>{
  retryAt=performance.now()+10000
  console.error(error)
  if(entered)say('Unable to load agamemnon.glb. Retrying in 10 seconds.',6000)
 }).finally(()=>{pending=false})
}
// The gate and the F2 action request the same encounter. A pending request
// belongs to the flight even if the pilot leaves the camera during loading.
function requestArrival(){
 if(arrival.active)return
 entered=true
 if(!arrival.ship){prepareArrival();return}
 arrival.play()
 if(observer?.id!=='agamemnon')say('Jump point opening   •   F2  /  Agamemnon arrival',6400)
}
function gateReserved(){
 return entered&&!arrival.active||arrival.usingGate
}
function checkGate(start,end){
 if(entered||arrival.active)return
 // A point on the path is at most one step nearer than either endpoint.
 // Subdivide only near the boundary, even during very fast fly-throughs.
 const range=gateRange(end),step=end.distanceTo(start)
 if(range<6500)prepareArrival()
 if(range-step<=gateTrigger){
  const n=Math.max(1,Math.ceil(step/2)),p=V()
  for(let i=0;i<=n;i++){
   if(gateRange(p.lerpVectors(start,end,i/n))<=gateTrigger){
    requestArrival()
    if(!arrival.ship)say('Gate signal acquired   •   Preparing transit')
    break
   }
  }
 }
}
const names=['Cockpit','Chase','Main engines','Retro engines','Free camera']
const freeEye=V(),freeLook=new T.Quaternion()
let separating=false,freeCam=false,bayView='',release=-1
function switchView(engine=false){
 normalLens()
 const index=engine?1+(chaseAngle+1)%3:!external?1:freeCam?0:chaseAngle+2
 freeCam=index===4;external=index!==0;chaseAngle=freeCam||!external?0:index-1
 if(freeCam){
  freeEye.copy(camera.position);freeLook.copy(camera.quaternion)
  engines.clear()
 }
 scaleView=hidden=false;exterior.invalidate()
 say(names[index]+(freeCam?'   •   WASD  Move   /   Space & Ctrl  Vertical   /   V  Cockpit':''),2100)
}
const cameraStep=V(),cameraProbe=V(),cameraWorld=V()
const lensAxes=[V(1,0,0),V(-1,0,0),V(0,1,0),V(0,-1,0),V(0,0,1),V(0,0,-1)]
function lensBlocked(eye,attached){
 const p=attached?cameraWorld.copy(eye).applyQuaternion(portRotation()):eye
 if(obstructed(p))return true
 if(night.active)return false
 if(p.distanceToSquared(pos)<10**2||nearDrone(p))return true
 for(const c of rotor.bay.contacts)if(touchesShip(c,p,1))return true
 for(const c of battle.tracks)if(touchesShip(c,p,1))return true
 return false
}
function clearLens(eye,attached){
 // A rotating brace or passing ship can reach a stationary camera.
 // Move it to the nearest clear side before accepting a new input.
 if(!lensBlocked(eye,attached))return true
 for(let reach=.5;reach<=1024;reach*=2){
  for(const axis of lensAxes){
   if(lensBlocked(cameraProbe.copy(eye).addScaledVector(axis,reach),attached))continue
   let lo=0,hi=reach
   while(hi-lo>.25){
    const mid=(lo+hi)/2
    if(lensBlocked(cameraProbe.copy(eye).addScaledVector(axis,mid),attached))lo=mid
    else hi=mid
   }
   eye.addScaledVector(axis,hi)
   return true
  }
 }
 return false
}
function flyCamera(dt,dx,dy,eye=freeEye,look=freeLook){
 const delta=V(-dy,-dx,axis('KeyQ','KeyE')*dt*1.15)
 if(delta.lengthSq())look.multiply(new T.Quaternion().setFromAxisAngle(delta.clone().normalize(),delta.length())).normalize()
 const move=cameraStep.set(axis('KeyD','KeyA'),axis('Space','ControlLeft'),axis('KeyS','KeyW'))
 if(!dt||!move.lengthSq()&&(eye===photo.eye||eye===observerEye&&!observer.follow))return
 if(eye===photo.eye&&observer?.id==='watch')return
 const attached=eye===observerEye&&attachedViews.has(observer?.id)
 if(!clearLens(eye,attached)||!move.lengthSq())return
 const distance=dt*(down('ShiftLeft')?430:down('AltLeft')?2:28)
 const steps=Math.ceil(distance)
 move.normalize().applyQuaternion(look).multiplyScalar(distance/steps)
 // Sweep at metre intervals even on a boosted, slow frame.
 for(let i=0;i<steps;i++){
  cameraProbe.copy(eye).add(move)
  if(lensBlocked(cameraProbe,attached))break
  eye.copy(cameraProbe)
 }
}
function watchArrival(){
 requestArrival()
 if(!arrival.active)return
 arrival.follow()
 until=0;exterior.invalidate()
}
const shadowFocus=V(),shadowRight=V(0,1,0).cross(sunlight).normalize(),shadowUp=sunlight.clone().cross(shadowRight)
let seconds=0
function focusSun(){
 shadowRight.set(0,1,0).cross(sunlight).normalize();shadowUp.copy(sunlight).cross(shadowRight)
 const {x,y,z}=camera.position
 const separation=Math.hypot(x,y,z-Math.min(100,Math.max(-7490,z)))
 const near=$('closeShadow').checked&&separation<1850
 const half=near?(separation<810?920:2100):4300
 const height=near?half:3200
 if(near){
  shadowFocus.set(x*.51,y*.51,Math.min(320,Math.max(-7500,z)))
  // Keep texels in the same light-space grid as the camera moves.
  for(const axis of [shadowRight,shadowUp]){
   const size=half/1024,at=shadowFocus.dot(axis)
   shadowFocus.addScaledVector(axis,Math.round(at/size)*size-at)
  }
 }else shadowFocus.set(0,0,-3650)
 sun.target.position.copy(shadowFocus)
 sun.position.copy(shadowFocus).addScaledVector(sunlight,9800)
 if(sun.shadow.camera.right!==half){
  Object.assign(sun.shadow.camera,{left:-half,right:half,bottom:-height,top:height,near:500,far:19000})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=half/1870
  sun.shadow.bias=-.00012*half/4300
 }
}
const stationVolume=new T.Sphere(V(0,0,-3500),4440),frustum=new T.Frustum(),vp=new T.Matrix4()
function drawFlight(){
 portLights.rotation.z=rotor.rotation.z
 rotor.gates.lock.signal(seconds)
 world.visible=frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsSphere(stationVolume)
 casterBatches.visible=world.visible&&rotor.parent.visible&&renderer.shadowMap.enabled
 if(world.visible)updateDetail(view.height,+$('detail').value)
 else space.updateWorldMatrix(false,false)
 focusSun()
 // Detail selection already updated the station and its ancestors. Update
 // the other visible branches once, including the lights and shadow proxies.
 for(const branch of space.children)if(branch!==world&&branch.visible)branch.updateMatrixWorld(true)
 const auto=space.matrixWorldAutoUpdate
 space.matrixWorldAutoUpdate=false
 try{
  exterior.draw($('stabilize').checked||photo.active&&!!photo.aperture,$('bloom').checked,photo.active?photo:null)
 }finally{space.matrixWorldAutoUpdate=auto}
}
let W,H,presetFov=null
function profileLens(){
 return T.MathUtils.radToDeg(2*Math.atan(Math.max(.1423,.3653/camera.aspect)))
}
function resize(){
 $('bloom').disabled=!$('stabilize').checked
 $('closeShadow').disabled=!$('shadows').checked
 sun.castShadow=renderer.shadowMap.enabled=$('shadows').checked
 W=innerWidth;H=innerHeight
 let height=Number($('res').value)||Math.round(H*devicePixelRatio)
 renderer.setSize(Math.round(height*W/H),height,false)
 glass.width=W*devicePixelRatio;glass.height=H*devicePixelRatio;ctx.scale(devicePixelRatio,devicePixelRatio)
 camera.aspect=W/H
 if(presetFov!==null&&observer?.id==='profile')presetFov=profileLens()
 camera.fov=presetFov??Number($('fov').value);camera.updateProjectionMatrix()
 renderer.toneMappingExposure=$('exp').value/100
}
window.onresize=resize;resize()
// Queue the material variants together, including the separate pilot scene,
// so the WebGL driver can link them in parallel before the first draw.
function compileFlight(){
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
 if(exterior.supported&&$('stabilize').checked)renderer.setRenderTarget(target)
 renderer.compile(space,camera)
 renderer.setRenderTarget(null)
 target.dispose()
 cabin?.compile(renderer)
}
compileFlight()
const spin=V(),pos=V(),vel=V(),att=new T.Quaternion(),key=new Set(),mouse=new T.Vector2()
const axisZ=V(0,0,1),rotation=new T.Quaternion()
const portRotation=()=>rotation.setFromAxisAngle(axisZ,rotor.rotation.z)
const portPoint=p=>p.applyAxisAngle(axisZ,-rotor.rotation.z)
const attachedViews=new Set(['watch','dome','spoke'])
let holdWindow=false
function matchWindow(){
 pos.set(0,by,bz+32).applyQuaternion(portRotation())
 att.copy(rotation)
 vel.set(-pos.y*omega,pos.x*omega,0)
}
let observing=false,overview=null,observer=null,zoom=1
const observerEye=V(),observerLook=new T.Quaternion()
const trackedEye=V(),trackedLook=new T.Quaternion()
function followShip(dt,dx,dy){
 const ship=ops.watch(observer.id,trackedEye,trackedLook,observer.follow)
 if(observer.follow?.ship!==ship)observer.follow=null
 observerEye.copy(trackedEye);observerLook.copy(trackedLook)
 if(photo.active)return
 flyCamera(dt,dx,dy,observerEye,observerLook)
 // Keep the automatic docking shots until the pilot moves the camera.
 // Store edits in the ship's frame so they survive turns and key release.
 if(!ship||observerEye.equals(trackedEye)&&observerLook.equals(trackedLook))return
 const follow=observer.follow??={ship,eye:V(),look:new T.Quaternion()}
 follow.look.copy(ship.att).invert()
 follow.eye.subVectors(observerEye,ship.point).applyQuaternion(follow.look)
 follow.look.multiply(observerLook).normalize()
}
function normalLens(){
 zoom=camera.zoom=1
 camera.updateProjectionMatrix()
}
const chaseAngles=[
 [V(0,3.3,22.4),null],
 [V(-16.5,9.1,14.9),V(0,0,1.6)],
 [V(15.1,7.9,-16.5),V(0,0,-1)]
].map(([offset,target])=>({offset,rotation:target?new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(offset,target,V(0,1,0))):null}))
let chaseAngle=0
let markerOnly=false,scaleView=false,guide=false,external=false,hidden=false,walk=false,interior,yaw=0,pitch=0,target=null,notice='',until=0,drag=false
function say(s,time=3200){notice=s;until=performance.now()+time}
function setInertia(){
 engines.clear()
 const enabled=$('inertia').checked
 $('angular').disabled=!enabled
 spin.set(0,0,0)
 vel.set(0,0,0)
 mouse.set(0,0)
 if(!walk)say(enabled?'Inertia on   •   X  Brake   /   C  Stop rotation':'Direct flight   •   Hold Alt + W to dock')
}
$('angular').disabled=!$('inertia').checked
function reset(final=false){
 holdWindow=false
 battle.stop();ops.reset();condition.reset();grid.reset()
 resetArrival();nav.clear();markerOnly=freeCam=separating=false;release=-1;bayView='';rotor.bay.reset()
 mouse.set(0,0);engines.clear();cabin?.reset();chaseAngle=0
 observer=null;observing=false;overview=null;presetFov=null;normalLens()
 camera.fov=+$('fov').value;camera.updateProjectionMatrix()
 scaleView=false;spin.set(0,0,0);walk=false;external=false;hidden=false;guide=final;target=null
 pos.set(...(final?[0,0,225]:[4110,1600,4240]));vel.set(0,0,0)
 att.setFromRotationMatrix(new T.Matrix4().lookAt(pos,final?V():V(0,-1870,-2010),V(0,1,0)))
 if(final)att.copy(portRotation())
 $('region').textContent='EPSILON III   /   2262';$('directory').hidden=true;$('views').hidden=false
 say(final?($('inertia').checked?'Use W for a short burst. Coast through at under 12 m/s.':'Hold Alt + W to dock at 9 m/s.'):'',final?4800:0)
}
reset()
function disembark(){
 condition.reset()
 holdWindow=false
 battle.stop()
 resetArrival();nav.clear();markerOnly=freeCam=separating=false;release=-1;bayView='';rotor.bay.reset()
 engines.clear();chaseAngle=0
 observer=null;observing=false;overview=null;presetFov=null;normalLens()
 camera.fov=+$('fov').value;camera.updateProjectionMatrix()
 exterior.clear();interior??=decks();walk=true;hidden=false;external=false;guide=false
 pos.set(5,1.68,0);vel.set(0,0,0);yaw=-pi/2;pitch=.15
 $('directory').hidden=false;$('views').hidden=true;say('Docking bay   •   M  Station directory   /   Shift  Run',5200)
}
function beginRelease(){
 if(condition.level===2||condition.time>=0||condition.queued||battle.active)return
 reset();rotor.rotation.z=rotor.bay.launchPhase
 release=0;key.clear();mouse.set(0,0);until=0
 bayView='launch';hidden=true;exterior.invalidate()
}
function board(){beginRelease()}
function advanceBay(dt){
 if(release<0)return
 if((release<2.05&&release+dt>=2.05)||(release<4.24&&release+dt>=4.24))exterior.invalidate()
 const last=release
 release+=dt
 const detach=last<detachAt&&release>=detachAt
 rotor.bay.cycle(detach?detachAt:release,pos,att,vel)
 if(detach){
  normalLens();separating=true
  bayView='';hidden=false;external=true
  camera.fov=+$('fov').value;presetFov=null;exterior.invalidate()
  say('Fighter clear   •   V  Cameras   /   W  Thrust',2700)
 }
 if(release>=patrolEnd)release=-1
}
function route(r){
 const a=locate(pos)
 let points
 if(a===r)points=[centre(r,6)]
 else if(a)points=[centre(a,3.6),centre(a),...waypoints(centre(a),r)]
 else points=waypoints(pos,r)
 let p=pos,length=0
 for(const q of points){length+=p.distanceTo(q);p=q}
 return [points.find((q,i)=>q.distanceTo(pos)>(i===0&&a ? .63 : 1.05))||points.at(-1),length]
}
// Live camera presets. The observation room shares the lower support with the flight model.
const by=windowY*scale,bz=(windowZ-captureZ)*scale
function returnToFlight(){
 if(!observer)return
 if(arrival.following)arrival.leave()
 ;({hidden,guide,presetFov,markerOnly,zoom}=observer)
 camera.fov=presetFov??+$('fov').value
 camera.zoom=zoom;camera.updateProjectionMatrix()
 observer=null;overview=null;bayView='';observing=false
 key.clear();mouse.set(0,0);exterior.invalidate()
}
function startObserver(id){
 if(bayView==='launch')return false
 if(arrival.following)arrival.leave()
 observer??={hidden,guide,presetFov,markerOnly,zoom}
 cameraNav.clear();markerOnly=false
 observer.id=id;observer.clean=false;observer.framed=false;observer.follow=null
 overview=null;bayView='';observing=true;hidden=true;guide=false
 camera.fov=+$('fov').value;presetFov=null
 key.clear();mouse.set(0,0);engines.clear();normalLens();exterior.invalidate()
 return true
}
function toggleOverview(){
 if(overview){
  if(!overview.parent){returnToFlight();return}
  observer.id=overview.parent;observer.follow=overview.follow;bayView=overview.bayView;hidden=overview.hidden
  observerEye.copy(overview.eye);observerLook.copy(overview.look)
  camera.fov=overview.fov;presetFov=overview.presetFov;camera.zoom=zoom=overview.zoom
  overview=null;camera.updateProjectionMatrix();exterior.invalidate()
  return
 }
 const previous=observer?{parent:observer.id,follow:observer.follow,bayView,hidden,eye:observerEye.clone(),look:observerLook.clone(),fov:camera.fov,presetFov,zoom}:{}
 if(!startObserver('layout'))return
 overview={...previous,split:false,progress:0,spread:0,ready:false}
 prepareLayout()
 splitButton.setAttribute('aria-pressed','false')
 splitButton.firstElementChild.textContent='Exploded view'
 layoutCamera(overview,observerEye,observerLook,camera,0)
 camera.updateProjectionMatrix()
}
const splitButton=$('splitView')
let preparingLayout=false,preparedMode
function prepareLayout(){
 if(preparingLayout)return
 const hdr=exterior.supported&&$('stabilize').checked
 const mode=hdr+':'+renderer.shadowMap.enabled
 if(preparedMode!==mode){
  preparingLayout=true
  splitButton.setAttribute('aria-busy','true')
  drawLayout.prepare(camera,hdr,()=>night.active||!!opening||context.isContextLost())
   .catch(error=>console.warn('Layout preview unavailable',error))
   .finally(()=>{
    preparingLayout=false
    preparedMode=mode
    prepareLayout()
   })
  return
 }
 splitButton.setAttribute('aria-busy','false')
 if(overview){
  overview.ready=true
  if(overview.split)splitButton.firstElementChild.textContent='Assembled view'
 }
}
function switchLayout(){
 if(!overview)return
 overview.split=!overview.split
 splitButton.setAttribute('aria-pressed',String(overview.split))
 splitButton.firstElementChild.textContent=overview.split?(overview.ready?'Assembled view':'Preparing sections…'):'Exploded view'
 splitButton.blur()
 normalLens();exterior.invalidate()
}
splitButton.onclick=switchLayout
const fromGate=(x,y,z)=>gateCentre.clone().add(V(x,y,z)).toArray()
const planetAim=V(165,125,-2980)
const planetEye=planetAim.clone().addScaledVector(planetDirection,-6830).add(V(0,287,745))
const cameraViews=[
 ['flight','Resume flight'],
 ['fore','Forward quarter',-2040,1320,1340,0,0,-1840],
 ['aft','Aft quarter',1870,1400,-8540,0,0,-5160],
 ['spine','Spine',1100,1260,-2280,0,410,-2360],
 ['port','Docking face',0,0,385,0,0,86],
 ['spoke','Lower support',-19,by-9,bz+73,0,by+7,bz,-.156,.988,0,43],
 ['dome','C&C window',0,by+.12,bz+11.32,0,by-.076,bz,0,1,0,31.55],
 ['watch','C&C lookout',0,by+.14,bz-9.84,0,by-1.33,bz,0,1,0,43],
 ['layout','Station layout'],
 ['mooring','Upper moorings',0,1040,254,0,railHeight*scale,253.95],
 ['service','Service port',0,railHeight*scale,824,0,railHeight*scale,311],
 ['detail','Access strips',530,42,-2113,0,19,-2230],
 ['range9200','Starboard profile',9200,0,-3478.54,0,0,-3478.54,0,1,0,31.2],
 ['range2500','Rotating hull',2500,0,-2100,0,0,-2100],
 ['range850','Plating',850,0,-2100,0,0,-2100],
 ['neck','Docking sphere',-1660,138,378,0,58,-520,0,1,0,30.4],
 ['guns','Defence grid'],
 ['scale','Cobra bay'],
 ['strut','Launch strut'],
 ['fighter','Starfury on mount'],
 ['ramp','Launch aperture'],
 ['eva','Release clamps'],
 ['shade','Night side',974,-913,-740,0,0,-1370],
 ['planet','Epsilon III',...planetEye.toArray(),...planetAim.toArray(),0,1,0,46],
 ['gate','Jumpgate',...fromGate(-510,-230,-3030),...fromGate(0,-10,-650),0,1,0,54],
 ['oblique','Forward oblique',-2355,1002,1871,-370,408,-768,-.10852,.92642,-.36051,39.74],
 ['reverse','Aft oblique',-1997,1727,-9519,-488,602,-6636,.09351,.9194,.38204,38.79],
 ['agamemnon','Agamemnon arrival']
]
const catalogue=viewMenu(cameraViews,(id,coords)=>{
 menu.close()
 if(id==='flight'){returnToFlight();return}
 if(id==='layout'){if(!overview)toggleOverview();return}
 if(id==='agamemnon'&&observer?.id===id)return
 if(!startObserver(id))return
 if(id==='guns'){
  observer.clean=false
  grid.inspect()
  camera.fov=presetFov=46;camera.updateProjectionMatrix()
  return
 }
 if(id==='agamemnon'){
  observerEye.copy(camera.position);observerLook.copy(camera.quaternion)
  watchArrival()
  return
 }
 if(rotor.bay.shots[id]){
  hidden=false;bayView=id
  return
 }
 const aim=V(...coords.slice(3,6)),up=V(0,1,0)
 observerEye.fromArray(coords)
 if(coords.length>6){up.fromArray(coords,6);presetFov=coords[9]}
 camera.fov=presetFov??+$('fov').value
 observerLook.setFromRotationMatrix(new T.Matrix4().lookAt(observerEye,aim,up))
 camera.updateProjectionMatrix()
})
const arrivalView=catalogue.arrival
// The menu can reopen before the next render. Resolve the selected pose
// directly, including the rotating port frame, just as the renderer does.
function viewPose(eye,look){
 eye.copy(observer?observerEye:freeCam?freeEye:pos)
 look.copy(observer?observerLook:freeCam?freeLook:att)
 if(attachedViews.has(observer?.id)){
  eye.applyQuaternion(portRotation())
  look.premultiply(rotation)
 }
}
const transferPoint=V(),transferLook=new T.Quaternion()
function transferBlock(){
 if(battle.active)return 'End the simulation before relocating your fighter.'
 if(overview||bayView||observer?.id==='agamemnon'||!observer&&!freeCam)return 'Choose an exterior camera or free camera first.'
 if(observer&&!observer.framed&&['guns','fleet','sharlin','traffic','patrol'].includes(observer.id))return 'Let the tracking camera acquire its subject first.'
 viewPose(transferPoint,transferLook)
 if(obstructed(transferPoint))return 'Move the camera clear of the hull first.'
 return ''
}
$('flyHere').onclick=()=>{
 if(transferBlock())return
 menu.close()
 pos.copy(transferPoint);att.copy(transferLook)
 returnToFlight();normalLens()
 holdWindow=freeCam=separating=scaleView=external=hidden=markerOnly=guide=false
 vel.setScalar(0);spin.setScalar(0);engines.clear();mouse.set(0,0)
 nav.clear();exterior.invalidate();until=0
}
// Only these explicit flight starts reset the encounter.
function newFlight(id){
 reset(id==='approach');exterior.invalidate()
 if(id==='arrival'){
  pos.fromArray(fromGate(-850,430,-3350))
  att.setFromRotationMatrix(new T.Matrix4().lookAt(pos,V(...fromGate(-150,10,0)),V(0,1,0)))
  nav.gate()
  say('Hold W to approach the gate   •   Jump signal within 2 km',4200)
 }else if(id==='clearance'){
  pos.set(0,0,101);att.copy(portRotation());scaleView=external=true
 }else if(id==='window'){
  holdWindow=true;matchWindow()
  say('Holding 32 m from C&C   •   F2  C&C lookout   /   Thrust to release',4400)
 }
}
for(const b of document.querySelectorAll('[data-start]')){
 b.onclick=()=>{menu.close();newFlight(b.dataset.start)}
}
$('patrol').onclick=()=>{
 menu.close()
 if(startObserver('patrol'))observer.group=0
}
function togglePhoto(){
 if(walk||bayView==='launch')return
 document.exitPointerLock?.()
 drag=false;key.clear();mouse.set(0,0)
 if(photo.active)photo.stop()
 else photo.start(!external&&!observer&&!bayView,att)
}
function endSimulation(){
 if(!battle.active)return
 if(observer?.id==='battle'||overview?.parent==='battle')returnToFlight()
 battle.stop();nav.clear();cameraNav.clear();exterior.invalidate()
}
function launchScenario(kind,fly){
 const ongoing=battle.active&&battle.kind===kind&&!battle.result
 if(!ongoing){endSimulation();battle.start(kind)}
 if(!fly){startObserver('battle');return}
 holdWindow=false
 returnToFlight()
 if(ongoing&&battle.flying)return
 battle.join(pos,att)
 vel.set(0,0,0);spin.set(0,0,0);engines.clear();key.clear();mouse.set(0,0)
 separating=freeCam=external=scaleView=hidden=markerOnly=guide=false
 chaseAngle=0;presetFov=null;camera.fov=+$('fov').value;normalLens();exterior.invalidate()
 const foe=battle.closest(pos)
 if(foe)nav.lock(foe)
 else nav.clear()
 until=0
}
for(const [kind,watch,join] of [['raid','watchRaid','joinRaid'],['escort','watchFight','joinFight']]){
 $(watch).onclick=()=>{menu.close();launchScenario(kind,false)}
 $(join).onclick=()=>{menu.close();launchScenario(kind,true)}
}
$('endFight').onclick=()=>{endSimulation();menu.close()}
$('photograph').onclick=()=>{menu.close();togglePhoto()}
$('photoClose').onclick=togglePhoto
$('trafficView').onclick=()=>{menu.close();if(startObserver('traffic'))observer.clean=false}
const orders=document.querySelectorAll('#readiness [data-alert]')
const commandViews=new Set(['battle','watch','dome','spoke','mooring','service','traffic','port','guns','patrol'])
const stationShortcut=$('stationShortcut')
function canCommand(){return observer&&(bayView||commandViews.has(observer.id))}
stationShortcut.onclick=()=>dialog('cameras','alertView')
for(const [id,view] of [['inspectGrid','guns'],['observeBay','strut'],['observeCommand','watch'],['observePort','port']]){
 $(id).onclick=()=>catalogue.observe(view)
}
$('observeWing').onclick=()=>$('patrol').click()
$('launchWing').onclick=()=>{condition.dispatch();menu.close()}
for(const id of ['armGrid','stowGrid'])$(id).onclick=()=>{
 grid.orderAll(id==='armGrid');menu.close()
}
function reportOrders(){
 for(const b of orders)b.setAttribute('aria-pressed',String(+b.dataset.alert===condition.level))
 $('alertStatus').textContent=condition.status()
 const raised=grid.sites.filter(s=>s.progress===1).length
 $('gridStatus').textContent=raised+' / '+grid.sites.length+' deployed   ·   '+['Manual orders','Interceptors on alert','All mounts on alert'][condition.level]
 $('armGrid').disabled=$('stowGrid').disabled=condition.level===2
 const time=wingTime(),waiting=condition.queued||condition.level===2
 $('launchWing').disabled=time>=0||condition.level===2
 $('launchWing').textContent=condition.queued?'Cancel launch':'Launch patrol'
 $('observeWing').disabled=$('patrol').disabled
 $('wingStatus').textContent=time<0?(waiting?'Awaiting safe launch angle':'Six Starfuries ready for patrol'):
  time<7?'Launching from Cobra 0'+rotor.bay.number:time>46?'Returning to Dock 01':'Patrol in flight'
}
function reportBattle(){
 const raid=battle.kind==='raid',live=battle.active&&!battle.result
 $('endFight').hidden=!battle.active
 $('watchRaid').textContent=live&&raid?'Follow raid':'Watch raid'
 $('joinRaid').textContent=live&&raid&&battle.flying?'Resume fighter':'Fly Starfury'
 $('watchFight').textContent=live&&!raid?'Follow exercise':'Watch exercise'
 $('joinFight').textContent=live&&!raid&&battle.flying?'Resume fighter':'Fly escort'
 $('fightStatus').textContent=battle.active?
  (raid?'Station defence':'Convoy escort')+'   /   '+(battle.result||'In progress   ·   '+Math.floor(battle.time)+' s')+'   ·   Starting another scenario replaces this one.':
  'Difficulty   /   '+inputs.difficulty.selectedOptions[0].textContent+'     ·     Includes flashing lights'
 $('simView').classList.toggle('running',live)
}
for(const b of orders)b.onclick=()=>{
 condition.set(+b.dataset.alert)
 menu.close();exterior.invalidate()
}
$('fleetView').onclick=()=>{menu.close();startObserver('fleet')}
$('sharlinView').onclick=()=>{menu.close();startObserver('sharlin')}
$('profileView').onclick=()=>{
 menu.close();startObserver('profile')
 observerEye.set(-9600,-70,1600)
 observerLook.setFromRotationMatrix(new T.Matrix4().lookAt(observerEye,V(0,0,-2920),V(-.02356,1,0)))
 camera.fov=presetFov=profileLens()
 camera.updateProjectionMatrix()
}
$('replayTitle').onclick=()=>{
 menu.close();returnToFlight()
 replayLens={fov:camera.fov,zoom:camera.zoom}
 window.b5Title(null,'full',true);opening=window.b5Opening
}
function reportView(section){
 const blocked=transferBlock()
 $('flyHere').disabled=!!blocked
 $('flyHere').title=blocked
 $('trafficView').disabled=!ops.available('traffic')
 $('fleetView').disabled=!ops.available('fleet')
 $('sharlinView').disabled=!ops.available('sharlin')
 const cue=arrival.following?'Continue watching':arrival.active&&arrival.time<62?'Join the live arrival':arrival.active?'Replay the arrival':'Start the live arrival'
 catalogue.refresh(bayView||observer?.id||'flight',cue,wingTime()>=6.65&&wingTime()<patrolEnd,section)
 reportOrders();reportBattle()
 $('viewInfo').textContent=build+'   ·   '+view.width+' × '+view.height+'   ·   '+Number(camera.getEffectiveFOV().toFixed(2))+'°'
}
$('match').onclick=()=>{
 for(const [id,value] of Object.entries({res:'1080',fov:'60',exp:'115',shadows:true,stabilize:true,bloom:true,nebula:true,drone:true,closeShadow:true,detail:'1'})){
  if(id==='stabilize'&&!exterior.supported)continue
  if(typeof value==='boolean')$(id).checked=value
  else $(id).value=value
  if($(id).type==='range')showRange($(id))
  preferences.record($(id))
 }
 if(!$('aa').checked){$('aa').click();return}
 resize();prepareLayout();reportView();exterior.invalidate()
 $('match').textContent='Graphics reset'
}
$('views').onclick=()=>dialog('cameras')
function dialog(id,section){
 if(id==='archive'){id='cameras';section='nightView'}
 if(id==='cameras')reportView(section)
 key.clear();mouse.set(0,0);drag=false;document.exitPointerLock?.()
 if(id==='map'){
 $('routes').replaceChildren()
 for(let r of rooms){
 let b=document.createElement('button')
 b.innerHTML=r.name+'<span>'+r.sector+'  /  '+Math.round(route(r)[1])+' m</span>'
 b.onclick=()=>{target=r;menu.close();lock()};$('routes').append(b)
 }}
 for(let section of menu.querySelectorAll('section'))section.hidden=section.id!==id
 menu.showModal();menu.scrollTop=0
 if(id==='cameras')$('findView').focus({preventScroll:true})
 if(id==='settings')$('settings').scrollTop=0
}
$('help').onclick=()=>dialog(walk?'walking':'controls');$('gear').onclick=()=>dialog('settings')
$('directory').onclick=()=>dialog('map');$('close').onclick=()=>menu.close()
$('practice').onclick=()=>{menu.close();reset(true);lock()};$('visit').onclick=()=>{menu.close();disembark();lock()}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
function lock(){try{view.requestPointerLock()?.catch(()=>say('Drag to look   •   Arrow keys also steer'))}catch{say('Drag to look')}}
window.addEventListener('wheel',e=>{
 if(night.active){
  if(e.target===view){e.preventDefault();night.zoom(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1))}
  return
 }
 if(photo.active){if(e.target===view){e.preventDefault();photo.wheel(e.deltaY)}return}
 if(menu.open||walk||!(observer||external||arrival.following||bayView))return
 e.preventDefault()
 const amount=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1)
 zoom=T.MathUtils.clamp(zoom*Math.exp(-amount*.0016),.55,12)
 camera.zoom=zoom;camera.updateProjectionMatrix();exterior.invalidate()
},{passive:false})
view.onmousedown=e=>{if(e.button!==0||night.active&&night.mode==='film')return;drag=true;if(!photo.active&&!document.pointerLockElement)lock()}
window.onmouseup=()=>drag=false
document.onmousemove=e=>{if(!menu.open&&(drag||document.pointerLockElement===view)){mouse.x+=e.movementX;mouse.y+=e.movementY}}
window.onblur=()=>{key.clear();drag=false;mouse.set(0,0)}
window.onkeyup=e=>{
 if(e.code==='KeyF'&&!walk)mouse.set(0,0)
 key.delete(e.code)
}
window.onkeydown=e=>{
 let k=e.code
 if(night.active){night.event(e);return}
 if(photo.active){
  if(e.target.type==='range'&&/^(Arrow|Page|Home|End)/.test(k))return
  if(k==='Space'&&e.target.closest('#photoPanel'))return
  if(e.repeat)return
  if(k==='KeyP'||k==='Escape'){togglePhoto();return}
  if(k==='KeyH'){photo.hide();return}
  if(['F2','F1','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault()
  key.add(k);return
 }
 if(!menu.open&&!e.repeat&&!walk){
  if(k==='KeyP'){togglePhoto();return}
  if(k==='KeyT'&&inputs.tracker.checked){head.recenter();say('Head tracking centered');return}
  if(k==='F3'&&canCommand()){e.preventDefault();stationShortcut.click();return}
  if(k==='KeyJ'&&battle.active&&!battle.result){launchScenario(battle.kind,true);return}
  if(k==='KeyY'&&battle.flying&&!observer){nav.lock(battle.closest(pos));return}
 }
 if(k==='F2'&&!walk&&bayView!=='launch'){e.preventDefault();if(!e.repeat){if(menu.open)menu.close();else $('views').click()}return}
 if(['F1','AltLeft','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)&&!menu.open)e.preventDefault()
 if(menu.open){
  if(k==='F1'){e.preventDefault();menu.close()}
  else if(!$('cameras').hidden)catalogue.keydown(e)
  else if(k==='KeyM')menu.close()
  return
 }
 if(e.repeat)return
 key.add(k)
 if(k==='F1')$('help').click()
 if(!walk&&k==='KeyL'&&observer?.id!=='agamemnon'){toggleOverview();return}
 if(bayView){
  if(k==='KeyR')reset()
  else if(k==='Space'&&bayView!=='launch')beginRelease()
  else if(observer&&wingTime()<0&&/^Digit[1-4]$/.test(k)){
   rotor.bay.select(Number(k.at(-1))-1);exterior.invalidate()
  }
  else if(k==='KeyH')hidden=!hidden
  else if(k==='KeyV')returnToFlight()
  else if(k==='KeyB'&&observer){
   const views=['scale','fighter','eva','ramp','strut']
   bayView=views[(views.indexOf(bayView)+1)%views.length];normalLens();exterior.invalidate()
  }
  return
 }
 if(observer?.id==='agamemnon'){
  if(k==='KeyV')return returnToFlight()
  if(k==='KeyR')return reset()
  if(!arrival.following)return
  if(k==='Space')arrival.pause()
  if(k==='KeyH')arrival.toggleInfo()
  if(k==='ArrowLeft'||k==='ArrowRight'){
   arrival.seek(arrival.time+(k==='ArrowRight'?5:-5));exterior.invalidate()
  }
  return
 }
 if(observer){
  if(k==='KeyH'&&canCommand()&&!['guns','traffic'].includes(observer.id))observer.clean=!observer.clean
  if(k==='KeyB'&&overview){switchLayout();return}
  if(observer.id==='guns'){
   if(k==='Space')grid.toggle()
   if(k==='KeyB'||k==='ArrowLeft'||k==='ArrowRight'){
    grid.cycle(k==='ArrowLeft'||e.shiftKey?-1:1)
    key.delete(k);normalLens();exterior.invalidate()
   }
   if(k==='KeyH')observer.clean=!observer.clean
  }
  if(k==='KeyB'&&observer.id==='gate'&&!gateReserved()){
   ops.transit(e.shiftKey);exterior.invalidate()
  }
  if(observer.id==='traffic'){
   if(k==='KeyB'){ops.port.cycle();observer.follow=null;observer.framed=false;normalLens();exterior.invalidate()}
   if(k==='KeyH')observer.clean=!observer.clean
  }
  if(k==='KeyB'&&(observer.id==='fleet'||observer.id==='sharlin')&&inputs.visitors.value==='both'){
   startObserver(observer.id==='fleet'?'sharlin':'fleet')
  }
  if(k==='KeyB'&&observer.id==='patrol'){
   observer.group=1-observer.group;normalLens();exterior.invalidate()
  }
  if(!overview&&k==='KeyN'){cameraNav.select(true,e.shiftKey);markerOnly=true}
  if(k==='KeyR')reset()
  if(k==='KeyV')returnToFlight()
  return
 }
 if(k==='KeyH'){hidden=!hidden;markerOnly=false}
 if(walk){
 if(k==='KeyM')dialog('map')
 if(k==='KeyF'&&pos.distanceTo(V(22,1.68,0))<11)board()
 }else{
 if(k==='KeyI')$('inertia').click()
 if(k==='KeyR')reset()
 if(k==='KeyV')switchView()
 if(k==='KeyB')switchView(true)
 if(k==='KeyG'){guide=!guide;markerOnly=false;nav.clear()}
 if(k==='KeyN'){
  guide=false;markerOnly=hidden
  say(nav.select(freeCam,e.shiftKey),2200)
 }
 }
}
const down=k=>Number(key.has(k)),axis=(a,b)=>down(a)-down(b),rad=180/pi
function obstructed(p){return blocked(p)||(night.active?night.blocked(p):ops.blocked(p))}
// Coordinates in the rectangular port turn with the lower C&C spoke.
// Keep the world-space rails, fairings and fixed pier out of this frame.
function terminalContact(p,z,phase){
 const c=Math.cos(phase),s=Math.sin(phase)
 const x=Math.abs(c*p.x+s*p.y)/scale,y=(c*p.y-s*p.x)/scale
 if(rotor.gates.contact(x,y,z))return true
 if(x<3.69&&y< -4.47&&y> -17.91&&z>=924&&z<927.98)return true
 // Account for the fighter's half span and height through the smaller
 // stepped reveal. Farther aft the rectangular transfer tunnel widens.
 if(z>=923.35&&z<=928.85&&x<5.2&&Math.abs(y)<3.05)
  return x>2.93||Math.abs(y)>(x<.73?1.58:1.095)
 if(z>=captureZ&&z<923.35&&x<5.4&&Math.abs(y)<3.7)return x>3.69||Math.abs(y)>1.58
 if(z>=captureZ&&z<930&&x<3.69&&Math.abs(y)<1.58)return false
 if(z>927.9&&z<929.22&&x<8.55&&Math.abs(y)<5.13)return true
 if(z>923.4&&z<928.2&&Math.max(x,Math.abs(y))<20.6&&Math.min(x,Math.abs(y))<3.66)return true
 return false
}
const planetContact=p=>p.distanceToSquared(planetCentre)<(planetRadius+9)**2
const nearDrone=p=>serviceDrone.visible&&p.distanceToSquared(serviceDrone.position)<3.7**2
// Only the pilot's rounds are scored. The jumpgate and planet absorb
// them without charging a hit against the station.
function impactAt(p){
 if(stationContact(p))return 'station'
 if(night.active){
  if(night.friendly(p))return 'ships'
 }else{
  if(ops.blocked(p,0)||arrival.contact(p)||nearDrone(p))return 'ships'
  for(const c of rotor.bay.contacts)if(touchesShip(c,p))return 'ships'
  for(const c of battle.tracks)if(!c.hostile&&touchesShip(c,p))return 'ships'
 }
 if(planetContact(p)||gateContact(p))return 'other'
}
function blocked(p,phase=rotor.rotation.z){
 if(planetContact(p))return true
 if(gateContact(p)||!night.active&&arrival.contact(p))return true
 return stationContact(p,phase)
}
function stationContact(p,phase=rotor.rotation.z){
 if(p.z< -7700||p.z>650||Math.abs(p.x)>950||Math.abs(p.y)>1400)return false
 const x=Math.abs(p.x)/scale,y=p.y/scale,z=captureZ+p.z/scale,r=Math.hypot(x,y)
 if(rimContact(r,z))return true
 if(z>916&&z<937&&r<22){
  if(terminalContact(p,z,phase))return true
  if(z>=captureZ&&r<3.69)return false
 }
 if(z>277&&z<380){
  const upper=Math.min(70,25+(z-282)*.637)
  if((x<9&&y>18&&y<upper)||(Math.abs(y)<9&&x>18&&x<upper))return true
 }
 if(finContact(x,y,z))return true
 if(spineContact(x,y,z)||grid.contact(p))return true
 if(z>756&&z<924&&r<57&&bowContact(p.x/scale,y,z,phase))return true
 if(mooringContact(x,y,z)&&!(night.active&&night.stage.pierBreak.gone(p.x,z)))return true
 const wall=z>759?portProfile:profile
 const j=wall.findIndex(([end])=>end>=z)
 if(j<=0)return false
 const [a,b]=wall[j-1],[c,d]=wall[j]
 return r<b+(d-b)*(z-a)/(c-a)+.9
}
// A rotating brace may reach a stationary pilot. Carry the fighter by
// just this angular step to keep the last clear position in rotor space.
// Do not affect a pilot alongside the fixed pier or on final approach.
function turnHull(dt){
 const step=omega*dt
 rotor.rotation.z+=step
 if(!step)return
 if(holdWindow){matchWindow();return}
 if(release>=0&&release<detachAt)return
 const z=captureZ+pos.z/scale
 if(z<758||z>937||Math.hypot(pos.x,pos.y)>56*scale)return
 if(z>916){
  if(!terminalContact(pos,z,rotor.rotation.z))return
 }else if(z>912||!bowContact(pos.x/scale,pos.y/scale,z,rotor.rotation.z))return
 const c=Math.cos(step),s=Math.sin(step)
 const next=V(pos.x*c-pos.y*s,pos.x*s+pos.y*c,pos.z)
 if(!obstructed(next)){
  pos.copy(next)
  vel.set(0,0,0)
  say('Rotating hull contact   •   Thrust clear',1100)
 }
}
function rollError(){
 const up=V(0,1,0).applyQuaternion(att)
 return Math.atan2(up.x*Math.cos(rotor.rotation.z)+up.y*Math.sin(rotor.rotation.z),
  up.y*Math.cos(rotor.rotation.z)-up.x*Math.sin(rotor.rotation.z))
}
function angles(){
 const f=V(0,0,-1).applyQuaternion(att)
 const rate=pos.z<650&&pos.z>=0&&Math.hypot(pos.x,pos.y)<110?omega:0
 const drift=Math.hypot(vel.x+rate*pos.y,vel.y-rate*pos.x)
 return {aim:Math.acos(T.MathUtils.clamp(-f.z,-1,1))*rad,roll:rollError()*rad,drift}
}
const beforeVelocity=V(),beforeSpin=V(),engineForce=V(),engineTurn=V(),inverseAtt=new T.Quaternion()
function flight(dt,dx,dy){
 if(holdWindow){
  if(!dx&&!dy&&!['KeyW','KeyS','KeyA','KeyD','Space','ControlLeft','KeyQ','KeyE','KeyX'].some(down))return
  holdWindow=false
 }
 beforeVelocity.copy(vel);beforeSpin.copy(spin)
 let delta=V(-dy,-dx,axis('KeyQ','KeyE')*dt*1.15)
 const inertial=$('inertia').checked
 if(inertial&&$('angular').checked){
 spin.addScaledVector(delta,1.25)
 if(down('KeyC'))spin.setLength(Math.max(0,spin.length()-dt*4))
 delta.copy(spin).multiplyScalar(dt)
 }else spin.set(0,0,0)
 // Optional roll coupling only. No centring, steering or throttle input.
 if(guide&&inputs.rollAssist.checked&&pos.z>0&&pos.z<650&&Math.hypot(pos.x,pos.y)<110&&
    !down('KeyQ')&&!down('KeyE')&&V(0,0,-1).applyQuaternion(att).z<-.91){
  delta.z=T.MathUtils.clamp(rollError(),-.62*dt,.62*dt)
  spin.z=0
 }
 if(delta.lengthSq()>0)att.multiply(new T.Quaternion().setFromAxisAngle(delta.clone().normalize(),delta.length())).normalize()
 let thrust=V(axis('KeyD','KeyA'),axis('Space','ControlLeft'),axis('KeyS','KeyW')).applyQuaternion(att)
 if(separating&&release<detachAt+1.35&&!inertial&&!thrust.lengthSq()&&!down('KeyX')){
  // Complete the brief separation coast in direct mode unless the pilot takes over.
  engineForce.set(0,0,0);engineTurn.set(0,0,0)
  pos.addScaledVector(vel,dt)
  return
 }
 separating=false
 if(inertial){
  vel.addScaledVector(thrust,dt*(down('ShiftLeft')?85:down('AltLeft')?1.6:14))
  if(down('KeyX'))vel.setLength(Math.max(0,vel.length()-dt*36))
 }else{
  const speed=down('KeyX')?0:down('AltLeft')?9:down('ShiftLeft')?300:65
  vel.copy(thrust).normalize().multiplyScalar(speed)
 }
 // In inertial flight use just this step's impulse. Braking may oppose a
 // velocity that has no relation to where the pilot is currently looking.
 const step=Math.max(.0001,dt)
 inverseAtt.copy(att).invert()
 if(inertial){
  engineForce.subVectors(vel,beforeVelocity).applyQuaternion(inverseAtt).divideScalar(step)
  const force=engineForce.length()
  if(force>1e-6)engineForce.setLength(Math.min(1,Math.pow(force/85,.365)))
 }else{
  engineForce.copy(vel).applyQuaternion(inverseAtt)
  if(engineForce.lengthSq())engineForce.setLength(down('ShiftLeft')?1:down('AltLeft')?.22:.54)
  else if(down('KeyX')&&beforeVelocity.lengthSq())engineForce.copy(beforeVelocity).applyQuaternion(inverseAtt).setLength(-.79)
 }
 if(inertial&&$('angular').checked)engineTurn.subVectors(spin,beforeSpin).multiplyScalar(.47/step)
 else engineTurn.copy(delta).multiplyScalar(.54/step)
 engineTurn.clampLength(0,.89)
 engines.fire(dt,engineForce,engineTurn)
 const n=Math.max(1,Math.ceil(vel.length()*dt/2))
 for(let i=0;i<n;i++){
 let next=pos.clone().addScaledVector(vel,dt/n)
 if(!night.active&&ops.wait&&pos.z>194&&next.z<=194&&Math.hypot(next.x,next.y)<64){
  vel.set(0,0,0);say(condition.closed?'Station alert   •   Port closed':'Hold at 194 m   •   Port occupied',2400);return
 }
 if(pos.z>0&&next.z<=0&&Math.hypot(next.x,next.y)<35){
 const offset=portPoint(next.clone())
 const {aim,roll,drift}=angles()
 if(!night.active&&!ops.wait&&Math.abs(offset.x)<=22&&Math.abs(offset.y)<=9&&aim<=8&&Math.abs(roll)<=10&&drift<2&&-vel.z<=12){disembark();return}
 say(condition.closed?'Port closed   •   Back out of the collar':'Docking denied   •   Check alignment, speed and drift',4000);vel.set(0,0,inertial?3:0);return
 }
 if(obstructed(next)){
  say(planetContact(next)?'Epsilon III   •   Surface limit':'Hull contact   •   Thrust away to clear')
  vel.set(0,0,0);return
 }
 pos.copy(next)
 }
}
function walking(dt,dx,dy){
 yaw-=dx;pitch=T.MathUtils.clamp(pitch-dy,-1.51,1.51)
 att.setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'))
 let v=V(axis('KeyD','KeyA'),0,axis('KeyS','KeyW')).normalize().applyAxisAngle(V(0,1,0),yaw).multiplyScalar(dt*(down('ShiftLeft')?7:2.6))
 for(let k of ['x','z']){let prev=pos[k];pos[k]+=v[k];if(!free(pos))pos[k]=prev}
 pos.y=eye(pos)
}
function project(p,edge=true){
 let a=p.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert())
 let f=camera.zoom*H/2/Math.tan(camera.fov/rad/2),x=a.x*f/Math.max(.001,-a.z),y=-a.y*f/Math.max(.001,-a.z)
 if(a.z>=0&&Math.abs(x)+Math.abs(y)<1)y=H
 let m=Math.max(1,Math.abs(x)/(W*.36),Math.abs(y)/(H*.24))
 return m>1&&!edge?null:[W/2+x/m,H/2+y/m,m>1]
}
let last=performance.now(),frames=0,count=last,rate=0
let opening=window.b5Opening,ready=false
if(!opening)$('opening')?.remove()
let replayLens=null,warningIn=0,nextCheck=0
function prediction(t,state){
 if(!state.seated||state.turned||state.walk)return
 const track=state.contact
 if(inputs.vectorAid.checked&&track?.relative&&state.marker&&!state.marker[2]){
  const r=track.point.clone().sub(pos),v=track.relative.clone().negate()
  const eta=intercept(r,v,Math.max(80,vel.length()))
  const lead=eta>0&&eta<180?track.point.clone().addScaledVector(v,eta):null
  state.intercept=lead&&project(lead,false)
  state.eta=eta
  state.vector=project(track.point.clone().addScaledVector(v,Math.min(8,.35*track.range/Math.max(1,v.length()))),false)
 }
 if(inputs.warning.checked&&vel.length()>8){
  if(t>=nextCheck){
   warningIn=0;nextCheck=t+110
   const p=V()
   const step=Math.min(.2,7/vel.length())
   for(let d=step;d<Math.min(6,step*260);d+=step){
    if(blocked(p.copy(pos).addScaledVector(vel,d),rotor.rotation.z+omega*d)||ops.blocked(p)){warningIn=d;break}
   }
   for(const a of localTracks){
    if(!a.active)continue
    const gap=a.point.clone().sub(pos),speed=vel.clone().sub(a.velocity)
    const eta=gap.dot(speed)/speed.lengthSq()
    if(eta>0&&eta<6&&gap.addScaledVector(speed,-eta).length()<a.radius+8)warningIn=warningIn?Math.min(eta,warningIn):eta
   }
  }
  state.warning=warningIn
 }
}
let holdBefore,guideBefore,separationBefore
const night=!$('nightBar')?{active:false}:(await import('./battle/night.js')).historicalBattle({renderer,space,world,stars,rotor,grid,camera,menu,ctx,inputs,pos,vel,att,spin,
 craft,cabin,engines,engineForce,engineTurn,key,mouse,flight,flyCamera,impactAt,
 detail(height,quality,fullDetail){
  world.visible=frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsSphere(stationVolume)
  if(world.visible)updateDetail(height,quality,true,fullDetail)
 },
 views:()=>dialog('cameras'),trigger:()=>drag,release:()=>{drag=false},
 before(){
  holdBefore=holdWindow;guideBefore=guide;separationBefore=separating
  holdWindow=guide=separating=false
  exterior.invalidate()
 },
 restore(){
  holdWindow=holdBefore;guide=guideBefore;separating=separationBefore
  if(release>=0)rotor.bay.cycle(release,pos,att,vel)
  condition.restore()
  exterior.invalidate();until=0;last=performance.now()
 }
})
function tick(t,stamp=t){
 const elapsed=Math.max(0,(t-last)/1000)
 let dt=Math.min(.06,elapsed);last=t
 const shortcutHidden=!canCommand()||photo.active||night.active||!!opening||(bayView?hidden:observer.clean)
 if(stationShortcut.hidden!==shortcutHidden)stationShortcut.hidden=shortcutHidden
 const splitHidden=!overview||photo.active||night.active||!!opening
 if(splitButton.hidden!==splitHidden)splitButton.hidden=splitHidden
 if(menu.open){frames=0;count=t;return}
 if(night.active){night.tick(t,elapsed);return}
 // Sample the camera on the display timeline, independent of when this
 // callback ran relative to other main-thread work on the same refresh.
 const travel=opening?.frame(stamp,arrival.ship,previews)
 const motionDt=dt
 if(photo.paused||opening?.replay||opening?.preparing)dt=0
 const simDt=dt===0?0:Math.min(.25,elapsed)
 if(opening&&travel===undefined){
  scenes.clear()
  opening=null
  camera.fov=replayLens?.fov??+$('fov').value;camera.zoom=replayLens?.zoom??1
  replayLens=null;camera.updateProjectionMatrix()
  exterior.invalidate()
 }
 let speed=$('sens').value*.00039
 let dx=mouse.x*speed+axis('ArrowRight','ArrowLeft')*dt,dy=mouse.y*speed+axis('ArrowDown','ArrowUp')*dt
 mouse.set(0,0)
 if(photo.active){flyCamera(motionDt,dx,dy,photo.eye,photo.look);dx=dy=0}
 if(!walk){
  orbit(dt,travel)
  const hullDt=arrival.following?(arrival.paused?0:simDt):dt
  ops.update(travel===undefined?hullDt:0,pos,guide,gateReserved()||battle.raiding,release>12||condition.time>=0&&condition.level!==2,rotor.rotation.z+hullDt*omega,condition.level,rotor.gates.fraction>0,battle.raiding)
  turnHull(hullDt)
  advanceBay(hullDt)
  condition.step(hullDt,pos,release,ops.port.busy)
 }
 const inspecting=observer?.id==='guns'
 grid.flight(dt,dx,dy,inspecting?observerEye:null,observerLook)
 if(battle.active&&dt>0)battle.update(dt,pos,vel,att,battle.flying&&!observer&&!photo.active&&!freeCam&&(drag||key.has('KeyZ')),camera)
 const watching=observer?.id==='agamemnon'
 if(entered&&!arrival.active)requestArrival()
 if(watching&&arrival.active&&!arrival.following)watchArrival()
 const pilot=cabin&&!photo.active&&!walk&&!observer&&!bayView&&!hidden&&!external&&!arrival.following
 const looking=pilot&&key.has('KeyF')
 if(pilot)cabin.track(dx,dy,dt,looking,head.update(dt))
 else cabin?.reset()
 if(looking)dx=dy=0
 if(!photo.paused&&arrival.update(simDt)&&arrival.following)exterior.invalidate()
 if(!walk&&dt>0&&arrival.sweep(pos,vel))say('Agamemnon   •   Hull contact',1100)
 if(arrival.following){
  dt=arrival.paused?0:simDt
  arrival.camera(camera.position,camera.quaternion,camera)
 }
 else if(bayView)rotor.bay.shot(bayView,camera,release)
 else if(observer){
  if(observer.id==='traffic'||observer.id==='fleet'||observer.id==='sharlin'){
   if(!ops.available(observer.id))returnToFlight()
   else followShip(dt,dx,dy)
  }
  else if(observer.id==='battle'){
   if(battle.shot(camera))exterior.invalidate()
   observerEye.copy(camera.position);observerLook.copy(camera.quaternion)
  }else if(observer.id==='patrol'){
   if(!followWing(rotor.bay.cells,observer.group,observerEye,observerLook)){
    observer.group=1
    if(!followWing(rotor.bay.cells,1,observerEye,observerLook)&&wingTime()<0)returnToFlight()
   }
  }else if(!overview&&!watching&&!inspecting&&!photo.active){
   if(observer.id==='watch')observerLook.multiply(new T.Quaternion().setFromEuler(new T.Euler(-dy,-dx,0,'YXZ'))).normalize()
   else flyCamera(dt,dx,dy,observerEye,observerLook)
  }
 }
 else if(photo.active||travel!==undefined){/* Independent lens. Leave flight state untouched. */}
 else if(freeCam)flyCamera(dt,dx,dy)
 else if(walk)walking(dt,dx,dy)
 else{
  const previous=pos.clone()
  flight(dt,dx,dy)
  if(!walk)checkGate(previous,pos)
 }
 if(overview&&overview.ready&&!photo.active&&layoutCamera(overview,observerEye,observerLook,camera,elapsed))exterior.invalidate()
 camera.near=(walk||observing) ? .045 : .42;camera.far=walk?150:spaceFar;camera.updateProjectionMatrix()
 if(!arrival.following&&!bayView){
  viewPose(camera.position,camera.quaternion)
  if(observer)observer.framed=true
 }
 const seated=pilot&&!walk
 const entry=travel!==undefined?scenes.frame(travel,inputs.formation.checked,+$('fov').value):1
 if(seated&&travel===undefined)cabin.orient(camera)
 craft.visible=travel===undefined&&!walk&&(photo.active||!!observer||external||arrival.following)
 if(craft.visible){
 craft.position.copy(pos);craft.quaternion.copy(att)
 if(!photo.active&&!freeCam&&!observer&&!arrival.following){
 const chase=chaseAngles[chaseAngle]
 camera.position.add((scaleView?V(0,0,92):chase.offset.clone()).applyQuaternion(att))
 arrival.boom(pos,camera.position)
 if(!scaleView&&chase.rotation)camera.quaternion.multiply(chase.rotation)
 }
 }
 if(photo.active)photo.apply()
 camera.updateMatrixWorld()
 engines.show(camera)
 let marker,caption,contact,msg='',near=false
 if(walk){
 const region=interior.update(pos,+$('lights').value).toUpperCase()
 if($('region').textContent!==region)$('region').textContent=region
 if(target){
 let [point,d]=route(target);marker=project(point);caption=target.name+'  '+Math.round(d)+' m'
 if(d<1.6){say(target.name);target=null}
 }
 if(pos.distanceTo(V(22,1.68,0))<11)msg='F   Board Starfury'
 }else{
 seconds+=dt;skyDome.position.copy(camera.position)
 moveTraffic(seconds,$('nebula').checked,$('drone').checked)
 if(!overview&&!arrival.following)contact=observer?cameraNav.track(camera.position,vel,true):nav.track(freeCam?camera.position:pos,vel,freeCam)
 if(contact){
  marker=project(contact.point)
  const d=contact.range
  caption=contact.label+'  /  '+(d>=1000?(d/1000).toFixed(2)+' km':Math.round(d)+' m')
 }else if(guide&&!arrival.following){
 let a=pos.z<0||Math.hypot(pos.x,pos.y)>Math.max(45,pos.z*.35)?V(0,0,650):V()
 if(pos.z<0){
 let radial=V(pos.x,pos.y,0)
 if(radial.length()<1)radial.x=1
 a=radial.setLength(1650);a.z=pos.z<-1500&&Math.hypot(pos.x,pos.y)<1450?pos.z:650
 }
 if((inputs.portControl.checked||condition.closed)&&a.z===0){
  const hold=ops.wait
  const approach=hold?204:pos.z>412?330:pos.z>202?118:0
  a.set(0,0,approach)
  caption=(hold?'HOLD':approach?'GATE '+(approach===330?'A':'B'):'DOCK 01')+'  /  '+Math.round(pos.distanceTo(a))+' m'
 }else caption=a.z?'APPROACH  /  '+Math.round(pos.distanceTo(a))+' m':'DOCK 01'
 marker=project(a)
 }
 }
 if(walk)interior.renderGarden(renderer,camera)
 if(walk&&$('effects').checked&&context.getExtension('EXT_color_buffer_float'))shaded(interior.scene,camera,$('aa').checked)
 else if(walk)renderer.render(interior.scene,camera)
 else if(overview)drawLayout(overview.spread,drawFlight)
 else drawFlight()
 if(photo.active){photo.capture();return}
 frames++;if(t-count>500){rate=Math.round(frames*1000/(t-count));count=t;frames=0}
 const data={seated,contact,localTracks,clock:ops.clock,wait:ops.wait,cleared:ops.cleared,wingmen:rotor.bay.contacts,wingTime:wingTime(),freeCam,markerOnly:markerOnly&&hidden&&!!contact,gateEnergy:arrival.energy||ops.energy,force:engineForce,turn:engineTurn,turned:seated&&cabin.turned,pods:engines.gauges,inertial:$('inertia').checked,spin:spin.length()*rad,walk,guide,external,hidden:hidden||!!bayView||arrival.following,marker,caption,rate:$('fps').checked?rate:0,speed:vel.length(),ship:pos,dist:pos.length(),forward:-vel.z,velocity:vel.length()>.01?project(pos.clone().addScaledVector(vel,500),false):null,...angles()}
 data.entry=entry
 data.closed=condition.closed
 if(!walk&&condition.active&&(!battle.flying||observer||freeCam))data.alert=condition.status()
 data.stationAngle=rotor.rotation.z
 data.offset=portPoint(pos.clone())
 if(guide&&inputs.portControl.checked&&!hidden&&pos.z>113&&pos.z<2150){
  const markers=[]
  for(let z of [118,330,650]){
   if(pos.z<z+22||ops.wait&&z<204)continue
   const frame=[[-23,10],[23,10],[23,-10],[-23,-10]].map(([x,y])=>project(V(x,y,z).applyQuaternion(portRotation()),false))
   if(frame.every(Boolean))markers.push(frame)
  }
  data.corridor=markers
 }
 if(travel===undefined)prediction(t,data)
 if(seated)cabin.render(renderer,camera,att,data,arrival.ship,t,dt)
 if(travel!==undefined)return
 if(!ready){
  $('build').title=parts.toLocaleString('en-US')+' exterior parts loaded'
  ready=true
  prepareLayout()
 }
 instruments(ctx,W,H,data)
 if(battle.active&&!freeCam&&(!observer&&!hidden||observer?.id==='battle'))battle.paint(ctx,W,H,project,!!observer||!battle.flying)
 if(arrival.following)arrival.overlay(ctx,W,H)
 if(overview)layout(ctx,camera,W,H,scale,rotor.rotation.z,overview)
 const mode=arrival.following?(arrival.replaying?'replay':'watching'):arrival.active?(arrival.time<62?'live':'holding'):'idle'
 if(arrivalView.dataset.mode!==mode)arrivalView.dataset.mode=mode
 const locked=document.pointerLockElement===view
 document.querySelector('header').style.visibility=hidden||arrival.following||seated&&locked?'hidden':''
 $('prompt').classList.toggle('cabin',!!seated)
 $('prompt').classList.toggle('inspection',inspecting||observer?.id==='traffic')
 const prompt=observer?.id==='traffic'?(observer.clean?'':ops.port.caption()):inspecting?(observer.clean?'':grid.caption()):battle.flying&&!observer?'':watching&&!arrival.following?(retryAt>performance.now()?'Agamemnon unavailable   •   Retrying   /   V  Resume':'Preparing Agamemnon…   /   V  Resume'):bayView&&observer?(!hidden?'Cobra 0'+rotor.bay.number+(condition.level===2||condition.time>=0||condition.queued||battle.active?'   /   '+condition.status():(release<0?'   /   1–4  Select':'')+'   /   Space  Launch')+'   /   B  Views   /   V  Resume   /   H  Hide':''):hidden||arrival.following?'':t<until?notice:msg||(!document.pointerLockElement&&!drag?(walk?'Click to look   •   M  Directory':seated?'Click to fly   •   F  Look   •   N  Target   •   G  Dock':freeCam?'Free camera   •   V  Cockpit':'Click to fly   •   V  Cameras   •   G  Docking guide'):'')
 if($('prompt').textContent!==prompt)$('prompt').textContent=prompt
}
startFrames(tick,context,$("vsync"),menu,()=>!!opening)
// Wait for the flight deck to paint before starting the background transfer.
requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(prepareArrival,220)))
