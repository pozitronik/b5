"""Render the full-detail historical sequence at 3840 × 2160 with the supplied stereo track.
Use --final for the clean chaptered film with portraits, --review for the
marked version, --full for clean playback without portraits, --stills for
sample frames, --checkpoints for the reviewed frames in the shot log, --route
to update the flight diagram, --details for inspection angles, --changes for
clean excerpts of the revised sequences or no flags for the attack.
--range FIRST LAST renders one clean excerpt with portraits. Both endpoints
are inclusive, zero-based source frame numbers.
Marked films include comms unless --no-comms is selected. Use --comms
with --full to include just the speaker monitors without the shot guide.
"""
import sys
import subprocess
import base64
import json
from time import perf_counter
from pathlib import Path
from threading import Thread
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from playwright.sync_api import sync_playwright
from start import VERSION, create_server

excerpt="--range" in sys.argv
changes="--changes" in sys.argv or excerpt
final="--final" in sys.argv
review="--review" in sys.argv and not final
comms=(review or changes or final or '--comms' in sys.argv) and '--no-comms' not in sys.argv
# Half-open source frame intervals. 48 kHz gives 2,002 stereo sample
# frames per picture, so even the short inserts retain the original sync.
inserts=[(1880,2118,"Zeta outbound"),
         (2118,2214,"Zeta formation"),
         (6372,6470,"Sheridan")]
if excerpt:
    pos=sys.argv.index('--range')
    if set(sys.argv)&{'--changes','--final','--review','--full','--checkpoints','--route','--stills','--details'}:
        raise SystemExit('Choose one output mode for --range.')
    try:
        firstFrame,lastFrame=map(int,sys.argv[pos+1:pos+3])
    except ValueError:
        raise SystemExit('Use --range FIRST LAST with two frame numbers.')
    if not 0<=firstFrame<=lastFrame<6717:
        raise SystemExit('Frame range must be within 0 through 6716.')
    inserts=[(firstFrame,lastFrame+1,'The Fall of Night')]

Path('dist').mkdir(exist_ok=True)
folder=Path('tmp/render')
folder.mkdir(exist_ok=True,parents=True)
server=create_server(0)
if not server.episode:
    server.server_close()
    raise SystemExit("The renderer needs both cruisers, the audio, image sheets and cues.")
