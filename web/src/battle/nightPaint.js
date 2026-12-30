// S02E22 capital ships. Both use procedural mapping. Paint in the undeformed
// hull frame, before the funnel warp, so LOD switches and debris share it.
import {T} from '../render/model.js'
import {taper,depthGain} from './nightRoute.js'
import {liveries} from './nightLivery.js'

// One repeatable shipyard sheet. R = oxide/dye variation, G = height,
// B = roughness, A = exposed substrate. Average in linear space for mips.
function plating(){
 const n=1024,texels=new Uint8ClampedArray(n*n*4)
 let seed=73633
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 function area(x,y,w,h,dye,height,rough,wear=0){
  for(let j=y;j<y+h;j++){
   let a=(j*n+x)*4
   for(let i=0;i<w;i++){
    texels[a++]=dye;texels[a++]=height;texels[a++]=rough;texels[a++]=wear
   }
  }
 }
 function plate(x,y,w,h){
  const v=96+64*random(),z=118+24*random(),r=81+97*random()
  area(x,y,w,h,v,z,r)
  area(x,y,w,1,57,76,204)
  area(x,y,1,h,64,74,212)
  area(x+1,y+1,w-2,1,165,144,90,68)
  area(x+1,y+1,1,h-2,158,144,92,60)
  if(random()<.24){
   const a=x+4,b=y+4
   area(a,b,w-8,h-8,88,z-25,r+24)
   area(a+1,b+1,w-10,h-10,v-6,z-9,r+18)
   if(random()<.42){
    for(let i=6;i<w-6;i+=4){
     area(x+i,b+2,2,h-12,47,58,182)
     area(x+i+2,b+2,1,h-12,149,129,98,28)
    }
   }
  }
  if(random()<.46){
   const a=x+3+Math.floor((w-14)*random()),b=y+3+Math.floor((h-14)*random())
   area(a,b,10,7,58,88,172)
   area(a+1,b+1,8,5,109,111,109)
   area(a+2,b+1,6,1,192,145,77,61)
   if(random()<.34)area(a+3,b+3,4,2,202,142,104,177)
  }
  if(random()<.54)for(let i=4;i<w-2;i+=7){
   area(x+i,y+2,2,2,84,90,145)
   area(x+i,y+2,1,1,183,165,75,122)
  }
  if(random()<.5){
   const l=Math.floor(w*.5)
   area(x+3,y+h-4,l,1,78,101,149)
   area(x+3,y+h-3,l,1,154,134,106,35)
  }
 }
 function split(x,y,w,h){
  if(w>110||h>75||((w>=48||h>=40)&&random()<.42)){
   const vertical=h<40||(w>=48&&w/h>1+random())
   const span=vertical?w:h
   const k=Math.max(20,Math.min(span-20,Math.round(span*(.27+random()*.46))))
   if(vertical){split(x,y,k,h);split(x+k,y,w-k,h)}
   else{split(x,y,w,k);split(x,y+k,w,h-k)}
  }else plate(x,y,w,h)
 }
 split(0,0,n,n)
 for(let j=0;j<n;j++){
  let streak=0
  for(let i=0;i<n;i++){
   const k=4*(j*n+i)
   streak=streak*.91+random()*3.6-1.8
   const grit=random()-.5
   texels[k]+=streak+grit*18;texels[k+1]+=grit*4;texels[k+2]+=grit*19
   if(grit>.36&&texels[k+3])texels[k+3]+=random()*135
  }
 }
 // Coarser tide marks and fine pitting share the alpha channel. The wear
 // field also shapes the scorch marks, without a second set of projections.
 for(const period of [128,64,32,16,8,4]){
  const stride=n/period,noise=Float32Array.from({length:stride*stride},random)
  const at=(x,y)=>noise[(y%stride)*stride+(x%stride)]
  for(let y=0;y<n;y++){
   const j=Math.floor(y/period),f=y/period-j,v=f*f*(3-2*f)
   for(let i=0;i<stride;i++){
    const a=at(i,j)*(1-v)+at(i,j+1)*v
    const b=at(i+1,j)*(1-v)+at(i+1,j+1)*v
    for(let q=0;q<period;q++){
     const t=q/period,k=4*(y*n+i*period+q)
     const stain=a+(b-a)*t*t*(3-2*t)-.5
     texels[k]+=stain*11
     texels[k+2]-=stain*18
     texels[k+3]+=20+stain*39
    }
   }
  }
 }
 const map=new T.DataTexture(new Uint8Array(texels.buffer),n,n)
 map.generateMipmaps=true;map.anisotropy=8
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.needsUpdate=true
 return map
}

