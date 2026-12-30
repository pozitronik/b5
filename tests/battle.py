"""Exercise the 2259 timeline in a fresh Edge profile, with no shared settings.
Run with --offline for the one-file edition or --frames for a cut-by-cut check.
"""
from pathlib import Path
from threading import Thread

import sys
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from playwright.sync_api import sync_playwright
from start import create_server

offline='--offline' in sys.argv
frames='--frames' in sys.argv
folder=Path('tmp/battle')
folder.mkdir(parents=True,exist_ok=True)
if offline:
    movie=Path('dist/Babylon5-2262.html')
    if not movie.is_file():
        raise SystemExit("Build the standalone with python -m tools.build offline first.")
    url=movie.resolve().as_uri()
else:
    server=create_server(0,public=True)
    if not server.episode:
        server.server_close()
        raise SystemExit("The historical battle test needs both cruisers, the audio, image sheets and cues.")
    Thread(target=server.serve_forever,daemon=True).start()
    url='http://127.0.0.1:%d/'%server.server_port
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport={'width':1280,'height':720},offline=offline)
    p.set_default_timeout(14000)
    errors=[]
    def error(message):
        if len(errors)<5:print(str(message)[:900])
        errors.append(message)
    p.on('pageerror',lambda e:error(str(e)+' '+str(e.stack)))
    p.on('console',lambda m:error(m.text) if m.type=='error' else None)
    if offline:
        p.on('request',lambda r:error(r.url[:130]) if r.url.startswith(('http:','https:')) else None)
    p.add_init_script("""localStorage.setItem('b5-openingMode','off')
        localStorage.setItem('b5-res','720')
        const sound=window.Audio
        window.Audio=class extends sound {constructor(){super();window.track=this}}
        const clear=CanvasRenderingContext2D.prototype.clearRect
        CanvasRenderingContext2D.prototype.clearRect=function(...args){
          if(this.canvas.id==='glass'){
            window.readyFeed=null
            window.faceTiles=[]
            window.renderedAt=+document.getElementById('nightSeek').value
          }
          return clear.apply(this,args)
        }
        const image=CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage=function(src,...args){
          if(this.canvas.id==='glass'){
            if(src.id==='nightScramble'){
              const [sx,sy,w,h,x,y,dw,dh]=args, m=this.getTransform()
              window.readyFeed=[sx/w+12*sy/h, m.e+m.a*x, m.f+m.d*(y+dh)]
            }
            if(src.width===896&&src.height===7168){
              window.faceTiles.push((args[0]+4*args[1])/224)
            }
          }
          return image.call(this,src,...args)
        }
        const paint=CanvasRenderingContext2D.prototype.fillText
        CanvasRenderingContext2D.prototype.fillText=function(s,...args){
          if(this.canvas.id==='glass'&&String(s).startsWith('HULL '))window.hit=s
          if(this.canvas.id==='glass'&&String(s).startsWith('FRIENDLY SHIPS '))window.friendlyHits=s
          if(this.canvas.id==='glass'&&s==='CEASE FIRE')window.ceased=true
          return paint.call(this,s,...args)
        }""")
    if not offline:
        def main(route):
            source=Path('web/src/main.js').read_text(encoding='utf-8-sig')
            route.fulfill(content_type='text/javascript',body=source+"""
              import {cuts,direct} from './battle/nightShots.js'
              import {gateCentre as historicalGate,limbClearance,narnAt,narnAttitude,flightSeconds,cruiseSpeed,gatePass,clearGate} from './battle/nightRoute.js'
              window.qa={T,scale,grid,stars,captureZ,normalGate:gateCentre,direct,flightSeconds,cruiseSpeed,gatePass,clearGate,limbClearance,narnAt,narnAttitude,planetRadius,gateCentre:historicalGate,night,cuts,camera,space,world,pos,craft,rotor,vel,att,renderer,obstructed,
                state:()=>JSON.stringify([pos.toArray(),vel.toArray(),att.toArray(),rotor.bay.number])}
            """)
        p.route('**/main.js',main)
    p.goto(url,timeout=60000)
    wait=p.wait_for_function
    ev=p.evaluate
    key=p.keyboard.press
    wait("!!document.querySelector('#build')?.title",timeout=60000)
    if not offline: original=ev('qa.state()')
    def open_battle(button):
        key('F2')
        p.click('#nightView')
        p.click('#'+button)
        wait("!nightBar.hidden && !track.paused && track.readyState>=2 && !track.seeking",timeout=24000)
        wait("track.currentTime>.1")
        assert not errors
    open_battle('nightWatch')
    key('Space')
    wait('track.paused')
    assert 279<ev('track.duration')<281
    print('English audio',ev('[track.currentTime,track.duration,track.volume,track.muted]'))
    # Compare the same paused radio exchange on both sides of the frame.
    # Meter and mouth poses must survive a backwards seek, even muted.
    def cue(t):
        ev("""t=>{
          nightSeek.value=t
          nightSeek.dispatchEvent(new Event('input'))
          window.dispatchEvent(new Event('pointerup'))
        }""",t)
        wait("!track.seeking && Math.abs(track.currentTime-"+str(t)+")<.03")
        wait("Math.abs(window.renderedAt-"+str(t)+")<.001")
        ev("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
    panes="""()=>{
      const c=document.getElementById('glass').getContext('2d')
      const region=x=>c.getImageData(x,35,80,114).data.reduce((h,n)=>(h*31+n)>>>0,0)
      return [region(40),region(1160)]
    }"""
    assert ev("nightFaces.naturalWidth===896&&nightFaces.naturalHeight===7168&&nightScramble.naturalWidth===4608&&nightScramble.naturalHeight===3456&&nightPortraits.checked&&!nightComms.disabled")
    # The canvas can round bilinear samples differently on readback.
    # Check both source tiles exactly and all 72,960 channels to 3/255.
    ev("""()=>{
      const c=document.getElementById('glass').getContext('2d')
      const captures={}
      window.checkPortraits=(name)=>{
        const pixels=[40,1160].map(x=>c.getImageData(x,35,80,114).data)
        const tiles=JSON.stringify(faceTiles), before=captures[name]
        if(!before){captures[name]={pixels,tiles};return faceTiles.length===2}
        return before.tiles===tiles&&pixels.every((p,i)=>
          p.every((n,j)=>Math.abs(n-before.pixels[i][j])<=3))
      }
    }""")
    # The inset is locked to the episode frame, even during a paused
    # backwards seek. Check the destination, including the paused controls.
    for i in (1173,1174,1206,1306,1307,1260):
        cue((i+.25)*1001/24000)
        feed=ev('readyFeed')
        if 1174<=i<1307:
            assert feed and feed[0]==i-1174 and feed[1]>1000, (i,feed)
            assert feed[2]<ev("nightBar.getBoundingClientRect().top")
        else:
            assert feed is None,(i,feed)
    key('k')
    wait('!nightPortraits.checked')
    cue(50)
    assert not ev("readyFeed")
    key('k')
    wait('nightPortraits.checked')
    for i in (4656,4645,6424,6406,6431,4656,6424):
        cue((i+.25)*1001/24000)
        assert (68+i-4638 if i<4666 else 96+i-6402) in ev("faceTiles"),(i,ev("faceTiles"))
    print('Ready room and Sheridan reaction match the source frames')
    # Both ends of the Narn call remain visible during the questions.
    for t in (7.5,12.47,135.4,139.5):
        cue(t)
        assert all(ev(panes)),t
    cue(14.63)
    pair=ev(panes)
    assert ev("checkPortraits('pair')")
    assert all(pair) and pair[0]!=pair[1]
    key('k')
    wait("!nightPortraits.checked")
    wait("()=>("+panes+")().every(v=>!v)")
    p.click('#nightComms')
    key('m')
    # While Sheridan speaks Mollari remains on the line, even on a
    # reverse seek. The receiver drops when the original screen cuts out.
    cue(95.1)
    first=ev(panes)
    assert all(first)
    cue(106.53)
    row=ev(panes)
    assert ev("checkPortraits('row')")
    assert all(row) and row[1]!=first[1] and ev('track.muted')
    cue(116.1)
    assert ev(panes)[1] not in (0,first[1],row[1])
    cue(122.35)
    solo=ev(panes)
    assert solo[0] and not solo[1]
    cue(106.53)
    assert ev("checkPortraits('row')")
    cue(14.63)
    assert ev("checkPortraits('pair')")
    cue(21.32)
    assert ev(panes)==[0,0]
    cue(1)
    key('m')
    print('Portraits, simultaneous calls, mute, silence, toggle and reverse seek OK')
    # Exercise the same review switch with file:// and served playback.
    border="document.getElementById('glass').getContext('2d').getImageData(1,1,1,1).data"
    key('g')
    wait("()=>{const p="+border+";return p[3]===255&&p[0]>p[1]}")
    key('m')
    assert ev('track.muted')
    key('m')
    assert not ev('track.muted')
    p.locator('#nightLevel').fill('42')
    assert ev('track.volume')==.42
    p.locator('#nightChapter').focus()
    p.select_option('#nightChapter','194.611')
    wait("!track.seeking&&Math.abs(track.currentTime-194.611)<.03")
    wait("()=>{const p="+border+";return p[3]===255&&p[1]>p[0]}")
    key('g')
    wait("()=>"+border+"[3]===0")
    print('Shot guide switches red to green and clears')
    key('ArrowRight')
    wait("Math.abs(track.currentTime-199.611)<.03")
    key('ArrowLeft')
    key('v')
    wait("nightStatus.textContent==='Free camera'")
    key('v')
    wait("nightStatus.textContent==='Cinematic'")
    if not offline:
        # UV-less prints must share the same pre-warp paint at every LOD.
        assert ev("""()=>{
          const {p,n}=qa.night.stage
          const a=p.near.material.userData.u,b=n.near.material.userData.u
          const locks=ship=>ship.hull.children.every(o=>o.material===ship.near.material)
          const paint=u=>u.skin.value
          const at=(z,x)=>paint(b).image.getContext('2d').getImageData((z+768)*2,x*2,1,1).data
          const red=(z,x)=>{const [r,g]=at(z,x);return r>g*2}
          const green=(z,x)=>{const [r,g]=at(z,x);return g>r*1.5}
          return locks(p)&&locks(n)&&a.details.value===b.details.value&&a.details.value.generateMipmaps&&
            paint(a)!==paint(b)&&[a,b].every(u=>!paint(u).flipY&&paint(u).generateMipmaps)&&
            red(102,88)&&red(96,127)&&red(131,117)&&red(112,205)&&green(112,178)
        }""")
        print('Cruiser materials, Narn relief alignment and shared LOD maps OK')
        if frames:
            ev("nightBar.style.display='none'")
            for a,b,shot in ev("qa.cuts.slice(0,-1).map(([a,id],i)=>[a,qa.cuts[i+1][0],id])"):
                t=(a+b)*.5
                assert ev("""t=>{
                  const {night,camera}=qa,s=night.stage
                  night.seek(t)
                  night.tick(performance.now(),0)
                  return Math.abs(night.time-track.currentTime)<.05 &&
                    s.P.visible===(t>=20.58) && s.N.visible===(t<qa.clearGate) &&
                    s.p.track.active===(t>=20.58 && t<273.8) &&
                    [...camera.matrixWorld.elements,...camera.projectionMatrix.elements].every(Number.isFinite)
                }""",t),shot
                assert not errors
            print('44 timeline intervals sampled')
            checks=ev("""()=>{
              const {night,camera,renderer,rotor,obstructed}=qa, s=night.stage
              const point=(...a)=>new camera.position.constructor(...a)
              const step=t=>{night.seek(t);night.tick(performance.now(),0)}
              const sky=s.scene.getObjectByName('Inertial sky')
              const planet=s.scene.getObjectByName('Epsilon III')
              const origin=planet.position.clone()
              const real=qa.stars.getObjectByName('Epsilon III')
              if(!qa.normalGate.equals(qa.gateCentre)||!s.gate.position.equals(qa.normalGate)||
                 !origin.equals(real.position)||planet.geometry!==real.geometry||
                 planet.material.fragmentShader!==real.material.fragmentShader||
                 planet.material===real.material||s.grid!==qa.grid||s.grid.root.parent!==qa.world)
                throw Error('The two dates disagree on orbital geometry or station hardware')
              const orientation=sky.children.map(o=>o.quaternion.clone())
              const frame=renderer.domElement
              const status={sky:true,aspect:true,initial:true,release:true,doors:true,pier:true,grid:true}
              for(const t of [17.11,24.5,81,149,195,246,251,276]){
                step(t)
                status.sky&&=planet.position.equals(origin)&&sky.position.equals(camera.position)&&
                   sky.quaternion.w===1&&sky.children.every((o,i)=>o.quaternion.equals(orientation[i]))
                status.aspect&&=Math.abs(camera.aspect-innerWidth/innerHeight)<.001&&
                   Math.abs(camera.aspect-frame.width/frame.height)<.001
                if(t===17.11)status.initial&&=!s.P.visible&&s.N.visible
                if(t===24.5)status.initial&&=s.P.position.distanceTo(s.start)>2700&&s.N.position.length()>origin.length()
              }
              // Check the solid globe from each end of every gate vane,
              // from both ends of B5 and from the incoming Centauri ship.
              const {gateCentre,limbClearance,narnAt,narnAttitude,planetRadius}=qa
              const eyes=[point(),point(0,420,545),point(0,0,-7500),gateCentre]
              for(const z of [-1242,1242])for(const h of [-770,770]){
                eyes.push(gateCentre.clone().add(point(h,0,z)),gateCentre.clone().add(point(0,h,z)))
              }
              s.move(24.5)
              eyes.push(s.P.position.clone())
              const hold=s.N.position.clone()
              status.eclipse=eyes.every(e=>!s.visible(e,s.n.track)&&limbClearance(e,hold)<-s.n.track.radius)
              s.move(141.66)
              status.eclipse&&=s.N.position.equals(hold)
              s.move(156.1)
              status.eclipse&&=eyes.every(e=>s.visible(e,s.n.track))
              const {flightSeconds,cruiseSpeed,gatePass,clearGate}=qa
              let distance=Infinity,spread=0,slew=0
              status.escape=status.cruise=status.escort=true
              const fleet=s.wing.fleet
              s.move(124)
              const slots=fleet.map(f=>s.N.worldToLocal(f.o.position.clone()))
              status.escort&&=slots.length===7&&slots.some(v=>v.x<0)&&slots.some(v=>v.x>0)
              for(let j=1170;j<2557;j++){
                const t=j/10,p=narnAt(t),d=p.distanceTo(gateCentre)
                s.move(t)
                status.escape&&=(t>gatePass||d<=distance+.001)&&p.distanceTo(origin)>planetRadius+s.n.track.radius
                distance=d
                const dt=flightSeconds(t+.1)-flightSeconds(t)
                if(t>=150.7){
                  // Measure actual distance, including through the transit time compression.
                  spread=Math.max(spread,Math.abs(p.distanceTo(narnAt(t+.1))/dt-cruiseSpeed))
                  slew=Math.max(slew,narnAttitude(t).angleTo(narnAttitude(t+.1))/dt*180/Math.PI)
                  status.cruise&&=Math.abs(s.n.track.velocity.length()-cruiseSpeed)<.01
                }
                for(const [i,f] of s.wing.all.entries()){
                  if(!f.track.active){
                    // Retired escorts retain their last pose for deterministic
                    // seeking. Only live meshes have a collision volume.
                    if(i<fleet.length)status.escort&&=i>=1&&i<=4&&t>gatePass-.7
                    continue
                  }
                  const pos=f.o.position
                  if(t<194.7||i>=5&&t<=199.6){
                    const sweeping=i<3&&t>135&&t<152.5
                    status.escort&&=f.track.active&&p.distanceTo(pos)<800&&
                      (sweeping||s.N.worldToLocal(pos.clone()).distanceTo(slots[i])<.001)
                  }
                  status.escort&&=!s.n.contains(pos)&&!s.p.contains(pos)
                  for(let k=0;k<i;k++){
                    const other=s.wing.all[k]
                    // Both the spacing and the 9 m radius of each escort
                    // contract inside the projected funnel. Elsewhere the
                    // sum remains the full 18 m clearance.
                    const gap=9*(f.o.scale.x+other.o.scale.x)
                    if(other.track.active)status.escort&&=pos.distanceTo(other.o.position)>gap
                  }
                }
              }
              status.cruise&&=spread<.65&&slew<3.5&&cruiseSpeed>400&&cruiseSpeed<430
              status.escape&&=narnAt(gatePass).distanceTo(gateCentre)<.001
              s.move(clearGate);status.escape&&=!s.N.visible
              s.move(134);status.escort&&=fleet.every((f,i)=>s.N.worldToLocal(f.o.position.clone()).distanceTo(slots[i])<.001)
              // Both the bridge and the matched shot use the Primus frame.
              const pose=t=>{
                step(t)
                return [s.P.worldToLocal(camera.position.clone()),s.P.quaternion.clone().invert().multiply(camera.quaternion),camera.fov]
              }
              const last=pose(4665*1001/24000),firstView=pose(194.611)
              status.continuity=last[0].distanceTo(firstView[0])<.001&&last[1].angleTo(firstView[1])<.0001&&last[2]===firstView[2]
              step(4.99)
              status.dialogue=camera.position.length()<10000
              step(5)
              status.dialogue&&=camera.position.distanceTo(s.N.position)<2500
              const rounds=s.fire.rounds
              const interceptions=rounds.filter(r=>r.target==='intercept')
              status.interceptions=interceptions.length===4&&interceptions.every(r=>rounds.some(b=>
                b.target==='defence'&&Math.abs(b.arrival-r.arrival)<.0001&&b.end.distanceTo(r.end)<.001))
              const shot=rounds.find(r=>r.target==='escort'),struck=fleet[5].o,wingman=fleet[6].o
              s.move(shot.arrival)
              const pod=struck.localToWorld(point(-6.598,2.952,-.85)),orientation0=struck.quaternion.clone()
              status.rescue=pod.distanceTo(shot.end)<.001&&wingman.position.distanceTo(struck.position)>160
              s.move(204.21)
              status.rescue&&=orientation0.angleTo(struck.quaternion)>1.9
              s.move(206)
              const before=wingman.position.distanceTo(struck.position)
              const check=struck.position.clone(),spin0=struck.quaternion.clone()
              s.move(208.27)
              status.rescue&&=wingman.position.distanceTo(struck.position)<before&&
                s.N.worldToLocal(struck.position.clone()).y< -210&&s.N.worldToLocal(wingman.position.clone()).y< -140
              s.move(206)
              status.rescue&&=check.distanceTo(struck.position)<.001&&spin0.angleTo(struck.quaternion)<.001
              // Regression views from the zero-based review notes. Assert the
              // actual ship tracks and camera, including after reverse seeks.
              const onFrame=i=>step(i*1001/24000)
              const project=v=>v.clone().project(camera)
              const inView=v=>{
                const p=project(v)
                return Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z>0&&p.z<1
              }
              // Check the actual pads in the ship's frame throughout the
              // swing, including a reverse seek after the first release.
              const cell0=rotor.bay.cells[0],fingers=cell0.clamp.pair
              status.clamps=fingers.length===2
              let pitch=0
              for(let n=1772;n<=1804;n++){
                s.move(n*1001/24000)
                const angle=fingers[0].hinge.rotation.x
                status.clamps&&=angle<=pitch&&pitch-angle<.17&&fingers[1].hinge.rotation.x===angle
                if(n===1772)status.clamps&&=Math.abs(angle)<.001
                if(n>=1788)status.clamps&&=Math.abs(angle+Math.PI/2)<.001
                pitch=angle
                if(n>=1797)continue
                for(const {s:side,hinge} of fingers){
                  const face=hinge.localToWorld(point(-side*1.005,0,-5.53))
                  const spot=cell0.fighter.worldToLocal(face.clone())
                  status.clamps&&=spot.distanceTo(point(side*1.615,0,-1.73))<.001
                  if(n===1781){
                    const start=hinge.localToWorld(point(-side*.62,0,-5.53))
                    const ray=new qa.T.Raycaster(start,face.clone().sub(start).normalize(),0,.46)
                    const hull=cell0.fighter.levels[0].object
                    hull.updateWorldMatrix(true,true)
                    const hit=ray.intersectObject(hull,true)[0]
                    status.clamps&&=!!hit&&hit.point.distanceTo(face)<.09
                  }
                }
              }
              status.clamps&&=fingers.every(({s:side,arm})=>side*arm.position.x>3.1)
              s.move(1772*1001/24000)
              status.clamps&&=fingers.every(({arm,hinge})=>Math.abs(arm.position.x)<2.7&&hinge.rotation.x===0)
              // The camera must not lose the lead element during the pan.
              // Measure consecutive attitudes to catch a one-frame reversal.
              status.pan=true
              let previous=null
              for(let i=1935;i<=1983;i++){
                const t=i*1001/24000
                s.move(t);qa.direct(s,t,camera)
                camera.updateProjectionMatrix();camera.updateMatrixWorld()
                const pose=[camera,...fleet.map(f=>f.o)].map(o=>o.quaternion.clone())
                status.pan&&=!obstructed(camera.position)&&fleet.slice(0,3).every(({o})=>inView(o.position))
                if(previous)status.pan&&=pose.every((q,k)=>q.angleTo(previous[k])<(k ? .097 : .05))
                previous=pose
              }
              // Measure each hull separately. A formation centroid can
              // slide right even as the ships and their thrust point left.
              status.outbound=true
              const lastX=[],entry=[],front=point(0,0,-1)
              let previousLimb=Infinity
              for(let i=1983;i<=2117;i++){
                const t=i*1001/24000
                s.move(t);qa.direct(s,t,camera)
                camera.updateProjectionMatrix();camera.updateMatrixWorld()
                const limb=project(origin).x
                status.outbound&&=camera.position.distanceTo(point(224,-253,-519))<.01
                if([1992,2016,2032,2043,2056,2080,2096,2116].includes(i)){
                  status.outbound&&=limb<previousLimb
                  previousLimb=limb
                }
                for(const [j,{o,track}] of fleet.entries()){
                  const axis=front.clone().applyQuaternion(o.quaternion)
                  const nose=project(o.position.clone().addScaledVector(axis,3))
                  const tail=project(o.position.clone().addScaledVector(axis,-3.29))
                  const p=project(o.position)
                  if(!inView(o.position))continue
                  entry[j]??=i
                  status.outbound&&=axis.dot(track.velocity.clone().normalize())>.9999&&
                    nose.x>tail.x&&(lastX[j]===undefined||p.x>lastX[j])
                  lastX[j]=p.x
                }
                if(i===2043){
                  const trailer=project(fleet[4].o.position)
                  status.outbound&&=fleet.slice(0,4).every(({o})=>{
                    const p=project(o.position)
                    return p.x>.34&&p.x<.66&&p.y>.05&&p.y<.34
                  })&&Math.abs(trailer.x+.24)<.05&&Math.abs(trailer.y+.28)<.05&&
                    fleet.filter(f=>inView(f.o.position)).length===5
                }
              }
              status.outbound&&=fleet.every((_,j)=>entry[j]&&(j<3||entry[j]-entry[j-1]>15))
              for(const [i,x,y,z,angle,fx,fy,fz] of [
                [1992,224,-253,-519,26.815,356.263,-575.750,-840.781],
                [2043,224,-253,-519,20.778,1106.16,-463.6,-824.4],
                [2056,224,-253,-519,19.213,1403.89,-436.67,-783.61]]){
                onFrame(i)
                status.outbound&&=camera.position.distanceTo(point(x,y,z))<.01&&
                  Math.abs(camera.fov-angle)<.01&&fleet[4].o.position.distanceTo(point(fx,fy,fz))<.01
              }
              // The transfer is one side-to-stern arc. Verify individual
              // velocities and the whole silhouette, including both feeds.
              status.transit=true
              const lastPass=[]
              let bearing
              for(let i=2117;i<=2346;i++){
                const t=i*1001/24000
                s.move(t);qa.direct(s,t,camera)
                const active=i>=2118&&i<=2345
                status.transit&&=s.wing.passing===active
                if(!active)continue
                camera.updateProjectionMatrix();camera.updateMatrixWorld()
                const axis=fleet[0].track.velocity.clone().normalize()
                if(!bearing)bearing=axis.clone()
                for(const [j,{o,track}] of fleet.entries()){
                  const nose=front.clone().applyQuaternion(o.quaternion)
                  status.transit&&=o.visible&&nose.dot(bearing)>.999999&&
                    track.velocity.distanceTo(fleet[0].track.velocity)<.001&&
                    project(o.position.clone().add(nose)).x>project(o.position).x
                  if(lastPass[j])status.transit&&=o.position.clone().sub(lastPass[j])
                    .multiplyScalar(24000/1001).distanceTo(track.velocity)<.001
                  lastPass[j]=o.position.clone()
                  // Successive pairs trail the leader on alternating sides.
                  if(j){
                    const ahead=fleet[Math.max(0,j-2)].o.position
                    const gap=o.position.distanceTo(ahead)
                    status.transit&&=gap>=60&&gap<=80&&
                      fleet.slice(0,j).every(f=>o.position.distanceTo(f.o.position)>=60)
                  }
                  for(const x of [-8.935,8.935])for(const y of [-4.04,4.04])for(const z of [-5,5]){
                    const p=project(point(x,y,z).applyQuaternion(o.quaternion).add(o.position))
                    status.transit&&=p.z>0&&p.z<1&&Math.abs(p.x)<.92&&Math.abs(p.y)<.92&&
                       (p.y<.52||Math.abs(p.x)<.78)
                  }
                }
                if(i===2118)status.transit&&=inView(point(0,0,-2800))
                if(i===2327)status.transit&&=inView(origin)
              }
              const sunlight=s.scene.children.find(o=>o.isDirectionalLight)
              status.umbra=sunlight.intensity>3
              for(const i of [179,2470,2783,3419,2554]){
                onFrame(i)
                status.umbra&&=sunlight.intensity===0
              }
              const f3=fleet[2].o
              status.muster=inView(s.N.position)&&inView(f3.position)&&
                fleet.filter(f=>inView(f.o.position)).length>=5&&
                f3.position.distanceTo(s.N.position)<2000&&camera.position.distanceTo(f3.position)<110
              // The seven fighters stay clear of the cruiser and one another
              // while spreading into the escort, right up to the hold.
              for(let i=2436;i<=2806;i++){
                s.move(i*1001/24000)
                for(const [k,f] of fleet.entries()){
                  const a=f.o.position
                  status.muster&&=!s.n.contains(a)&&fleet.slice(0,k).every(b=>a.distanceTo(b.o.position)>18)
                }
              }
              const attack=fleet.slice(0,5)
              status.inbound=true
              let lens
              for(let i=5138;i<5270;i++){
                const t=i*1001/24000
                s.move(t);qa.direct(s,t,camera)
                camera.updateProjectionMatrix();camera.updateMatrixWorld()
                if(lens)status.inbound&&=lens.angleTo(camera.quaternion)<.018
                lens=camera.quaternion.clone()
                for(const f of attack){
                  const v=f.track.velocity.clone().normalize().applyQuaternion(s.P.quaternion.clone().invert())
                  status.inbound&&=v.z<-.9&&s.P.worldToLocal(f.o.position.clone()).z>0
                  if(i===5225||i===5252)status.inbound&&=inView(f.o.position)
                }
              }
              // A line to the helmet must reach the pilot before any opaque
              // canopy strut. Transparent canopy and visor surfaces are fine.
              onFrame(5271)
              const pilot=o=>o.levels[0].object.getObjectByName('Zeta pressure suit')
              const leader=attack[0].o
              leader.updateWorldMatrix(true,true)
              const head=pilot(leader).localToWorld(point(0,.5,0))
              const sight=new qa.T.Raycaster(camera.position,head.clone().sub(camera.position).normalize())
              const hit=sight.intersectObject(leader.levels[0].object,true).find(h=>!h.object.material.transparent)
              status.crews=inView(head)&&hit?.object===pilot(leader)&&
                s.wing.all.every(f=>!!pilot(f.o))&&rotor.bay.cells.every(cell=>!!pilot(cell.fighter))
              // Check the same grey finish in each parked / airborne pair.
              const fitted=(o,name)=>{
                let match
                o.levels[0].object.traverse(m=>{if(m.material?.name===name)match=m})
                return match
              }
              status.canopy=true
              for(const i of [5271,5277,5286,5289,5294,5289,5277]){
                onFrame(i)
                const glass=fitted(leader,'material_0').material
                status.canopy&&=glass.transparent&&
                  ([5277,5286,5294].includes(i)?glass.opacity<.16:glass.opacity===1)
              }
              const wings=fleet.map(({o})=>fitted(o,'0wingtop').material)
              status.finish=new Set(wings.map(m=>m.roughness)).size===7&&
                wings.every((m,j)=>m.roughnessMap===null&&m.map.image.width===1536&&
                  m.color.equals(fitted(rotor.bay.cells[j].fighter,'0wingtop').material.color))
              status.crews&&=s.wing.all.every(({o})=>
                fitted(o,'4interior').geometry.index.count===49800&&fitted(o,'8displays').geometry.index.count===468)
              // No pre-existing pulses on the first frame. At every release
              // compare with the end face and local -Z, in the gun's frame.
              const starts=attack.map(f=>f.runs[0].start).sort((a,b)=>a-b)
              status.bores=starts.every((v,j)=>!j||v-starts[j-1]>.12&&v-starts[j-1]<.18)
              for(const f of s.wing.all)for(const run of f.runs)for(const b of run.shots){
                s.move(b.at)
                const p=f.o.worldToLocal(b.origin.clone())
                const bore=b.upper?point(b.side*1.03634,.6813,-4.20042):point(b.side*.89826,-1.38763,-5.18538)
                const d=b.stop.clone().sub(b.origin).divideScalar(b.duration).sub(b.drift)
                status.bores&&=p.distanceTo(bore)<.0001&&b.at>=run.start&&
                  d.distanceTo(point(0,0,-1920).applyQuaternion(f.o.quaternion))<.001
              }
              const nearHits=rounds.filter(b=>b.target==='pier'),misses=rounds.filter(b=>b.target==='overshoot')
              status.pier&&=nearHits.length===9&&nearHits.every(b=>b.hit>0&&b.end.x< -110)&&
                misses.length===6&&misses.every(b=>!b.hit&&(b.end.y>500||b.end.y<320))
              // Trace the actual pack on both levels. The centre of a hollow
              // exhaust is recessed, and each flare starts just aft of its lip.
              onFrame(608)
              const jets=[]
              s.p.update(night.time,camera,{glow(){},line(a){jets.push(s.P.worldToLocal(a.clone()))}},.86)
              const hulls=s.p.hull.children.map(m=>new qa.T.Mesh(m.geometry,m.material))
              status.engines=new Set(jets.map(v=>v.x.toFixed(2))).size===4&&hulls.every(h=>jets.every(p=>{
                const small=Math.abs(p.x)>73
                const depth=y=>new qa.T.Raycaster(point(p.x,y,-400),point(0,0,1)).intersectObject(h)[0]?.point.z
                return Math.abs(p.y)<.01&&Math.abs(depth(small?2.53:2.85)-p.z-.24)<.02&&
                  Math.abs(depth(0)-p.z-.24-(small?6.04:11.5))<.02
              }))
              // All six twins open fire, and no scripted round intersects
              // the Centauri's own hull between the muzzle and the bow.
              const outgoing=rounds.filter(r=>r.target!=='defence')
              status.batteries=outgoing.length===90&&new Set(outgoing.map(r=>r.muzzle.toArray().join())).size===12&&
                outgoing.every(r=>{
                  s.move(r.at)
                  const a=s.P.worldToLocal(r.origin.clone())
                  const d=s.P.worldToLocal(r.end.clone()).sub(a).normalize()
                  const ray=new qa.T.Raycaster(a,d,.01,400)
                  return a.distanceTo(r.muzzle)<.001&&!ray.intersectObject(hulls[0]).length
                })
              // The live pilot can approach from either face or hide aft.
              s.move(217.2)
              const reply=(y,z)=>s.fire.counter(217.2,s.P.localToWorld(point(-186,y,z)),point())
              status.counter=reply(132,925)?.muzzle.y>0&&reply(-132,925)?.muzzle.y<0&&!reply(0,-925)
              onFrame(3419)
              status.underwing=fleet.slice(0,3).every(({o})=>inView(o.position)&&project(o.position).y<-.45&&
                s.N.worldToLocal(o.position.clone()).y< -100)
              const key=s.scene.children.find(o=>o.isDirectionalLight)
              onFrame(3533)
              const view=s.N.worldToLocal(camera.position.clone())
              status.dawn=view.x>0&&view.y>60&&key.intensity<.35
              onFrame(3580)
              status.dawn&&=key.intensity>2
              onFrame(4831)
              status.interceptions&&=!s.gate.visible
              onFrame(4879)
              status.rescue&&=s.gate.visible&&inView(struck.position)&&
                s.N.worldToLocal(struck.position.clone()).distanceTo(slots[5])<.001&&
                fleet[5].track.velocity.distanceTo(s.n.track.velocity)<10
              onFrame(4944)
              status.rescue&&=!inView(wingman.position)&&inView(struck.position)
              onFrame(4958)
              const firstSight=project(wingman.position)
              status.rescue&&=inView(wingman.position)&&firstSight.x>.3&&firstSight.y<-.35
              onFrame(4972)
              status.rescue&&=Math.abs(project(wingman.position).x-project(struck.position).x)<.22
              // Do not stop and restart the lens at the switch to the
              // directed interval. Compare successive frame displacements.
              onFrame(3209)
              status.pullback=true
              const prev=camera.position.clone(),rot=camera.quaternion.clone()
              let speedAtCut
              for(let i=3210;i<=3225;i++){
                onFrame(i)
                const speed=camera.position.distanceTo(prev)
                status.pullback&&=speed>.1&&speed<.4&&rot.angleTo(camera.quaternion)<.01&&
                  (speedAtCut===undefined||Math.abs(speed-speedAtCut)<.02)
                speedAtCut=speed
                prev.copy(camera.position)
                rot.copy(camera.quaternion)
              }
              // Check the real beacon on the fixed pier. Allow room at
              // the right edge for its cap and keep the whole planet out.
              onFrame(3209)
              const top=point(0,67.06*qa.scale,(896.9-qa.captureZ)*qa.scale)
              const lamp=project(top),look=camera.getWorldDirection(point())
              const half=Math.atan(Math.hypot(camera.aspect,1)*Math.tan(camera.fov*Math.PI/360))
              const centre=origin.clone().sub(camera.position)
              status.beacon=lamp.x>.78&&lamp.x<1&&lamp.y>.39&&lamp.y<.8&&
                look.angleTo(centre)>half+Math.asin(planetRadius/centre.length())
              onFrame(5009)
              status.reverse=inView(s.N.position)&&!inView(s.P.position)&&project(s.N.position).x>project(origin).x
              onFrame(5033)
              status.reverse&&=!inView(s.P.position)&&inView(point(0,0,0))&&
                [1,4].every(i=>fleet[i].track.velocity.dot(s.P.position.clone().sub(fleet[i].o.position))>0)
              onFrame(5044)
              const nose=project(point(0,0,100)),aft=project(point(0,0,-7500))
              status.reverse&&=nose.x>-.48&&nose.x<-.28&&Math.abs(nose.y)<.09&&
                aft.x<nose.x-.5&&aft.y<nose.y&&!inView(s.P.position)&&
                [1,4].every(i=>inView(fleet[i].o.position)&&project(fleet[i].o.position).x>nose.x)
              status.headOn=true
              for(const j of [5269,5314]){
                onFrame(j)
                for(const i of [0,2,3]){
                  const pos=s.P.worldToLocal(fleet[i].o.position.clone())
                  const velocity=fleet[i].track.velocity.clone().normalize().applyQuaternion(s.P.quaternion.clone().invert())
                  status.headOn&&=pos.z>0&&velocity.z<-.86
                }
              }
              onFrame(5821)
              status.strafe=inView(fleet[0].o.position)&&project(fleet[0].o.position).x>.54
              onFrame(5906)
              const attackers=s.wing.all.filter(f=>f.track.active&&inView(f.o.position)&&f.o.position.distanceTo(s.P.position)<540)
              status.strafe&&=attackers.length===5
              const lead=fleet[0].o.position.clone()
              onFrame(5959)
              status.strafe&&=attackers.filter(f=>inView(f.o.position)).length>=3
              // Verify every frame of the swing, including the interval
              // between the two bookmarks. Sampling poses needs no GPU readback.
              let previousLens
              for(let i=5874;i<5968;i++){
                const t=i*1001/24000
                s.move(t)
                qa.direct(s,t,camera)
                camera.updateProjectionMatrix();camera.updateMatrixWorld()
                status.strafe&&=attackers.filter(f=>inView(f.o.position)).length>=2
                if(previousLens)status.strafe&&=camera.quaternion.angleTo(previousLens)<.065
                previousLens=camera.quaternion.clone()
              }
              onFrame(5906)
              status.strafe&&=fleet[0].o.position.distanceTo(lead)<.001
              // No projectile should be emitted after the last salvo. Count
              // the live bolt calls independently of fire and debris sprites.
              let shots=0
              const pulses=[]
              const record={bolt(a,b,age,duration){if(age>=0&&age<=duration)shots++},
                line(a,b,w,color){
                  shots++
                  if(color===0xff5406)pulses.push([a,b])
                },light(){},glow(){}}
              const {twins,heads}=s.grid
              const volley=t=>{
                s.move(t);pulses.length=0
                s.grid.fire(t,s.P.position,record,camera.position)
                return pulses.filter(([a])=>a.distanceTo(twins.position)<68)
              }
              // Check the first millisecond of each round against the
              // actual swivel pose, including all alternating columns.
              status.turrets=true
              for(let i=0;i<9;i++){
                const rounds=volley((5088+6*i-i%2)*1001/24000-.003)
                status.turrets&&=rounds.length===4
                for(const [bank,{pivot,muzzles}] of heads.entries()){
                  const axis=pivot.getWorldDirection(point())
                  for(const k of [0,1]){
                    const origin=pivot.localToWorld(muzzles[2*((1+i-bank)%2)+k].clone())
                    status.turrets&&=rounds.some(([a,b])=>a.distanceTo(origin)<.02&&
                      b.clone().sub(a).normalize().dot(axis)>.99999)
                  }
                }
              }
              // The two streaks in the marked frame head down-right at
              // different angles. Measure each in pixels, compensating
              // for aspect ratio. Both roof planes must face the camera.
              // The annotated overhead pose now closes the pullback.
              onFrame(5090)
              const near=twins.worldToLocal(camera.position.clone())
              onFrame(5131)
              const down=twins.worldToLocal(camera.position.clone())
              const traces=volley(5131*1001/24000)
              const slopes=traces.map(([a,b])=>{
                const d=project(b).sub(project(a))
                return Math.atan2(-d.y,d.x*camera.aspect)*180/Math.PI
              }).sort((a,b)=>a-b)
              status.turrets&&=near.length()<down.length()*.4&&down.y>Math.hypot(down.x,down.z)&&slopes.length===4&&
                slopes.every((deg,i)=>Math.abs(deg-(i<2?29:75))<3)
              // Raycast every muzzle at every frame through the aperture.
              const ray=new qa.T.Raycaster()
              ray.far=1800
              status.hullBackdrop=true
              for(let i=5090;i<5138;i++){
                onFrame(i)
                camera.updateProjectionMatrix()
                camera.updateMatrixWorld()
                twins.updateWorldMatrix(true,true)
                // The lens sees plating beyond both mounts throughout the
                // pullback. Limit the rays to the nearby hull, excluding sky.
                for(const sign of [-1,1])for(let j=-4;j<=4;j++){
                  const edge=sign*.999,along=j*.24975
                  for(const [x,y] of [[along,edge],[edge,along]]){
                    ray.setFromCamera({x,y},camera)
                    status.hullBackdrop&&=ray.intersectObject(twins,true).length>0||
                      ray.intersectObject(qa.world,true).length>0
                  }
                }
                for(const {pivot,muzzles} of heads)for(const m of muzzles){
                  ray.set(pivot.localToWorld(m.clone()),pivot.getWorldDirection(point()))
                  status.turrets&&=ray.intersectObject(twins,true).length===0&&
                    ray.intersectObject(qa.world,true).length===0
                }
              }
              shots=0
              const checkFire=t=>s.grid.fire(t,s.P.position,record,camera.position)
              checkFire(253.5)
              status.ceaseFire=shots>0
              shots=0
              for(let i=6102;i<6717;i++){
                const t=i*1001/24000
                checkFire(t);s.fire.draw(t,s.N,record)
              }
              status.ceaseFire&&=shots===0&&s.fire.rounds.every(r=>r.arrival<6102*1001/24000)
              // Keep the cruiser coming closer through the dialogue
              // and the first frame of 30R, independent of the Zeta flight.
              let range=Infinity,orientation12
              status.drift=true
              for(let i=6209;i<=6324;i++){
                const t=i*1001/24000
                s.move(t);qa.direct(s,t,camera)
                const d=s.P.position.distanceTo(camera.position)
                status.drift&&=d<range&&(!orientation12||camera.quaternion.angleTo(orientation12)<.012)
                range=d;orientation12=camera.quaternion.clone()
              }
              onFrame(6448)
              const beforeCut=s.P.quaternion.clone(),beforeView=camera.quaternion.clone()
              onFrame(6449)
              status.attitude=beforeCut.angleTo(s.P.quaternion)<.01&&beforeView.angleTo(camera.quaternion)>.35
              onFrame(6457)
              const stern=project(s.P.localToWorld(point(0,0,-360))),bow=project(s.P.localToWorld(point(0,0,360)))
              status.attitude&&=stern.y<bow.y&&stern.x>bow.x
              onFrame(5992)
              const convoy=fleet.filter(f=>f.track.active&&f.o.position.distanceTo(s.N.position)<960)
              const axial=convoy.map(f=>s.N.worldToLocal(f.o.position.clone()).z)
              status.convoy=axial.length===4&&axial.filter(z=>z>550).length===2&&
                axial.filter(z=>z< -550).length===2&&convoy.every(f=>inView(f.o.position))
              // The same nonlinear depth projection applies to all four
              // escorts. Each must converge on the dark end of the well.
              status.funnel=true
              for(const f of convoy){
                let previousScale=1,previousZ=-Infinity
                for(let i=5992;i<6130;i++){
                  s.move(i*1001/24000)
                  if(!f.track.active)break
                  const size=f.o.scale.x,z=f.o.position.z-gateCentre.z
                  status.funnel&&=size<=previousScale&&z>=previousZ
                  previousScale=size;previousZ=z
                }
                status.funnel&&=previousScale<.002&&previousZ>1368
              }
              onFrame(6074)
              // The leaders have passed the throat by this frame. Only the
              // tail pair should still be visible alongside the Narn hull.
              status.convoy&&=s.gate.visible&&convoy.every((f,i)=>
                axial[i]>0?!f.track.active:f.track.active&&inView(f.o.position))
              onFrame(6102)
              status.convoy&&=convoy.every((f,i)=>f.track.active===(axial[i]<0))
              s.move(clearGate)
              // At stern clearance only the rear pair should be in real space.
              status.convoy&&=convoy.every((f,i)=>f.track.active===(axial[i]<0))
              s.move(clearGate+.54)
              status.convoy&&=convoy.every(f=>!f.track.active&&!f.o.visible)
              onFrame(6623)
              status.wreck=project(point()).x<project(origin).x&&project(s.P.position).y<project(point()).y&&inView(s.P.position)
              onFrame(5992)
              status.convoy&&=convoy.every(f=>f.track.active&&f.o.visible)
              step(197)
              const screen=p=>p.clone().project(camera).x
              const limb=Math.asin(planetRadius/camera.position.distanceTo(origin))
              const separation=origin.clone().sub(camera.position).angleTo(s.N.position.clone().sub(camera.position))
              status.framing=screen(point())<screen(origin)&&screen(origin)<screen(s.N.position)&&
                screen(s.N.position)<1&&separation>limb&&s.N.position.distanceTo(gateCentre)<narnAt(196).distanceTo(gateCentre)
              const first=s.fire.rounds.filter(b=>b.at>=194.611&&b.at<196.07)
              const targetsAt=t=>new Set(first.filter(b=>b.at<t&&b.arrival>t).map(b=>b.target))
              status.salvos=[195.1,196.7,197].every(t=>targetsAt(t).has('station')&&targetsAt(t).has('cruiser'))
              status.salvos&&=first.every(b=>b.target==='station'?b.end.x<0:
                b.end.distanceTo(b.point.clone().applyQuaternion(narnAttitude(b.arrival)).add(narnAt(b.arrival)))<.001)
              s.move(0)
              status.eclipse&&=hold.equals(s.N.position)&&!s.visible(gateCentre,s.n.track)
              s.move(73.8)
              const {lock,hinges}=rotor.gates
              const lane=(x,y=0)=>obstructed(point(x*qa.scale,y*qa.scale,(lock.z-qa.captureZ)*qa.scale)
                .applyAxisAngle(point(0,0,1),rotor.rotation.z))
              status.doors&&=rotor.bay.doors.open===0&&rotor.gates.fraction===0&&!lane(0)
              const hidden=lock.plates.map(o=>o.position.y)
              let fraction=0,coverAngle=hinges[1].rotation.y
              for(let i=4341;i<=4405;i++){
                s.move(i*1001/24000)
                const next=rotor.gates.fraction
                status.doors&&=next>=fraction&&next-fraction<.019&&(i===4405?next===1:next<1)
                status.doors&&=lock.moving.parent===rotor&&lock.plates.every((o,j)=>
                  o.parent===lock.moving&&o.visible&&o.position.x===0&&o.position.z===lock.z&&
                  Math.abs(o.position.y-hidden[j]*(1-next))<.0001)
                const angle=hinges[1].rotation.y
                status.doors&&=angle<=coverAngle&&Math.abs(hinges[0].rotation.y+angle)<1e-6
                if(next>.32&&next<.72)status.doors&&=angle<coverAngle
                fraction=next;coverAngle=angle
              }
              for(const i of [5540,4376,4321,4405]){
                onFrame(i)
                const f=rotor.gates.fraction
                if(i===4376)status.doors&&=f>.49&&f<.54&&!lane(0)&&!lane(2.21)&&lane(0,1.04)&&lane(0,-1.04)
                else if(i===4321)status.doors&&=f===0&&!lane(0)&&!lane(2.21)
                else status.doors&&=f===1&&lane(0)&&lane(2.21)
                if(f!==0&&f!==1)continue
                lock.moving.updateWorldMatrix(true,true)
                // Rays through the full width sample crowns, flanks and
                // valleys. No sliver may remain at the locking impact.
                for(let k=-40;k<=40;k++){
                  const pos=rotor.localToWorld(point(k*.103,0,lock.z+1))
                  const intersects=new qa.T.Raycaster(pos,point(0,0,-1),0,2*qa.scale)
                  status.doors&&=!!intersects.intersectObject(lock.moving,true).length===(f===1)
                }
              }
              // All drive plumes wait until the trailing edge clears the bay.
              const departure=s.wing.fleet.map(f=>f.launch)
              status.release&&=departure.every(l=>l.ignition>=l.at+2.1)&&
                Math.min(...departure.map(l=>l.ignition))>1902*1001/24000
              s.move(1902*1001/24000)
              status.release&&=fleet[0].o.position.distanceTo(rotor.bay.cells[0].fighter.getWorldPosition(point()))<50
              for(const [i,{o,launch,track}] of s.wing.fleet.entries()){
                s.move(launch.at)
                const cell=rotor.bay.cells[i]
                status.doors&&=rotor.bay.doors.open>.999
                status.release&&=o.visible&&!cell.fighter.visible&&
                  o.position.distanceTo(cell.fighter.getWorldPosition(point()))<.001&&
                  o.quaternion.angleTo(cell.fighter.getWorldQuaternion(o.quaternion.clone()))<.0001&&
                  track.velocity.distanceTo(launch.vel)<.001
                const spin=Math.PI/30
                const tangent=point(-spin*launch.pos.y,spin*launch.pos.x,0)
                status.release&&=tangent.distanceTo(launch.vel)<.001
                for(const coast of [.15,1,2.05]){
                  s.move(launch.at+coast)
                  status.release&&=o.position.distanceTo(launch.pos.clone().addScaledVector(tangent,coast))<.001
                }
                s.move(launch.at-.001)
                status.release&&=cell.fighter.visible&&!o.visible
              }
              s.move(85);status.doors&&=rotor.bay.doors.open===0
              s.move(126)
              status.grid&&=rotor.warPaint.value===1&&s.grid.twins.children.length>0&&s.grid.banks[0].pivot.position.z<0&&s.grid.banks[2].pivot.position.y<0
              // One plate on the adjacent twin turret previously intersected
              // the bottom row of H1. Check its entire moving envelope.
              const bounds=o=>{o.updateWorldMatrix(true,true);return new qa.T.Box3().setFromObject(o)}
              const h1=s.grid.banks[0],twinBox=bounds(s.grid.twins)
              // Measure the ram with instance transforms in its local frame.
              // Its cooling fins must clear both lips throughout the stroke.
              const ram=new qa.T.Box3(),instance=new qa.T.Matrix4(),vertex=point()
              h1.pivot.updateWorldMatrix(true,true)
              const inverse=h1.pivot.matrixWorld.clone().invert()
              h1.pivot.traverse(m=>{
                if(!m.isMesh||m.parent===h1.barrels)return
                const p=m.geometry.attributes.position
                for(let j=0;j<(m.isInstancedMesh?m.count:1);j++){
                  if(m.isInstancedMesh)m.getMatrixAt(j,instance)
                  else instance.identity()
                  const local=inverse.clone().multiply(m.matrixWorld).multiply(instance)
                  for(let k=0;k<p.count;k++)ram.expandByPoint(vertex.fromBufferAttribute(p,k).applyMatrix4(local))
                }
              })
              status.clearance=ram.min.y> -11.6&&ram.max.y<8.91
              for(let i=3046;i<=3116;i++){
                s.move(i*1001/24000)
                status.clearance&&=!bounds(h1.pivot).intersectsBox(twinBox)
              }
              // The broad gun's flat lift clears both sliding covers before
              // the mouth crosses the hull. Its footing stays on the hull
              // while the barrel traverses independently.
              const broad=s.grid.banks[1]
              for(let i=3117;i<=3166;i++){
                s.move(i*1001/24000)
                if(broad.pivot.position.z+18.47>=-.5){
                  status.clearance&&=broad.shutters.every(({door})=>Math.abs(door.position.x)>30)
                }
              }
              let footing
              for(const i of [3163,4042,4005,3163]){
                onFrame(i)
                const foot=broad.pivot.getWorldPosition(point())
                if(!footing)footing=foot
                const mouth=project(broad.barrels.localToWorld(broad.tips[0].clone()))
                status.grid&&=footing.distanceTo(foot)<.001&&Math.abs(broad.pivot.position.z-4.55)<.001&&
                  (i===3163?mouth.x>.14&&mouth.y>.12:mouth.x<-.05)
              }
              // Test angular size, which is independent of the browser's aspect.
              const stationRatio=i=>{
                onFrame(i)
                const eye=camera.position,tip=z=>point(0,0,(z-qa.captureZ)*qa.scale).sub(eye)
                return tip(9).angleTo(tip(982.46))/(2*Math.asin(planetRadius/eye.distanceTo(origin)))
              }
              const wideRatio=stationRatio(4742),finalRatio=stationRatio(6639)
              status.scale=Math.abs(wideRatio-.45)<.04&&Math.abs(finalRatio-.37)<.04
              // Evaluate the actual lens at every source frame including 5540,
              // the old profile cut and the handover to the added hold.
              status.tracking=true
              const peaks=[]
              for(const [begin,end,limit,metres=Infinity] of [[525,640,5.8,20.1],[600,626,.4,20.1],[2118,2345,.85,32],[2700,3045,.60,9],
                [5440,5633,.24],[5968,6161,3.2]]){
                let peak=0,prev,eye
                for(let i=begin;i<=end;i++){
                  const t=i*1001/24000
                  s.move(t);qa.direct(s,t,camera)
                  if(prev)peak=Math.max(peak,prev.angleTo(camera.quaternion)*180/Math.PI)
                  if(eye)status.tracking&&=eye.distanceTo(camera.position)<metres
                  eye=camera.position.clone()
                  prev=camera.quaternion.clone()
                }
                status.tracking&&=peak<limit;peaks.push(peak)
              }
              status.measurements={wideRatio,finalRatio,peaks}
              const deck=s.grid.banks[2].port.position
              const layout=camera.clone()
              layout.position.set(-8200,3250,1600);layout.up.set(-.13,1,0);layout.lookAt(0,0,-3070)
              layout.fov=28.9;layout.aspect=3741/2031;layout.zoom=1
              layout.updateMatrixWorld();layout.updateProjectionMatrix()
              const marker=deck.clone().project(layout)
              status.grid&&=Math.abs((1+marker.x)*3741/2-2945)<20&&Math.abs((1-marker.y)*2031/2-1084)<15&&
                Math.abs(deck.y-507.65)<.05&&Math.abs(deck.z+349)<.05&&deck.x===-24
              s.move(195)
              for(const {barrels,tips} of s.grid.banks){
                const aim=s.P.position.clone().sub(barrels.getWorldPosition(point())).normalize()
                status.grid&&=aim.dot(barrels.getWorldDirection(point()))>.9999&&tips.length>0
              }
              const arm=rotor.mooring
              const inside=()=>arm.localToWorld(point(-9.5,49,968))
              const intact=inside(),shell=arm.shell.geometry
              s.move(226.5)
              status.pier&&=obstructed(intact)&&!s.pierBreak.loose
              s.move(233)
              const lost=inside()
              status.pier&&=s.pierBreak.loose&&!obstructed(intact)&&obstructed(lost)&&
                lost.distanceTo(intact)>310&&arm.shell.geometry!==shell
              s.move(225)
              status.pier&&=inside().distanceTo(intact)<.001&&obstructed(intact)&&
                !s.pierBreak.loose&&arm.shell.geometry===shell
              return status
            }""")
            print('World and choreography',checks)
            assert all(checks.values()),checks
            for width,height in [(1680,720),(720,960),(1280,720)]:
                p.set_viewport_size(dict(width=width,height=height))
                wait("""()=>{
                  const {camera,renderer}=qa,el=renderer.domElement
                  return Math.abs(camera.aspect-innerWidth/innerHeight)<.001&&
                    Math.abs(camera.zoom-Math.min(1,.75*camera.aspect))<.001&&
                    el.width===Math.round(innerWidth/innerHeight*720)&&el.height===720
                }""")
            print('Projection and render size for ultrawide, portrait and 16:9 passed')
            ev("nightBar.style.display=''")
        ev("qa.night.seek(217.2)")
    else:
        p.locator('#nightSeek').fill('217.2')
    key('j')
    wait("nightStatus.textContent.includes('Cockpit') && !!window.hit")
    assert ev("window.friendlyHits==='FRIENDLY SHIPS 0    /    STATION 0'")
    p.screenshot(path=folder/'pilot.jpg',quality=93)
    key('n')
    key('y')
    key('v')
    wait("nightStatus.textContent.includes('Chase')")
    key('p')
    p.keyboard.down('z')
    p.keyboard.down('w')
    wait("!track.paused && track.currentTime>219")
    p.keyboard.up('w')
    wait("window.hit&&!window.hit.includes('HITS 0 ') && track.currentTime>219")
    p.keyboard.up('z')
    key('p')
    print('Player',ev('hit'),ev('track.currentTime'))
    p.screenshot(path=folder/'attack.jpg',quality=94)
    if not offline:
        # Fire down G'Tok's long axis, then at the rotating habitat. Each
        # seek must clear the prior score without changing the timeline.
        for kind in ('ships','station'):
            ev("""kind=>{
              const {T,night,pos,att}=qa
              night.seek(217.2)
              if(kind==='ships'){
                const {N}=night.stage
                att.copy(N.quaternion)
                pos.set(0,0,820).applyQuaternion(att).add(N.position)
              }else{
                pos.set(700,0,-2180)
                att.setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2)
              }
            }""",kind)
            wait("!track.seeking")
            p.keyboard.down('z')
            key('p')
            wait("qa.night.hits."+kind+">0")
            key('p')
            p.keyboard.up('z')
            score=ev('qa.night.hits')
            assert score[kind] and sum(score.values())==score[kind],score
            print('Player fire',score)
        ev("""()=>{
          qa.night.seek(253.16)
          window.traces={early:0,late:0,hostile:0,afterEscape:0}
          const effect=qa.night.stage.fx
          const draw=effect.line
          effect.line=(a,b,w,color,...rest)=>{
            if(color===0xff531b)traces[qa.night.time>=6102*1001/24000?'afterEscape':'hostile']++
            if(color===0x57dfff||color===0xff531b)
              traces[qa.night.time>=6102*1001/24000?'late':'early']++
            draw(a,b,w,color,...rest)
          }
        }""")
        key('p')
        wait("track.currentTime>255.8")
        key('p')
        assert ev("traces.hostile>0 && traces.afterEscape===0"),ev('traces')
        print('Primus counterfire cutoff at 6102 OK')
        ev("qa.night.seek(253.39);traces.early=0")
    else:
        p.locator('#nightSeek').fill('253.39')
    p.keyboard.down('z')
    key('p')
    wait("window.ceased && track.currentTime>255.93")
    key('p')
    p.keyboard.up('z')
    if not offline:
        assert ev('traces.early>0 && traces.late===0'),ev('traces')
    print('Pilot ceasefire with trigger held OK')
    key('j')
    wait("nightStatus.textContent==='Cinematic'")
    p.locator('#nightSeek').fill('279.45')
    key('Space')
    wait("nightPause.textContent==='Replay'")
    key('Space')
    wait("!track.paused && track.currentTime<8")
    key('Escape')
    wait('nightBar.hidden && track.paused')
    if not offline:
        assert ev('qa.rotor.warPaint.value===0 && qa.world.parent===qa.space && qa.craft.parent===qa.space && !qa.night.active')
        assert ev('qa.rotor.gates.fraction===0 && !qa.obstructed(new qa.T.Vector3(0,0,(928.81-qa.captureZ)*qa.scale))')
        assert ev('qa.space.getObjectByName("Epsilon relay").position.equals(qa.normalGate)')
        assert ev('qa.state()')==original,(original,ev('qa.state()'))
    for button,at in [('nightFly',217.2),('nightAction',194.611)]:
        open_battle(button)
        wait(f"track.currentTime>={at}")
        assert ev('track.currentTime')<at+6
        key('Escape')
        wait('nightBar.hidden && track.paused')
    if not offline:
        assert ev('qa.state()')==original
        assert ev('qa.space.children.filter(c=>c.name==="Epsilon relay").length')==1
    print('Replay, exit and all three starting points OK')
    if not offline:
        assert ev("""[qa.craft,...qa.rotor.bay.cells.map(cell=>cell.fighter)].every(o=>{
          let crew=0,glass
          o.traverse(m=>{if(m.name==='Zeta pressure suit')crew++
                         if(m.material?.name==='material_0')glass=m.material})
          return crew===1 && glass?.opacity===.36
        }) && qa.grid.banks.every(b=>!b.pivot.visible && b.shutters.every(h=>h.s?
          Math.abs(h.door.position.x-h.s*10)<.001:h.door.rotation.x===0)) &&
          qa.grid.heads.every(h=>h.pivot.rotation.y===0)""")
    ev("nightPortraits.click()")
    assert not ev("nightPortraits.checked")
    p.set_viewport_size({'width':900,'height':500})
    key('F2')
    p.locator('#findView').fill('S02E22')
    key('Enter')
    wait("!document.querySelector('#archive').hidden")
    assert ev("document.querySelector('#menu').scrollHeight<=document.querySelector('#menu').clientHeight+2")
    p.click('#nightBack')
    key('F2')
    p.reload(timeout=50000)
    wait("!!document.querySelector('#build')?.title",timeout=60000)
    assert ev("nightVolume.value==='42' && nightSound.checked && !nightPortraits.checked")
    print('Search, small window and saved volume and portraits OK')
    assert not errors,errors[:2]
    browser.close()
if not offline:server.shutdown()
