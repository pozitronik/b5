import {hasAsset} from '../assets.js'
import {loadModel} from '../resources.js'
import {T,V,pi,tau,mesh,group,ball,box,batch} from '../render/model.js'
import {readOmega,collisionField,throat,tunnelCentre,projectExit} from './omega.js'
import {GLTFLoader} from '../../vendor/three/GLTFLoader.js'
import {gateCentre,gatePitch} from './orbit.js'
import {outlet} from '../flight/engines.js'

const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const up=V(0,1,0),nose=V(0,0,-1)
const halfLength=857.15,lane=2620
const bend=new T.CubicBezierCurve3(
 gateCentre.clone().add(V(0,0,-lane)),gateCentre.clone().add(V(0,0,-6760)),
 V(-4880,720,2340),V(-1760,225,980))
bend.arcLengthDivisions=768
const arc=bend.getLength(),total=lane+arc
// The camera sees the bow first as a point. Each cross section regains
// normal scale at the mouth while sections further aft remain in transit.
const vortexDepth=throat+50,stop=54,braking=13,runIn=1370
export const emergence=5.36
// Preserve the original throat crossing and first camera pass. Once clear,
// accelerate along the longer relay route, then brake into the same berth.
const exitSpeed=485.34,clear=emergence+(2*halfLength+runIn)/exitSpeed
const fadeTime=1.55,firstCut=13.8,ramp=8
const approach=stop-emergence-braking/2
const gain=(total+halfLength+runIn-exitSpeed*approach)/(stop-firstCut-(ramp+braking)/2)
// The integral of smoothstep is u³(1-u/2). Integrate both ramps so a seek
// gives exactly the same position and velocity as continuous flight.
const integral=u=>u*u*u*(1-u*.5)
export function passage(t){
 const time=Math.min(t,stop)
 const u=clamp((time-firstCut)/ramp),b=clamp((time-stop+braking)/braking)
 const distance=(time-emergence)*exitSpeed-halfLength-runIn+
  gain*(ramp*integral(u)+Math.max(0,time-firstCut-ramp))-(exitSpeed+gain)*braking*integral(b)
 const speed=(exitSpeed+gain*ease(u))*(1-ease(b))
 const opening=1-(1-clamp((t-emergence)/1.08))**3
 const f=t>=stop?1:clamp((distance-lane)/arc)
 const centre=tunnelCentre(-distance,opening)
 const at=distance<lane?gateCentre.clone().add(V(0,0,centre)):bend.getPointAt(f)
 const aim=distance<lane?nose:bend.getTangentAt(f)
 return {at,aim,speed,distance,opening,centre}
}

