from playwright.sync_api import sync_playwright
import threading,sys,os
exterior_only="--exterior" in sys.argv
from http.server import ThreadingHTTPServer
from start import StationHandler,create_server,VERSION
from tests.browser import ANIMATION_TIMEOUT, STARTUP_TIMEOUT, launch_fighter, simulator_page
# Simulate an earlier Windows launcher listening on the preferred port.
with ThreadingHTTPServer(('127.0.0.1',0),StationHandler) as old:
 server=create_server(old.server_port,public='--public' in sys.argv)
 assert server.server_port!=old.server_port, "Launcher reused an occupied port"
# Exact triangle counts, collision fields and cockpit geometry require these models.
required={'models/'+name for name in ('starfury.glb','station.bin','agamemnon.glb','omega.bin')}
if '--public' in sys.argv and not required.issubset(server.assets):
 server.server_close()
 print("Detailed geometry checks skipped. Missing",sorted(required.difference(server.assets)))
 raise SystemExit(0)
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(channel=os.environ.get('B5_BROWSER','msedge'),headless=True,args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=simulator_page(b,viewport={'width':1920,'height':1080} if exterior_only else {'width':1280,'height':720})
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text[:1000]) if m.type=='error' else None)
 from pathlib import Path
 def instrument(route):
  route.fulfill(content_type="text/javascript",body=Path("web/src/main.js").read_text(encoding='utf-8-sig')+"""
 import {projectExit,throat} from './world/omega.js'
 import {launchRadius,launchZ,vaneCount,vaneRadius,supportRings,finZ,cargo} from './station/profile.js'
 import {shipModel} from './render/packed.js'
 import {narnDrives} from './battle/nightPaint.js'
 import {hasAsset as installed} from './assets.js'
 window.test={
 async hulls(){
  // Check the actual packed LODs. Missing assets legitimately use the stubs.
  const checked=[],material=new T.MeshBasicMaterial({side:T.DoubleSide})
  function check(ok,ship){if(!ok)throw Error('Hull alignment: '+ship)}
  function depth(g,x,y,z){
   const ray=new T.Raycaster(V(x,y,z),V(0,0,-Math.sign(z)))
   return ray.intersectObject(new T.Mesh(g,material))[0]?.point.z
  }
  for(const [id,name,length] of [['ranger','whitestar',258],['minbari','sharlin',1600]]){
   if(!installed('models/'+name+'.bin'))continue
   const ship=ops.tracks.find(c=>c.id===id).object
   const contains=ship.userData.contains
   const levels=ship.children.find(o=>o.isLOD).levels
   check(levels.length===2,name)
   for(const {object:{geometry:g}} of levels){
    g.computeBoundingBox()
    check(Math.abs(g.boundingBox.getSize(V()).z-length)<1,name)
    if(name==='whitestar')for(const x of [-54.59,54.59]){
     check(Math.abs(depth(g,x,-9,150)-16.493)<.05&&contains(V(x,-9,16.49)),name)
    }
   }
   if(name==='sharlin')check(contains(V(0,710,155))&&!contains(V(0,710,-350)),name)
   checked.push(name)
  }
  if(installed('models/gquan.bin')){
   const {near,far,contains}=await shipModel('gquan')
   for(const g of [near,far])for(const [x,y,z] of narnDrives){
    const back=depth(g,x,y,-800)
    check(Math.abs(back-z-20)<1&&contains(V(x,y,back)),'G’Quan throat')
    for(const side of [-1,1])check(Math.abs(depth(g,x+side*25,y,-800)-z)<1.5,'G’Quan lip')
   }
   check(contains(V(423,0,-124))&&!contains(V(140,0,-610)),'G’Quan wingtips')
   checked.push('gquan')
  }
  material.dispose()
  return checked
 },
 dimensions(){
  // Read the actual end caps and fin tips, including fittings too small to
  // survive distance culling. A rotated instance's bounding box can overstate
  // the span, so transform its vertices instead.
  const point=V(),matrix=new T.Matrix4(),bounds=new T.Box3()
  const radial=[[],[],[],[]],m=new T.Matrix4(),size=V()
  const inv=rotor.fixed.matrixWorld.clone().invert()
  function housing(){
   m.multiplyMatrices(inv,matrix)
   size.setFromMatrixScale(m)
   const {x,y,z}=point.setFromMatrixPosition(m)
   // One centre insert per panel on the cap, three on each sloping bed.
   const cap=Math.abs(z-9.065)<.001&&Math.abs(size.x-1.48)<.001
   const bed=z>106&&z<110&&Math.abs(size.x-2.62)<.001&&Math.abs(size.y-.81)<.001
   if(!cap&&!bed)return
   const radius=Math.hypot(x,y),row=cap?0:radius<27?1:radius<31?2:3
   if(Math.abs(V(1,0,0).transformDirection(m).dot(V(x,y,0)))>.0001)throw Error('Skewed radial housing')
   const normal=V(0,0,1).transformDirection(m)
   const pitch=cap?0:Math.atan2(2,20.8)
   if(Math.abs(normal.z-Math.cos(pitch))>1e-5)throw Error('Housing slope')
   radial[row].push([Math.atan2(y,x),radius,z])
  }
  updateDetail(2160,1.7,false,true)
  try{
   for(const frame of [rotor.fixed,rotor.mooring])frame.traverse(o=>{
    if(!o.isMesh)return
    const p=o.geometry.attributes.position
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
     if(o.isInstancedMesh){o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)}
     else matrix.copy(o.matrixWorld)
     if(o.geometry.type==='BoxGeometry')housing()
     for(let j=0;j<p.count;j++)bounds.expandByPoint(point.fromBufferAttribute(p,j).applyMatrix4(matrix))
    }
   })
   const {y:span,z:length}=bounds.getSize(V())
   radial.forEach((row,i)=>{
    const n=i?18:12
    row.sort((a,b)=>a[0]-b[0])
    if(row.length!==n)throw Error('Reactor row '+i+' has '+row.length+' panels')
    row.forEach(([angle,r,z],j)=>{
     const gap=angle-row[0][0]-j*2*Math.PI/n
     if(Math.abs(gap)>1e-5||Math.abs(r-row[0][1])>.0001||Math.abs(z-row[0][2])>.0001)throw Error('Uneven panel '+j)
    })
   })
   if(Math.abs(length-8046.72)>.01||Math.abs(span-2490.41)>.01)throw Error('Station size '+length+' by '+span)
   return {length,span,radialRows:radial.map(row=>row.length)}
  }finally{updateDetail(view.height,+$('detail').value)}
 },
 raid(){
  const angle=rotor.rotation.z,dt=.05
  const {liners,visitors}=inputs
  const old=[liners.value,visitors.value]
  function check(ok,label){if(!ok)throw Error(label)}
  function step(seconds){
   for(let i=0;i<seconds/dt;i++){
    ops.update(dt,pos,false,battle.raiding,false,rotor.rotation.z+dt*omega,condition.level,rotor.gates.fraction>0,battle.raiding)
    turnHull(dt)
    condition.step(dt,pos,-1,ops.port.busy)
    grid.flight(dt)
    battle.update(dt,pos,vel,att,false,camera)
   }
  }
  try{
   reset();liners.value='2';visitors.value='both'
   const home=pos.clone(),raiders=battle.tracks.filter(c=>c.hostile)
   grid.orderAll(true);step(3)
   check(grid.sites.every(s=>s.wanted&&(s.progress||s.held)),'Manual deployment')
   grid.orderAll(false);step(3)
   check(grid.sites.every(s=>!s.progress),'Manual retraction')
   condition.dispatch();step(23)
   check(!condition.queued&&condition.level===0&&rotor.bay.contacts.every(c=>c.active),'Independent launch')
   condition.set(1)
   const civilian=ops.tracks.find(c=>c.stage==='Holding')
   const start=civilian.point.clone()
   launchScenario('raid',false);step(4)
   check(!raiders.some(c=>c.active)&&condition.level===2&&battle.raiding,'Early incursion')
   check(civilian.diversion&&civilian.point.distanceTo(start)>50,'Civilian withdrawal')
   step(5)
   check(raiders.filter(c=>c.active).length>=4,'No emergence')
   const health=raiders.map(c=>c.hp)
   step(12)
   check(raiders.some((c,i)=>c.hp<health[i]),'No defensive fire')
   startObserver('guns')
   check(battle.raiding&&pos.equals(home),'Inspection interrupted raid')
   const time=battle.time
   launchScenario('raid',true)
   check(!pos.equals(home)&&!observer&&battle.flying&&battle.time===time,'Pilot handoff restarted raid')
   endSimulation()
   check(!battle.active&&condition.level===1&&battle.tracks.every(c=>!c.active),'Readiness restoration')
   step(22)
   check(!civilian.diversion&&civilian.point.distanceTo(start)<.1,'Ferry did not return')
   launchScenario('raid',false)
   condition.set(0);endSimulation()
   check(condition.level===0,'Manual override lost')
   return {elapsed:time,raiders:health.filter(h=>h>0).length}
  }finally{
   liners.value=old[0];visitors.value=old[1];rotor.rotation.z=angle;reset()
  }
 },
 playerShots(){
  const assist=inputs.assist.checked
  function fire(origin,aim,frames,dt){
   pos.copy(origin)
   att.setFromRotationMatrix(new T.Matrix4().lookAt(pos,aim,V(0,1,0)))
   for(let i=0;i<frames;i++)battle.update(dt,pos,vel,att,i===0,camera)
  }
  try{
   reset();inputs.assist.checked=false
   launchScenario('escort',true)
   const ship=battle.tracks.find(c=>c.id==='echo')
   fire(ship.point.clone().add(V(0,0,40)),ship.point,5,.05)
   const hits=battle.hits
   if(hits.ships!==2||hits.station||hits.enemy||ship.hp!==100)throw Error('Transport hits '+JSON.stringify(hits))
   fire(V(680,0,-2180),V(0,0,-2180),12,.05)
   if(hits.ships!==2||hits.station!==2||hits.enemy||battle.kills)throw Error('Station hits '+JSON.stringify(hits))
   const enemy=battle.tracks.find(c=>c.hostile&&c.active)
   fire(enemy.point.clone().add(V(0,0,21)),enemy.point,1,.022)
   if(hits.enemy!==2||hits.ships!==2||hits.station!==2)throw Error('Raider hits '+JSON.stringify(hits))
   const saved={...hits}
   launchScenario('raid',true)
   if(Object.values(battle.hits).some(Boolean))throw Error('Scores carried into raid')
   return saved
  }finally{inputs.assist.checked=assist;reset()}
 },
 stationOps(){
  const phase=rotor.rotation.z,dt=.05,alert=condition
  const {orbitMode,portControl,liners}=inputs
  const saved=[orbitMode.value,portControl.checked,liners.value]
  const ships=ops.tracks.filter(c=>c.packs)
  function check(ok,label){if(!ok)throw Error(label)}
  function step(seconds,request=false){
   for(let i=0;i<Math.round(seconds/dt);i++){
    turnHull(dt)
    ops.port.step(dt,pos,request,alert.time>=0&&alert.level!==2,rotor.rotation.z,alert.level,rotor.gates.fraction>0)
    alert.step(dt,pos,-1,ops.port.busy)
    grid.flight(dt)
   }
  }
  try{
   reset();rotor.rotation.z=0
   orbitMode.value='eclipse';orbit(0)
   check(sun.intensity===0&&fill.intensity===.29&&hemi.intensity===.19,'Orbital shadow')
   orbitMode.value='day';orbit(0)
   check(sun.intensity>0&&fill.intensity>.29,'Daylight')
   portControl.checked=true;liners.value='2'
   step(10,true)
   check(ops.cleared&&ships.every(c=>c.stage==='Holding'),'Fighter priority')
   const order=[],stages=new Set()
   let last='',empty=false
   for(let i=0;i<810;i++){
    step(.5)
    const use=ships.filter(c=>c.point.z<250)
    check(use.length<=1,'Two ferries in port')
    for(const c of ships){
     stages.add(c.stage)
     if(c.stage==='Cleared'&&c.label!==last)order.push(last=c.label)
     if(c.stage==='Unloading'&&c.packs.every(p=>!p.visible))empty=true
     check(c.velocity.length()<160,'Ferry discontinuity')
     if(c.point.z>0&&c.point.z<150){
      check(c.point.x===0&&c.point.y===0,'Off-axis ferry')
      const up=V(0,1,0).applyQuaternion(c.att).applyAxisAngle(axisZ,-rotor.rotation.z)
      check(up.y>.999,'Port roll mismatch')
     }
    }
   }
   check(empty&&stages.has('Returning')&&order.slice(0,4).join()==='MERIDIAN,ORPHEUS,MARLOWE,MERIDIAN','Ferry service '+order)
   reset();step(9)
   alert.set(2);step(7)
   check(ships[0].stage==='Standby'&&!ships[0].velocity.length()&&rotor.gates.fraction===1,'Early recall')
   alert.set(0);step(140)
   check(ships[0].stage!=='Standby'&&!rotor.gates.fraction,'Traffic after recall')
   reset();rotor.rotation.z=0
   const pose=pos.clone(),pilot=att.clone(),selected=rotor.bay.number
   const manual=grid.sites.findIndex(site=>site.type!==2&&!site.rolling)
   grid.inspect(manual);grid.toggle()
   alert.set(1);step(6)
   check(!ops.port.busy&&grid.sites.every((c,i)=>c.held||c.progress===Number(c.type===2||i===manual)),'Readiness order')
   alert.set(0);step(35)
   check(ops.port.busy,'No committed arrival')
   alert.set(2);step(4)
   check(!rotor.gates.fraction&&ops.wait,'Sealed on committed arrival')
   step(25)
   check(rotor.gates.fraction===1&&ships[0].stage==='Unloading','Seal after arrival')
   check(ships[0].trays.every(t=>!t.visible),'Transfer runners during turn')
   check(grid.sites.every(c=>c.progress||c.held),'Red alert deployment')
   let closest=Infinity
   for(let i=0;i<240;i++){
    step(.5)
    const active=rotor.bay.contacts.filter(c=>c.active)
    check(active.length===6,'Patrol strength '+active.length)
    for(const c of active){
     check(!blocked(c.point),'Patrol strike '+alert.time+' at '+c.point.toArray())
     for(const d of active)if(c!==d)closest=Math.min(closest,c.point.distanceTo(d.point))
    }
   }
   check(closest>16&&pose.equals(pos)&&pilot.equals(att)&&!vel.length(),'Patrol separation or player position '+closest)
   alert.set(0);step(136)
   check(!alert.active&&rotor.bay.number===selected&&!rotor.bay.contacts.some(c=>c.active),'Recovery')
   check(grid.sites.every((s,i)=>s.wanted===(i===manual)&&s.progress===Number(i===manual)),'Manual orders')
   reset(true);pos.set(0,0,97);portControl.checked=false
   alert.set(2);step(6)
   check(!rotor.gates.fraction&&ops.wait,'Sealed on player')
   pos.z=195;step(5)
   check(rotor.gates.fraction===1&&ops.wait,'Port override')
   alert.set(0);step(5)
   check(!rotor.gates.fraction&&!ops.wait,'Reopen')
   return {order,closest}
  }finally{
   ;[orbitMode.value,portControl.checked,liners.value]=saved
   rotor.rotation.z=phase;reset();orbit(0)
  }
 },
 structure(){
  if(vaneCount!==6||supportRings.length!==3||finZ.length*4!==12||cargo.length!==6)throw Error('Station profile')
  const touch=(x,y,z)=>blocked(V(x,y,z-captureZ).multiplyScalar(scale))
  for(const z of supportRings){
   if(!touch(vaneRadius,0,z)||touch(vaneRadius+3,0,z))throw Error('Shaft ring at '+z)
  }
  for(const z of cargo)if(!touch(0,73,z)||touch(0,79,z))throw Error('Freight clearance at '+z)
  for(const [j,z] of finZ.entries())for(const s of [-1,1])for(const t of [-1,1]){
   const x=s*(62+2*j)
   if(!touch(x,t*22,z)||!touch(x,t*112,z)||touch(x,t*157,z))throw Error('Radiator at '+z)
  }
  const groups=[rotor.fixed,rotor.mooring,rotor,...rotor.gates.hinges,...grid.sites.map(s=>s.port)]
  const centres=()=>groups.map(o=>o.getWorldPosition(V()))
  const saved=centres(),sky=space.background,lights=hemi.intensity,clip=renderer.localClippingEnabled
  const status=()=>JSON.stringify([pos,vel,att,space.children.map(o=>o.visible),rotor.gates.fraction,
   rotor.parent.visible,portLights.position,grid.sites.map(s=>[s.progress,s.wanted,s.held])])
  const before=status()
  if(!rotor.fixed.getObjectByName('Reactor service shield'))throw Error('No common service cover')
  drawLayout(0,()=>{
   if(ops.tracks.some(c=>c.object.visible)||!stars.visible)throw Error('Sector diagram visibility')
  })
  if(status()!==before)throw Error('Layout changed traffic visibility')
  for(const spread of [.02,.45,1,.45,.02])drawLayout(spread,({root,fixed,turn})=>{
   if(root.parent!==space||rotor.parent.visible||!renderer.localClippingEnabled)throw Error('Section visibility')
   const dz=fixed.map(p=>p.frame.position.z*scale)
   if(dz.length!==6||dz[0]>=0||Math.abs(dz[0]+dz.at(-1))>1e-6)throw Error('Axial separation')
   turn.forEach(({frame},i)=>{
    if(i&&dz[i]<=dz[i-1]||frame.position.x||frame.position.y||Math.abs(frame.position.z*scale-dz[i])>1e-5||
      frame.rotation.z!==rotor.rotation.z||fixed[i].frame.rotation.z!==0)throw Error('Section frame '+i)
   })
   const drum=turn[2].frame.getObjectByName('Garden drum'),cap=turn[3].frame.getObjectByName('Green Sector cap')
   const floor=drum.getObjectByName('Garden floor')
   for(const piece of [floor,cap]){
    if(piece.getWorldScale(V()).distanceTo(V(scale,scale,scale))>1e-5)throw Error('Stretching '+piece.name)
   }
   if(cap.getWorldPosition(V()).sub(drum.getWorldPosition(V())).distanceTo(V(0,0,80*scale*spread))>1e-5)
    throw Error('Green Sector cap separation')
   // Fields stay on the inside wall, behind the lip, even at a narrow opening.
   const vertices=floor.geometry.attributes.position,p=V()
   const local=drum.matrixWorld.clone().invert().multiply(floor.matrixWorld)
   let rear=Infinity,lip=-Infinity
   for(let i=0;i<vertices.count;i++){
    p.fromBufferAttribute(vertices,i).applyMatrix4(local)
    if(Math.abs(Math.hypot(p.x,p.y)-42)>1.4)throw Error('Garden extends onto an end plate')
    rear=Math.min(rear,p.z);lip=Math.max(lip,p.z)
   }
   if(lip>0||lip< -2||rear> -55)throw Error('Garden depth')
   if(Math.abs(dz.at(-1)-portLights.position.z)>1e-5)throw Error('Port lighting')
   const moved=centres().slice(-grid.sites.length)
   grid.sites.forEach((site,i)=>{
    const original=saved[saved.length-grid.sites.length+i],z=captureZ+original.z/scale
    const part=z<210?0:z<550?1:z<694?3:z<817?4:5
    if(moved[i].sub(original).distanceTo(V(0,0,dz[part]))>1e-5)throw Error('Mount '+site.name)
   })
  })
  if(centres().some((p,i)=>p.distanceTo(saved[i])>1e-6)||space.background!==sky||
    renderer.localClippingEnabled!==clip||hemi.intensity!==lights||status()!==before)throw Error('Layout changed flight state')
  return groups.length+' assemblies checked'
 },
 skyCoverage(){
  // Key out uncovered pixels so even a missing patch of dark sky is detected.
  const scene=new T.Scene(),layer=skyDome.clone(),nebula=layer.getObjectByName('Nebula')
  const w=160,h=90,eye=new T.PerspectiveCamera(60,w/h,.42,spaceFar)
  const old=renderer.getRenderTarget(),target=new T.WebGLRenderTarget(w,h)
  const pixels=new Uint8Array(w*h*4)
  function frame(){
   renderer.render(scene,eye)
   renderer.readRenderTargetPixels(target,0,0,w,h,pixels)
  }
  try{
   scene.add(layer)
   scene.background=new T.Color(0x00ff00)
   renderer.setRenderTarget(target)
   for(const child of layer.children)child.visible=child===nebula
   layer.position.copy(eye.position.set(-1360,2230,5610))
   for(const near of [.42,.045,.105]){
    eye.near=near;eye.updateProjectionMatrix()
    for(let i=0;i<48;i++){
     eye.rotation.set(.34*Math.cos(.36*i),i*Math.PI/24+.015,.54*Math.sin(.2*i),'YXZ')
     frame()
     for(let j=0;j<pixels.length;j+=4)
      if(!pixels[j]&&pixels[j+1]===255&&!pixels[j+2])throw Error('Sky gap at '+near+', frame '+i)
    }
   }
   // With the gas off, stars must remain visible outside the solid disc only.
   const globe=stars.getObjectByName('Epsilon III').clone()
   scene.add(globe);scene.background.setHex(0)
   eye.lookAt(planetCentre)
   layer.visible=false;frame()
   const ground=pixels.slice()
   layer.visible=true
   for(const child of layer.children)child.visible=child.isPoints===true
   frame()
   let lit=0
   for(let j=0;j<pixels.length;j+=4){
    if(pixels[j]===ground[j]&&pixels[j+1]===ground[j+1]&&pixels[j+2]===ground[j+2])continue
    const r=Math.hypot((j/4)%w+.5-w/2,Math.floor(j/4/w)+.5-h/2)
    if(r<20)throw Error('Star visible through Epsilon III')
    lit++
   }
   if(lit<100)throw Error('Stars missing with nebula off')
   return {angles:144,starPixels:lit}
  }finally{renderer.setRenderTarget(old);target.dispose()}
 },
 defences(){
 const {sites}=grid,eye=V(),look=new T.Quaternion(),orig=rotor.rotation.z
 const step=dt=>grid.flight(dt,0,0,eye,look)
 const visible=()=>sites.filter(s=>s.rig.pivot.visible).length
 const counts=[0,0,0,0]
 const check=(ok,i,what)=>{if(!ok)throw Error('Battery '+(i+1)+' '+what)}
 try{
  for(const [i,site] of sites.entries()){
   const {port,type,face,rolling,shutters,spec}=site
   counts[type]++
   check(rolling===(i>=16),i,'on wrong hull')
   if(i<8){
    const other=sites[i+8],p=port.position.clone()
    p.x*=-1
    check(type===other.type&&p.distanceTo(other.port.position)<.001,i,'mirror')
   }
   if(rolling){
    const p=port.position.clone().applyAxisAngle(V(0,0,1),pi/2)
    check(p.distanceTo(sites[i%4===3?i-3:i+1].port.position)<.001,i,'spacing')
   }
   const top=Math.atan2(port.position.x,port.position.y)
   rotor.rotation.z=rolling?top+pi:orig
   grid.inspect(i);step(0)
   const centre=port.getWorldPosition(V())
   check(!visible()&&!grid.contact(centre)&&blocked(centre)&&!blocked(eye),i,'standby')
   grid.toggle();step(1)
   check(shutters.every(({door,s})=>s?Math.abs(door.position.x)>spec.width*.75:
    Math.abs(door.rotation.x+spec.hinge)<.001),i,'lid clearance')
   step(1.6)
   const {heads,barrels,tips}=site.rig
   const muzzle=type===3?heads[0].pivot.localToWorld(heads[0].muzzles[0].clone()):
    barrels.localToWorld(tips[0].clone())
   check(visible()===1&&grid.contact(muzzle)&&!blocked(eye)&&face.worldToLocal(muzzle).z>3,i,'deployment')
   if(rolling){
    // Simulate a pass under the truss and back out, with deployment requested.
    rotor.rotation.z=top;step(2.5)
    check(!visible()&&grid.caption().includes('Spine clearance'),i,'clearance interlock')
    rotor.rotation.z=top+pi;step(2.5)
    check(visible()===1,i,'clearance release')
   }
   grid.toggle();step(2.5)
   check(!visible()&&shutters.every(({door,s})=>door.rotation.x===0&&
    door.position.z===0&&door.position.x===s*spec.width/4),i,'retraction')
  }
  if(counts.join()!=='8,4,8,4')throw Error('Grid complement '+counts)
  rotor.rotation.z=pi/24
  grid.inspect(0);grid.toggle();step(.8);grid.cycle(-1)
  if(!grid.caption().startsWith('24 /')||!grid.caption().includes('Sealed'))throw Error('Grid wraparound')
  grid.flight(2.5)
  if(visible()!==1||sites[0].progress!==1)throw Error('Deployment interrupted on return to flight')
  for(let i=1;i<24;i++){grid.inspect(i);grid.toggle()}
  grid.flight(2.5)
  if(visible()!==24||sites.some(s=>s.progress!==1))throw Error('Shared state across mounts')
  grid.inspect(8);grid.toggle();step(.7);grid.flight(2)
  if(visible()!==23||sites[8].progress||!sites[0].wanted)throw Error('Independent retraction in flight')
  rotor.rotation.z=-37.5*pi/180;grid.flight(2.5)
  if(visible()!==21||sites[16].progress||sites[20].progress)throw Error('Off-camera spine clearance')
  grid.deploy();grid.move(213,V(-1e4,450,1500))
  if(visible()!==4)throw Error('Flight mounts in historical battle')
  grid.standby();rotor.rotation.z=pi/24;grid.flight(2.5)
  if(visible()!==23||sites[8].progress)throw Error('Lost flight settings after battle')
  grid.inspect();step(0)
  if(!grid.caption().startsWith('9 /')||!grid.caption().includes('Sealed'))throw Error('Lost selection')
  return counts
 }finally{rotor.rotation.z=orig;grid.reset()}
 },
 exterior(){
  if(!highDetailFighter)throw Error('GLB failed to load')
  const parked=[]
  world.traverse(o=>{if(o.name==='Parked SA-23')parked.push(o)})
  if(parked.length!==7)throw Error('Parked fighters missing')
  for(const ship of parked){
   const old=camera.position.clone()
   ship.getWorldPosition(camera.position)
   camera.position.x+=28
   updateDetail(1080,1)
   if(ship.getCurrentLevel()!==0)throw Error('Close model missing')
   camera.position.x+=1500
   updateDetail(1080,1)
   if(ship.getCurrentLevel()!==1)throw Error('Distant model missing')
   camera.position.copy(old)
  }
  // The launch slot and player's exterior are two views of the same ship.
  const wing=o=>{
   let pilots=0,paint,glass
   o.traverse(m=>{
    if(m.name==='Zeta pressure suit')pilots++
    if(m.material?.name==='0wingtop')paint=m.material
    if(m.material?.name==='material_0')glass=m.material
   })
   if(pilots!==1||!paint||paint.roughnessMap||glass?.opacity!==.36)throw Error('Unfitted Starfury')
   return paint
  }
  const finishes=rotor.bay.cells.map(c=>wing(c.fighter)),player=wing(craft)
  if(new Set(finishes.map(m=>m.color.getHex())).size!==7||
    !player.color.equals(finishes[rotor.bay.player].color)||finishes.some(m=>m.map!==player.map))
    throw Error('Launch manifest mismatch')
  const globe=stars.getObjectByName('Epsilon III')
  if(!globe.position.equals(planetCentre)||globe.geometry.parameters.radius!==planetRadius||
     skyDome.position.distanceTo(camera.position)>.01||camera.far<planetCentre.length()+planetRadius)
    throw Error('Orbital scale or camera range')
  if(grid.root.parent!==world||grid.twins.visible||grid.banks.some(b=>b.pivot.visible))
    throw Error('Grid failed to return to standby')
  // The lookout is inside C&C. All movable exterior views must start clear.
  const bad=cameraViews.filter(([id,_,...coords])=>id!=='watch'&&coords.length&&blocked(V(...coords))).map(a=>a[0])
  if(bad.length)throw Error('Camera starts in collision: '+bad)
  if(!gateContact(gateCentre.clone().add(V(0,770,0)))||gateContact(gateCentre))throw Error('Gate collision')
  for(let i=0;i<4;i++)for(let j=-3;j<=3;j++)for(const s of [-1,1]){
   const at=(y,z)=>V(s*265,y,j*340+z).applyAxisAngle(V(0,0,1),i*pi/2).add(gateCentre)
   if(!gateContact(at(640,0))||gateContact(at(760,0))||gateContact(at(640,52)))throw Error('Gate fin clearance')
  }
  const sizes=[]
  for(const q of [.55,1,1.7]){
   updateDetail(1080,q)
   let n=0
   world.traverseVisible(o=>{if(o.isInstancedMesh)n+=o.count})
   sizes.push(n)
  }
  updateDetail(1080,1)
  if(sizes[0]>=sizes[1]||sizes[1]>=sizes[2])throw Error('Detail ranges')
  return sizes
 },
 bow(){
  const shell=world.getObjectByName('Blue Sector sphere and braces')
  const pier=world.getObjectByName('Dock bearing and pier')
  const rim=world.getObjectByName('Rotating docking rim')
  if(!shell||!pier||shell.parent!==rotor||rim?.parent!==rotor||pier.parent===rotor)throw Error('Wrong bow frames')
  if(shell.geometry.index.count!==55256*3||pier.geometry.index.count!==4508*3)throw Error('Bow mesh incomplete')
  pier.geometry.computeBoundingBox()
  rim.geometry.computeBoundingBox()
  const bearingEnd=pier.geometry.boundingBox.max.z*pier.scale.z+pier.position.z
  const overhang=(rim.geometry.boundingBox.max.z-bearingEnd)*scale
  if(rim.geometry.boundingBox.min.z<=bearingEnd||Math.abs(overhang-45.1)>.2)throw Error('Rim clearance or projection '+overhang)
  const at=(r,a,z)=>V(scale*r*Math.cos(a),scale*r*Math.sin(a),(z-captureZ)*scale)
  const old=rotor.rotation.z,initial=pos.clone(),speed=vel.clone()
  world.updateMatrixWorld(true)
  const base=pier.matrixWorld.clone(),close=at(30,0,834)
  let tests=0
  try{
   for(let i=0;i<360;i++){
    const angle=rotor.rotation.z=i*pi/180
    for(let j=0;j<4;j++){
     const a=angle+j*pi/2
     if(!blocked(at(31,a+pi/4,834))||blocked(at(31,a,834)))throw Error('Brace at '+[i,j])
     if(blocked(at(23.8,a+pi/4,834)))throw Error('Under-brace passage at '+[i,j])
     if(!blocked(at(0,0,834))||!blocked(at(35,pi/2,918))||blocked(at(39,pi/2,901)))throw Error('Shaft or pier')
     if(blocked(at(45,pi/2,882))||!blocked(at(34,a,882)))throw Error('Sphere clearance')
     if(!blocked(at(22.2,a,926.2))||blocked(at(25,a,926.2)))throw Error('Rim wall '+[i,j])
     if(blocked(at(16.4,a+pi/4,927.1))||blocked(at(21,a,930)))throw Error('Rim recess or face '+[i,j])
     tests++
    }
    if(i%45)continue
    world.updateMatrixWorld(true)
    if(!pier.matrixWorld.equals(base))throw Error('Pier turns with sphere')
    // Check both the front shoulder and the cylindrical wall at the real flight scale.
    const face=new T.Raycaster(at(21,angle,933),V(0,0,-1),0,12*scale).intersectObject(rim,false)[0]
    const side=new T.Raycaster(at(27,angle,925),V(-Math.cos(angle),-Math.sin(angle),0),0,7*scale).intersectObject(rim,false)[0]
    if(!face||!side||Math.abs(face.distance/scale-5.78)>.01||Math.abs(side.distance/scale-4.25)>.02)throw Error('Rendered rim at '+i)
    // Looking across the neck from very near used to cull all four braces.
    const a=angle+pi/4,d=V(-Math.cos(a),-Math.sin(a),0)
    const hit=new T.Raycaster(at(46,a,823),d,0,17*scale).intersectObject(shell,false)
    if(!hit.length)throw Error('Missing rendered brace at '+i)
   }
   rotor.rotation.z=0
   pos.copy(close)
   for(let i=0;i<600;i++){
    turnHull(1/60)
    if(blocked(pos))throw Error('Rotating brace passed through fighter '+i)
   }
   if(pos.distanceTo(close)<30)throw Error('Brace did not move stationary fighter')
   return {tests,overhang,displacement:pos.distanceTo(close)}
  }finally{
   rotor.rotation.z=old;pos.copy(initial);vel.copy(speed)
   world.updateMatrixWorld(true)
  }
 },
 armCheck(){
  const bay=rotor.bay,print=world.getObjectByName('Blue Sector sphere and braces')
  const eye=V(),ray=new T.Raycaster()
  let holes=0
  for(let i=0;i<4;i++){
   reset();bay.select(i);rotor.rotation.z=.67
   const point=(x,y,z)=>bay.root.localToWorld(V(x,y,z))
   eye.copy(point(0,-55,0))
   camera.position.copy(eye);camera.lookAt(point(0,0,0));camera.updateMatrixWorld()
   updateDetail(1080,1.7,false)
   const centre=rotor.worldToLocal(point(0,0,0))
   if(Math.abs(centre.z-launchZ)>.001||Math.abs(Math.hypot(centre.x,centre.y)-launchRadius)>.001||
     Math.abs(Math.abs(centre.x)-Math.abs(centre.y))>.001)throw Error('Gallery off strut '+i)
   for(const cell of bay.cells){
    // Sample both plates away from the zero-width seam at x=0.
    for(const x of [-4.35,4.35]){
     const start=point(x,-25,cell.z)
     ray.set(start,point(x,0,cell.z).sub(start).normalize())
     ray.far=43
     if(ray.intersectObject(print,false).length)throw Error('Print across opening '+[i,cell.i])
     const closed=ray.intersectObject(bay.root,true)[0]
     if(!closed||Math.abs(closed.distance-25.885)>.1)throw Error('Shutter missing '+[i,cell.i,closed?.distance])
    }
    holes++
   }
   cameraNav.clear()
   if(!cameraNav.select(false,false)?.startsWith('COBRA BAY 0'+(i+1)))throw Error('Arm selection '+i)
   bay.cycle(2,pos,att,vel);updateDetail(1080,1.7,false)
   if(ray.intersectObject(bay.root,true)[0]?.distance<28)throw Error('Obstructed launch')
   beginRelease()
   for(let n=1;n<=Math.ceil(30*detachAt)+8;n++){
    turnHull(1/30);advanceBay(1/30)
    if(release>detachAt&&blocked(pos))throw Error('Player hit strut '+i)
   }
  }
  reset();bay.select(0);rotor.rotation.z=0;world.updateMatrixWorld(true)
  const lens=new T.PerspectiveCamera()
  for(let i=0;i<360;i++){
   rotor.rotation.z=i*pi/180
   bay.shot('strut',lens,0)
   const target=bay.root.getWorldPosition(V())
   for(let k=0;k<20;k++){
    const p=eye.copy(lens.position).lerp(target,k/20)
    if(spineContact(Math.abs(p.x)/scale,p.y/scale,captureZ+p.z/scale))throw Error('Strut view crosses pier '+i)
   }
  }
  rotor.rotation.z=0;world.updateMatrixWorld(true)
  const a=7*pi/8
  ray.set(V(63*Math.cos(a),63*Math.sin(a),730).applyMatrix4(rotor.matrixWorld),V(-Math.cos(a),-Math.sin(a),0))
  ray.far=10*scale
  if(!ray.intersectObject(rotor,true).some(h=>h.object.geometry.type==='CylinderGeometry'))throw Error('Old hole remains')
  return holes
 },
 spinDock(){
  const glass=world.getObjectByName('C&C glazing'),pier=world.getObjectByName('Dock bearing and pier')
  const fixed=pier.getWorldPosition(V())
  const original=inputs.rollAssist.checked
  for(let i=0;i<24;i++){
   rotor.rotation.z=i*pi/12
   reset(true)
   const windowAt=V(0,by,bz).applyQuaternion(portRotation())
   if(glass.getWorldPosition(V()).distanceTo(windowAt)>.05||!blocked(windowAt))throw Error('Window phase '+i)
   if(pier.getWorldPosition(V()).distanceTo(fixed)>.001||pier.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion())>.001)throw Error('Moving pier')
   if(!blocked(V(8.734*scale,0,(931.58-captureZ)*scale).applyQuaternion(portRotation())))throw Error('Panel phase '+i)
   for(const z of [24,79])if(blocked(V(21,8,z).applyQuaternion(portRotation()))||!blocked(V(8,21,z).applyQuaternion(portRotation())))throw Error('Rotating lane '+i)
   inputs.rollAssist.checked=false
   pos.set(0,0,.1);vel.set(0,0,-9)
   att.multiply(new T.Quaternion().setFromAxisAngle(axisZ,.3))
   flight(.04,0,0)
   if(walk)throw Error('Bad roll accepted '+i)
   att.copy(portRotation());vel.z=-9;flight(.04,0,0)
   if(!walk)throw Error('Manual docking '+i)
  }
  inputs.rollAssist.checked=true;reset(true);vel.z=-9
  for(let i=0;i<1550&&!walk;i++){turnHull(1/60);flight(1/60,0,0)}
  if(!walk)throw Error('Roll assist failed')
  reset();rotor.rotation.z=0;inputs.rollAssist.checked=original
  return true
 },
 ports(){
 rotor.rotation.z=0
 updateDetail(1080,1.7,false)
 world.updateMatrixWorld(true)
 const at=(x,y,z)=>V(x*scale,y*scale,(z-captureZ)*scale)
 let widths=[]
 for(let z of [925,933.5,942,953,960.75,970,976,980.3,981.9]){
  const p=at(0,railHeight,z)
  if(blocked(p))throw Error('Invisible obstruction at '+z)
  let width=0
  for(const side of [-1,1]){
   const rail=world.getObjectByName('Mooring fairing '+side)
   const hit=new T.Raycaster(p,V(side,0,0),0,200).intersectObject(rail,false)[0]
   if(!hit||Math.abs(hit.distance-6.45*scale)>.001)throw Error('Mooring face at '+z)
   if(!blocked(at(side*7.8,railHeight,z)))throw Error('Missing mooring collision at '+z)
   width+=hit.distance
  }
  widths.push(width)
 }
 // The two open gate panels project outwards. Verify both the mesh
 // and collision estimate, as well as a clear path to the capture plane.
 for(const s of [-1,1]){
  const panel=world.getObjectByName('Open panel '+s)
  const p=at(s*8.734,0,931.58)
  const hit=new T.Raycaster(at(s*8.734,0,944),V(0,0,-1),0,120).intersectObject(panel,false)
  if(!hit.length||!blocked(p))throw Error('Missing open panel '+s)
 }
 for(let z=0;z<=360;z+=.5)if(blocked(V(0,0,z)))throw Error('Gate blocking docking lane')
 const through=(x,y)=>new T.Raycaster(at(x,y,936),V(0,0,-1),0,19.45*scale).intersectObject(world,true)
 const dome=through(0,windowY)
 if(!dome.length||dome[0].object.name!=='C&C glazing'||!dome.some(h=>!h.object.material.transparent))
  throw Error('Window or backing missing')
 if(Math.abs(dome[0].point.z-bz)>.001||bz>=(928-captureZ)*scale||windowY>=-5.5||windowY< -6.8)throw Error('C&C window should be recessed into the lower support')
 if(!blocked(at(0,windowY,windowZ))||blocked(at(0,windowY,929))||blocked(at(0,-3.55,931.5)))throw Error('Missing window collision')
 for(const x of [-2.65,0,2.65])for(const y of [-1.06,0,1.06]){
  if(through(x,y).length)throw Error('Primary approach obstructed')
 }
 // Check the entire straight, level approach envelope at the extremes
 // of the accepted centre offsets, including wing and engine clearance.
 for(const s of [-1,1])for(const t of [-1,1]){
  for(let z=0;z<=160;z+=.5)if(blocked(V(s*22,t*9,z)))throw Error('Approach edge blocked')
  for(const i of [-1,1])for(const j of [-1,1]){
   if(through((s*22+i*8.935)/scale,(t*9+j*4.2844)/scale).length)
    throw Error('Fighter clips lip at near-limit capture')
  }
  if(!blocked(at(s*3.2,0,926))||!blocked(at(s*2.4,t*1.42,926)))throw Error('Lining collision missing')
 }
 for(const s of [-1,1]){
  const lateral=through(s*2.27/scale,windowY+.116/scale)
  if(!lateral.length||lateral[0].object.name!=='C&C glazing'||lateral.find(h=>!h.object.material.transparent)?.point.z>bz-.5)
   throw Error('Window side pane obstructed')
 }
 if(!through(0,-5.42).length)throw Error('Gap behind lower collar')
 return {widths,windowDepth:dome[0].point.z}
 },
 propulsion(){
  reset();att.identity()
  const burn=(keys,steps=12)=>{
   for(const k of keys)key.add(k)
   for(let n=0;n<steps;n++)flight(1/60,0,0)
   key.clear()
   return [0,1,2,3].map(i=>engines.pods.reduce((sum,p)=>sum+p.nozzles[i].level,0))
  }
  const normal=burn(['KeyW']),boost=burn(['ShiftLeft','KeyW'])
  const v=vel.length(),coast=burn([],36)
  if(coast.some(Boolean)||v!==vel.length()||v<10)throw Error('Coasting plume')
  const retro=burn(['KeyX'])
  if(!(boost[0]>normal[0]&&normal[0]>1&&retro[1]>1&&vel.length()<v))throw Error('Axial jets')
  reset();const lateral=burn(['KeyD','Space'])
  if(lateral[2]<.5||lateral[3]<.5||lateral[0]||lateral[1])throw Error('Transverse jets')
  reset();const roll=burn(['KeyQ'])
  if(roll[2]<.5||roll[3]<.5||roll[0]||roll[1])throw Error('Roll jets')
  for(const {s,t,nozzles} of engines.pods){
   if(!!nozzles[2].level!==(s*t>0)||!!nozzles[3].level!==(s*t<0))throw Error('Torque couple')
  }
  const before=spin.length();burn(['KeyC'],2)
  if(!(spin.length()<before))throw Error('Counter rotation')
  reset()
  return [normal[0],boost[0],retro[1],lateral[2],roll[3]]
 },
 contact(){return (observer?cameraNav:nav).id??null},
 park(){newFlight('window');if(blocked(pos))throw Error('Window start blocked')},
 atWindow(){return holdWindow&&portPoint(pos.clone()).distanceTo(V(0,by,bz+32))<.001&&att.angleTo(portRotation())<1e-6},
 zoom(){return camera.zoom},
 watching(){return !!observer&&craft.visible&&craft.position.equals(pos)&&craft.quaternion.equals(att)},
 patrol(){
  beginRelease()
  let least=Infinity,landings=new Set()
  const p=V(),q=new T.Quaternion()
  for(let n=0;n<=patrolEnd*20;n++){
   const t=n/20
   rotor.rotation.z=rotor.bay.launchPhase+t*omega
   rotor.bay.cycle(t,pos,att,vel)
   for(const c of rotor.bay.cells){
    const w=c.contact
    if(c.i===3){if(w)throw Error('Player duplicated on scope');continue}
    const flying=t+1e-8>=3.15+c.i*.29&&c.fighter.visible
    // At a floating point release boundary, allow a single unsampled latch.
    if(Math.abs(t-3.15-c.i*.29)>1e-8&&w.active!==flying)throw Error('Contact lifetime '+[t,c.i])
    if(w.active&&w.point.distanceTo(c.fighter.getWorldPosition(p))>.002)throw Error('Detached contact '+[t,c.i])
   }
   const ships=rotor.bay.cells.filter(c=>c.route&&c.fighter.visible)
   for(const c of ships){
    const v=c.route.position
    if(v.distanceTo(c.fighter.getWorldPosition(p))>.002)throw Error('Patrol transform '+t)
    if(v.z>=0&&blocked(v))throw Error('Patrol hull contact '+[t,c.i,...v])
    if(Math.hypot(v.x,v.y)<.001&&v.z<145&&c.route.att.angleTo(portRotation())>.001)throw Error('Return roll '+t)
    if(v.z<0&&Math.hypot(v.x,v.y)<.01){
     if(Math.abs(c.route.velocity.z+11)>.01)throw Error('Recovery speed')
     landings.add(c.i)
    }
    for(const other of ships)if(other!==c)least=Math.min(least,v.distanceTo(other.route.position))
   }
   for(const g of [0,1])if(followWing(rotor.bay.cells,g,p,q)&&blocked(p))throw Error('Patrol camera '+[g,t,...p])
  }
  if(least<21.2||landings.size!==6)throw Error('Patrol '+[least,landings.size])
  reset();return {least,returned:landings.size}
 },
 tracks(){
  beginRelease()
  const members=rotor.bay.contacts,lead=members[0]
  if(members.length!==6||members.some(w=>w.active))throw Error('Stowed contacts')
  rotor.rotation.z=rotor.bay.launchPhase+detachAt*omega;advanceBay(detachAt+.001)
  external=false;vel.set(0,0,0)
  const seek=t=>{release=t;rotor.rotation.z=rotor.bay.launchPhase+t*omega;rotor.bay.cycle(t,pos,att,vel)}
  const paint=()=>{last+=100;tick(last)}
  const press=()=>{
   for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'KeyN'}))
   return nav.id
  }
  const aim=(w,z,x=0)=>{
   pos.copy(w.point).add(V(0,0,z).applyQuaternion(w.att))
   att.setFromRotationMatrix(new T.Matrix4().lookAt(pos,w.point.clone().add(V(x,0,0).applyQuaternion(w.att)),V(0,1,0)))
   paint()
  }
  const pixels=()=>{
   const data=window.testScope.getContext('2d').getImageData(0,86,768,426).data
   let wing=0,lock=0
   for(let i=0;i<data.length;i+=4){
    if(data[i]<155&&data[i+1]>180&&data[i+2]>170)wing++
    if(data[i]>220&&data[i+1]<211&&data[i+2]<110)lock++
   }
   return {wing,lock}
  }
  const lastOut=members[2]
  seek(7.05);aim(lastOut,60)
  if(press()!==lastOut.id||rotor.bay.cells[2].route)throw Error('Pre-patrol N')
  const first=nav.track(pos,vel,false)
  const away=lastOut.velocity.dot(V(0,0,-1).applyQuaternion(lastOut.att))
  if(Math.abs(first.range-60)>.01||away<60||Math.abs(first.closing+away)>.01)throw Error('Release track '+[first.range,first.closing,away])
  seek(7.45);paint()
  if(nav.id!==lastOut.id||!rotor.bay.cells[2].route)throw Error('Lost launch handoff')
  seek(13);aim(lead,134)
  const active=pixels()
  if(active.wing<100||active.lock<100)throw Error('Missing scope traces '+JSON.stringify(active))
  nav.clear();paint()
  if(pixels().lock)throw Error('Stale lock on stationary scope')
  const previous=pixels().wing
  seek(15);paint()
  if(pixels().wing===previous)throw Error('Stationary scope froze')
  seek(28)
  for(const w of members){
   nav.clear();aim(w,109)
   if(press()!==w.id)throw Error('N missed '+w.label)
  }
  nav.clear();aim(lead,750,14)
  if(!press()?.startsWith('wing'))throw Error('Distant wingman')
  nav.clear();aim(lead,750,14);camera.zoom=6;camera.updateProjectionMatrix()
  const zoomed=press()
  if(zoomed===lead.id)throw Error('No zoom compensation')
  camera.zoom=1;camera.updateProjectionMatrix()
  seek(94);pos.set(0,0,360);att.identity();nav.clear();paint()
  const cycle=Array.from({length:5},press)
  if(cycle.join()!=='wing4,wing2,dock,wing1,wing0')throw Error('N cycle '+cycle)
  seek(97);paint()
  if(nav.id||members.filter(w=>w.active).length!==5)throw Error('Stale capture')
  seek(122);paint()
  if(members.some(w=>w.active)||pixels().wing||pixels().lock)throw Error('Ghost contacts')
  reset()
  return {active,cycle}
 },
 impact(){
  reset();arrival.play();arrival.seek(54)
  const ship=arrival.ship,drum=ship.children[0],worldPoint=a=>a.applyQuaternion(ship.quaternion).add(ship.position)
  ship.updateWorldMatrix(true,true)
  const forward=V(0,0,1).applyQuaternion(ship.quaternion)
  const ray=new T.Raycaster(worldPoint(V(0,0,-710)),forward,0,244)
  if(ray.intersectObject(ship,true).some(i=>i.object.isMesh&&i.object.material.isMeshStandardMaterial))throw Error('Port occluded')
  for(let z=-900;z<=-462;z+=.5){
   if(arrival.contact(worldPoint(V(0,0,z))))throw Error('Docking tunnel blocked at '+z)
  }
  for(const p of [V(0,0,-450),V(0,16,-600),V(32,0,-600),V(-32,0,-600)])
   if(!arrival.contact(worldPoint(p)))throw Error('Missing port wall')
  pos.copy(worldPoint(V(0,0,-730)));vel.copy(forward).multiplyScalar(40)
  for(let i=0;i<125;i++)flight(.05,0,0)
  if(pos.distanceTo(worldPoint(V(0,0,-480)))>.01)throw Error('Port transit')
  const q=worldPoint(V(-145,210,-150).applyAxisAngle(V(0,0,1),drum.rotation.z))
  const stationary=q.clone(),v=V()
  if(arrival.contact(q))throw Error('Unexpected initial drum contact')
  for(let i=0;i<90;i++){
   arrival.update(.05);arrival.sweep(q,v)
   if(arrival.contact(q))throw Error('Rotating penetration '+i)
  }
  const pushed=q.distanceTo(stationary)
  if(pushed<10)throw Error('No moving collision '+pushed)
  const tests=[]
  for(const point of [V(350,20,195),V(-350,20,195),V(355,0,-150).applyAxisAngle(V(0,0,1),drum.rotation.z)]){
   const dir=V(-point.x,-point.y,0).normalize().applyQuaternion(ship.quaternion)
   pos.copy(worldPoint(point));vel.copy(dir).multiplyScalar(280)
   const start=pos.clone()
   for(let i=0;i<35&&vel.length();i++)flight(.05,0,0)
   if(vel.length()||arrival.contact(pos)||pos.distanceTo(start)<5)throw Error('Bad hull stop '+[...pos,vel.length(),pos.distanceTo(start)])
   tests.push(pos.distanceTo(start))
  }
  reset();return {pushed,tests}
 },
 async marks(){
  await arrival.load()
  const eye=camera.position
  const aim=(from,to)=>{eye.copy(from);camera.lookAt(to);camera.updateMatrixWorld()}
  nav.clear()
  aim(V(0,0,860),V(0,0,1000))
  nav.select(false,false)
  if(nav.id)throw Error('Empty sightline picked '+nav.id)
  const vantage=gateCentre.clone().add(V(0,0,-3500))
  aim(vantage,planetCentre)
  nav.select(false,false)
  const surface=nav.track(eye,vel,false)
  if(nav.id!=='planet'||Math.abs(surface.range+planetRadius-vantage.distanceTo(planetCentre))>.01||
     Math.abs(surface.point.distanceTo(planetCentre)-planetRadius)>.01||!blocked(surface.point))
    throw Error('Planet range or solid surface')
  if(!nav.track(gateCentre,vel,false).point.equals(surface.point))throw Error('Planet marker followed camera')
  nav.clear()
  aim(vantage,gateCentre)
  nav.select(false,false)
  if(nav.id!=='gate'||arrival.active)throw Error('Gate aperture selection')
  arrival.play();arrival.seek(8)
  const hull=arrival.ship
  hull.updateWorldMatrix(true,true)
  aim(gateCentre.clone().add(V(-840,410,-3200)),hull.position)
  nav.clear();nav.select(false,false)
  if(nav.id!=='omega')throw Error('Destroyer selection: '+nav.id)
  const first=nav.track(eye,vel,false).point
  arrival.seek(8.5)
  const track=nav.track(eye,vel,false)
  if(first.distanceTo(track.point)<140||!Number.isFinite(track.range+track.closing))throw Error('Lost moving marker')
  nav.select(false,false)
  if(nav.id!=='gate')throw Error('Failed to cycle to gate behind destroyer: '+nav.id)
  reset()
  return true
 },
 async proximity(){
  reset()
  await arrival.load()
  if(arrival.active)throw Error('Preload triggered the arrival')
  const choose=()=>document.querySelector('[data-view="agamemnon"]').click()
  const original=this.viewState().pose
  choose()
  if(!arrival.following||arrival.replaying||!arrival.active||!entered)throw Error('F2 did not start the live transit')
  arrival.seek(12);arrival.pause()
  const during=arrival.ship.position.clone()
  returnToFlight()
  if(!arrival.active||arrival.following||!arrival.ship.visible||arrival.paused||arrival.time!==12||this.viewState().pose.some((v,i)=>v!==original[i]))throw Error('Camera exit interrupted live transit')
  arrival.update(.2)
  if(arrival.ship.position.distanceTo(during)<10)throw Error('Destroyer stopped on return')
  choose();arrival.seek(62)
  document.querySelector('[data-view="flight"]').click()
  if(!arrival.ship.visible||!arrival.ship.position.equals(V(-1760,225,980))||!arrival.contact(arrival.ship.position))throw Error('Missing arrived ship or hull')
  reset()
  const outside=gateCentre.clone().add(V(2770.1,0,0)),edge=gateCentre.clone().add(V(2770,0,0))
  checkGate(outside,outside)
  if(arrival.active)throw Error('Early arrival')
  checkGate(outside,edge)
  if(!arrival.active||arrival.following||external)throw Error('Automatic camera change')
  arrival.seek(12)
  checkGate(edge,outside);checkGate(outside,edge)
  if(arrival.time!==12)throw Error('Repeated trigger')
  reset()
  external=true;chaseAngle=1
  const axial=1242+Math.sqrt(2000**2-770**2)
  const start=gateCentre.clone().add(V(0,0,-axial-.1))
  checkGate(start,start)
  if(arrival.active)throw Error('Early axial trigger')
  const through=gateCentre.clone().add(V(0,0,axial+1))
  checkGate(start,through)
  if(!arrival.active)throw Error('Missed fast transit')
  reset()
  external=true;chaseAngle=1;pos.copy(gateCentre).add(V(0,0,-axial+.1));vel.set(3,6,21);spin.set(.05,.02,.01)
  checkGate(start,pos)
  const saved=this.viewState().pose
  if(!arrival.active||arrival.following||!external||chaseAngle!==1)throw Error('Chase camera lost')
  arrival.seek(6)
  zoom=camera.zoom=2.25
  choose();arrival.camera(camera.position,camera.quaternion,camera)
  if(!arrival.following||arrival.replaying||arrival.time!==6)throw Error('Failed to join live transit')
  returnToFlight()
  if(zoom!==2.25||camera.zoom!==zoom)throw Error('Failed to restore chase zoom')
  if(arrival.time!==6||!external||chaseAngle!==1||this.viewState().pose.some((v,i)=>v!==saved[i]))throw Error('Camera changed flight')
  arrival.seek(62);arrival.update(11)
  const place=arrival.ship.position.clone(),angle=arrival.ship.children[0].rotation.z
  choose()
  if(!arrival.following||!arrival.replaying||!arrival.active||arrival.time!==0)throw Error('Expected replay')
  arrival.seek(21)
  document.querySelector('[data-view="fore"]').click()
  if(arrival.following||arrival.replaying||!arrival.active||arrival.time!==62||arrival.ship.position.distanceTo(place)>.001||Math.abs(arrival.ship.children[0].rotation.z-angle)>1e-6)throw Error('Replay changed live holding position')
  reset()
  return true
 },
 sequence(){
  const ship=arrival.ship
  if(!arrival.following||!arrival.active)throw Error('Playback did not start')
  let min=Infinity,max=-Infinity,faces=0
  ship.traverse(p=>{
   if(!p.isMesh||!p.name.match(/^(Hull|Habitat)/))return
   const g=p.geometry
   g.computeBoundingBox()
   min=Math.min(min,g.boundingBox.min.z)
   max=Math.max(max,g.boundingBox.max.z)
   faces+=g.index.count/3
  })
  if(Math.abs(max-min-1714.3)>.001||faces!==381176)throw Error('Dimensions or topology '+[max-min,faces])
  arrival.seek(5.35)
  if(ship.visible||arrival.energy<.99)throw Error('Visible before the throat flash faded')
  let length=-1,scale=-1
  for(const t of [5.36,5.4,5.76,6.16,6.56,7.36,8.1,8.48,9.5,10.5,11.8]){
   arrival.seek(t)
   const tunnel=ship.userData.tunnel,bow=V(0,0,min),stern=V(0,0,max)
   const a=projectExit(bow,tunnel),b=projectExit(stern,tunnel)
   if(t===5.36&&(ship.visible||ship.position.z!==gateCentre.z+throat||a||b||bow.z||stern.z))throw Error('Point of emergence')
   if(t>5.36&&(!ship.visible||b<=0))throw Error('Missing ship '+t)
   if(a<scale||a<b||stern.z-bow.z<=length||ship.position.z+stern.z>gateCentre.z+throat+.001)throw Error('Exit geometry '+t)
   if(t===8.1){
    const wall=V(32,0,-600)
    projectExit(wall,tunnel)
    if(!arrival.contact(wall.add(ship.position))||arrival.contact(ship.position.clone().add(V(0,0,500))))throw Error('Tunnel contacts')
   }
   if(t===8.48&&(a!==1||b>=.2))throw Error('Stern should still be inside')
   length=stern.z-bow.z;scale=a
  }
  if(Math.abs(length-1714.3)>.001)throw Error('Exit length')
  arrival.seek(6.16)
  const initial=ship.position.clone()
  arrival.seek(2.68)
  if(ship.visible||arrival.energy||!gateReserved())throw Error('Dark interval during seek')
  arrival.seek(6.16)
  if(!ship.visible||!ship.position.equals(initial))throw Error('Inconsistent replay')
  const spin=ship.children[0].rotation.z
  const eye=V(),q=new T.Quaternion()
  for(let i=0;i<=620;i++){
   arrival.seek(i/10)
   arrival.camera(eye,q,camera)
   if(blocked(eye))throw Error('Blocked shot at '+i/10)
   if(ship.visible&&ship.position.z+max>gateCentre.z-1256&&Math.hypot(ship.position.x-gateCentre.x,ship.position.y-gateCentre.y)>.01)throw Error('Turn inside gate')
   if(arrival.energy&&!gateReserved())throw Error('Gate released while open')
   if(i>=134&&gateReserved())throw Error('Jumpgate still reserved after close')
  }
  if(!arrival.contact(ship.position)||!ship.position.equals(V(-1760,225,980))||ship.children[0].rotation.z===spin)throw Error('Holding position or rotation')
  const here=ship.position.clone()
  arrival.seek(54)
  if(here.distanceTo(ship.position)>.001)throw Error('Moving after stop')
  arrival.seek(29)
  return {length:max-min,faces,at:here.toArray()}
 },
 cameraMode(){return freeCam?4:external?chaseAngle+1:0},
 testFree(){
  freeEye.copy(gateCentre)
  const pose=this.viewState().pose
  key.add('KeyW');flyCamera(.06,.1,.1)
  if(freeEye.distanceTo(gateCentre)<=1||arrival.active)throw Error('Free gate aperture')
  key.add('ShiftLeft')
  const move=(start,end,n)=>{
   freeEye.copy(start)
   freeLook.setFromRotationMatrix(new T.Matrix4().lookAt(start,end,V(0,1,0)))
   for(let j=0;j<n;j++)flyCamera(.06,0,0)
   if(lensBlocked(freeEye,false))throw Error('Camera left inside hull')
  }
  try{
   move(pos.clone().add(V(0,0,13)),pos,3)
   if(freeEye.z<pos.z+10||freeEye.z>=pos.z+12)throw Error('Boost through own Starfury')
   move(V(780,0,-2100),V(0,0,-2100),48)
   if(freeEye.x<350||freeEye.x>620)throw Error('Free camera through station')
   move(gateCentre.clone().add(V(0,770,1300)),gateCentre.clone().add(V(0,770,0)),8)
   if(freeEye.z<gateCentre.z+1256||freeEye.z>gateCentre.z+1257)throw Error('Free camera through jumpgate')
   return !this.viewState().pose.some((v,i)=>pose[i]!==v)
  }finally{key.clear()}
 },
 status(){return [arrival.following,arrival.active,arrival.paused,arrival.time]},
 viewState(){
  return {looking:cabin.turned,offset:camera.quaternion.angleTo(att),
   pose:[...pos,...att,...vel,...spin],direct:!$('inertia').checked,external,hidden}
 },
 shipView(){
  if(!observer?.framed)return null
  const id=observer.id
  const ship=id==='traffic'?ops.port.focus():ops.tracks.find(c=>c.id===(id==='fleet'?'ranger':'minbari'))
  const inv=ship.att.clone().invert()
  const eye=camera.position.clone().sub(ship.point).applyQuaternion(inv)
  const look=inv.multiply(camera.quaternion)
  return {id,range:eye.length(),angle:eye.clone().negate().angleTo(V(0,0,-1).applyQuaternion(look)),
   pose:[...eye,...look],time:ops.clock}
 },
 cameraModes(){
  reset(true);vel.set(1,0,-4);spin.set(.1,.07,.02)
  const v=vel.clone(),p=pos.clone(),a=att.clone(),s=spin.clone()
  toggleOverview();if(!overview||!hidden||external)return false
  toggleOverview()
  if(!p.equals(pos)||!a.equals(att)||!v.equals(vel)||!s.equals(spin)||hidden||!guide)return false
  reset();return true
 },
 impulse(){key.add('KeyW');flight(.04,.13,.12);key.clear()},
 stopped(){return !vel.length()&&!spin.length()},
 direct(){
 reset(true);guide=false;key.add('KeyW');key.add('KeyD');flight(.05,.12,-.08)
 let v=vel.length(),q=att.clone(),p=pos.clone();key.clear();flight(.06,0,0)
 if(Math.abs(v-65)>.01||q.angleTo(att)>.00001||!pos.equals(p)||vel.length()||spin.length())return false
 key.add('KeyW');key.add('ShiftLeft');flight(.06,0,0);key.clear()
 if(Math.abs(vel.length()-300)>.01)return false
 reset(true);key.add('KeyW');key.add('AltLeft');flight(.06,0,0)
 if(Math.abs(vel.length()-9)>.01)return false
 for(let j=0;j<1550&&!walk;j++){turnHull(1/60);flight(1/60,0,0)}
 key.clear();if(!walk)return false
 board();return !walk&&!vel.length()&&bayView==='launch'&&release===0
 },
 inertia(){
 reset(true);key.add('KeyW');flight(.1,0,0);key.clear();let v=vel.clone();flight(.1,.3,0);let q=att.clone();flight(.1,0,0);
 const ok=vel.equals(v)&&q.angleTo(att)>.01;key.add('KeyC');flight(.2,0,0);key.clear();return ok&&spin.length()<.001
 },
 reject(){reset(true);pos.z=.1;vel.z=-8;att.setFromAxisAngle(V(0,1,0),.21);flight(.04,0,0);return !walk},
 coast(){
  reset(true);key.add("KeyW")
  for(let j=0;j<1640&&!walk;j++){
   if(j===40)key.clear()
   turnHull(1/60);flight(1/60,0,0)
  }
  return walk
 },

 dock(speed,x=0){reset(true);pos.set(x,0,.1);vel.z=-speed;flight(.04,0,0);return walk},
 room(i){let r=rooms[i];pos.copy(centre(r,5));yaw=-r.s*pi/2;pitch=.03},
 garden(){pos.set(18.78,4.88,-164);yaw=Math.PI/2;pitch=.1},
 entrances(){
 let fail=[]
 for(const r of rooms){
  const p=centre(r,2)
  interior.update(p,5);interior.scene.updateMatrixWorld(true)
  const ray=new T.Raycaster(p,V(r.s,0,0),0,3.1)
  if(ray.intersectObjects(interior.scene.children,true).some(hit=>hit.object.isMesh))fail.push(r.name)
 }
 return fail
 },
 hall(){pos.set(0,1.68,7);yaw=pitch=0},
 paths(){let fail=[];for(let z=0;z>=-316;z-=.1)if(!free(centre({s:1,d:-z})))fail.push(z);
 for(let r of rooms)for(let x=0;x<=6;x+=.1)if(!free(centre(r,x)))fail.push([r.name,x]);return fail},
 launch(){pos.set(14,1.68,0);board()
 if(walk||!bayView||vel.length())return false
 const doors=rotor.bay.doors
 if(doors.open!==0)return false
 advanceBay(1.04)
 if(Math.abs(doors.open-.5)>.001||!bayView||vel.length())return false
 advanceBay(1.10)
 if(doors.open!==1||vel.length())return false
 advanceBay(1.86)
 const radial=V(pos.x,pos.y,0).normalize()
 if(radial.dot(V(0,0,-1).applyQuaternion(att))<.999||vel.length())throw Error('Bad release attitude')
 advanceBay(.48)
 const tangential=V(-omega*pos.y,omega*pos.x,0)
 if(!bayView||Math.abs(vel.length()-omega*(launchRadius*scale+.48))>.01||vel.distanceTo(tangential)>1.5)throw Error('Bad free drift')
 advanceBay(detachAt-4.48-.2)
 if(!bayView||vel.length()<36||pos.length()<100)return false
 advanceBay(.21)
 if(bayView||!external||blocked(pos)||doors.open!==1)throw Error('Blocked after launch '+pos.toArray())
 const tangent=omega*(launchRadius*scale+.48),drive=54*(2.94-2.1)
 const speed=Math.sqrt(tangent**2+drive**2+2*tangent*drive*Math.sin(2.1*omega))
 if(Math.abs(vel.length()-speed)>.01||vel.dot(radial)<30)throw Error('Bad separation speed '+[vel.length(),speed])
 for(let n=0;n<150;n++){
  flight(.02,0,0);advanceBay(.02)
  if(!vel.length()||blocked(pos))return false
  if(n===80&&(doors.open<=0||doors.open>=1))throw Error('Shutter cycle')
 }
 return doors.open===0}
 }
 """)
 # Capture only the unmodified application served by the launcher.
 page.goto("http://127.0.0.1:%d/"%server.server_port)
 page.wait_for_function("document.querySelector('#build').title.length>0",timeout=STARTUP_TIMEOUT)
 assert server.prefix in page.url
 assert page.locator('#build').inner_text()=='v'+VERSION
 assert page.locator('#build').get_attribute('title')=='43,224 exterior parts loaded'
 Path('tmp/check').mkdir(parents=True,exist_ok=True)
 def shot(name):
  page.wait_for_timeout(800)
  page.screenshot(path='tmp/check/'+name+'.jpg',quality=95,timeout=45000)
 shot('flight')
 # Inspect the crew station via ordinary pilot input.
 page.keyboard.down('f')
 for k,duration,name in [('ArrowDown',580,'controls'),('ArrowUp',1230,'overhead')]:
  page.keyboard.down(k)
  page.wait_for_timeout(duration)
  page.keyboard.up(k)
  shot(name)
 page.keyboard.up('f')
 page.keyboard.press('r')
 names=page.locator('[data-view]').evaluate_all("buttons=>buttons.map(b=>b.dataset.view).filter(n=>n!=='flight')")
 assert len(names)==len(set(names))
 assert {'watch','gate','port','layout','guns'}<=set(names)
 assert not {'well','arrival','approach','clearance','angle','sill','leaves','collar','aerial',
             'array','spindle','cooling','wing','fins'}.intersection(names)
 page.wait_for_function("splitView.hidden && splitView.ariaBusy==='false'",timeout=ANIMATION_TIMEOUT)
 arrival_view=page.locator('[data-view="agamemnon"]')
 assert arrival_view.inner_text()=='Agamemnon arrival' and not page.locator('#arrival').count()
 def watch_arrival():
  page.keyboard.press('F2')
  arrival_view.click()
  page.wait_for_function("document.querySelector('[data-view=agamemnon]').dataset.mode==='watching'")
 page.keyboard.press('F2')
 assert '.jpg' not in page.locator('#cameras').inner_text()
 assert page.evaluate('menu.scrollHeight<=menu.clientHeight')
 shot('views')
 assert not page.locator('#yardView,[data-start=grey],#yard,#cranes').count()
 page.click('#profileView')
 shot('profile')
 page.keyboard.press('F2')
 assert page.locator('#fleetView').inner_text()=='White Star'
 assert page.locator('#sharlinView').inner_text()=='Minbari cruiser'
 page.click('#fleetView')
 shot('white-star')
 page.keyboard.press('F2')
 assert page.locator('#fleetView').get_attribute('aria-current')=='true'
 page.fill('#findView','Sharlin')
 page.keyboard.press('Enter')
 shot('sharlin')
 page.keyboard.press('F2')
 assert page.locator('#sharlinView').get_attribute('aria-current')=='true'
 page.keyboard.press('F2')
 page.keyboard.press('b')
 page.keyboard.press('F2')
 assert page.locator('#fleetView').get_attribute('aria-current')=='true'
 page.keyboard.press('v')
 assert page.locator('#brand').count()==0
 for name in [*names,'arrival','approach','clearance']:
  page.keyboard.press('F2')
  if name in ('arrival','clearance','approach'):page.click('[data-start="'+name+'"]')
  else:page.click('[data-view="'+name+'"]')
  if name=='agamemnon':
   page.wait_for_function("document.querySelector('[data-view=agamemnon]').dataset.mode==='watching'")
   page.keyboard.press('Space')
   page.keyboard.press('ArrowRight')
   page.keyboard.press('ArrowRight')
   shot('agamemnon')
   for _ in range(12):page.keyboard.press('ArrowRight')
   page.keyboard.press('F2')
   assert arrival_view.get_attribute('aria-current')=='true'
   page.click('[data-view="flight"]')
   page.wait_for_function("document.querySelector('[data-view=agamemnon]').dataset.mode==='holding'")
   shot('returned')
   page.keyboard.press('r')
  elif name=='gate':
   shot(name)
   for key,direction in [('b','inbound'),('Shift+b','outbound')]:
    page.keyboard.press(key)
    page.wait_for_timeout(3560)
    shot(direction)
    assert arrival_view.get_attribute('data-mode')=='idle'
  elif name=='arrival':
   shot('gateStart')
   assert arrival_view.get_attribute('data-mode')=='idle'
   page.keyboard.press('i')
   page.keyboard.down('Shift')
   page.keyboard.down('w')
   page.wait_for_function("document.querySelector('[data-view=agamemnon]').dataset.mode==='live'",timeout=ANIMATION_TIMEOUT)
   page.keyboard.up('w')
   page.keyboard.up('Shift')
   assert arrival_view.get_attribute('data-mode')=='live'
   watch_arrival()
   page.keyboard.press('ArrowRight')
   page.keyboard.press('v')
   page.keyboard.press('Shift+n')
   page.wait_for_timeout(3340)
   shot(name)
   watch_arrival()
   page.keyboard.press('Space')
   page.keyboard.press('h')
   shot('jump')
   for _ in range(5):page.keyboard.press('ArrowRight')
   shot('escort')
   for _ in range(5):page.keyboard.press('ArrowRight')
   shot('holding')
   page.keyboard.press('r')
   page.keyboard.press('i')
  else:
   if name in ('fighter','ramp','scale','eva','strut'):page.keyboard.press('h')
   shot(name)
   if name=='layout':
    button=page.locator('#splitView')
    assert button.is_visible() and button.get_attribute('aria-pressed')=='false'
    page.wait_for_selector('#splitView[aria-busy="false"]',timeout=ANIMATION_TIMEOUT)
    page.keyboard.press('b')
    page.wait_for_timeout(1550)
    shot('exploded')
    assert button.get_attribute('aria-pressed')=='true'
    button.click()
    assert button.get_attribute('aria-pressed')=='false'
    page.keyboard.press('l')
    button.wait_for(state='hidden')
   if name=='scale':
    page.keyboard.press('b')
    launch_fighter(page,shot)
    shot('departure')
    page.keyboard.press('F2')
    page.click('#patrol')
    page.keyboard.press('b')
    page.wait_for_timeout(400)
    page.keyboard.press('v')
    page.keyboard.press('r')
 page.keyboard.press('F2')
 page.click('[data-start="window"]')
 for name,file in [('dome','windowFighter'),('watch','insideFighter')]:
  page.keyboard.press('F2')
  page.click('[data-view="'+name+'"]')
  shot(file)
 page.keyboard.press('F2')
 page.click('[data-start="flight"]')
 page.keyboard.press('h')
 def burn(name,*keys):
  for k in keys:page.keyboard.down(k)
  shot(name)
  for k in keys:page.keyboard.up(k)
 page.keyboard.press('b')
 burn('burn','w')
 burn('boost','Shift','w')
 page.keyboard.press('b')
 burn('reverseJet','s')
 page.keyboard.press('b')
 burn('sideJet','d','Control')
 burn('aftJet','w')
 shot('quiet')
 page.keyboard.press('r')
 burn('power','w')
 # Inject only the subsequent physics assertions. All previews already exist.
 page.route('**/avionics.js',lambda r:r.fulfill(content_type="text/javascript",body=Path("web/src/ui/avionics.js").read_text(encoding='utf-8-sig').replace("const canvas=document","const canvas=window.testScope=document")))
 page.route('**/main.js',instrument)
 page.reload()
 page.wait_for_function("!!window.test && !!document.querySelector('#build').title",timeout=STARTUP_TIMEOUT)
 print('Ship alignment at both detail levels',page.evaluate('test.hulls()'),flush=True)
 print('Length and radiator span in metres',page.evaluate('test.dimensions()'),flush=True)
 print('Station contacts and exploded view',page.evaluate('test.structure()'),flush=True)
 print('Eclipse, civilian docking, station readiness and recovery',page.evaluate('test.stationOps()'),flush=True)
 print('Manual commands, incursion, withdrawal and handoff',page.evaluate('test.raid()'),flush=True)
 print('Player fire by target',page.evaluate('test.playerShots()'),flush=True)
 print('Mooring separation and C&C glazing',page.evaluate('test.ports()'),flush=True)
 print('Rotating sphere and fixed pier',page.evaluate('test.bow()'),flush=True)
 print('Strut apertures',page.evaluate('test.armCheck()'),flush=True)
 assert page.evaluate('test.spinDock()')
 print('Recessed pulse, plasma, interceptor and twin batteries',page.evaluate('test.defences()'),flush=True)
 print('Visible instances by quality',page.evaluate('test.exterior()'),flush=True)
 print('Sky coverage and planet occlusion',page.evaluate('test.skyCoverage()'),flush=True)
 assert page.evaluate('test.cameraModes()')
 # Measure the rendered camera in the ship's frame. A moving target can
 # otherwise look like successful input even when tracking ignores every key.
 pilot=page.evaluate('test.viewState().pose')
 for view in ('traffic','fleet','sharlin'):
  page.keyboard.press('F2')
  page.click('#'+view+'View')
  page.wait_for_function('id=>test.shipView()?.id===id',arg=view,timeout=ANIMATION_TIMEOUT)
  start=page.evaluate('test.shipView()')
  assert start['angle']<1e-5,view
  page.keyboard.down('w')
  page.wait_for_function('d=>test.shipView().range<d-1',arg=start['range'],timeout=ANIMATION_TIMEOUT)
  page.keyboard.up('w')
  page.keyboard.down('ArrowRight')
  page.wait_for_function('test.shipView().angle>.04',timeout=ANIMATION_TIMEOUT)
  page.keyboard.up('ArrowRight')
  moved=page.evaluate('test.shipView()')
  page.wait_for_function('t=>test.shipView().time>t+.1',arg=moved['time'],timeout=ANIMATION_TIMEOUT)
  held=page.evaluate('test.shipView()')
  assert held['range']<start['range']-1 and held['angle']>.04,view
  assert max(abs(a-b) for a,b in zip(held['pose'],moved['pose']))<1e-6,view
  assert page.evaluate('test.viewState().pose')==pilot,view
  page.keyboard.press('b')
  page.wait_for_function('test.shipView()?.angle<1e-5',timeout=ANIMATION_TIMEOUT)
  page.keyboard.press('v')
  assert page.evaluate('!test.shipView() && test.viewState().pose')==pilot,view
 print('Ship camera movement, tracking, cycling and return to flight passed',flush=True)
 for direct in (False,True):
  if direct:page.keyboard.press('i')
  before=page.evaluate('test.viewState()')
  assert before['direct']==direct
  page.keyboard.down('f')
  page.keyboard.down('ArrowDown')
  page.wait_for_function('test.viewState().offset>.25',timeout=ANIMATION_TIMEOUT)
  page.keyboard.up('ArrowDown')
  page.keyboard.down('ArrowLeft')
  page.wait_for_timeout(180)
  page.keyboard.up('ArrowLeft')
  assert page.evaluate('test.viewState().looking')
  assert before['pose']==page.evaluate('test.viewState().pose')
  page.keyboard.up('f')
  page.wait_for_function('test.viewState().offset<.001',timeout=ANIMATION_TIMEOUT)
  assert before['pose']==page.evaluate('test.viewState().pose')
 page.keyboard.press('i')
 print('Free look and recentering passed in both modes')
 print('Pod outputs',page.evaluate('test.propulsion()'))
 page.keyboard.press('j')
 assert page.evaluate('!test.viewState().external && !test.status()[1]')
 for mode in [1,2,3,4,0]:
  page.keyboard.press('v')
  assert page.evaluate('test.cameraMode()')==mode
  if mode==4:assert page.evaluate('test.testFree()')
 assert page.evaluate('!test.viewState().external && !test.status()[1]')
 page.keyboard.press('F2')
 page.click('[data-view="port"]')
 page.wait_for_timeout(300)
 for k,contact in [('n','dock'),('n','station'),('n','dock'),('Shift+n','gate'),('Shift+n',None)]:
  page.keyboard.press(k)
  assert page.evaluate('test.contact()')==contact
 page.keyboard.press('r')
 page.wait_for_timeout(200)
 assert page.evaluate('test.marks()')
 print('Patrol and recovery',page.evaluate('test.patrol()'))
 print('Wingman display and targeting',page.evaluate('test.tracks()'))
 print('Hull collision travel in metres',page.evaluate('test.impact()'))
 page.evaluate('test.park()')
 assert page.evaluate('test.atWindow()')
 for name in ['dome','watch','fore','layout','scale']:
  page.keyboard.press('F2')
  page.click('[data-view="'+name+'"]')
  page.wait_for_function('test.watching()')
  assert page.evaluate('test.atWindow()')
  page.mouse.wheel(0,-400)
  page.wait_for_function("test.zoom()>1",timeout=30000)
  page.mouse.wheel(0,600)
  page.wait_for_function('test.zoom()<1',timeout=30000)
 page.keyboard.press('v')
 page.wait_for_function("test.zoom()===1&&!test.watching()")
 assert page.evaluate('test.atWindow()')
 page.mouse.wheel(0,-400)
 page.wait_for_timeout(150)
 assert page.evaluate("test.zoom()===1")
 print('F2 cameras, wheel zoom and cockpit return passed')
 print('Sightline selection, marker cycling and moving target passed')
 assert page.evaluate('test.proximity()')
 print('Gate threshold, one-shot trigger and return to chase passed')
 page.keyboard.press('F2')
 page.click('[data-start="arrival"]')
 page.keyboard.down('Shift')
 page.keyboard.down('w')
 page.wait_for_function("test.status()[1]",timeout=ANIMATION_TIMEOUT)
 page.keyboard.up('w')
 page.keyboard.up('Shift')
 assert page.evaluate('!test.status()[0] && !test.viewState().external')
 page.keyboard.press('j')
 assert not page.evaluate('test.status()[0]')
 page.keyboard.press('F2')
 page.click('[data-view="agamemnon"]')
 page.wait_for_function("test.status()[0]",timeout=ANIMATION_TIMEOUT)
 page.keyboard.press('Space')
 print('Agamemnon',page.evaluate('test.sequence()'))
 page.keyboard.press('ArrowLeft')
 assert page.evaluate('test.status()')==[True,True,True,24]
 page.keyboard.press('ArrowRight')
 assert page.evaluate('test.status()')==[True,True,True,29]
 page.keyboard.press('j')
 assert page.evaluate('test.status()')==[True,True,True,29]
 page.keyboard.press('v')
 assert page.evaluate('test.status()')[:3]==[False,True,False]
 page.keyboard.press('r')
 assert page.evaluate('test.status()')[:3]==[False,False,False]
 for mode in ('watch','dome'):
  page.keyboard.press('F2')
  page.click('[data-view="'+mode+'"]')
  page.keyboard.press('l')
  page.keyboard.press('l')
  page.keyboard.press('F2')
  assert ('43°' if mode=='watch' else '31.55°') in page.locator('#viewInfo').inner_text()
  page.keyboard.press('F2')
 page.keyboard.press("r")
 page.evaluate('test.impulse()')
 page.keyboard.press('i')
 assert page.evaluate("test.stopped()")
 assert not page.locator('#inertia').is_checked()
 assert page.locator('#angular').is_disabled()
 assert page.evaluate('test.direct()')
 # Boarding starts a launch and hides the header until detachment. Reset
 # through the pilot controls before testing the settings menu independently.
 page.keyboard.press('r')
 assert not page.evaluate('test.viewState().hidden')
 page.click('#gear')
 page.select_option('#vsync','limit')
 limit=page.locator('#fpsLimit')
 limit.press('Home')
 assert limit.input_value()=='30'
 page.click('[aria-label="Increase target FPS"]')
 assert limit.input_value()=='31'
 limit.press('End')
 assert limit.input_value()=='240'
 page.click('[aria-label="Decrease target FPS"]')
 assert limit.input_value()=='239'
 page.select_option('#vsync','sync-limit')
 assert page.locator('output[for=fpsLimit]').text_content()=='239'
 page.select_option('#vsync','2')
 assert not limit.is_visible()
 page.click('#close')
 page.reload()
 page.wait_for_function("!!window.test && !!document.querySelector('#build').title",timeout=STARTUP_TIMEOUT)
 assert page.locator('#vsync').input_value()=='2'
 assert limit.input_value()=='239'
 assert not page.locator('#inertia').is_checked()
 assert page.locator('#angular').is_disabled()
 page.click('#gear')
 page.check('#inertia')
 assert page.locator('#angular').is_enabled()
 page.uncheck('#stabilize')
 page.click('#close')
 page.wait_for_timeout(350)
 page.click('#gear')
 page.check('#stabilize')
 page.click('#close')
 page.click('#help')
 page.click('#practice')
 assert not page.evaluate('test.dock(16)')
 assert not page.evaluate('test.dock(9,28)')
 assert page.evaluate('test.inertia()')
 assert page.evaluate('test.reject()')
 assert page.evaluate('test.coast()')
 if not exterior_only:
  assert not page.evaluate('test.paths()')
  assert not (failed:=page.evaluate('test.entrances()')),failed
  page.keyboard.press("m")
  assert page.locator("#routes button").count()==12
  page.keyboard.press("m")
  page.keyboard.press('h')
  shot('bay')
  page.evaluate('test.hall()')
  shot('hall')
  page.evaluate('test.garden()')
  shot('garden')
  for i in [2,9,4,5,11,3,1,6,7,8,10]:
   page.evaluate('test.room(%d)'%i)
   shot(str(i))
 assert page.evaluate('test.launch()')
 b.close()
 server.shutdown()
 server.server_close()
 assert not errors, errors[:3]
 print("Exterior controls, direct and inertial flight, docking and launch passed." if exterior_only else "Flight physics, docking, directory, routes, all rooms and launch passed.")