if not Path('private/refs/S02E22-shots.json').is_file():
    server.server_close()
    raise SystemExit("The local renderer needs private/refs/S02E22-shots.json.")
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':3840,'height':2160},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:700]))
    page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
    page.add_init_script("localStorage.setItem('b5-openingMode','off')")
    def main(route):
        source=Path('web/src/main.js').read_text(encoding='utf-8-sig').split('startFrames(tick,context,')[0]
        route.fulfill(content_type='text/javascript',body=source+"""
          dialog('archive')
          if(!highDetailFighter)throw Error('Cannot export without the detailed Starfury')
          renderer.setSize(innerWidth,innerHeight,false)
          await night.start(0,false,true)
          night.pause(true)
          window.sampleRoute=async()=>{
            const {planetCentre,planetRadius,limbClearance,crossing,gateCentre,clearGate}=await import(new URL('src/battle/nightRoute.js',location.href))
            const origin=gateCentre.clone().setScalar(0),s=night.stage
            const arr=v=>v.toArray().map(n=>Math.round(n))
            const positions=[]
            for(let t=0;t<clearGate*10;t++){
              s.move(t/10)
              const n=s.N.position,p=s.P.position
              // Keep the casualty and wingman in their original slots as
              // individual escorts disappear through the departure gate.
              const wing=[]
              for(const [i,{o,track}] of s.wing.all.entries())if(track.active){
                while(wing.length<i*2)wing.push(null,null)
                wing.push(Math.round(o.position.x),Math.round(o.position.z))
              }
              positions.push([...arr(n),...arr(p),Math.round(limbClearance(origin,n)),Math.round(limbClearance(gateCentre,n)),
                Math.round(n.distanceTo(gateCentre)),Math.round(s.n.track.velocity.length()*10)/10,...wing])
            }
            const bolts=s.fire.rounds.map(b=>[b.at,b.arrival,...arr(b.origin),...arr(b.end),b.target])
            return {positions,bolts,planet:arr(planetCentre),radius:planetRadius,gate:arr(gateCentre),crossing,cuts}
          }
          const {drawShotGuide,cuts}=await import('./battle/nightShots.js')
          const {drawComms}=await import('./battle/nightComms.js')
          window.guideCuts=cuts
          const canvas=document.createElement('canvas')
          canvas.width=view.width;canvas.height=view.height
          const reviewContext=canvas.getContext('2d',{alpha:false})
          const {p,n,wing}=night.stage
          const fighters=wing.all.map(f=>f.o)
          world.traverse(o=>{if(o.isLOD&&o.name==='Parked SA-23')fighters.push(o)})
          if(fighters.length!==18||fighters.some(o=>!o.levels[0].object.userData.detailed))
            throw Error('Missing full-resolution Starfury geometry')
          // Separate inspection cameras. Never substitute these for frames in the film.
          window.inspectPart=async(part,t)=>{
            camera.clearViewOffset()
            window.renderFrame(t,false)
            const s=night.stage
            camera.zoom=1
            if(part==='hatch'||part==='raised'){
              // Same lens and tripod for both states of the P4 hatch.
              const mount=s.grid.banks[2].port
              camera.aspect=16/9;camera.fov=40
              camera.position.copy(mount.localToWorld(V(-51,46,42)))
              camera.up.set(0,1,0);camera.lookAt(mount.localToWorld(V(0,5,0)))
            }else if(part==='seal'){
              camera.aspect=16/9;camera.fov=31
              camera.position.set(66,26,298)
              camera.up.set(0,1,0).applyQuaternion(s.rotor.quaternion)
              camera.lookAt(0,0,76)
            }else if(part==='clearance'){
              const mount=s.grid.banks[0].port
              camera.aspect=16/9;camera.fov=39
              camera.position.copy(mount.localToWorld(V(-29,-10,61)))
              camera.up.set(0,1,0);camera.lookAt(mount.localToWorld(V(0,1,3)))
            }else if(part==='ledge'){
              // Match the supplied station-layout capture, then optically
              // enlarge a 320 by 180 region centred on the marked ledge.
              camera.position.set(-8200,3250,1600)
              camera.up.set(-.13,1,0);camera.lookAt(0,0,-3070)
              camera.fov=28.9
              camera.setViewOffset(3741,2031,2945-160,1084-90,320,180)
            }else{
              camera.aspect=16/9;camera.fov=30
              camera.position.copy(s.P.localToWorld(s.P.position.clone().set(72,94,-412)))
              camera.up.set(0,1,0).applyQuaternion(s.P.quaternion)
              camera.lookAt(s.P.localToWorld(s.P.position.clone().set(0,0,-157)))
            }
            camera.updateProjectionMatrix();camera.updateMatrixWorld()
            s.effects(t,camera,false)
            updateDetail(view.height,3,true,true)
            s.fx.finish()
            const lens=(await import('./battle/nightEffects.js')).projection(renderer)
            lens(s.scene,camera,1,true,true)
            lens.release()
            return view.toDataURL('image/jpeg',.97)
          }
          window.renderFrame=(t,review,numbered=false,portraits=false)=>{
            night.seek(t)
            night.tick(performance.now(),0)
            if(view.width!==3840||view.height!==2160||
               context.drawingBufferWidth!==3840||context.drawingBufferHeight!==2160)
              throw Error('4K drawing buffer unavailable')
            if(!p.near.visible||!n.near.visible||fighters.some(o=>o.autoUpdate||
                (o.parent.visible&&(!o.levels[0].object.visible||o.levels[1].object.visible))))
              throw Error('Unexpected proxy mesh at '+t)
            if(!review&&!portraits)return view.toDataURL('image/jpeg',.974)
            reviewContext.drawImage(view,0,0)
            if(portraits){
              if($('nightComms').disabled)throw Error('Portrait atlas unavailable')
              drawComms(reviewContext,canvas.width,canvas.height,t,review)
            }
            if(review)drawShotGuide(reviewContext,canvas.width,canvas.height,t)
            if(numbered){
              reviewContext.fillStyle='rgba(3,9,18,.86)'
              reviewContext.fillRect(46,canvas.height-118,292,72)
              reviewContext.font='bold 38px Consolas, monospace'
              reviewContext.fillStyle='#f0f5ff'
              reviewContext.fillText('FRAME '+Math.round(t*24000/1001),69,canvas.height-68)
            }
            return canvas.toDataURL('image/jpeg',.974)
          }
        """)
    page.route('**/main.js',main)
    page.goto('http://127.0.0.1:%d/'%server.server_port)
    page.wait_for_function('!!window.renderFrame',timeout=50000)
    shots=json.loads(Path('private/refs/S02E22-shots.json').read_text(encoding='utf-8'))['shots']
    expected=[[s['a'],int(s['id'])*(1 if s['type']=='match' else -1)] for s in shots]
    assert page.evaluate('window.guideCuts')==expected+[[shots[-1]['b'],0]]
    def frame(t):
        data=page.evaluate('args=>window.renderFrame(...args)',[t,review,changes and review,comms])
        if errors:raise RuntimeError(str(errors[:3]))
        return base64.b64decode(data.split(',')[1])
    if '--route' in sys.argv:
        chart=Path('private/renders/narn-route.html')
        before,rows=chart.read_text(encoding='utf-8').split('/* route-start */')
        after=rows.split('/* route-end */')[1]
        data=page.evaluate('window.sampleRoute()')
        assert len(data['positions'])==2552 and data['bolts'] and not errors
        encoded=json.dumps(data,separators=(',',':')).replace('],[','],\n[')
        chart.write_text(before+'/* route-start */\n'+encoded+'\n/* route-end */'+after,encoding='utf-8',newline='\n')
        print('Updated',chart)
    elif '--details' in sys.argv:
        for part,i in [('ledge',3204),('nacelles',608),('hatch',3168),('raised',3204),('seal',5540),('clearance',3097)]:
            data=page.evaluate('args=>window.inspectPart(...args)',[part,i*1001/24000])
            if errors:raise RuntimeError(str(errors[:3]))
            (folder/f'{part}.jpg').write_bytes(base64.b64decode(data.split(',')[1]))
        print('Wrote inspection views to',folder)
    elif '--checkpoints' in sys.argv:
        points=[i for shot in shots for i in shot.get('reviewFrames',[])]
        assert points and points==sorted(set(points))
        for i in points:
            (folder/f'frame-{i:04d}.jpg').write_bytes(frame(i*1001/24000))
        print('Wrote',len(points),'full-resolution review frames to',folder)
    elif '--stills' in sys.argv:
        for t in [0,5,7,17.183,20.061,21.771,22.689,24.858,36.3,74.17,76.29,74.89,78.703,81.289,82.45,84.6,120,126.7,129.879,131.923,133.8,141.47,144.811,
                  148.7,151.2,156.85,169.61,172,180,194.965,196.905,197,197.23,199.365,201.49,203.74,203.995,205.91,206.8,208.593,213.49,214.17,220.595,222.013,225.44,226.726,229.82,232.9,235.652,241.115,
                  242.909,247.4,249.29,250.625,252.502,253.795,254.879,255.713,256.631,274.399,275.775,277.902]:
            (folder/('film'+str(t)+'.jpg')).write_bytes(frame(t))
        a=perf_counter()
        for j in range(48):frame(219+j/24)
        print('Average ms per preview frame',round(1000*(perf_counter()-a)/48,1))
    else:
        start=0 if review or changes or final or '--full' in sys.argv else 218.593
        name='night' if not start else 'attack'
        if excerpt:name+=f'-{firstFrame}-{lastFrame}'
        elif changes:name+='-changes'
        elif final:name+='-final'
        elif review:name+='-review'
        title='Babylon 5 | The Fall of Night | WebGL 2 | 4K'+(' | Shot guide' if review else '')
        credit='Local fan simulation. Source audio from the supplied S02E22 cut. Adapted models by RedFox (CC BY 4.0), Stephan and DavidBogaerts (CC BY-NC 4.0), BadHaircut / BadQueenCreations with Amras-Arfeiniel (G’Quan, CC BY-NC-SA) and Fabio Passaro (Primus, CC BY-NC-SA). See web/ATTRIBUTION.txt.'
        chapters=[]
        seek=[]
        sound=['-map','1:a:0']
        if changes:
            # Re-render the excerpts directly. Do not recompress the master.
            meta=folder/(name+'.ffmeta')
            rows=[';FFMETADATA1']
            numbers=[]
            filters=[]
            for j,(a,b,label) in enumerate(inserts):
                first=len(numbers)
                numbers.extend(range(a,b))
                rows.extend(['[CHAPTER]','TIMEBASE=1001/24000',f'START={first}',f'END={len(numbers)}',
                             f'title={label}  |  {a}–{b-1}'])
                filters.append(f'[1:a]atrim=start_sample={a*2002}:end_sample={b*2002},asetpts=PTS-STARTPTS[a{j}]')
            filters.append(''.join(f'[a{j}]' for j in range(len(inserts)))+f'concat=n={len(inserts)}:v=0:a=1[mix]')
            sound=['-filter_complex',';'.join(filters),'-map','[mix]']
            meta.write_text('\n'.join(rows)+'\n',encoding='utf-8')
            chapters=['-f','ffmetadata','-i',str(meta),'-map_chapters','2']
            seek=['-g','24']
        elif review or final:
            # Give the comparison viewer a random access point at every
            # chapter and bookmark, and bound the cost of an arbitrary seek.
            keys=sorted({i for shot in shots for i in [shot['first'],*shot.get('reviewFrames',[])]})
            seek=['-g','72','-force_key_frames',','.join(f'{i*1001/24000:.8f}' for i in keys)]
            meta=folder/'night-chapters.ffmeta'
            rows=[';FFMETADATA1']
            for shot in shots:
                code=shot['id']+('R' if shot['type']=='match' else 'A')
                rows.extend(['[CHAPTER]','TIMEBASE=1/1000',f"START={round(shot['a']*1000)}",
                    f"END={round(shot['b']*1000)}",f"title={shot['title'] if final else code+'  '+shot['title']}"])
            meta.write_text('\n'.join(rows)+'\n',encoding='utf-8')
            chapters=['-f','ffmetadata','-i',str(meta),'-map_chapters','2']
        ff=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','24000/1001',
          '-vcodec','mjpeg','-i','pipe:0','-ss',str(start),'-i',str(server.assets['sounds/night.mp3']),*chapters,'-map','0:v:0',*sound,
          '-c:v','libx264','-threads','4','-crf','18','-preset','fast',*seek,'-pix_fmt','yuv420p','-movflags','+faststart',
          '-c:a','aac','-b:a','192k','-metadata','title='+title,'-metadata','comment='+credit,
          f'dist/Babylon5-2262-v{VERSION}-{name}-4k.mp4'],stdin=subprocess.PIPE)
        if not changes:numbers=range(round((280.173-start)*24000/1001))
        total=len(numbers)
        before=perf_counter()
        for i,n in enumerate(numbers):
            ff.stdin.write(frame(start+n*1001/24000))
            if not i%360:print(i,total,round(perf_counter()-before,1),flush=True)
        ff.stdin.close()
        assert ff.wait()==0
        print('Encoded',total,'frames in',round(perf_counter()-before,1),'s')
    browser.close()
server.shutdown()
