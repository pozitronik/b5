import {T,V,pi,tau,group,mesh,canvas} from '../render/model.js'
import {daylight} from '../world/orbit.js'
const unit=new T.Object3D(),tint=new T.Color(),axis=V(0,1,0),a=V(),b=V()
export const noise=i=>{const n=Math.sin(i*249.13+1.7)*13419.417;return n-Math.floor(n)}
const additive={transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}
function sprite(fire){
 const map=canvas(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [k,alpha] of [[0,1],[.065,.94],[.14,.62],[.27,.32],[.52,.083],[1,0]])g.addColorStop(k,'rgba(255,255,255,'+alpha+')')
  c.fillStyle=g;c.fillRect(0,0,128,128)
  if(!fire)return
  const pixels=c.getImageData(0,0,128,128),buf=pixels.data
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   let t=0
   for(let i=0;i<5;i++){
    const u=x*2**i/21,v=y*2**i/21,m=Math.floor(u),n=Math.floor(v),f=u-m,h=v-n
    const sample=j=>noise(m+137*j)*(1-f)+noise(m+1+137*j)*f
    t+=((1-h)*sample(n)+h*sample(n+1)-.5)*(.71**i)
   }
   const j=4*(128*y+x),r=Math.hypot(x-64,y-64)/64
   const f=T.MathUtils.clamp(1.4+t*1.5-r*2,0,1)
   buf[j+1]*=.17+f*.83;buf[j+2]*=f**3
   buf[j+3]=Math.round(255*Math.max(0,1-r*r)*f)
  }
  c.putImageData(pixels,0,0)
 })
 map.wrapS=map.wrapT=T.ClampToEdgeWrapping
 return new T.MeshBasicMaterial({...additive,map})
}

// Absolute-time particle samples permit scrubbing in either direction.
export function fireworks(scene,settings){
 const layer=group(scene)
 function pool(g,m,n,order){
  const o=new T.InstancedMesh(g,m,n);o.frustumCulled=false;o.renderOrder=order;o.count=0;layer.add(o)
  return o
 }
 const quad=new T.PlaneGeometry(),beams=pool(new T.CylinderGeometry(.61,1,1,6),new T.MeshBasicMaterial(additive),1700,2)
 const stars=pool(quad,sprite(false),950,5),fire=pool(quad,sprite(true),440,4)
 // Reflections of the bright limb in the lens. Place the ghosts along
 // the optical axis, leaving depth-tested engine flares in world space.
 const ghostMap=canvas(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [r,v] of [[0,.17],[.65,.31],[.88,.53],[.946,1],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+v+')')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const rings=pool(quad,new T.MeshBasicMaterial({...additive,map:ghostMap,depthTest:false}),6,9)
 const batches=[beams,stars,fire,rings],lights=[]
 for(let i=0;i<3;i++){const l=new T.PointLight(0xff7430,0,1000,2);scene.add(l);lights.push(l)}
 let use=0,level=2,camera
 function emit(o,color,power){
  if(o.count>=o.instanceMatrix.count||power<.003)return
  unit.updateMatrix();o.setMatrixAt(o.count,unit.matrix)
  o.setColorAt(o.count++,tint.setHex(color).multiplyScalar(power))
 }
 function glow(pos,size,color,power){
  unit.position.copy(pos);unit.quaternion.copy(camera.quaternion);unit.scale.set(size,size,1)
  emit(stars,color,power*(level===2?1:level===1?.62:.23))
 }
 function line(from,to,width,color,power=3){
  a.subVectors(to,from)
  const len=a.length()
  if(len<.001)return
  unit.position.lerpVectors(from,to,.5)
  unit.quaternion.setFromUnitVectors(axis,a.divideScalar(len));unit.scale.set(width,len,width)
  emit(beams,color,power*(level===2?1:level===1?.75:.42))
 }
 function light(pos,color,radius,power){
  if(!level||use>=lights.length)return
  const l=lights[use++]
  l.position.copy(pos);l.color.setHex(color);l.distance=radius;l.intensity=power*radius*radius*(level===2?1:.47)
 }
 function bolt(start,end,time,duration,color=0xff551a,r=2,angular=.0012,drift=null){
  if(time<0||time>duration||duration<=0)return
  const head=start.clone().lerp(end,time/duration),tail=start.clone().lerp(end,Math.max(0,(time-.038)/duration))
  // Both ends of a fighter pulse inherit its launch velocity. Otherwise
  // the tail of its first exposure appears to come through the airframe.
  if(drift)tail.addScaledVector(drift,Math.min(.038,time))
  const w=Math.max(r,camera.position.distanceTo(head)*angular)
  line(tail,head,w,color,2.2)
  line(tail,head,w*.38,0xfff1cf,4)
  glow(head,w*13,color,1.68);glow(tail.lerp(head,.46),w*11,color,1.45)
 }
 function burst(point,age,r,seed=1,life=1.18){
  if(age<0||age>life)return
  const f=age/life,fall=(1-f)**1.75,energy=level===2?1:level===1?.55:.25
  const size=r*(.18+Math.sqrt(f)*1.41)
  glow(point,size*5.92,0xff5816,fall*energy*2.69)
  glow(point,size*2.09,0xffe78d,fall*energy*4.6)
  light(point,0xff6c22,Math.min(r*6,1900),fall*1.45)
  const count=[1,7,17][level],sparks=[2,14,36][level]
  for(let i=0;i<count+sparks;i++){
   const j=seed*412+i*9,x=noise(j)*2-1,angle=tau*noise(j+1),y=Math.sqrt(1-x*x)
   const speed=noise(j+2)+.32
   b.set(y*Math.cos(angle),x,y*Math.sin(angle))
   if(i<count){
    const rad=size*(.26+.59*noise(j+4))
    unit.position.copy(point).addScaledVector(b,size*speed*.51)
    unit.quaternion.copy(camera.quaternion);unit.rotateZ(angle+f*(noise(j+3)-.5))
    unit.scale.set(rad,rad,1);emit(fire,0xffa643,fall*(1.4+4.7*noise(j+6))*energy)
   }else{
    const scale=age*r/life*speed*3
    const p=point.clone().addScaledVector(b,scale)
    line(p,point.clone().addScaledVector(b,scale*.91),r*.004*(1-f),i%3?0xff9931:0xffebba,fall*4)
   }
  }
 }
 function ghosts(source,intensity){
  if(!level||intensity<=0)return
  const v=source.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert())
  if(v.z>=0)return
  v.multiplyScalar(-20/v.z)
  for(const [offset,r,color,gain] of [[.34,.49,0xff8a35,.16],[-.32,2.07,0xff7820,.18],[-.32,1.21,0xffb751,.18],[-.57,1.03,0x668cfc,.23],[-.88,3,0xc6ce33,.081],[-1.27,5.84,0x9bae44,.048]]){
   unit.position.set(v.x*offset,v.y*offset,-20).applyQuaternion(camera.quaternion).add(camera.position)
   unit.quaternion.copy(camera.quaternion);unit.scale.set(r,r,1)
   emit(rings,color,intensity*gain*(level===2?1:.42))
  }
 }
 return {line,bolt,glow,light,burst,ghosts,begin(cam){
  camera=cam;level=+settings.effectsWar.value;use=0
  for(const o of batches)o.count=0
  for(const l of lights)l.intensity=0
 },finish(){for(const o of batches)if(o.count){o.instanceMatrix.needsUpdate=o.instanceColor.needsUpdate=true}}}
}

