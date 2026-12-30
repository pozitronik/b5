import {hasAsset} from '../assets.js'
import {loadBinary} from '../resources.js'
import {T,V,pi} from '../render/model.js'
import {loadCruisers} from './nightHulls.js'
import {furyMuzzle} from './nightFire.js'
import {makeStage} from './nightStage.js'
import {spaceFar} from '../world/orbit.js'
import {projection} from './nightEffects.js'
import {ceaseFire,primusCease} from '../station/defenceGrid.js'
import {chapters,endTime,drawShotGuide} from './nightShots.js'
import {hasComms,prepareComms,drawComms} from './nightComms.js'

const $=id=>document.getElementById(id)
const seconds=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const clamp=T.MathUtils.clamp
const Z=V(0,0,-1),up=V(0,1,0)
const hasSound=hasAsset('sounds/night.mp3')
async function soundtrack(){
 if(!hasSound)return null
 const data=await loadBinary('sounds/night.mp3')
 if(!data.ok)throw Error('Missing night.mp3')
 return new Blob([await data.arrayBuffer()],{type:'audio/mpeg'})
}

// Real-time escort. An actual mesh-volume hit is recorded in the enemy's
// local frame so the flash rides with the rotating hull. The episode's
// outcome remains fixed and no hits carry over into a replay.
function engagement(context){
 const {pos,att,vel,spin,engines,inputs}=context
 const shots=[],hits=[]
 const score={enemy:0,ships:0,station:0}
 let next=0,hostile=0,cooldown=0,hitTime=-1,hp=100
 function clear(){
  next=hostile=cooldown=0;hitTime=-1;hp=100;shots.length=hits.length=0
  score.enemy=score.ships=score.station=0
 }
 function spawn(stage,t){
  clear()
  // Before the jump, stay on station patrol. A fighter joining from
  // Babylon 5 can't acquire a contact through Epsilon III.
  if(t<21)pos.set(-1310,690,1700)
  else pos.set(-186,132,925).applyQuaternion(stage.P.quaternion).add(stage.P.position)
  att.setFromRotationMatrix(new T.Matrix4().lookAt(pos,t<21?stage.start:stage.P.position,up))
  vel.set(0,0,0);spin.copy(vel);engines.clear()
 }
 function fire(t,stage,trigger,dt){
  const {p,P,fx}=stage
  const target=P.position
  // The last station salvo has arrived. Clear any remaining pilot and
  // counterfire tracers, preserving the pilot's score and damage state.
  if(t>=ceaseFire)shots.length=0
  if(t<ceaseFire&&trigger&&t>=next&&hp>0&&dt>0){
   next=t+.165
   const dir=Z.clone().applyQuaternion(att)
   if(p.track.active&&inputs.assist.checked){
    const aim=target.clone().addScaledVector(p.track.velocity,pos.distanceTo(target)/1920).sub(pos).normalize()
    if(dir.dot(aim)>.997)dir.lerp(aim,.59).normalize()
   }
   const velocity=dir.clone().multiplyScalar(1920).add(vel)
   for(const s of [-1,1]){
    const point=furyMuzzle(s).applyQuaternion(att).add(pos)
    shots.push({born:t,point,v:velocity,friend:true})
   }
  }
  if(t>194.61&&p.track.active&&t>=hostile&&t<primusCease&&hp>0&&dt>0&&pos.distanceTo(target)<3600){
   const reply=stage.fire.counter(t,pos,vel)
   if(reply)shots.push(reply)
   hostile=t+1.17
  }
  for(let i=shots.length-1;i>=0;i--){
   const bolt=shots[i],age=t-bolt.born
   if(age>4.8||age<0||!bolt.friend&&t>=primusCease){shots.splice(i,1);continue}
   if(!bolt.friend&&age<.164)stage.fire.flash(fx,bolt.muzzle,bolt.v.clone().normalize(),age,true)
   const a=bolt.point,b=a.clone().addScaledVector(bolt.v,dt)
   let struck=false
   const n=Math.max(1,Math.ceil(b.distanceTo(a)/3)),q=V()
   for(let k=1;k<=n;k++){
    q.lerpVectors(a,b,k/n)
    if(bolt.friend){
     if(p.contains(q)){
      struck=true;score.enemy++;hitTime=t
      hits.push({t,q:P.worldToLocal(q.clone())})
      break
     }
     const kind=context.impactAt(q)
     if(kind){
      struck=true
      if(kind==='station'||kind==='ships')score[kind]++
      hits.push({t,point:q.clone()})
      break
     }
    }
    if(!bolt.friend&&pos.distanceToSquared(q)<64){
     struck=true
     if(inputs.damage.checked){hp=Math.max(0,hp-13);cooldown=t+.34}
     break
    }
   }
   if(struck){shots.splice(i,1);continue}
   const tint=bolt.friend?0x57dfff:0xff531b
   const w=Math.max(.21,b.distanceTo(pos)*.00145)
   fx.line(b,b.clone().addScaledVector(bolt.v,-Math.min(age+.006,.022)),w,tint,4)
   fx.glow(b,11*w,tint,3);a.copy(b)
  }
  for(let i=hits.length-1;i>=0;i--){
   const h=hits[i]
   if(t-h.t>.74)hits.splice(i,1)
   else fx.burst(h.point??P.localToWorld(h.q.clone()),t-h.t,h.point?7:16,14+i,.74)
  }
 }
 function hud(c,W,H,t,camera,track){
  c.save()
  if(cooldown>t){
   c.fillStyle='rgba(255,48,21,'+((cooldown-t)*.36)+')';c.fillRect(0,0,W,H)
  }
  const w=Math.min(W/2-28,351),x=W/2,y=H/2
  c.translate(x,y);c.strokeStyle=t-hitTime<.2?'#ffd852':'#7df6ed';c.lineWidth=1.5
  c.beginPath()
  for(let i=0;i<4;i++){c.moveTo(5,0);c.lineTo(15,0);c.rotate(pi/2)}
  c.stroke()
  c.font='600 13px Consolas,monospace';c.textAlign='center'
  c.shadowBlur=4;c.shadowColor='#000';c.fillStyle=hp<30?'#ff7358':'#92fff4'
  c.fillText('HULL '+hp+'%    /    ENEMY HITS '+score.enemy+'    /    '+Math.round(vel.length())+' M/S',0,-y*.61)
  c.fillStyle=score.ships||score.station?'#ff9880':'#b1c5d6'
  c.fillText('FRIENDLY SHIPS '+score.ships+'    /    STATION '+score.station,0,-y*.61+18)
  if(!hp)c.fillText('FIGHTER DISABLED    /    J  RETURN TO FILM',0,-41)
  else if(t>=ceaseFire)c.fillText('CEASE FIRE',0,-41)
  else if(track?.active){
   const p=track.point.clone().project(camera)
   const nx=clamp(p.x*x,-w,w),ny=clamp(-p.y*y,-.45*y,.42*y)
   c.strokeStyle=c.fillStyle=track.hostile?'#ff8269':'#7ffff9'
   if(p.z>1)c.fillText('TURN BACK    /    '+track.label,0,-y*.48)
   else{
    c.translate(nx,ny);c.beginPath();c.moveTo(0,-10);c.lineTo(10,0);c.lineTo(0,10);c.lineTo(-10,0);c.closePath();c.stroke()
    c.fillText(track.label+'   '+Math.round(pos.distanceTo(track.point))+' M',0,29)
   }
  }
  c.restore()
 }
 return {spawn,clear,fire,hud,score,get alive(){return hp>0}}
}