// Continuous lens profiles avoid visible steps in the wide, faint halo.
// Offset the optical scatter just enough to wash over the gate hardware.
// Objects closer to the camera can still obscure it.
const flareQuad=new T.PlaneGeometry()
function flare(root,wide=false){
 const material=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{gain:{value:0},wide:{value:wide}},
  vertexShader:`
   #include <common>
   #include <logdepthbuf_pars_vertex>
   varying vec2 xy;
   uniform bool wide;
   void main(){
    xy=2.*uv-1.;
    vec4 centre=modelViewMatrix[3];
    float z=max(.01,-centre.z);
    float size=length(modelViewMatrix[0].xyz);
    centre.xy+=position.xy*min(size,(wide?4.5:1.8)*z);
    centre.xyz*=1.-min(.68,(wide?2630.:165.)/z);
    gl_Position=projectionMatrix*centre;
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:`
   #include <common>
   #include <logdepthbuf_pars_fragment>
   varying vec2 xy;
   uniform float gain;
   uniform bool wide;
   void main(){
    #include <logdepthbuf_fragment>
    float d=dot(xy,xy);
    if(d>1.)discard;
    vec3 c;
    if(wide){
     c=vec3(1.,.99,1.02)*exp(-13.*d)+vec3(.057,.072,.093)*exp(-5.*d);
    }else{
     float r=sqrt(d);
     float ring=exp(-920.*(r-.61)*(r-.61));
     c=vec3(2.4,1.7,1.4)*exp(-124.*d)+vec3(.33,.047,.033)*exp(-31.*d)
      +vec3(.025,.008,.006)*(exp(-5.2*d)+.19*ring);
    }
    gl_FragColor=vec4(c*gain*(1.-smoothstep(.67,1.,d)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const sprite=mesh(root,flareQuad,material)
 sprite.renderOrder=3
 return sprite
}
function showFlare(sprite,light,diameter,gain){
 sprite.visible=light>.001
 sprite.scale.setScalar(diameter*(.08+.92*light))
 sprite.material.uniforms.gain.value=gain*light
}

const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
export function vortex(space,flashMode,historical=false,centrePoint=gateCentre,depth=vortexDepth,withSpars=true){
 const root=group(space,...centrePoint.toArray())
 const clock={value:0},power={value:0},direction={value:1}
 const spill=new T.PointLight(0x427aff,0,1920,2)
 spill.position.copy(centrePoint);spill.position.z+=165
 if(withSpars)space.add(spill)
 // A recessed, turbulent funnel with an uneven lip, viewed through the rails.
 const map=new Uint8Array(256*256)
 let seed=17143
 for(let i=0;i<map.length;i++)map[i]=(seed=(Math.imul(1664525,seed)+1013904223)>>>0)>>>24
 const field=new T.DataTexture(map,256,256,T.RedFormat)
 field.magFilter=field.minFilter=T.LinearFilter
 field.wrapS=field.wrapT=T.RepeatWrapping;field.needsUpdate=true
 const effect=new T.ShaderMaterial({
  uniforms:{clock,power,direction,field:{value:field}},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   #include <common>
   #include <logdepthbuf_pars_vertex>
   uniform float clock,power;
   varying vec2 plane;
   void main(){
    plane=position.xy;
    float r=length(plane);
    float a=atan(plane.y,plane.x+.000001);
    float wave=.012*sin(6.*a-2.*clock+11.*r)+.008*sin(11.*a+2.1*clock);
    float well=${depth}.0*pow(max(0.,1.-r),1.44)-69.*r+wave*212.;
    // The first blue ring appears at the far end of the gate. Its lip
    // grows towards normal space while the throat stays in place.
    vec3 p=vec3(plane*784.*(1.+wave)*power,mix(${depth}.0,well,power));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:`
   #include <common>
   #include <logdepthbuf_pars_fragment>
   uniform float clock,power,direction;
   uniform sampler2D field;
   varying vec2 plane;
   float grain(vec2 p){return texture2D(field,p/256.).r;}
   void main(){
    #include <logdepthbuf_fragment>
    float r=length(plane);
    float a=atan(plane.y,plane.x+.000001);
    // Spiral strands move away from the throat on entry and into it on exit.
    // A full turn spans one texture period, including the finer octaves.
    float angle=a*40.743665+30.*log(.19+r)+22.*r;
    float flow=log(.21+r)*7.-clock*3.4*direction;
    ${historical?`
    // A logarithmic falloff gives the inner wall many more turns per
    // metre than the lip. Advect the fine structure down the well.
    float inner=1.-smoothstep(.08,.79,r);
    angle+=inner*12.*log(.04+r);
    flow+=inner*5.*log(.068+r);`:''}
    vec2 p=vec2(angle-clock*10.*direction,flow);
    float turn=a+1.46*r-clock*.57*direction;
    vec2 disk=vec2(cos(turn),sin(turn))*r;
    float cloud=grain(6.*disk-clock*.32)*.58+grain(disk*16.+flow*.22)*.42;
    p.x+=7.*(cloud-.5)+1.4*(grain(p*vec2(1.,.83))-.5);
    float strands=.5*grain(p)+.31*grain(p*vec2(2.,1.85))+.19*grain(4.*p+cloud);
    float billow=grain(31.*disk+vec2(.04,flow*.52));
    float dust=mix(strands,billow,.17)+.25*(cloud-.5);
    float edge=r+.081*(.53-dust)+.105*(.48-cloud);
    float density=(1.-smoothstep(.58,1.08,edge))*smoothstep(.001,.295,power);
    float throat=mix(.39,.072,smoothstep(.05,.63,power));
    float glow=smoothstep(throat,.706,r+.09*(cloud-.45));
    float thread=pow(max(0.,dust),2.25);
    vec3 ocean=vec3(.002,.126,.43)+vec3(.001,.56,1.26)*thread;
    vec3 ochre=vec3(.17,.058,.007)+vec3(.95,.481,.102)*thread;
    vec3 light=direction>0.?ocean:ochre;
    light*=.7+.6*cloud;
    light=mix(vec3(.0004,.0008,.002),light,glow);
    ${historical?'light*=direction>0.?vec3(1.18,.67,.78):vec3(1.6,2.37,1.07);':''}
    ${historical?`
    // Keep a shadowed passage around the receding stern. The circling
    // filaments on the inner wall vanish into the dark central throat.
    float depthFade=smoothstep(.098,.84,r+.062*(cloud-.5));
    light*=mix(vec3(.12,.064,.023),vec3(1.02,.95,.86),depthFade);
    light+=vec3(.21,.075,.012)*thread*inner*smoothstep(.109,.43,r);
    `:''}
    gl_FragColor=vec4(light,density);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 effect.forceSinglePass=true
 const funnel=mesh(root,new T.RingGeometry(.00001,1.13,144,51),effect)
 funnel.frustumCulled=false
 // Each spar has eight lights with side windows. All 96 faces share
 // an instanced draw. The lamp order can be reconstructed when seeking.
 const panels=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4*8*3)
 const transform=new T.Object3D(),tint=new T.Color()
 panels.setColorAt(0,tint.setHex(0))
 panels.name='Spar windows'
 root.visible=false
 if(withSpars)root.add(panels)
 const stars=[]
 for(let q=0;withSpars&&q<4;q++){
  const angle=q*pi/2
  for(let j=0;j<8;j++)for(let k=-1;k<=1;k++){
   transform.rotation.z=angle
   transform.position.set(k*32,k?737:713,(j-3.5)*gatePitch).applyEuler(transform.rotation)
   transform.scale.set(k?11:32,k?13:5,k?130:139)
   transform.updateMatrix()
   panels.setMatrixAt((q*8+j)*3+k+1,transform.matrix)
  }
  const star=flare(root)
  star.name='Generator pulse'
  stars.push(star)
 }
 const burst=flare(root),halo=flare(root,true)
 burst.name='Throat flare';halo.name='Gate radiance'
 const pink=new T.Color(0xffbeb3),blue=new T.Color(0x299dff),gold=new T.Color(0xffa134)
 const white=new T.Color(0xffebba),amber=new T.Color(0xffb348),hot=new T.Color(0xff8477)
 function animate(t,outbound=false,tailClear=clear){
  const fade=1-ease((t-tailClear-.25)/(fadeTime-.25))
  root.visible=t>0&&t<tailClear+fadeTime
  if(!root.visible){spill.intensity=0;return 0}
  const reduced=flashMode.value==='reduced'||flashMode.value==='auto'&&reducedMotion.matches
  // Six simultaneous, four-way beats measured at frames 16,20,24,28,32,36
  // of the 25 fps Cortez clip. Address by absolute time so pause, seek and
  // lower frame rates never desynchronise the spars.
  const stage=Math.min(6,Math.max(0,Math.floor((t-.56)/.16)))
  const phase=t-(.64+.16*stage)
  const pulse=ease((phase+.071)/.071)*(1-ease(phase/.08))
  const charge=stage<6?pulse*(.56+.088*stage):0
  const sweep=reduced?6*clamp((t-.64)/.96):stage
  const z=(sweep-3)*gatePitch
  // The seventh pair holds. The four cores bloom, briefly contract and
  // converge on the axis. A single white flare then peaks at 2.36 s.
  const pull=ease((t-1.84)/.34)
  const surge=ease((t-1.53)/.39)*(1-.33*ease((t-1.92)/.08))*(1-ease((t-2.04)/.14))
  const seed=ease((t-1.97)/.17)
  const peak=seed*(.45+.55*ease((t-2.13)/.22))*(1-ease((t-2.36)/.16))
  // There is a dark interval after the whiteout. Only arrivals have a
  // second, smaller flash in the open funnel, immediately ahead of the bow.
  const entry=outbound?0:clamp((t-4.69)/.53)*(1-ease((t-5.24)/.15))
  const opening=clamp((t-2.74)/1.32)
  const rise=opening*(.42+.58*opening),collapse=1-ease((t-tailClear-.13)/1.28)
  const strength=rise*collapse
  clock.value=t;power.value=strength;direction.value=outbound?-1:1
  funnel.visible=strength>.002
  const bank=reduced?.5*ease((t-.55)/.78)*(1-pull):charge+surge
  const centre=peak+entry
  burst.position.z=halo.position.z=throat
  showFlare(burst,centre,reduced?560:entry>0?2130:3250,reduced?1.3:6)
  const glarePower=.57*surge+peak*(1-.7*surge)+.56*entry*entry
  const broad=entry>0?1:1.42+4.38*peak
  showFlare(halo,reduced?0:glarePower,entry>0?8520:14600,broad)
  if(!withSpars){
   // A free jump point has a single ignition source and no spar emitters.
   if(t<2.1)showFlare(burst,bank,reduced?190:460,reduced?1:3)
   return strength
  }
  spill.position.z=centrePoint.z+T.MathUtils.lerp(z,165,rise)
  spill.color.copy(pink).lerp(outbound?gold:blue,rise)
  spill.intensity=(strength+(reduced?.06:1)*(.47*bank+1.9*centre))*2580000
  const radius=657*(1-pull)
  const diameter=reduced?470:stage<6?880+160*stage:3380
  const gain=reduced?1.15:5+2*surge
  for(let q=0;q<4;q++){
   const angle=q*pi/2
   stars[q].position.set(-Math.sin(angle)*radius,Math.cos(angle)*radius,z)
   showFlare(stars[q],bank,diameter,gain)
   for(let j=0;j<8;j++){
    const lit=bank*clamp(1.5-Math.abs(j-sweep-.5))
    tint.copy(white).lerp(amber,outbound?rise:0).lerp(hot,lit)
    tint.multiplyScalar(.55+fade*(1.85*rise+5*lit))
    for(let k=0;k<3;k++)panels.setColorAt((q*8+j)*3+k,tint)
   }
  }
  panels.instanceColor.needsUpdate=true
  return strength
 }
 animate.root=root
 return animate
}

// Upload one map per frame. A tiny offscreen pass runs the actual vertex,
// tunnel, plume and funnel shaders with the same lights and HDR target.
// Nothing becomes selectable or advances on the encounter timeline here.
const idleFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
async function warm(space,renderer,camera,hull,portal,move,hdr){
 const maps=new Set()
 // Queue compilation before streaming the texture set. Reset the target
 // immediately so that normal pilot frames can continue during linking.
 const hdrTarget=hdr()
 const dest=new T.WebGLRenderTarget(4,4,{type:hdrTarget?T.HalfFloatType:T.UnsignedByteType})
 const previous=renderer.getRenderTarget()
 if(hdrTarget)renderer.setRenderTarget(dest)
 const compiling=Promise.all([renderer.compileAsync(hull,camera,space),renderer.compileAsync(portal.root,camera,space)])
 renderer.setRenderTarget(previous)
 hull.traverse(o=>{
  if(!o.isMesh)return
  if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
  const m=o.material
  for(const map of [m.map,m.normalMap,m.metalnessMap,m.roughnessMap])if(map)maps.add(map)
 })
 for(const map of maps){await idleFrame();renderer.initTexture(map)}
 await idleFrame()
 const preview=camera.clone()
 preview.position.copy(gateCentre).add(V(-900,630,-3600))
 preview.lookAt(gateCentre)
 preview.fov=59;preview.near=1;preview.far=9000;preview.updateProjectionMatrix()
 await compiling
 const last=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
 const masked=[]
 try{
  for(const o of space.children){
   if(o.visible&&!o.isLight&&o!==hull){masked.push(o);o.visible=false}
  }
  // The charge and open well never overlap. Prime both passes separately.
  portal(1.8)
  renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(dest)
  renderer.render(space,preview)
  portal(5.1);move(clear+.3,passage(clear+.3),1)
  renderer.render(space,preview)
 }finally{
  renderer.setRenderTarget(last);renderer.shadowMap.autoUpdate=shadows
  dest.dispose();hull.visible=false;portal(0)
  for(const o of masked)o.visible=true
 }
 await idleFrame()
}
async function destroyer(space){
 const detailed=hasAsset('models/agamemnon.glb')
 const [{scene},grids]=await Promise.all([
  detailed?loadModel(new GLTFLoader(),'agamemnon.glb'):{scene:group(null)},readOmega()
 ])
 const hull=group(space),wheel=group(hull)
 hull.visible=false;hull.name='EAS Agamemnon'
 const tunnel=hull.userData.tunnel={depth:0,centre:0,opening:0}
 const blue={value:0}
 const field=collisionField(grids,hull,wheel)
 const backing=new T.MeshStandardMaterial({color:0x534a48,metalness:.46,roughness:.78,flatShading:true})
 for(const [i,g] of grids.entries()){
  if(detailed&&g.stub)continue
  const core=new T.Mesh(g.mesh,backing)
  core.name=i?'Rotary lining':'Pressure shell'
  scene.add(core)
 }
 // The through passage and the larger room behind it belong to the
 // original model. Recessed approach strips pick out the portal depth.
 const guidance=group(hull)
 guidance.name='Bow approach lights'
 const glow=hex=>new T.MeshBasicMaterial({color:new T.Color(hex).multiplyScalar(2.7)})
 const cool=glow(0x81ceff),amber=glow(0xff973d),stop=glow(0xff3824)
 const rail=new T.MeshBasicMaterial({color:0x222832})
 for(const side of [-1,1]){
  for(let j=0;j<10;j++){
   const z=-671+j*16
   for(const edge of [-1,1]){
    box(guidance,rail,side*21.5,edge*16.03,z,1.16,.36,9)
    box(guidance,edge>0?cool:amber,side*21.5,edge*15.78,z,.57,.21,6.4)
   }
   for(const y of [-5,5])box(guidance,cool,side*32.38,y,z,.44,.76,1.5)
  }
  box(guidance,rail,side*26.5,0,-453,2.15,36,.82)
  for(let i=0;i<5;i++){
   box(guidance,stop,side*26.5,i*6.4-12.8,-453.6,.62,3,.54)
   box(guidance,cool,side*39,33.8,-505+i*10,2,.65,6)
  }
 }
 batch(guidance)
 const materials=new Set(),sections=[...scene.children]
 for(const part of sections){
  ;(part.name.startsWith('Habitat')||part.name==='Rotary lining'?wheel:hull).add(part)
  const m=part.material
  if(materials.has(m))continue
  materials.add(m)
  m.metalness=.54;m.roughness=.88
  m.side=T.DoubleSide;m.transparent=false;m.depthWrite=true;m.opacity=1
  for(const map of [m.map,m.normalMap,m.roughnessMap])if(map)map.anisotropy=8
  m.customProgramCacheKey=()=> 'omega-entry'
  m.onBeforeCompile=shader=>{
   shader.uniforms.tunnel={value:tunnel};shader.uniforms.vortexBlue=blue
   // Same transform as projectExit. Rotation about the longitudinal axis
   // commutes with it. Apply the inverse transpose to panel normals.
   shader.vertexShader=`
    struct Tunnel {float depth; float centre; float opening;};
    uniform Tunnel tunnel;
    varying float exitScale;
    const float throat=${throat}.0;
   `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    float z=position.z+tunnel.depth;
    float u=z>0.?tanh(z/throat):0.;
    exitScale=z>0.?tunnel.opening*(1.-u*u):1.;
    objectNormal.z+=2.*u*dot(objectNormal.xy,position.xy)/throat;
   `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    if(z>0.){
     transformed.xy*=exitScale;
     transformed.z=throat*(1.-tunnel.opening*(1.-u))-tunnel.centre;
    }else transformed.z+=tunnel.depth-tunnel.centre;
   `)
   shader.fragmentShader='uniform float vortexBlue; varying float exitScale;\n'+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float rim=1.-abs(dot(normal,normalize(vViewPosition)));
    float haze=vortexBlue*(1.-exitScale);
    // The gate is a broad emitter. Bound the point-light approximation
    // where a hull plate passes very close to the light's centre.
    outgoingLight/=1.+vortexBlue*max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b)*.88;
    outgoingLight*=1.-.42*haze;
    outgoingLight+=haze*vec3(.018,.26,.87)*(.07+rim*rim*.73);
    #include <opaque_fragment>`)
  }
 }
 // Navigation lamps on the physical antenna tips and rotating end caps.
 const markers=[]
 function lamp(parent,x,y,z,color){
  const mat=new T.MeshBasicMaterial({color})
  const light=ball(parent,mat,x,y,z,1.8)
  markers.push({light,at:light.position.clone(),color})
 }
 lamp(hull,-29,-136.1,-857.15,0xff3a20)
 for(const s of [-1,1]){
  lamp(hull,s*136.23,0,-523,s<0?0xff2b1e:0x13ff96)
  lamp(hull,s*56,0,857.15,0x8abfff)
  for(const z of [-289,-8])lamp(wheel,0,s*309.8,z,0xff331d)
 }
 const drives=[]
 for(const s of [-1,1])for(const t of [-1,1]){
  const p=V(s*49.55,t*44.79,813)
  drives.push(outlet(hull,p,V(0,0,1),16.7,194,s*3+t*.7))
 }
 return {hull,wheel,field,move(t,pose,energy,continuous=false){
  const existed=hull.visible
  field.begin()
  hull.visible=pose.opening>0
  hull.position.copy(pose.at)
  tunnel.depth=-pose.distance;tunnel.centre=pose.centre;tunnel.opening=pose.opening
  if(!hull.visible)return
  hull.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(pose.at,pose.at.clone().add(pose.aim),up))
  wheel.rotation.z=-.83+t*tau/36
  // A compressed section may be inside the frustum even when its original bounds are outside.
  for(const part of sections)part.frustumCulled=pose.distance>=halfLength
  blue.value=energy
  guidance.visible=pose.distance>=-449
  field.end(continuous&&existed)
  const flash=Math.pow(Math.max(0,Math.cos(t*3.6)),20)
  for(const {light,at,color} of markers){
   light.scale.setScalar(1.8*projectExit(light.position.copy(at),tunnel))
   light.material.color.setHex(color).multiplyScalar(1.1+flash*6)
  }
  const thrust=ease((pose.distance-854)/98)*(.072+.62*(1-ease((t-35)/11)))
  for(const d of drives)d.update(thrust,1,t)
 }}
}

function compose(t,pose,camera,att){
 const local=(x,y,z)=>V(x,y,z).applyQuaternion(att).add(pose.at)
 if(t<firstCut){
  // Stay off axis to separate the seven banks in projection. Keep the
  // throat in frame through the second flare, then follow the bow.
  const u=ease((t-6.16)/3.8)
  const drift=ease(t/emergence)
  const pass=ease((t-9.78)/4.02)
  return [gateCentre.clone().add(V(-435-426*drift+407*u-360*pass,-156+245*u+132*pass,-3030+2050*u-216*pass)),
   gateCentre.clone().add(V(0,-10+10*u,-650+958*drift-840*ease((t-7.2)/3.1)-935*pass)),54-6*u+8*pass]
 }
 if(t<21.7){
  const u=ease((t-firstCut)/(21.7-firstCut))
  return [local(1550+386*u,425-245*u,-1160+1760*u),local(0,0,-190+280*u),35]
 }
 if(t<38.6){
  const u=ease((t-21.7)/16.9)
  return [local(-1600+615*u,560+u*200,1630+660*u),local(0,-42,-400-u*320),42]
 }
 if(t<48){
  const u=ease((t-38.6)/9.4)
  return [local(-1190-210*u,160+u*170,1640-300*u),local(0,-40,-540+u*360),45]
 }
 const u=ease((t-48)/14)
 return [V(-4200+u*1720,1160+700*u,-2160-u*1980),V(-1340+u*630,70,470-u*490),38-u*6]
}

export function arrivalScene(space,renderer,camera,hdr,flashMode){
 let model,loading,energy=0,time=0,playing=false,following=false,paused=false,info=true,lastShot=0
 // Only replays borrow the ship. Live flight continues when leaving the view.
 let holdingTime=null
 const portal=vortex(space,flashMode)
 let pose=passage(0)
 function update(dt){
  if(!playing)return false
  if(!paused)time+=dt
  pose=passage(time)
  energy=portal(time)
  model.move(time,pose,energy,dt>0&&!paused)
  const shot=time<firstCut?0:time<21.7?1:time<38.6?2:time<48?3:4
  const cut=lastShot!==shot
  lastShot=shot
  return cut
 }
 function stopScene(){
  holdingTime=null
  following=paused=playing=false
  time=0;energy=portal(0);pose=passage(0)
  if(model)model.hull.visible=false
 }
 function follow(){
  if(!playing||following)return
  if(time>=62){holdingTime=time;time=0}
  following=true;info=true;update(0)
 }
 function leave(){
  following=paused=false
  if(holdingTime===null)return
  time=holdingTime;holdingTime=null;update(0)
 }
 stopScene()
 return {
  get pose(){return pose},get following(){return following},get active(){return playing},get time(){return Math.min(time,62)},
  get usingGate(){return playing&&time<clear+fadeTime},
  get paused(){return paused},get energy(){return energy},get ship(){return model?.hull},
  async load(){
   try{
    model=await (loading??=destroyer(space).then(async asset=>{
     await warm(space,renderer,camera,asset.hull,portal,asset.move,hdr)
     return asset
    }))
   }
   catch(e){loading=null;throw e}
  },
  play(){
   holdingTime=null;time=0;playing=info=true;following=paused=false;update(0)
  },update,follow,leave,stop:stopScene,
  get replaying(){return holdingTime!==null},
  seek(t){time=Math.min(62,Math.max(0,t));update(0)},
  pause(){paused=!paused},toggleInfo(){info=!info},
  camera(pos,att,camera){
   const [eye,aim,lens]=compose(time,pose,camera,model.hull.quaternion)
   pos.copy(eye)
   att.setFromRotationMatrix(new T.Matrix4().lookAt(eye,aim,up))
   camera.fov=2*Math.atan(Math.tan(lens*pi/360)*Math.max(1,16/9/camera.aspect))*180/pi
  },
  pick(ray){return model.field.pick(ray)},
  contact(world){return !!(playing&&holdingTime===null&&model.hull.visible&&model.field.contact(world))},
  sweep(p,v){return !!(playing&&holdingTime===null&&model.hull.visible&&model.field.sweep(p,v))},
  boom(p,eye){if(playing&&holdingTime===null&&model.hull.visible)model.field.boom(p,eye)},
  overlay(c,W,H){
   if(!info)return
   const s=Math.min(W/1500,H/844),label=paused?'Paused':time<emergence?'Jump point opening':time<firstCut?'Jumpgate transit':time<41?'Station approach':time<54?'Decelerating':'Holding position'
   c.save()
   c.scale(s,s);c.textAlign='left';c.textBaseline='alphabetic'
   const w=W/s,h=H/s
   const g=c.createLinearGradient(0,h-170,0,h)
   g.addColorStop(0,'#03091400');g.addColorStop(1,'#010913e8')
   c.fillStyle=g;c.fillRect(0,h-170,w,170)
   c.shadowColor='#06101e';c.shadowBlur=6
   c.fillStyle='#ffce88';c.font='600 15px Consolas, monospace'
   c.fillText((holdingTime===null?'LIVE':'REPLAY')+'    /    OMEGA-CLASS DESTROYER',54,h-95)
   c.fillStyle='#eff7ff';c.font='600 31px Segoe UI, Arial'
   c.fillText('EAS Agamemnon',53,h-56)
   c.fillStyle='#b5d8ec';c.font='17px Segoe UI, Arial'
   c.fillText(label+'    ·    '+Math.round(pose.speed)+' m/s',359,h-57)
   c.textAlign='right';c.font='16px Segoe UI, Arial'
   c.fillText('Space  '+(paused?'Play':'Pause')+'      ←  →  Seek      V  Resume flight      H  Hide',w-54,h-57)
   c.fillStyle='#52707f';c.fillRect(54,h-30,w-108,2)
   c.fillStyle='#97deff';c.fillRect(54,h-30,(w-108)*clamp(time/62),2)
   c.restore()
  }
 }
}
