import {T,V,pi,tau,mesh,group,box,beam,cyl,lit,mat,batch} from '../render/model.js'
import {pod} from '../station/assemblies.js'
import {captureZ} from '../station/profile.js'

// Station metres from the rotating dock. Both dates use the same orbital
// reconstruction, including the eclipse limb and the relay approach line.
export const gateCentre=V(-10500,1051,22565)
export const planetDirection=V(.934,-.064,-.35).normalize(),planetRadius=1180000
export const planetCentre=planetDirection.clone().multiplyScalar(4140000)
export const spaceFar=8800000
export const daylight=V(-.43,.27,-.87).normalize(),sunlight=daylight.clone()
export function orbitalLights(scene){
 const sun=new T.DirectionalLight(0xffede2,3.78),fill=new T.DirectionalLight(0x9daafb,.84)
 const hemi=new T.HemisphereLight(0xc3d1ff,0xaf96af,.28)
 sun.position.copy(daylight);fill.position.set(.32,.47,.79)
 scene.add(sun,fill,hemi)
 return {sun,fill,hemi}
}
function noiseTexture(){
 const data=new Uint8Array(256*256)
 let seed=2262
 for(let i=0;i<data.length;i++)data[i]=(seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>24
 const t=new T.DataTexture(data,256,256,T.RedFormat)
 t.magFilter=t.minFilter=T.LinearFilter;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true
 return t
}
const noise=noiseTexture()
export function skyMaterial(code,opts={}){
 return new T.ShaderMaterial({
  uniforms:{field:{value:noise},sun:{value:sunlight},weather:{value:0},airLevel:{value:2}},
  vertexShader:`#include <common>
   #include <logdepthbuf_pars_vertex>
   varying vec3 n,v;
   void main(){
    n=normal;
    v=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:`#include <logdepthbuf_pars_fragment>
   varying vec3 n,v;
   uniform vec3 sun;
   uniform float weather,airLevel;
   uniform sampler2D field;
   float noise(vec3 p){
    vec3 cell=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    vec2 off=vec2(37.,91.)/256.;
    vec2 uv=(cell.xy+u.xy+.5)/256.+cell.z*off;
    return mix(texture2D(field,uv).r,texture2D(field,uv+off).r,u.z);
   }
   float clouds(vec3 p){
    float a=.51,r=0.;
    for(int i=0;i<7;i++){
     r+=a*noise(p);
     p=p.zxy*2.046+vec3(6.,7.,1.);a*=.5;
    }
    return r;
   }
   void main(){
    vec3 N=normalize(n),eye=normalize(v);
    ${code}
    #include <logdepthbuf_fragment>
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,...opts})
}
export function backdrop(g,geo){
 // Draw the sky before any opaque geometry, without writing scene depth.
 // At orbital distances projecting a sky sphere can round Z past W and
 // clip entire triangles before logarithmic depth reaches the fragment shader.
 const sky=group(g),field={value:noise}
 sky.name='Inertial sky';sky.renderOrder=-20
 const mat=new T.ShaderMaterial({
  uniforms:{field},depthTest:false,depthWrite:false,
  vertexShader:`varying vec3 n;
  void main(){
   // Undo the lens and rotate the view ray back into the star field.
   // The off-axis term preserves alignment in tiled photo captures.
   vec2 lens=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
   vec2 ray=(position.xy+projectionMatrix[2].xy)/lens;
   n=vec3(ray,-1.)*mat3(viewMatrix);
   gl_Position=vec4(position.xy,0.,1.);
  }`,
  fragmentShader:`varying vec3 n; uniform sampler2D field;
  float gas(vec3 p){
   vec3 c=floor(p),s=fract(p);s=s*s*(3.-2.*s);
   vec2 stride=vec2(37.,91.)/256.;
   vec2 uv=(c.xy+s.xy+.5)/256.+stride*c.z;
   return mix(texture2D(field,uv).r,texture2D(field,uv+stride).r,s.z);
  }
  float cloud(vec3 p){
   float f=0.,a=.52;
   for(int i=0;i<5;i++){f+=a*gas(p);p=p.zxy*2.04+vec3(7.7,1.8,4.1);a*=.51;}
   return f;
  }
  void main(){
   vec3 u=normalize(n);
   float d=u.y+.105*u.x-.081*u.z+.052*sin(5.*u.z);
   float core=d+.29*(cloud(u*3.7)-.48);
   vec3 p=u*4.4+vec3(0.,core*10.,0.);
   float wisps=cloud(p+cloud(p.yzx*.73)*1.65);
   float band=core+.17*(wisps-.5);
   float w=cloud(p*1.56+wisps);
   float fog=(.39*exp(-21.*band*band)+.61*exp(-119.*band*band))*smoothstep(.25,.74,wisps);
   vec3 hue=mix(vec3(.009,.032,.26),vec3(.056,.009,.28),smoothstep(.38,.71,cloud(u*3.)));
   vec3 color=vec3(.001,.0024,.0022)+hue*fog*(.13+1.4*w*w);
   color+=vec3(.009,.158,.33)*fog*smoothstep(.49,.78,w)*exp(-145.*band*band);
   color+=vec3(.026,.003,.015)*exp(-155.*(d-.35)*(d-.35))*w*w;
   // A second fixed filament below the orbital plane stays behind
   // the escort as the view swings off the lower edge of the Narn hull.
   float fan=smoothstep(.67,.981,dot(u,normalize(vec3(.26,-.64,.71))));
   float arc=dot(u,normalize(vec3(.93,.36,-.06)))+.41*(wisps-.45);
   color+=vec3(.034,.059,.47)*fan*exp(-23.*arc*arc)*(.09+1.75*w*w)*smoothstep(.18,.7,wisps);
   color+=vec3(.012,.192,.41)*fan*exp(-58.*arc*arc)*smoothstep(.46,.74,w);
   // Narrow cobalt filaments behind the bow-on run and the wreck.
   float plume=dot(u,normalize(vec3(.48,.80,.36)))+.46*(wisps-.49);
   float dustLane=dot(u,normalize(vec3(.29,.77,.54)))+.48*(w-.48);
   color+=vec3(.029,.046,.4)*exp(-31.*plume*plume)*smoothstep(.26,.76,w)*smoothstep(.28,.91,u.z);
   color+=vec3(.032,.067,.45)*exp(-27.*dustLane*dustLane)*smoothstep(.26,.74,wisps)*smoothstep(.61,.98,u.x);
   float blue=dot(u,normalize(vec3(.17,.98,-.51)))+.22*(w-.53);
   color+=vec3(.028,.065,.54)*exp(-89.*blue*blue)*smoothstep(.26,.77,wisps)*smoothstep(.37,.881,-u.x);
   // Continue the blue ribbon over the underside of the orbital plane.
   float ribbon=dot(u,normalize(vec3(.72,-.55,.41)))-.53+.32*(wisps-.5);
   float end=smoothstep(.55,.973,dot(u,normalize(vec3(.24,-.94,-.22))));
   color+=vec3(.023,.057,.57)*end*exp(-85.*ribbon*ribbon)*smoothstep(.17,.79,w);
   color+=vec3(.056,.01,.41)*end*exp(-31.*ribbon*ribbon)*wisps;
   // The patch behind the arriving Primus is almost clear of gas.
   float dust=smoothstep(.93,.996,dot(u,normalize(vec3(-.80,.044,.60))));
   gl_FragColor=vec4(mix(color,vec3(.001,.002,.0015),dust),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 })
 const screen=new T.BufferGeometry()
 screen.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3))
 const veil=mesh(sky,screen,mat)
 veil.name='Nebula';veil.renderOrder=-20;veil.frustumCulled=false
 // Keep the points at their native radius and in the same early draw queue.
 // Additive blending softens their edges. Planets and ships paint over both layers.
 const c=geo.getAttribute('color')
 for(const [min,max,size] of [[0,.42,1.21],[.42,1.23,1.82],[1.23,2,2.67]]){
  const list=[]
  for(let i=0;i<c.count;i++)if(c.getY(i)>=min&&c.getY(i)<max)list.push(i)
  const stars=new T.BufferGeometry()
  stars.setAttribute('position',geo.attributes.position);stars.setAttribute('color',c);stars.setIndex(list)
  const material=new T.PointsMaterial({size,sizeAttenuation:false,vertexColors:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false})
  material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   diffuseColor.a*=1.-smoothstep(.15,.55,length(gl_PointCoord-.5));
   #include <opaque_fragment>`)}
  material.size*=1.52;material.opacity=.92
  const points=new T.Points(stars,material)
  points.renderOrder=-9;sky.add(points)
 }
 // Work entirely in planet normals. Fractured rose uplands, chalky
 // evaporite beds and the ragged polar frost stay fixed across cuts.
 const planet=mesh(g,new T.SphereGeometry(planetRadius,256,160),skyMaterial(`
   float mu=clamp(dot(eye,N),0.,1.),l=dot(N,sun);
   vec3 p=vec3(N.z,-N.y,N.x)*3.3;
   float uplift=clouds(p+vec3(1.6,.8,3.5));
   float basin=clouds(p.yzx*1.54+vec3(1.7,4.2,8.4));
   vec3 fold=p+vec3(.92*basin,1.15*uplift,.74*basin);
   float crags=clouds(fold*4.6);
   vec3 strata=fold*vec3(6.7,11.4,7.3)+vec3(crags*2.3,basin,crags);
   float erosion=clouds(strata);
   float grit=clouds(strata*4.15+erosion*1.45);
   float altitude=.28*uplift+.26*basin+.21*crags+.16*erosion+.09*grit;
   vec3 rock=mix(vec3(.135,.084,.108),vec3(.43,.269,.274),smoothstep(.325,.505,altitude));
   rock=mix(rock,vec3(.668,.482,.31),smoothstep(.49,.581,altitude));
   float chalk=smoothstep(.412,.602,.42*crags+.3*erosion+.18*grit+.1*basin);
   rock=mix(rock,vec3(.79,.675,.542),chalk*.52);
   float lat=abs(dot(N,normalize(vec3(.075,.981,.18))));
   float ice=smoothstep(.61,.737,lat+.22*(erosion-.48)+.29*(crags-.47)+.18*(grit-.52));
   vec3 land=mix(rock,vec3(.96,.938,1.0),ice);
   float ridge=abs(erosion-.52)+.075*grit;
   float cut=clamp((dFdx(ridge)-.7*dFdy(ridge))/(.011+4.*fwidth(ridge)),-.37,.37);
   land*=.71+.35*grit+.2*erosion+cut*1.4;
   // A light wind layer is optional in flight. It cannot slide the land or ice.
   if(airLevel>1.){
    vec3 wind=p*vec3(7.,27.,7.)+vec3(-weather*.009,basin*6.,weather*.003);
    float vapour=smoothstep(.54,.78,clouds(wind));
    land=mix(land,vec3(.84,.798,.78),.17*vapour);
   }
   float air=min(1.,airLevel)*pow(1.-mu,3.);
   vec3 day=land*(.129+1.11*max(0.,l))+.019*chalk+ice*vec3(.181,.203,.248);
   float horizon=smoothstep(-.17,.112,l+.18*(erosion-.5)+.14*(grit-.5));
   vec3 night=land*vec3(.006,.008,.013)+air*vec3(.003,.004,.009);
   gl_FragColor=vec4(mix(night,day,horizon)+air*smoothstep(-.075,.31,l)*vec3(.119,.11,.128)+vec3(.0009,.0012,.001),1.);
 `),...planetCentre.toArray())
 planet.name='Epsilon III'
 const halo=mesh(g,new T.SphereGeometry(planetRadius*32/31,192,128),skyMaterial(`
   float limb=pow(clamp(-dot(N,eye)/.248,0.,1.),7.);
   gl_FragColor=vec4(vec3(.27,.48,.91)*smoothstep(-.27,.21,dot(N,sun)),limb*.62);
  `,{side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 halo.name="Limb";halo.position.copy(planetCentre)
}

// The vanes lie across each spar. Both blades of a pair rake toward the
// passage, with no fore/aft offset. Use the same outline for the scope and hits.
const railRadius=770,halfRail=1242
export const vaneAngle=29*pi/180,gatePitch=340
const along=Math.cos(vaneAngle),inward=Math.sin(vaneAngle)
export const gateBlade=[[0,17],[58,19],[88,37],[221,32],[298,12],[298,-12],[221,-32],[88,-37],[58,-19],[0,-17]]
export function gateRange(p){
 const x=Math.abs(p.x-gateCentre.x),y=Math.abs(p.y-gateCentre.y),z=Math.abs(p.z-gateCentre.z)
 return Math.min(Math.hypot(x,y,z),Math.hypot(Math.max(x,y)-railRadius,Math.min(x,y),Math.max(0,z-halfRail)))
}
function jumpgate(parent){
 const g=group(parent,...gateCentre.toArray())
 const alloy=mat(0xc2c8d2,{roughness:.46,metalness:.57})
 const steel=mat(0x758499,{roughness:.45,metalness:.58})
 const iron=0x364255,black=0x121928,brass=0x977148
 const glass=lit(0xc4b48e)
 const pilot=lit(0xffcf84)
 function foil(points,depth,bevel){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1})
 }
 const vane=foil(gateBlade,9,1.8)
 const face=foil([[78,13],[97,26],[214,21],[281,7],[281,-7],[214,-21],[97,-26],[78,-13]],1.7,.65)
 for(let q=0;q<4;q++){
  const a=group(g);a.rotation.z=q*pi/2
  cyl(a,black,0,770,0,14,2440,10,pi/2)
  for(const side of [-1,1]){
   box(a,alloy,side*40,810,0,10,12,2394)
   box(a,steel,side*39,730,0,10,13,2394)
   cyl(a,brass,side*25,753,0,5,2390,8,pi/2)
  }
  for(let j=-3;j<=3;j++){
   const z=j*gatePitch
   cyl(a,iron,0,770,z,59,69,8,pi/2)
   cyl(a,steel,0,770,z,63,23,8,pi/2)
   box(a,black,0,722,z,76,32,67)
   box(a,brass,0,705,z,38,5,33)
   box(a,pilot,0,701,z,20,3,13)
   for(const s of [-1,1]){
    cyl(a,alloy,0,770,z+32*s,62,6,8,pi/2)
    const joint=group(a,s*46,761,z)
    joint.rotation.z=s>0?-vaneAngle:pi+vaneAngle
    const wing=group(joint)
    wing.rotation.x=pi/2
    mesh(wing,vane,alloy,0,0,-4.5)
    box(wing,iron,22,0,0,54,48,29)
    cyl(wing,steel,45,0,0,17,42,12,pi/2)
    for(const k of [-1,1]){
     mesh(wing,face,steel,0,0,k*7.6-.85)
     box(wing,brass,45,0,k*22,10,19,3)
     box(wing,iron,178,0,k*9.4,191,5,1.4)
     for(const at of [108,151,202,244])box(wing,alloy,at,0,k*9,2.2,at>221?22:39,1.9)
    }
    for(let n=-2;n<=2;n++)box(a,black,s*28,829,z+n*8,22,10,4)
   }
  }
  for(let j=-4;j<=3;j++){
   const z=(j+.5)*gatePitch
   // The pale running lights stay on between jumps. The pulse raises
   // both windows either side of the active vane pair.
   box(a,iron,0,735,z,54,23,176)
   box(a,brass,0,722,z,45,7,158)
   box(a,glass,0,717,z,34,5,142)
   for(const s of [-1,1]){
    for(const k of [-1,1]){
     beam(a,steel,[s*39,806,z+118*k],[s*39,734,z+83*k],10)
     box(a,alloy,s*39,768,z+k*106,14,12,20)
     cyl(a,brass,s*19,770,z+86*k,5,79,8,pi/2)
    }
    box(a,glass,s*32,737,z,9,14,132)
    box(a,black,s*23,807,z,18,17,92)
    for(let n=-2;n<=2;n++)box(a,steel,s*23,818,z+n*15,19,6,6)
   }
  }
  for(const s of [-1,1]){
   cyl(a,steel,0,770,s*1199,66,79,8,s*pi/2,.67)
   cyl(a,alloy,0,770,s*1191,69,10,8,pi/2)
   cyl(a,black,0,770,s*1239,32,7,12,pi/2)
   cyl(a,alloy,0,770,s*1243,24,5,12,pi/2)
   cyl(a,pilot,0,770,s*1247,8,4,12,pi/2)
   box(a,lit(0xff421e),0,820,s*1198,9,12,11)
  }
 }
 batch(g);g.name='Epsilon relay'
 return g
}
export function gateContact(p,centre=gateCentre){
 const x=Math.abs(p.x-centre.x),y=Math.abs(p.y-centre.y),z=Math.abs(p.z-centre.z)
 const a=Math.max(x,y),b=Math.min(x,y)
 if(z<1256&&Math.abs(a-railRadius)<78&&b<79)return true
 const bank=Math.round(z/gatePitch)
 if(bank>3)return false
 const u=(b-46)*along-(a-761)*inward,h=(b-46)*inward+(a-761)*along
 if(u< -7||u>306||Math.abs(h)>(u<65?29:17))return false
 const span=u<58?23:u<88?19+(u-58)*.6:u<221?37-(u-88)*5/133:32-(u-221)*20/77
 return Math.abs(z-bank*gatePitch)<span+9
}

export function traffic(space,world,stars,scale){
 jumpgate(space)
 const drone=pod(space)
 drone.name='Inspection drone';drone.userData.velocity=V()
 batch(drone)
 const lights=new Map()
 for(const root of [world,drone])root.traverse(o=>{
  if(o.material?.userData.flash!==undefined)lights.set(o.material,o.material.color.clone())
 })
 const nebula=stars.getObjectByName('Nebula')
 const lamp=(c,power,range,x,y,z)=>{
  const l=new T.PointLight(c,power,range,2)
  l.position.set(x*scale,y*scale,(z-captureZ)*scale);space.add(l)
 }
 lamp(0xff151e,7500,102,0,0,923.28)
 lamp(0xff4034,200,63,0,1.78,932.9)

 return function move(time,showNebula,active){
  nebula.visible=showNebula
  for(const [m,colour] of lights){
   const phase=m.userData.flash
   let k=phase<1?time*.53+phase:time*.74-phase/6
   const strength=.12+.88*Math.pow(.5+.5*Math.cos(k*tau),phase<1?14:5)
   m.color.copy(colour).multiplyScalar(strength)
  }
  drone.visible=active
  drone.position.set(601+7*Math.sin(time*.108),95+15*Math.cos(time*.11),-3153+61*Math.sin(time*.068))
  drone.userData.velocity.set(.756*Math.cos(time*.108),-1.65*Math.sin(time*.11),4.148*Math.cos(time*.068))
  drone.lookAt(532,91,-3153)
 }
}
