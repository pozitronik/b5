import {T} from './model.js'

// Store two coverage identifiers in the otherwise unused alpha of opaque
// station pixels. Clone first because the fighter shares some base materials.
export function tagStation(root,rotor){
 const materials=new Map()
 function visit(object,rotating){
  // A released Starfury moves independently. Hull reprojection would
  // smear its outline and jets against the spinning station.
  if(object.isLOD&&object.name==='Parked SA-23')return
  rotating ||= object===rotor
  if(object.isMesh&&!object.material.transparent){
   const source=object.material,key=source.id+':'+rotating
   if(!materials.has(key)){
    const m=source.clone()
    m.customProgramCacheKey=()=>source.customProgramCacheKey()+':station:'+rotating
    m.onBeforeCompile=(program,renderer)=>{
     source.onBeforeCompile(program,renderer)
     program.fragmentShader=program.fragmentShader.replace('#include <dithering_fragment>',
       '#include <dithering_fragment>\n gl_FragColor.a = '+(rotating?'0.25':'0.75')+';')
    }
    materials.set(key,m)
   }
   object.material=materials.get(key)
  }
  for(const child of object.children)visit(child,rotating)
 }
 visit(root,false)
}

const vertexShader=`varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
const resolve=`
 varying vec2 v;
 uniform sampler2D current,previous,depth;
 uniform mat4 toWorld,oldStatic,oldMoving;
 uniform vec2 pixel;
 uniform float logFar,weight;
 vec3 sampleAt(vec2 uv){return texture2D(current,uv).rgb;}
 void main(){
  vec4 now=texture2D(current,v);
  float distanceZ=exp2(texture2D(depth,v).r*logFar)-1.;
  bool turns=now.a<.5;
  bool hull=now.a>.10 && now.a<.9;
  float signedZ=turns?-distanceZ:distanceZ;
  gl_FragColor=vec4(now.rgb,hull?signedZ:0.);
  if(!hull)return;
  // A one-pixel footprint for subpixel highlights, before reprojection.
  vec3 a=sampleAt(v+vec2(pixel.x,0.)),b=sampleAt(v-vec2(pixel.x,0.));
  vec3 c=sampleAt(v+vec2(0.,pixel.y)),d=sampleAt(v-vec2(0.,pixel.y));
  vec3 avg=(a+b+c+d)*.25;
  // Give unresolved pins and thin bright lines a wider footprint than
  // smooth panels. This also limits single-sample glints in motion.
  float contrast=dot(abs(now.rgb-avg),vec3(.2126,.7152,.0722));
  vec3 filtered=mix(now.rgb,avg,.24+.3*smoothstep(.007,.068,contrast));
  gl_FragColor.rgb=filtered;
  if(weight==0.)return;
  // Unproject an eye-space ray at the measured logarithmic depth.
  vec4 world=toWorld*vec4((v*2.-1.)*distanceZ,-distanceZ,1.);
  vec4 clip=turns?oldMoving*world:oldStatic*world;
  if(clip.w<=0.)return;
  vec2 src=.5+.5*clip.xy/clip.w;
  if(any(greaterThan(abs(src-.5),vec2(.5))))return;
  vec4 old=texture2D(previous,src);
  // Discard newly exposed surfaces and transitions between rotor and spine.
  if(abs((turns?-old.a:old.a)-clip.w)>max(.22,.008*clip.w))return;
  vec3 lo=min(now.rgb,min(min(a,b),min(c,d)));
  vec3 hi=max(now.rgb,max(max(a,b),max(c,d)));
  vec3 history=clamp(old.rgb,lo-.006,hi+.006);
  float speed=length((src-v)/pixel);
  float retention=weight*(1.-.59*smoothstep(2.,22.,speed));
  gl_FragColor.rgb=mix(filtered,history,retention);
 }`
// Extract only HDR highlights and diffuse the result at quarter resolution.
const bright=`
 varying vec2 v;
 uniform sampler2D result;
 uniform vec2 pixel;
 vec3 light(vec2 at){
  vec3 c=texture2D(result,at).rgb;
  return min(c,vec3(5.))*smoothstep(.8,2.,max(c.r,max(c.g,c.b)));
 }
 void main(){
  vec2 p=pixel*vec2(1.,-1.);
  gl_FragColor=vec4(.25*(light(v+pixel)+light(v-pixel)+light(v+p)+light(v-p)),1.);
 }`
const blur=`
 varying vec2 v;
 uniform sampler2D highlights;
 uniform vec2 stepUV;
 void main(){
  vec3 c=texture2D(highlights,v).rgb*.227;
  for(int s=-1;s<=1;s+=2){
   vec2 d=stepUV*float(s);
   c+=texture2D(highlights,v+1.385*d).rgb*.3162+texture2D(highlights,v+3.231*d).rgb*.0703;
  }
  gl_FragColor=vec4(c,1.);
 }`
const display=`
 varying vec2 v;
 uniform sampler2D result;
 uniform vec2 pixel;
 uniform bool shade,glow;
 uniform sampler2D highlights;
 // Local contact shadows. Opposing pairs cancel the slope of flat faces.
 float horizon(float center,vec2 offset,float scale){
  vec2 stepUV=pixel*offset;
  vec2 other=abs(vec2(texture2D(result,v-stepUV).a,texture2D(result,v+stepUV).a));
  vec2 rise=(center-other)/scale;
  vec2 slope=clamp(rise,-1.,1.)*(1.-smoothstep(2.,14.,abs(rise)));
  return max(0.,slope.x+slope.y-.095);
 }
 void main(){
  vec4 col=texture2D(result,v);
  float z=abs(col.a);
  if(z>0.&&shade){
   float unit=max(.1,z*pixel.y);
   float ao=horizon(z,vec2(3.,0.),unit*3.)+horizon(z,vec2(0.,3.),unit*3.)
           +horizon(z,vec2(5.,5.),unit*7.)+horizon(z,vec2(5.,-5.),unit*7.);
   col.rgb*=1.-min(.36,ao*.10)*(1.-.79*smoothstep(145.,555.,z));
  }
  if(glow)col.rgb+=.32*texture2D(highlights,v).rgb;
  gl_FragColor=vec4(col.rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`

// Use the original logarithmic Z buffer for both fleet and hull pixels.
// Compile the more expensive disc sampler only for a photograph.
const lens=display.replace('uniform bool shade,glow;',`
 uniform bool shade,glow;
 uniform sampler2D depth;
 uniform float focus,aperture,logFar;
 float rangeAt(vec2 uv){return exp2(texture2D(depth,uv).x*logFar)-1.;}
`).replace('if(glow)col.rgb',`
 float z0=max(.1,rangeAt(v));
 float blur=aperture*min(1.,abs(1.-focus/z0));
 vec2 dir=vec2(1.,0.);
 if(blur>.35){
  vec3 sum=col.rgb;
  float weight=1.;
  for(int i=0;i<32;i++){
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
   vec2 uv=v+pixel*blur*sqrt((float(i)+.5)/32.)*dir;
   float z1=rangeAt(uv);
   float k=smoothstep(.55,1.,z1/z0);
   vec3 tap=texture2D(result,uv).rgb;
   sum+=k*tap;weight+=k;
  }
  col.rgb=sum/weight;
 }
 if(glow)col.rgb`)

export function exteriorPass(renderer,space,camera,world,rotor,aa){
 const gl=renderer.getContext()
 const supported=!!gl.getExtension('EXT_color_buffer_float')
 const samples=supported?gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES):[]
 const frame=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1)})
 const history=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 let front=history(),back=history(),valid=false,lastAngle=0,lastShadow=false
 const lightA=history(),lightB=history()
 const uniforms={
  focus:{value:2000},aperture:{value:0},glow:{value:false},highlights:{value:null},stepUV:{value:new T.Vector2()},
  shade:{value:true},current:{value:frame.texture},previous:{value:null},result:{value:null},depth:{value:frame.depthTexture},
  pixel:{value:new T.Vector2()},toWorld:{value:new T.Matrix4()},oldStatic:{value:new T.Matrix4()},
  oldMoving:{value:new T.Matrix4()},logFar:{value:0},weight:{value:0}
 }
 const quad=new T.Mesh(new T.PlaneGeometry(2,2))
 const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const pass=fragmentShader=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false})
 const resolveMaterial=pass(resolve),displayMaterial=pass(display),portrait=pass(lens)
 const extract=pass(bright),diffuse=pass(blur)
 const delta=new T.Matrix4()
 if(supported)tagStation(world,rotor)
 function clear(){
  valid=false
  if(frame.width>1){frame.setSize(1,1);front.setSize(1,1);back.setSize(1,1);lightA.setSize(1,1);lightB.setSize(1,1)}
 }
 function draw(enabled,bloom,photo){
  if(!enabled||!supported){clear();renderer.render(space,camera);return}
  const {width:w,height:h}=renderer.domElement
  if(w!==frame.width||h!==frame.height){
   valid=false
   frame.samples=aa&&w*h<=4000000&&samples.length?Math.min(4,samples[0]):0
   frame.setSize(w,h);front.setSize(w,h);back.setSize(w,h)
   uniforms.pixel.value.set(1/w,1/h)
  }
  renderer.setRenderTarget(frame)
  renderer.render(space,camera)
  const angle=rotor.rotation.z,shadow=renderer.shadowMap.enabled
  uniforms.shade.value=shadow
  uniforms.logFar.value=Math.log2(camera.far+1)
  uniforms.weight.value=valid&&lastShadow===shadow ? .9 : 0
  const proj=camera.projectionMatrix.elements
  uniforms.toWorld.value.copy(camera.matrixWorld).scale(new T.Vector3(1/proj[0],1/proj[5],1))
  // The spin axis is world Z. The capture origin lies on this axis.
  delta.makeRotationZ(lastAngle-angle)
  uniforms.oldMoving.value.multiplyMatrices(uniforms.oldStatic.value,delta)
  uniforms.previous.value=back.texture
  renderer.setRenderTarget(front)
  quad.material=resolveMaterial
  renderer.render(quad,ortho)
  uniforms.oldStatic.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  uniforms.result.value=front.texture
  uniforms.glow.value=bloom
  if(bloom){
   const x=Math.ceil(w/4),y=Math.ceil(h/4)
   lightA.setSize(x,y);lightB.setSize(x,y)
   renderer.setRenderTarget(lightA);quad.material=extract;renderer.render(quad,ortho)
   uniforms.stepUV.value.set(1/x,0);uniforms.highlights.value=lightA.texture
   renderer.setRenderTarget(lightB);quad.material=diffuse;renderer.render(quad,ortho)
   uniforms.stepUV.value.set(0,1/y);uniforms.highlights.value=lightB.texture
   renderer.setRenderTarget(lightA);renderer.render(quad,ortho)
   uniforms.highlights.value=lightA.texture
  }
  renderer.setRenderTarget(null)
  quad.material=photo?.aperture?portrait:displayMaterial
  if(photo){uniforms.aperture.value=photo.aperture;uniforms.focus.value=photo.focus}
  renderer.render(quad,ortho)
  ;[front,back]=[back,front]
  lastAngle=angle;lastShadow=shadow;valid=true
 }
 return {draw,clear,supported,invalidate(){valid=false}}
}

// One texel in the sunlight map covers 3–4 metres. Very thin fittings
// should receive light and contact shadows without drawing a jumping
// one-texel stripe across the hull. Group the large casters first in each
// instance buffer, retaining all instances in the colour pass.
export function prepareShadows(world,metres){
 const m=new T.Matrix4(),tmp=new T.Matrix4(),scale=new T.Vector3(),extent=new T.Vector3()
 world.traverse(o=>{
  if(!o.isMesh)return
  o.receiveShadow=true
  if(o.material.isMeshBasicMaterial||o.material.transparent)return
  o.castShadow=true
  if(!o.isInstancedMesh)return
  o.geometry.computeBoundingBox()
  o.geometry.boundingBox.getSize(extent)
  let end=0
  const count=o.count
  for(let i=0;i<count;i++){
   o.getMatrixAt(i,m)
   scale.setFromMatrixScale(m).multiply(extent).multiplyScalar(metres)
   if(Math.min(scale.x,scale.y,scale.z)<3.8)continue
   if(i!==end){
    o.getMatrixAt(end,tmp);o.setMatrixAt(i,tmp);o.setMatrixAt(end,m)
   }
   end++
  }
  o.userData.casters=end
  if(!end)o.castShadow=false
  else if(end<count){
   let visible=count
   o.onBeforeShadow=()=>{visible=o.count;o.count=end}
   o.onAfterShadow=()=>{o.count=visible}
  }
 })
}
