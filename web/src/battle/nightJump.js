// Independent Centauri jump point. Both the funnel and the hull deformation
// use this origin and axis. The relay used for G’Tok remains separate.
import {T,V,group,mesh} from '../render/model.js'
export const throat=V(-33700,1680,18170)
export const travel=V(.80,-.044,-.60).normalize()
export const starboard=V(-travel.z,0,travel.x).normalize()
export const inbound=metres=>throat.clone().addScaledVector(travel,metres)
const smooth=T.MathUtils.smoothstep
export function breach(scene,stars,settings){
 const root=group(scene,...throat.toArray())
 root.name='Centauri jump point'
 root.lookAt(inbound(500))
 const time={value:0},opening={value:0},brightness={value:1}
 const field=stars.getObjectByName('Epsilon III').material.uniforms.field
 const shared={uniforms:{time,field,opening,brightness},transparent:true,depthWrite:false,side:T.DoubleSide}
 const medium=`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec2 coord;
  uniform sampler2D field;
  uniform float time,brightness,opening;
  float noise2(vec2 p){
   vec2 f=fract(p);
   return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.).r;
  }
  float wisps(vec2 p){
   return noise2(p)*.47+noise2(p*2.07+2.)*.26+noise2(p*4.16+4.)*.16+noise2(p*8.28+12.)*.08+noise2(p*16.55)*.03;
  }
 `
 const vertex=`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec2 coord;
  uniform float opening;
  uniform float time;
 `
 const color=`
   #include <logdepthbuf_fragment>
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 `
 // Overlapping fans of light close on the ignition point. No solid spokes.
 const flare=mesh(root,new T.PlaneGeometry(1,1),new T.ShaderMaterial({...shared,
  blending:T.AdditiveBlending,
  vertexShader:vertex+`
   void main(){
    coord=position.xy*2.;
    vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
    c.xy+=position.xy*vec2(1490.,2090.);
    gl_Position=projectionMatrix*c;
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:medium+`
   void main(){
    float age=time-15.65;
    float e=smoothstep(0.,.75,age)*(1.-smoothstep(1.77,2.99,age));
    vec2 q=coord/max(.009,e);
    q.x*=.72;
    float r=length(q);
    float a=atan(q.y,q.x)+.46*sin(age*1.33)-.64;
    vec2 d=vec2(cos(a),sin(a));
    float beam=pow(max(0.,-d.y),17.);
    float reach=.59+.38*beam;
    float f=wisps(5.9*d+vec2(time*.45,r*.61));
    float spokes=pow(.5+.5*cos(a*19.+f*6.),11.);
    float rays=(pow(f,3.6)+beam*(.18+spokes*.74)+spokes*.097)*(1.-smoothstep(.0,reach,r));
    vec3 c=vec3(.32,.185,.86)*rays+vec3(.95,.25,.91)*exp(-r*33.);
    gl_FragColor=vec4(c*brightness,clamp(e*1.8,0.,1.));
    `+color+'}'
 }))
 flare.frustumCulled=false
 const funnel=mesh(root,new T.RingGeometry(.00001,1.24,192,68),new T.ShaderMaterial({...shared,
  vertexShader:vertex+`
   void main(){
    coord=position.xy;
    float r=length(coord);
    float depth=1.-pow(max(0.,1.-r),1.64);
    float ripple=1.+.019*sin(coord.x*11.+time*3.)*sin(coord.y*12.+time*2.);
    vec3 p=vec3(coord*vec2(601.,411.)*ripple,524.*depth+coord.y*141.);
    p.x+=93.*depth;p.y+=59.*depth;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p*opening,1.);
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:medium+`
   void main(){
    float r=length(coord);
    float a=atan(coord.y,coord.x);
    // Advect several bands down a tapered spiral. Keep angular noise
    // independent of time at the seam, and avoid stretching the core.
    float s=a-.58*r-.41*sqrt(r)+time*.22;
    vec2 d=vec2(cos(s),sin(s));
    float river=wisps(coord*3.2+.58*d+time*.29);
    float v=s+.14*(river-.5)+.026*sin(r*16.+a*3.-time*1.7);
    vec2 k=vec2(cos(v),sin(v));
    float w=wisps(k*(12.6+5.7*r)+vec2(3.32,-1.73)*time);
    float thread=wisps(k*(28.1+11.6*r)+vec2(-3.19,2.73)*time);
    float b=r+.12*(river-.49)+.15*(w-.5);
    float openingEdge=smoothstep(.039,.664,b);
    float rim=(1.-smoothstep(.62,1.18,b))*smoothstep(.0,.31,opening);
    float tendrils=smoothstep(.09,.96,w*.62+thread*.38);
    vec3 azure=mix(vec3(.002,.013,.071),vec3(.063,.231,.67),tendrils);
    vec3 c=vec3(.0003,.001,.003)+azure*openingEdge*(.57+.71*river);
    gl_FragColor=vec4(c*brightness,rim);
    `+color+'}'
 }))
 funnel.frustumCulled=false
 return (t,fx)=>{
  root.visible=t>=15.65&&t<24.82
  if(!root.visible)return
  time.value=t;flare.visible=t<18.64;funnel.visible=t>=18.63
  const reduced=settings.value==='reduced'||settings.value==='auto'&&matchMedia('(prefers-reduced-motion: reduce)').matches
  brightness.value=reduced?.65:1
  opening.value=(.028+.972*smooth(t,18.74,20.16))*(1-smooth(t,23.19,24.82))
  const fire=(at,decay)=>Math.exp(-(((t-at)/decay)**2))
  const pulse=fire(20.653,.146)+fire(16.6,.29)*.035+fire(21.05,.082)*.23
  if(pulse>.001){
   const gain=pulse*(reduced?.28:1)
   fx.glow(throat,590,0xfe414f,gain*2.2);fx.glow(throat,206,0xffedde,gain*4)
   fx.light(throat,0x92adff,780,gain*.62)
  }
 }
}
