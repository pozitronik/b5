import {T,V,pi,tau,group,box,cyl,ring,ball,batch,lit,rnd,canvas,mesh} from '../render/model.js'

// Distant cylindrical landscape visible through a bank of Green Sector windows.
// Separate depth range keeps the far end and the nearby bulkhead in focus.
export function garden(){
 const view=new T.Scene(),lens=new T.PerspectiveCamera(60,1,.6,4500)
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
 const uniforms={vista:{value:target.texture},size:{value:new T.Vector2()}}
 const windowPane=new T.ShaderMaterial({uniforms,
 vertexShader:`#include <common>
 #include <logdepthbuf_pars_vertex>
 void main(){vec4 v=vec4(position,1.);
 #ifdef USE_INSTANCING
 v=instanceMatrix*v;
 #endif
 gl_Position=projectionMatrix*modelViewMatrix*v;
 #include <logdepthbuf_vertex>
 }`,
 fragmentShader:`uniform vec2 size;uniform sampler2D vista;
 #include <logdepthbuf_pars_fragment>
 void main(){gl_FragColor=texture2D(vista,gl_FragCoord.xy/size);
 #include <logdepthbuf_fragment>
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})
 let built=false
 function build(){
 view.background=new T.Color(0x8fa49e);view.fog=new T.FogExp2(0x859895,.00058)
 view.add(new T.HemisphereLight(0xfffbe0,0xb0d8ee,1.65))
 const sun=new T.DirectionalLight(0xffebc4,2.6);sun.position.set(400,170,500);view.add(sun)
 const core=group(view,0,0,0,pi/2),r=315
 const fields=canvas(2048,2048,c=>{
 for(let i=0;i<64;i++)for(let j=0;j<64;j++){
 const x=i*32,y=j*32
 c.fillStyle='hsl('+(65+rnd()*48)+' 34% '+(21+rnd()*28)+'%)';c.fillRect(x,y,32,32)
 for(let k=0;k<8;k++){c.fillStyle='#1c271d35';c.fillRect(x+k*4,y,1,32)}
 c.fillStyle='#c7bf98';if(j%4===0)c.fillRect(x,y,32,2)
 if(i%4===0)c.fillRect(x,y,2,32)
 }
 })
 const floor=new T.MeshStandardMaterial({map:fields,side:T.BackSide})
 mesh(core,new T.CylinderGeometry(r,r,3000,256,1,true),floor,0,0,-1300).rotation.x=pi/2
 const ivory=0xbcb9ac,grey=0x596574
 for(let d of [0,-450,-1050,-1650,-2250,-2780]){
 ring(core,grey,0,0,d,313,5,128)
 ring(core,ivory,0,0,d+7,311,2,128)
 }
 for(let j=0;j<48;j++){
 let strip=group(core);strip.rotation.z=tau*j/48
 if(j%4===0){
 box(strip,grey,0,-312,-1250,11,6,2800)
 box(strip,lit(0xffe9b5),0,-308,-1250,3,2,2800)
 }
 for(let k=0;k<36;k++){
 let x=(rnd()-.5)*32,z=75-rnd()*1900
 if(k%4===0){
 const h=3+rnd()*15
 box(strip,k%8?ivory:grey,x,-314+h/2,z,14,h,22)
 box(strip,grey,x,-314+h,z,16,1,24)
 for(let n=0;n<4;n++)box(strip,n===2?lit(0xfbe3ac):0x35444a,x,-314+h*(n+1)*.21,z+11.07,12,.38,.18)
 box(strip,ivory,x+2,-313+h,z+3,6,2,7)
 }else {
 const w=1.4+rnd()*2.4
 for(let t=0;t<5;t++){
 let xx=x+(rnd()-.5)*13,zz=z+(rnd()-.5)*14
 const h=w*(1.4+rnd()*1.6)
 cyl(strip,[0x1f421c,0x345729,0x455825,0x314c19][t%4],xx,-314+h*.45,zz,w,h*1.26,7,0,.13)
 }
 }
 }}
 for(let k=0;k<12;k++){
 const z=-k*6-391
 cyl(core,0x878989,0,0,z,11,5.9,12,pi/2)
 cyl(core,lit(0xfaf2d1),0,0,z,11.2,.4,12,pi/2)
 }
 for(let j=0;j<4;j++){
 let a=group(core);a.rotation.z=j*pi/2
 box(a,grey,0,5,-1250,6,4,2800);box(a,lit(0xffecc5),0,7.2,-1250,2,.43,2800)
 }
 cyl(core,grey,0,0,-2800,315,47,96,pi/2)
 for(let j=0;j<8;j++)ring(core,ivory,0,0,-2774,35+j*37,4)
 batch(core);built=true
 }
 function render(renderer,camera){
 const p=camera.position
 if(p.z< -190||p.z> -142||p.x<14.7||p.x>21.1)return
 if(!built)build()
 const {width,height}=renderer.domElement
 target.setSize(width,height);uniforms.size.value.set(width,height)
 lens.fov=camera.fov;lens.aspect=camera.aspect;lens.updateProjectionMatrix()
 lens.position.set(p.x-18,p.y-225,p.z+166)
 lens.quaternion.copy(camera.quaternion)
 renderer.setRenderTarget(target);renderer.render(view,lens);renderer.setRenderTarget(null)
 }
 return {windowPane,render}
}