// Measured centres, half openings and recesses of the two engine pairs.
// The material lights the existing throat. The optical flare sits at the lip.
export const primusDrives=[
 {x:60.681,z:-186.218,width:5.03,height:2.55,depth:11.502},
 {x:83.300,z:-157.920,width:3.79,height:2.27,depth:6.044}
]

// Measured on Gquan_update_v2_X3 after scaling to 1400 m. Each row is
// the nozzle centre, depth of the lip and radius at the exit plane.
export const narnDrives=[[0,29.55,-538.33,24.59],[-38.43,-36.68,-538.42,25.08],[38.43,-36.68,-538.42,25.08]]

export function hullMaps(){
 return {...liveries(),plating:plating()}
}

const common=`
 varying vec3 hullPoint, hullNormal;
 varying float skyLight;
 uniform float burn,drive;
 uniform sampler2D skin, details;
 float hashN(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
 }
 float inside(float x,float r,float w){
  return 1.-smoothstep(r-w,r+w,abs(x));
 }
 float interval(float x,float lo,float hi,float w){
  return inside(x-(lo+hi)*.5,(hi-lo)*.5,w);
 }
 float rib(float x,float pitch,float width,float aa){
  return inside(mod(x+pitch*.5,pitch)-pitch*.5,width,aa);
 }
 vec4 triplanar(vec3 point,vec3 weights){
  return texture2D(details,point.zy)*weights.x
        +texture2D(details,point.zx)*weights.y
        +texture2D(details,point.xy)*weights.z;
 }
 // Small units fade into a lower luminance ribbon below pixel resolution.
 float windows(vec2 pos,vec2 size,float fill){
  vec2 st=pos/size;
  float seed=hashN(floor(st));
  vec2 edge=abs(fract(st)-.5);
  vec2 fw=min(fwidth(st)*.49,vec2(.5))+.001;
  vec2 pane=1.-smoothstep(vec2(.34,.236)-fw,vec2(.34,.236)+fw,edge);
  float row=smoothstep(fill-.01,fill+.01,seed)*pane.x*pane.y*(.74+.58*seed);
  return mix(row,.34*(1.-fill),smoothstep(.39,1.32,max(fw.x,fw.y)*2.));
 }
 // Screen-space surface gradient in metres. Height is already mip-filtered,
 // avoiding an extra set of fetches for the slope on each projection.
 vec3 emboss(vec3 N,vec3 pos,float height){
  vec3 dx=dFdx(pos),dy=dFdy(pos);
  vec3 a=cross(dy,N),b=cross(N,dx);
  float det=dot(dx,a);
  vec3 grad=dFdx(height)*a+dFdy(height)*b;
  return normalize(N-sign(det)*grad/max(abs(det),.0000001));
 }
`

