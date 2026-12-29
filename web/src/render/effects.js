import {T} from './model.js'
// Screen-space contact shading and soft light scatter for the interior camera.
export function effects(renderer){
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),type:T.HalfFloatType})
 const stage=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={base:{value:target.texture},depth:{value:target.depthTexture},pixel:{value:new T.Vector2()},lens:{value:1}}
 const shader=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;
 uniform sampler2D base,depth;
 uniform vec2 pixel;uniform float lens;
 float distanceAt(vec2 uv){float z=texture2D(depth,uv).r;return exp2(z*log2(151.))-1.;}
 void main(){
 float d=distanceAt(v);
 vec3 col=texture2D(base,v).rgb;
 vec3 haze=vec3(0.);
 float occ=0.;
 float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 vec2 a=vec2(cos(angle),sin(angle));
 for(int i=0;i<16;i++){
 float r=(float(i)+.5)/16.;
 vec2 dir=pixel*a;
 float radius=min(lens*.34/d,72.)*r;
 float dz=d-distanceAt(v+dir*radius);
 float across=radius*d/lens;
 occ+=smoothstep(across*.45+.004,across*2.+.012,dz)*(1.-smoothstep(.16,.64,dz));
 vec3 c=texture2D(base,v+dir*(r*r*29.+1.)).rgb;
 haze+=max(c-.62,0.);
 a=mat2(-.7374,-.6755,.6755,-.7374)*a;
 }
 col*=1.-.94*occ/16.;
 col+=haze*.024;
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})
 stage.add(new T.Mesh(new T.PlaneGeometry(2,2),shader))
 return (scene,camera,aa)=>{
 const {width:w,height:h}=renderer.domElement
 target.samples=aa?2:0
 target.setSize(w,h);uniforms.pixel.value.set(1/w,1/h)
 uniforms.lens.value=h*.5/Math.tan(camera.fov*Math.PI/360)
 renderer.setRenderTarget(target);renderer.render(scene,camera)
 renderer.setRenderTarget(null);renderer.render(stage,ortho)
 }
}