export function historicalBattle(context){
 const {renderer,camera,menu,ctx,inputs,rotor,pos,att,vel,spin,key,mouse,craft,cabin,engines,engineForce,engineTurn}=context
 const bar=$('nightBar'),chapter=$('nightChapter'),progress=$('nightSeek'),audio=new Audio()
 const toolbar=$('nightHint'),play=$('nightPause')
 const summary='04:40   ·   '+(hasSound?'English soundtrack':'Silent')+'   ·   Includes flashing lights'
 $('nightLoad').textContent=summary
 for(const el of [$('nightAudio'),$('nightLevel'),inputs.nightSound,inputs.nightVolume])
  el.disabled=!hasSound
 $('nightComms').disabled=inputs.nightPortraits.disabled=!hasComms
 const escort=engagement(context),post=projection(renderer)
 let stage,building,audioUrl,failed=false,live=false,loading=false,mode='film',paused=true,clock=0,previous=0
 let showUntil=0,hide=false,seeking=false,restartSeek=false,chase=false,locked,overlay=true,guide=false,snapshot
 let userZoom=1,serial=0
 for(const [t,name] of chapters)chapter.add(new Option(seconds(t)+'  '+name,String(t)))
 function sound(){
  audio.muted=!inputs.nightSound.checked
  audio.volume=+inputs.nightVolume.value/100
  $('nightLevel').value=inputs.nightVolume.value
  $('nightAudio').textContent=!hasSound?'Silent':failed?'Retry audio':audio.muted?'Unmute':'Mute'
  $('nightComms').setAttribute('aria-pressed',String(inputs.nightPortraits.checked))
 }
 function option(el,v){
  if(el.type==='checkbox')el.checked=v
  else el.value=v
  el.dispatchEvent(new Event('input',{bubbles:true}));sound()
 }
 function wake(){
  showUntil=performance.now()+3100;hide=false;bar.classList.remove('quiet')
 }
 function controls(){
  const film=mode==='film',pilot=mode==='pilot'
  play.textContent=clock>=endTime?'Replay':paused?'Play':'Pause'
  $('nightFree').textContent=mode==='free'?'Film':'Free camera'
  $('nightJoin').textContent=pilot?'Film':'Fly Starfury'
  $('nightStatus').textContent=film?'Cinematic':pilot?chase?'Starfury  /  Chase':'Starfury  /  Cockpit':'Free camera'
  toolbar.textContent=failed?'Audio unavailable. Select Retry audio to resume sound.':film?
   'Space  Pause    ·    ← →  Seek    ·    V  Free camera    ·    J  Fly    ·    G  Shot guide    ·    K  Portraits    ·    M  Mute    ·    H  Hide    ·    Esc  Exit':
   pilot?'WASD  Thrust    ·    Z / mouse  Fire    ·    Y  Primus    ·    N  Cycle target    ·    V  Camera    ·    J  Film    ·    P  Pause    ·    Esc  Exit':
   'WASD  Move    ·    Space / Ctrl  Rise / descend    ·    Shift  Boost    ·    Drag  Look    ·    V  Film    ·    P  Pause    ·    Esc  Exit'
  sound();wake()
 }
 function resetInput(){
  key.clear();mouse.set(0,0);context.release();document.exitPointerLock?.()
  if(bar.contains(document.activeElement))document.activeElement.blur()
 }
 function switchMode(next,init=false){
  resetInput()
  mode=next;chase=false;userZoom=1;overlay=true;engines.clear()
  if(mode==='pilot'){
   escort.spawn(stage,clock)
   locked=stage.p.track.active?stage.p.track:null
  }
  if(!init)controls()
 }
 async function prepare(){
  if(stage)return
  if(!building)building=Promise.all([loadCruisers(),soundtrack().catch(()=>null),
   prepareComms().catch(()=>{$('nightComms').disabled=true;$('nightComms').title='Portraits unavailable'})
  ]).then(([assets,blob])=>{
   if(blob){
    audioUrl=URL.createObjectURL(blob);audio.src=audioUrl;audio.preload='auto'
   }else failed=hasSound
   stage=makeStage(context,assets)
  }).catch(e=>{building=null;throw e})
  await building
 }
 function startAudio(){
  if(!audioUrl||failed||clock>=280||paused)return
  const id=++serial
  audio.currentTime=clock
  audio.play().catch(()=>{
   if(id===serial&&live&&!paused){failed=true;controls()}
  })
 }
 function pause(value){
  paused=value;serial++;audio.pause()
  if(!value)startAudio()
  controls()
 }
 function seek(value){
  clock=clamp(value,0,endTime);previous=clock
  if(!failed&&audioUrl)audio.currentTime=Math.min(clock,280)
  stage.move(clock)
  if(mode==='pilot')switchMode('pilot')
  if(!paused){audio.pause();startAudio()}
  if(clock>=endTime)pause(true)
  wake()
 }
 function stop(){
  if(!live)return
  live=false;paused=true;seeking=restartSeek=false;serial++;audio.pause();resetInput()
  bar.hidden=true;document.body.classList.remove('history')
  stage.leave();post.release()
  for(const [out,saved] of snapshot.values)out.copy(saved)
  camera.fov=snapshot.fov;camera.zoom=snapshot.zoom;camera.aspect=innerWidth/innerHeight
  camera.near=snapshot.near;camera.far=snapshot.far;camera.updateProjectionMatrix()
  renderer.shadowMap.enabled=snapshot.shadow
  context.restore();cabin?.reset();engines.clear()
  ctx.clearRect(0,0,innerWidth,innerHeight)
 }
 async function start(at,join=false,fullDetail=false){
  if(live||loading)return
  const buttons=document.querySelectorAll('.nightActions button')
  loading=true;buttons.forEach(b=>b.disabled=true)
  $('nightLoad').textContent='Preparing battle…'
  try{
   await prepare()
   if(!menu.open||$('cameras').hidden||$('archive').hidden){
    $('nightLoad').textContent=summary
    return
   }
   context.before()
   snapshot={values:[pos,att,vel,spin,engineForce,engineTurn,camera.position,camera.quaternion].map(o=>[o,o.clone()]),
    fov:camera.fov,zoom:camera.zoom,near:camera.near,far:camera.far,shadow:renderer.shadowMap.enabled}
   renderer.shadowMap.enabled=false
   stage.enter(fullDetail);live=true;clock=at;previous=clock;paused=true
   stage.move(clock)
   switchMode(join?'pilot':'film',true)
   menu.close();document.body.classList.add('history');bar.hidden=false
   // Render the first pose and allocate the film target before starting sound.
   tick(performance.now(),0)
   pause(false)
  }catch(e){
   if(live)stop()
   $('nightLoad').textContent='Unable to start the battle. '+e.message
   console.error(e)
  }finally{
   loading=false;buttons.forEach(b=>b.disabled=false)
   if(live)$('nightLoad').textContent=summary
  }
 }
 function toggle(){
  if(clock>=endTime)seek(0)
  pause(!paused)
 }
 function event(e){
  const k=e.code
  if(e.target===chapter&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Enter'].includes(k))return
  if(e.target?.type==='range'&&['ArrowLeft','ArrowRight','Home','End'].includes(k))return
  if(e.target?.tagName==='BUTTON'&&(k==='Space'||k==='Enter'))return
  if(['F1','F2','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','AltLeft','Escape'].includes(k))e.preventDefault()
  if(e.repeat)return
  key.add(k)
  if(k==='Escape'||k==='KeyR'||k==='F2'){
   stop()
   if(k==='F2')context.views()
  }else if(k==='KeyH'){
   if(mode==='pilot')overlay=!overlay
   if(hide)wake();else{hide=true;bar.classList.add('quiet')}
  }else if(k==='KeyP'||k==='Space'&&mode==='film')toggle()
  else if(k==='KeyG'&&mode==='film')guide=!guide
  else if(k==='KeyK')$('nightComms').click()
  else if(k==='KeyM')$('nightAudio').click()
  else if(k==='KeyV'){
   if(mode==='pilot'){chase=!chase;userZoom=1;controls()}
   else switchMode(mode==='film'?'free':'film')
  }else if(k==='KeyJ')switchMode(mode==='pilot'?'film':'pilot')
  else if(k==='KeyI'&&mode==='pilot')$('inertia').click()
  else if(k==='KeyY'&&mode==='pilot')locked=stage.p.track
  else if(k==='KeyN'&&mode==='pilot'){
   const alive=stage.tracks.filter(a=>stage.visible(pos,a))
   locked=alive[(alive.indexOf(locked)+1)%alive.length]??null
  }else if(k==='Home')seek(0)
  else if(k==='End')seek(endTime-12)
  else if((mode==='film'||e.shiftKey)&&(k==='ArrowLeft'||k==='ArrowRight')){
   seek(clock+(k==='ArrowLeft'?-5:5))
  }
 }
 $('nightWatch').onclick=()=>start(0)
 $('nightAction').onclick=()=>start(194.611)
 $('nightFly').onclick=()=>start(217.2,true)
 $('nightBack').onclick=()=>context.views()
 $('nightJoin').onclick=()=>switchMode(mode==='pilot'?'film':'pilot')
 $('nightFree').onclick=()=>switchMode(mode==='free'?'film':'free')
 $('nightPause').onclick=toggle
 $('nightComms').onclick=()=>{
  option(inputs.nightPortraits,!inputs.nightPortraits.checked)
  wake()
 }
 $('nightExit').onclick=stop
 $('nightLevel').oninput=e=>{option(inputs.nightVolume,e.target.value);if(audio.muted)option(inputs.nightSound,true)}
 $('nightAudio').onclick=()=>{
  if(failed){
   if(audioUrl){failed=false;audio.load();startAudio()}else soundtrack().then(blob=>{
    audio.src=audioUrl=URL.createObjectURL(blob);failed=false;startAudio();controls()
   }).catch(()=>controls())
   controls()
  }else option(inputs.nightSound,audio.muted)
 }
 chapter.onchange=()=>{seek(+chapter.value);chapter.blur()}
 progress.onpointerdown=()=>{seeking=true;restartSeek=!paused;pause(true)}
 $('nightLevel').onpointerup=e=>e.target.blur()
 progress.oninput=()=>seek(+progress.value)
 const finishSeek=()=>{if(seeking){seeking=false;if(restartSeek&&clock<endTime)pause(false);progress.blur()}}
 window.addEventListener('pointerup',finishSeek)
 window.addEventListener('pointercancel',finishSeek)
 bar.addEventListener('click',e=>{if(e.target.tagName==='BUTTON')e.target.blur()})
 bar.addEventListener('focusin',wake)
 window.addEventListener('mousemove',e=>{if(live&&!document.pointerLockElement&&(mode==='film'||e.clientY>innerHeight*.76))wake()})
 document.addEventListener('visibilitychange',()=>{if(live&&document.hidden)pause(true)})
 audio.addEventListener('error',()=>{failed=true;if(live)controls()})
 function tick(now,elapsed){
  const W=innerWidth,H=innerHeight
  if(!paused){
   if(!audioUrl||failed||audio.ended||clock>=280)clock+=Math.min(.25,elapsed)
   else if(!audio.seeking&&audio.readyState>=2)clock=audio.currentTime
   if(clock>=endTime){clock=endTime;pause(true)}
  }
  const delta=clamp(clock-previous,0,.12),dt=paused?0:Math.min(.062,delta)
  previous=clock
  const film=mode==='film',pilot=mode==='pilot',seated=pilot&&!chase&&cabin
  stage.move(clock)
  camera.near=.105;camera.far=spaceFar;camera.aspect=W/H
  camera.fov=+$('fov').value;camera.zoom=film||seated?1:userZoom
  const step=Math.min(.064,elapsed),scale=$('sens').value*.00039
  const dx=mouse.x*scale+(+key.has('ArrowRight')-key.has('ArrowLeft'))*step
  const dy=mouse.y*scale+(+key.has('ArrowDown')-key.has('ArrowUp'))*step
  mouse.set(0,0)
  craft.visible=pilot&&chase
  if(mode==='free')context.flyCamera(step,dx,dy,camera.position,camera.quaternion)
  if(pilot){
   const look=seated&&key.has('KeyF')
   if(dt&&escort.alive)context.flight(dt,look?0:dx,look?0:dy)
   if(seated)cabin.track(dx,dy,step,look)
   camera.position.copy(pos);camera.quaternion.copy(att)
   if(seated)cabin.orient(camera)
   if(chase){
    craft.position.copy(pos);craft.quaternion.copy(att)
    camera.position.add(V(0,3.3,22.4).applyQuaternion(att))
   }
  }
  stage.effects(clock,camera,film)
  if(pilot)escort.fire(clock,stage,context.trigger()||key.has('KeyZ'),dt)
  else cabin?.reset()
  stage.fx.finish()
  if(film&&camera.aspect<4/3)camera.zoom=camera.aspect*.75
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  engines.show(camera)
  context.detail(renderer.domElement.height,+$('detail').value,stage.fullDetail)
  const fade=film?1-T.MathUtils.smoothstep(clock,278.66,280.04):1
  post(stage.scene,camera,fade,$('bloom').checked,$('aa').checked)
  ctx.clearRect(0,0,W,H)
  if(film&&guide)drawShotGuide(ctx,W,H,clock)
  if(pilot){
   if(locked&&!stage.visible(pos,locked))locked=null
   if(seated){
    const contact=locked?.active?{...locked,range:pos.distanceTo(locked.point)}:null
    const data={ship:pos,stationAngle:rotor.rotation.z,gateEnergy:stage.gatePower,localTracks:stage.tracks.filter(a=>stage.visible(pos,a)),clock,contact,
     wingmen:[],wingTime:-1,pods:engines.gauges,turn:engineTurn,force:engineForce,inertial:$('inertia').checked,
     speed:vel.length(),spin:spin.length()*180/pi,dist:pos.length(),forward:-vel.z,drift:Math.hypot(vel.x,vel.y)}
    cabin.render(renderer,camera,att,data,null,now,step)
   }
   if(overlay)escort.hud(ctx,W,H,clock,camera,locked)
  }
  if(!seeking)progress.value=clock
  if(document.activeElement!==chapter)chapter.value=String(chapters.findLast(([a])=>clock>=a)[0])
  $('nightTime').textContent=seconds(clock)+' / 4:40'
  const quiet=hide||(!paused&&performance.now()>showUntil&&!bar.matches(':hover')&&!seeking&&!bar.contains(document.activeElement))
  bar.classList.toggle('quiet',quiet)
  if(inputs.nightPortraits.checked&&!hide)drawComms(ctx,W,H,clock,film&&guide,quiet?null:bar)
 }
 function friendly(q){
  if(stage.n.contains(q))return true
  for(const {track,o} of stage.wing.all)if(track.active&&q.distanceToSquared(track.point)<(track.radius*o.scale.x)**2)return true
  return false
 }
 return {start,stop,tick,event,seek,pause,switchMode,friendly,hits:escort.score,
  zoom(delta){userZoom=clamp(userZoom*Math.exp(-.0016*delta),.44,10)},
  blocked:q=>stage.p.contains(q)||friendly(q)||stage.pierBreak.contact(q),
  get active(){return live},get mode(){return mode},get time(){return clock},get paused(){return paused},get stage(){return stage}}
}