const centauri=`
 // The same paint spans both levels of detail, including the inner faces
 // of the hangar. Shell IDs keep raised rails separate from the skin below.
 vec3 atlas=texture2D(skin,vec2((z+384.)/768.,x/256.)).rgb;
 float zone=floor(coating+.5);
 vec3 pearl=vec3(.409,.392,.412),wine=vec3(.22,.047,.089);
 vec3 iron=vec3(.103,.088,.104),brass=vec3(.61,.351,.111);
 vec3 body=atlas;
 if(zone==1.||zone==7.||zone==13.){
  // Long tail, wing rails and the two forward prongs.
  float ring=rib(z,18.8,.20,aa);
  body=wine*(1.-.27*ring);
  relief-=.063*ring;
  if(zone==7.){
   float trim=inside(y-6.3,.40,aa)*interval(z,129.,232.,1.);
   body=mix(body,vec3(.42,.125,.154),trim);
   body=mix(body,iron,interval(z,238.,242.,aa)*.68);
   float strip=inside(y,4.9,aa)*interval(z,151.,225.,aa)*inside(x-45.3,.67,.17);
   float pane=windows(vec2(z,pt.y),vec2(3.41,1.91),.23);
   float frame=rib(z-189.,18.,.71,aa);
   body=mix(body,vec3(.022,.014,.021)+brass*frame*.28,strip);
   light=strip*pane*(1.-frame)*vec3(1.32,.93,.52);
   relief-=.115*strip*(1.-frame);
  }
  if(zone==13.){
   float course=inside(x/(.11+max(0.,z+367.5)*.078),.42,.045);
   body=mix(body,vec3(.32,.068,.106),course);
  }
 }else if(zone==2.||zone==10.||zone==11.){
  body=zone==2.?pearl*.76:pearl;
  if(zone==11.){
   // Ruby sweep between the fin roots. Keep the shoulders and raised
   // battery mounts in pale alloy. Two rows of lights wrap the bow.
   float aft=1.-smoothstep(-30.,-28.,z-.005*x*x+1.03*x);
   body=mix(body,wine,aft*(1.-smoothstep(72.,92.,x)));
   float belt=interval(x,57.6,96.,.6)*interval(z,52.,194.,1.)*
              inside(y,3.48,aa)*smoothstep(.39,.86,max(n.x,n.z));
   float pane=windows(vec2(z-x,pt.y+3.),vec2(2.19,2.52),.56);
   body=mix(body,vec3(.093,.072,.093),belt*.81);
   light+=vec3(.83,.60,.46)*pane*belt;
   relief-=belt*(.074+.13*pane);
  }else if(zone==10.){
   float line=inside(x-39.8,.48,aa)*smoothstep(110.,138.,z);
   body*=1.-.29*line;
   relief-=.11*line;
  }
 }else if(zone==3.||zone==15.){
  body=zone==3.?iron:vec3(.199,.179,.193);
  if(y>20.&&x>31.){
   float rim=inside(y-(z>0.?24.7:36.1),.35,aa);
   body=mix(body,pearl*.78,smoothstep(.39,.88,n.y)*.58);
   body=mix(body,brass,rim*.4);
  }
 }else if(zone==4.){
  // These racetrack apertures have flat sides and round ends. Reject the
  // outer surfaces of each cowl, even on a broadside view.
  vec4 jet=x<73.?jetIn:jetOut;
  float depth=z-jet.y,back=x<73.?depths.x:depths.y;
  float d=length(vec2(max(0.,abs(x-jet.x)-jet.z+jet.w),y));
  float cavity=(1.-smoothstep(jet.w-.06,jet.w+.21,d))*
               (1.-smoothstep(back+.035,back+.14,depth));
  float vane=rib(depth,2.22,.21,aa);
  body=mix(vec3(.193,.177,.206),iron,vane*.55);
  body=mix(body,vec3(.099,.074,.09),cavity);
  relief-=.062*vane;
  light=drive*cavity*(vec3(.10,.50,1.86)*(.58+.48*vane)+
        vec3(1.8,3.2,4.8)*smoothstep(back-.45,back,depth));
 }else if(zone==5.){
  // Machined muzzle rings are modelled in the print, including the bores.
  float endZ=x>56.?-15.:88.753;
  body=iron*.62;
  if(z<100.){
   float ring=rib(endZ-z,2.3,.17,aa);
   body=mix(body,pearl*.71,max(ring*.59,inside(endZ-z,.21,.08)));
   relief+=.04*ring;
  }else body=mix(iron,pearl*.68,step(246.,z));
 }else if(zone==6.)body=brass;
 else if(zone==8.){
  float joint=rib(z+.28*y,8.9,.19,aa);
  body=mix(wine,vec3(.35,.106,.174),smoothstep(5.,65.,y))*(1.-.37*joint);
  relief-=.09*joint;
 }else if(zone==9.){
  // Only the outward face carries the fan. Clearance drops a step
  // at each side of the hangar beneath the curved leading edge.
  body=pt.y*hullNormal.y>0.?atlas:wine;
  // The actual bay is open from Z=143 to its rear pressure doors at 68.5.
  // Scale the sloping floor by the local half-height of the opening.
  float height=7.94-.00121*x*x-1.47*smoothstep(20.4,21.2,x);
  float insideBay=inside(x,34.4,.44)*interval(z,68.2,143.55,.22)*
                  inside(y,height+.36,.27);
  float guide=inside(x-25.,.52,aa);
  float joint=max(rib(z-70.,11.,.33,aa),rib(x,7.9,.25,aa));
  float door=inside(z-68.5,.14,.08);
  // Two framed courses of inset panels, divided at the central lock.
  vec2 inset=abs(vec2(abs(x-15.7)-5.63,y-3.31));
  float panel=max(max(inset.x-4.96,inset.y-2.27),inset.x+inset.y-5.85);
  float recess=1.-smoothstep(-aa,aa,panel);
  float trim=inside(panel,.28,aa);
  float lock=inside(x,4.25,aa);
  float route=guide*(1.-door)*rib(z,5.5,1.88,aa);
  vec3 doors=mix(iron*.67,wine,recess)+brass*trim*.61;
  doors=mix(doors,iron*(.28+.55*rib(y,3.4,.29,aa)),lock);
  body=mix(body,mix(vec3(.116,.028,.018)*(1.-.67*joint),doors,door),insideBay);
  float runway=(.16+.84*(1.-smoothstep(89.,149.,z)))*(1.-.66*joint);
  float flood=.067+.27*recess+.15*trim+.45*smoothstep(22.,34.,x);
  light+=insideBay*(vec3(.39,.062,.01)*mix(runway,flood,door)+route*vec3(.68,.18,.04));
  relief-=insideBay*.21*mix(joint,recess-trim,door);
 }else if(zone==12.){
  float flank=inside(length(vec2(x,z-36.)),24.,.6);
  float arch=rib(atan(x,z-36.)*11.,5.76,.17,aa);
  body=mix(wine,vec3(.257,.056,.109),flank)*(1.-.26*arch);
  relief-=.09*arch;
 }else if(zone==14.){
  float rail=interval(z,134.,226.,.45)*smoothstep(.44,.82,n.x);
  float pane=windows(vec2(z,pt.y),vec2(2.48,1.07),.16);
  float brace=rib(z-189.,19.4,.58,aa);
  body=mix(iron,vec3(.023,.014,.018)+brace*brass*.49,rail);
  light=vec3(1.51,1.04,.59)*pane*rail*(1.-brace);
  relief=rail*(.11*brace-.12*pane);
 }
 // Warm reflected light in the recess under the two forward rails.
 light+=vec3(.139,.018,.003)*interval(x,26.,44.,3.)*inside(y,7.8,1.4)*
        interval(z,96.,153.,8.);
`
const narnPaint=`
 vec3 body=texture2D(skin,vec2((z+768.)/1536.,x/768.)).rgb;
 float sweep=.77*x+z;
 vec3 bridgePaint=texture2D(skin,vec2((.93*x+568.)/1536.,(432.+sweep)/768.)).rgb;
 // Bare drive train, coolant conduits and forward armature. Distinguish
 // the flat rear planes from the engine pods in the same drawings.
 float aft=1.-smoothstep(-296.,-289.,z);
 float backbone=(1.-smoothstep(-245.,-237.,z))*inside(x,87.,1.);
 float machinery=max(backbone,interval(z,-254.,-68.,1.)*inside(x,111.,1.));
 machinery=max(machinery,interval(z,-93.,157.,2.)*inside(x,59.,1.6));
 machinery=max(machinery,interval(z,149.,338.,.9)*inside(x,85.,.9));
 machinery=max(machinery,smoothstep(326.,345.,z)*inside(x,65.,1.2));
 float valve=rib(z,21.5,1.7,aa);
 float pipe=rib(x,13.2,1.26,aa);
 float ridge=rib(z,7.,.59,aa);
 vec3 steel=mix(vec3(.05,.051,.059),vec3(.22,.22,.228),.26*pipe+.23*ridge+.52*n.y);
 steel*=1.-.36*valve;
 float hatch=inside(x,62.,1.)*interval(z,169.,272.,1.);
 float radial=rib(atan(x,z-215.)*26.,5.10,.47,.147);
 float cover=inside(length(vec2(x,z-215.)),57.,aa);
 steel=mix(steel,vec3(.29,.28,.274)*(.97-.67*radial),cover*hatch);
 float forwardRails=smoothstep(339.,354.,z);
 float clamps=rib(z-348.,28.1,4.2,aa);
 float casing=forwardRails*inside(x-45.,9.9,aa)*(1.-clamps)*smoothstep(518.,534.,z);
 float bracket=forwardRails*inside(x-45.,10.,aa)*(1.-clamps);
 steel=mix(steel,vec3(.162,.169,.176)*(1.-.51*ridge),bracket);
 steel=mix(steel,vec3(.325,.307,.289),clamps*forwardRails*.65);
 steel=mix(steel,vec3(.284,.036,.017)*(.96-.55*ridge),casing);
 steel*=1.-.43*inside(x,31.,1.)*forwardRails*(1.-clamps);
 float mounts=smoothstep(385.,389.,x)*interval(z,-92.,49.,1.);
 float wrap=rib(z+314.,39.7,4.9,aa)*interval(z,-447.,-307.,1.);
 float collar=inside(z+453.,9.,aa)+inside(z+516.,8.,aa);
 vec3 driveMetal=mix(vec3(.106,.1,.102),vec3(.255,.267,.282),pipe);
 driveMetal*=1.-.59*ridge;
 driveMetal=mix(driveMetal,vec3(.298,.026,.012),wrap);
 driveMetal=mix(driveMetal,vec3(.19,.164,.148)*(1.-.67*ridge),collar);
 driveMetal*=1.-.48*inside(z+450.,3.,aa);
 steel=mix(steel,driveMetal,aft);
 body=mix(body,steel,max(machinery,mounts));
 // Flying bridges rise above the hull, dropping nearly to deck height at
 // the tips. Use the bridge's own coordinate strip there, not the stern.
 float bridge=smoothstep(55.,63.,y)*smoothstep(-175.,-139.,z);
 bridge=max(bridge,smoothstep(226.,270.,x)*smoothstep(9.,21.,y)*smoothstep(-11.,33.,sweep));
 bridge=max(bridge,smoothstep(386.,393.,x)*interval(z,-247.,-86.,1.));
 float cap=inside(x,18.,aa)*interval(z,-72.,155.,.5)*smoothstep(54.,58.,y);
 bridgePaint=mix(bridgePaint,vec3(.25,.032,.017)*(1.-.37*pipe),cap);
 float ladder=interval(z,71.,142.,.55)*inside(x,12.,.6)*cap;
 bridgePaint=mix(bridgePaint,vec3(.78,.69,.54),ladder*(1.-rib(z,9.,1.91,aa))*.8);
 float outer=interval(x,387.,440.,1.7)*interval(z,-156.,-92.,1.);
 body=mix(body,bridgePaint,bridge);
 body=mix(body,vec3(.276,.035,.015)*(1.-.19*ridge),outer);
 body=mix(body,vec3(.099,.051,.036),outer*inside(x-414.,6.,.6)*rib(z+121.,15.,3.,aa));
 relief+=.11*wrap*machinery-.1*ridge*machinery;
 // Long set-back belt of viewport strips in the armoured hull seam.
 float rim=smoothstep(85.,138.,x)*(1.-bridge);
 float belt=inside(y,7.,aa)*rim*smoothstep(.17,.68,max(n.x,n.z));
 vec3 edge=mix(vec3(.204,.195,.191),vec3(.065,.061,.065),rib(z,11.,.55,aa));
 float lip=inside(y,2.34,aa);
 body=mix(body,mix(edge,vec3(.025,.024,.031),lip),belt);
 float pores=windows(vec2(z-.76*x,pt.y+2.),vec2(3.45,1.72),.54);
 light+=vec3(1.66,1.22,.86)*lip*belt*pores;
 light+=vec3(.68,.45,.22)*inside(y,1.8,aa)*smoothstep(395.,411.,x)*interval(z,-221.,-121.,.5)*pores;
 relief-=.28*lip*belt;

 // The three recessed throats are about 20 m behind their lips. Illuminate
 // the actual back walls first, then spill along the grooves on ignition.
 if(z< -515.&&x<68.){
  vec4 jet=pt.y>0.?jetUpper:jetLower;
  vec2 delta=vec2(x,pt.y)-jet.xy;
  float depth=z-jet.z;
  float radius=mix(jet.w,19.5,smoothstep(0.,20.,depth));
  float r=length(delta);
  float cavity=interval(depth,-.2,20.3,aa)*inside(r,radius+.55,1.+aa);
  float fins=.68+.32*cos(32.*atan(delta.y,delta.x+.0001));
  float hot=smoothstep(17.,19.25,depth)*(1.-.54*smoothstep(9.,20.,r));
  light+=cavity*(vec3(5.4,3.2,4.65)*drive*drive*hot+
                    vec3(1.8,.96,.71)*ignition*fins*(1.-.62*hot));
 }
`

