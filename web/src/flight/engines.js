import {T,V,group,mesh} from '../render/model.js'

// The box bounds a luminous volume. Integrate only the segment between the
// near and far faces, so each plume has depth even when seen end-on.
const vertexShader=`
 #include <common>
 #include <logdepthbuf_pars_vertex>
 varying vec3 eye,front;
 void main(){
  eye=inverse(modelViewMatrix)[3].xyz;
  front=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  #include <logdepthbuf_vertex>
 }`
const fragmentShader=`
 #include <common>
 #include <logdepthbuf_pars_fragment>
 varying vec3 eye,front;
 uniform float aspect,level,phase;
 void main(){
  #include <logdepthbuf_fragment>
  vec3 ray=normalize(front-eye);
  vec3 endFace=mix(vec3(-1.,-1.,0.),vec3(1.),step(vec3(0.),ray));
  vec3 span=abs(endFace-front)/max(abs(ray),vec3(.00001));
  vec3 delta=ray*min(min(span.x,span.y),span.z)/24.;
  vec3 p=front+delta*.5;
  float ds=length(delta*vec3(2.6,2.6,aspect));
  vec3 radiance=vec3(0.);
  for(int i=0;i<24;i++){
   float z=clamp(p.z,0.,1.);
   float pulse=sin(24.*z-phase+1.63*sin(11.*z-phase*.37));
   vec2 radial=p.xy*2.6;
   radial+=z*vec2(.052*sin(z*14.-phase),.06*cos(z*22.-phase*.71));
   float r2=dot(radial,radial);
   float w=.75+.55*z+.045*pulse;
   float cone=r2/(w*w);
   float decay=(1.-z)*(1.-z);
   float core=exp(-cone*3.1-5.7*z)*(1.+.094*pulse);
   float jet=exp(-cone*1.61-1.52*z)*(1.+.13*pulse);
   float veil=exp(-r2*.89-1.6*z);
   radiance+=decay*(vec3(3.7,4.75,5.2)*core+
    vec3(.036,.64,1.82)*jet+vec3(.034,.085,.38)*veil);
   p+=delta;
  }
  radiance*=ds*(.44+.65*level)*smoothstep(0.,.1,level);
  if(radiance.b<.001)discard;
  gl_FragColor=vec4(radiance,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`

// Soft source scatter stays centred on the aperture. Depth testing keeps
// the flares behind the wing or engine whenever the outlet is occluded.
const flareVertex=`
 #include <common>
 #include <logdepthbuf_pars_vertex>
 varying vec2 xy;
 void main(){
  xy=uv*2.-1.;
  vec4 centre=modelViewMatrix[3];
  centre.xy+=position.xy*length(modelViewMatrix[0].xyz);
  gl_Position=projectionMatrix*centre;
  #include <logdepthbuf_vertex>
 }`