// Share geometry, textures and shaders. The film keeps its original
// illumination and thin haze even if the pilot has selected an eclipse.
export function nightSky(scene,stars){
 const sky=stars.getObjectByName('Inertial sky').clone()
 sky.getObjectByName('Nebula').visible=true
 scene.add(sky)
 for(const name of ['Epsilon III','Limb']){
  const o=stars.getObjectByName(name).clone(),source=o.material
  o.material=source.clone()
  o.material.uniforms.field=source.uniforms.field
  o.material.uniforms.sun.value=daylight
  o.material.uniforms.airLevel.value=1
  o.material.uniforms.weather.value=0
  o.visible=true;scene.add(o)
 }
 return camera=>sky.position.copy(camera.position)
}

export function projection(renderer){
 const rt=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType})
 const frame=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const u={picture:{value:rt.texture},pixel:{value:new T.Vector2()},fade:{value:1},bloom:{value:1}}
 const finish=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 v;uniform sampler2D picture;uniform vec2 pixel;uniform float fade,bloom;
   void main(){
    vec3 col=texture2D(picture,v).rgb,glow=vec3(0.);
    if(bloom>0.){
     vec2 d=vec2(1.,0.);
     for(int i=0;i<10;i++){
      vec3 l=texture2D(picture,v+pixel*d*(1.5+float(i*i)*.14)).rgb;
      glow+=min(vec3(5.),max(vec3(0.),l-.44));
      d=mat2(-.7374,-.6755,.6755,-.7374)*d;
     }
     col+=glow*.026*bloom;
    }
    col*=.99-.52*dot(v-.5,v-.5);
    gl_FragColor=vec4(col*fade,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 mesh(frame,new T.PlaneGeometry(2,2),finish)
 function draw(scene,camera,fade,bloom,aa){
  const {width,height}=renderer.domElement
  const samples=aa?2:0
  if(rt.samples!==samples){rt.dispose();rt.samples=samples}
  rt.setSize(width,height)
  u.fade.value=fade;u.pixel.value.set(1/width,1/height);u.bloom.value=bloom?1:0
  renderer.setRenderTarget(rt);renderer.render(scene,camera)
  renderer.setRenderTarget(null)
  renderer.setViewport(0,0,width,height)
  renderer.render(frame,lens)
 }
 draw.release=()=>rt.setSize(1,1)
 return draw
}