export function alloy(narn,maps){
 const m=new T.MeshStandardMaterial({side:T.DoubleSide})
 const u={warp:{value:9999},burn:{value:0},drive:{value:narn?0:.65},skin:{value:narn?maps.gquan:maps.primus},details:{value:maps.plating}}
 if(narn){
  u.ignition={value:0}
  u.jetUpper={value:new T.Vector4(...narnDrives[0])}
  u.jetLower={value:new T.Vector4(...narnDrives[2])}
 }else{
  const [a,b]=primusDrives
  const jet=j=>({value:new T.Vector4(j.x,j.z,j.width,j.height)})
  Object.assign(u,{jetIn:jet(a),jetOut:jet(b),depths:{value:new T.Vector2(a.depth,b.depth)}})
 }
 m.customProgramCacheKey=()=>narn?'GQuanX3':'Primus532'
 m.userData.u=u
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u)
  s.vertexShader='attribute float sky; varying float skyLight; varying vec3 hullPoint,hullNormal; uniform float warp;\n'+s.vertexShader
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    skyLight=sky; hullPoint=position; hullNormal=normal;
    float span=warp+position.z*${narn?'-1.':'1.'};
    float f=smoothstep(0.,${narn?taper:1050}.0,span);
    transformed.xy*=f;
    transformed.z+=(f-1.)*${narn?`(-span-${depthGain}.0)`:'span'};
   `)
  if(!narn)s.vertexShader='attribute float finish; varying float coating;\n'+s.vertexShader.replace('skyLight=sky;', 'skyLight=sky; coating=finish;')
  s.fragmentShader=(narn?'uniform float ignition; uniform vec4 jetUpper,jetLower;\n':'varying float coating; uniform vec4 jetIn,jetOut; uniform vec2 depths;\n')+common+s.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 pt=hullPoint,n=abs(normalize(hullNormal));
    vec3 weight=n*n*n*n;
    weight/=max(.0001,dot(weight,vec3(1.)));
    float x=abs(pt.x),y=abs(pt.y),z=pt.z;
    float pixel=max(length(dFdx(pt)),length(dFdy(pt)));
    float aa=clamp(pixel*.49,.073,1.25);
    vec3 light=vec3(0.);
    float relief=0.;
    ${narn?narnPaint:centauri}
    // Independent fabrication and paint scales keep the underlying plating
    // continuous across colour boundaries. Mirror the artwork, not the wear.
    vec4 large=triplanar(pt*${narn?'vec3(.0033,.0039,.0026)':'vec3(.0053,.0063,.0042)'},weight);
    vec4 fine=triplanar(pt*vec3(.0193,.0221,.0147)+vec3(.17,.39,.42),weight);
    float tone=clamp(1.+1.74*(large.r-.49)+1.29*(fine.r-.49),.25,1.53);
    float weather=.6*large.a+.4*fine.a;
    float wear=clamp((weather-.54)*.37+smoothstep(.7,.91,fine.a)*.43+smoothstep(.68,.96,large.a)*.4,0.,1.);
    float painted=smoothstep(.027,.097,max(body.r,max(body.b,body.g))-min(body.b,min(body.g,body.r)));
    float gold=step(body.b*1.82,body.g)*step(body.g,body.r)*smoothstep(.12,.24,body.g);
    float grain=large.b*.61+fine.b*.39-.5;
    float indent=(large.g-.5)*.39+(fine.g-.5)*.085;
    relief+=indent-.052*painted+.066*gold;
    float d=distance(pt,vec3(115.,11.,-11.));
    float scar=burn*(1.-smoothstep(4.,67.,d+(weather-.49)*94.));
    float ember=scar*scar*(.029+.77*smoothstep(.49,.85,weather)+.74*(1.-smoothstep(.25,.39,fine.g)));
    float occlusion=mix(.28,1.13,skyLight);
    diffuseColor.rgb=mix(body,vec3(.46,.413,.377),wear)*tone*occlusion*(1.-.91*scar);
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(.47+.044*painted-.13*gold+grain*.55-wear*.29+.38*scar,.29,.92);
   `).replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    metalnessFactor=clamp(.47-.24*painted+.36*gold+.29*wear-.33*scar,.06,.78);
   `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    normal=emboss(normal,-vViewPosition,relief);
   `).replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    totalEmissiveRadiance+=light*(1.-scar)+vec3(1.38,.077,.004)*ember;
   `)
 }
 return m
}