const flareFragment=`
 #include <common>
 #include <logdepthbuf_pars_fragment>
 varying vec2 xy;
 uniform float level;
 void main(){
  #include <logdepthbuf_fragment>
  float d=dot(xy,xy);
  float a=exp(-d*5.)*.16+exp(-d*26.)*.87;
  float lens=exp(-abs(xy.y)*84.-abs(xy.x)*5.4);
  vec3 color=vec3(.078,.365,1.)*a+vec3(.4,.65,1.)*.36*lens;
  if(d>1.)discard;
  gl_FragColor=vec4(color*level*(1.-d),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
const additive={transparent:true,blending:T.AdditiveBlending,depthTest:true,depthWrite:false}
const volume=new T.BoxGeometry(2,2,1).translate(0,0,.5)
const halo=new T.PlaneGeometry(2,2)
const forward=V(0,0,1)
export function outlet(root,p,d,r,reach,seed){
 const uniforms={level:{value:0},aspect:{value:1},phase:{value:seed}}
 const jet=mesh(root,volume,new T.ShaderMaterial({...additive,uniforms,vertexShader,fragmentShader}))
 jet.position.copy(p)
 jet.quaternion.setFromUnitVectors(forward,d.normalize())
 const flare=mesh(root,halo,new T.ShaderMaterial({...additive,uniforms,vertexShader:flareVertex,fragmentShader:flareFragment}))
 flare.position.copy(p).addScaledVector(d,r*.47)
 jet.visible=flare.visible=false
 return {p,jet,flare,level:0,update(target,dt,clock){
  // A short, time-based ignition and shutoff, independent of the frame rate.
  const tau=target>this.level ? .036 : .074
  return this.sample(this.level+(target-this.level)*(-Math.expm1(-dt/tau)),clock)
 },sample(level,clock){
  this.level=level
  if(this.level<.004)this.level=0
  jet.visible=flare.visible=this.level>0
  if(!jet.visible)return 0
  const power=this.level
  const radius=r*(.66+.34*Math.sqrt(power))
  const length=reach*(.082+.918*power)*(1+.017*Math.sin(seed+clock*21))
  jet.scale.set(radius*2.6,radius*2.6,length)
  flare.scale.setScalar(radius*(3.7+power*1.8))
  uniforms.level.value=power
  uniforms.aspect.value=length/radius
  uniforms.phase.value=seed+clock*14
  return power
 },clear(){this.level=0;jet.visible=flare.visible=false}}
}

// Apply light spill only to this ship's surfaces. This keeps the shared
// parked models dark and avoids adding sixteen lights to the entire scene.
function lightFoils(craft,lights){
 const inverseView=new T.Matrix4(),relay={value:0}
 const cloned=new Map()
 craft.traverse(o=>{
  if(!o.isMesh||!o.material.isMeshStandardMaterial)return
  const source=o.material
  if(!cloned.has(source)){
   const m=source.clone()
   m.customProgramCacheKey=()=> 'sa23-spill'
   m.onBeforeCompile=shader=>{
    shader.uniforms.jetCoords={value:lights}
    shader.uniforms.relay=relay
    shader.uniforms.craftView={value:inverseView}
    shader.fragmentShader='uniform float relay; uniform vec4 jetCoords[16];\nuniform mat4 craftView;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 bodyPoint=(craftView*vec4(-vViewPosition,1.)).xyz;
     vec3 bodyNormal=mat3(craftView)*normal;
     int base=(bodyPoint.x>0.?8:0)+(bodyPoint.y>0.?4:0);
     float spill=0.;
     for(int i=0;i<4;i++){
      vec4 lamp=jetCoords[base+i];
      vec3 diff=lamp.xyz-bodyPoint;
      float d2=dot(diff,diff)+.1;
      spill+=lamp.w*(.13+max(dot(bodyNormal,diff)*inversesqrt(d2),0.))/(d2*(1.+.17*d2));
     }
     outgoingLight+=vec3(.057,.37,1.)*spill;
     // Reflected gate light traces the wing edges without hiding the silhouette.
     float rim=1.-abs(dot(normal,normalize(vViewPosition)));
     outgoingLight+=relay*(vec3(.6,.61,.73)*diffuseColor.rgb+vec3(1.,.78,.51)*rim*rim);
     #include <opaque_fragment>`)
   }
   cloned.set(source,m)
  }
  o.material=cloned.get(source)
 })
 return (camera,shine=0)=>{relay.value=shine;inverseView.copy(craft.matrixWorld).invert().multiply(camera.matrixWorld)}
}
// Player, launch cells and escort copies all use the measured pod exits.
export function aftDrive(root,s,t,detailed,seed){
 return detailed?outlet(root,V(6.598*s,2.952*t,3.29),V(.086*s,.089*t,1),.57,10.6,seed):
  outlet(root,V(6.49*s,2.63*t,2.35),V(0,0,1),.52,10.6,seed)
}
// The escorts use the player's four main drives. Sample the film clock
// directly so paused frames, reverse seeks and real time agree.
export function escortDrives(scene,craft){
 const root=group(scene),jets=[],lights=Array.from({length:16},()=>new T.Vector4(0,0,0,0))
 const detailed=craft.levels[0].object.userData.detailed
 for(const s of [-1,1])for(const t of [-1,1]){
  const lamp=lights[4*jets.length]
  const jet=aftDrive(root,s,t,detailed,jets.length*1.77)
  const a=jet.p.clone().addScaledVector(forward.clone().applyQuaternion(jet.jet.quaternion),.58)
  lamp.set(a.x,a.y,a.z,0)
  jets.push({jet,lamp,portUpper:s===-1&&t===1})
 }
 const foils=lightFoils(craft,lights)
 return (clock,camera,power,disabled,shine=0)=>{
  root.visible=craft.visible&&power>.004
  if(!craft.visible)return
  root.position.copy(craft.position);root.quaternion.copy(craft.quaternion);root.scale.copy(craft.scale)
  for(const {jet,lamp,portUpper} of jets)lamp.w=2.7*jet.sample(disabled&&portUpper?0:power,clock)
  craft.updateWorldMatrix(true,false)
  foils(camera,shine)
 }
}
export function engineEffects(space,craft,detailed){
 const root=group(space),pods=[],lights=[]
 root.name='SA-23E thrust';root.visible=false
 for(const s of [-1,1])for(const t of [-1,1]){
  const seed=pods.length*1.77
  // Measured in the player's local metre frame after the GLB axis change.
  // Each pod has an aft drive, a retro, a lateral jet and a vertical jet.
  const nozzles=detailed?[
   aftDrive(root,s,t,detailed,seed),
   outlet(root,V(6.102*s,2.447*t,-2.566),V(-.086*s,-.089*t,-1),.335,6.1,seed+1),
   outlet(root,V(7.826*s,2.562*t,-.915),V(s,-.076*t,-.093),.171,3.27,seed+2),
   outlet(root,V(6.229*s,4.198*t,-.928),V(-.076*s,t,-.093),.171,3.27,seed+3)
  ]:[
   aftDrive(root,s,t,detailed,seed),
   outlet(root,V(6.49*s,2.63*t,-2.35),V(0,0,-1),.43,6.1,seed+1),
   outlet(root,V(7.9*s,2.63*t,-.66),V(s,0,0),.23,3.27,seed+2),
   outlet(root,V(6.49*s,4.04*t,-.66),V(0,t,0),.23,3.27,seed+3)
  ]
  for(const {p,jet} of nozzles){
   const source=p.clone().addScaledVector(forward.clone().applyQuaternion(jet.quaternion),.58)
   lights.push(new T.Vector4(source.x,source.y,source.z,0))
  }
  pods.push({s,t,nozzles})
 }
 const updateFoils=lightFoils(craft,lights)
 const gauges=new Float32Array(4)
 let time=0
 return {pods,gauges,clear(){
  root.visible=false;gauges.fill(0)
  for(const lamp of lights)lamp.w=0
  for(const {nozzles} of pods)for(const n of nozzles)n.clear()
 },fire(dt,linear,turn){
  time+=dt
  let i=0
  for(const {s,t,nozzles} of pods){
   // Differential axial thrust supplies pitch and yaw. Opposite pairs
   // of transverse jets form the roll couple. Exhaust opposes acceleration.
   const axial=-linear.z-t*turn.x+s*turn.y
   const outputs=[axial,-axial,-s*linear.x+s*t*turn.z,-t*linear.y-s*t*turn.z]
   let high=0
   for(let j=0;j<4;j++){
    const power=nozzles[j].update(T.MathUtils.clamp(outputs[j],0,1),dt,time)
    lights[4*i+j].w=power*[2.7,.91,.46,.46][j]
    high=Math.max(high,power)
   }
   gauges[i++]=high
  }
 },show(camera){
  root.visible=craft.visible&&gauges.some(v=>v>0)
  if(!craft.visible)return
  root.position.copy(craft.position);root.quaternion.copy(craft.quaternion)
  craft.updateMatrixWorld()
  updateFoils(camera)
 }}
}
