import {T} from '../render/model.js'

// Tileable low-frequency pigment and fine grain. Sample in local space,
// allowing the same texture to cross the many separate STL shells.
let pigment
function marbling(){
 if(pigment)return pigment
 let seed=7827
 const size=512,data=new Uint8Array(size*size*4)
 const grids=[8,16,32,64,128,256].map(n=>{
  const p=Float32Array.from({length:n*n},()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296))
  return (x,y)=>{
   // Warping can push either sample past the last row or column.
   const u=(x%size)*n/size,v=(y%size)*n/size,i=Math.floor(u),j=Math.floor(v)
   const a=(i+1)%n,b=(j+1)%n
   const k=(u-i)**2*(3-2*(u-i)),l=(v-j)**2*(3-2*(v-j))
   return (p[j*n+i]*(1-k)+p[j*n+a]*k)*(1-l)+(p[b*n+i]*(1-k)+p[b*n+a]*k)*l
  }
 })
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=4*(size*y+x)
  const u=x+32*grids[1](x,y),v=y+32*grids[1](y,x)
  data[i]=255*(.41*grids[0](u,v)+.27*grids[1](u,v)+.17*grids[2](u,v)+.1*grids[3](u,v)+.05*grids[5](x,y))
  data[i+1]=255*(.47*grids[2](y,x)+.35*grids[3](v,u)+.18*grids[4](x,y))
  data[i+2]=255*grids[5](x,y)
  data[i+3]=255
 }
 pigment=new T.DataTexture(data,size,size)
 pigment.wrapS=pigment.wrapT=T.RepeatWrapping
 pigment.generateMipmaps=true
 pigment.anisotropy=4
 pigment.minFilter=T.LinearMipmapLinearFilter
 pigment.magFilter=T.LinearFilter
 pigment.needsUpdate=true
 return pigment
}
const varying=`
 varying vec3 stationLocal;
 varying vec3 shellNormal;
 varying float cover;
`
export function organicSkin(cruiser){
 const paint=new T.MeshStandardMaterial({metalness:cruiser?.29:.18,roughness:cruiser?.43:.38,side:T.DoubleSide})
 paint.customProgramCacheKey=()=>cruiser?'sharlin':'whiteStar'
 paint.onBeforeCompile=shader=>{
  shader.uniforms.mottle={value:marbling()}
  shader.vertexShader=varying+'attribute float sky;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    stationLocal=position;
    shellNormal=normal;
    cover=sky;
  `)
  shader.fragmentShader=varying+`
   uniform sampler2D mottle;
   float stripe(float t,float w){
    float a=max(fwidth(t),.001);
    return (1.-smoothstep(w-a,w+a,abs(t)))*min(1.,w/a);
   }
   vec3 marble(vec3 coord){
    vec3 n=abs(normalize(shellNormal));
    vec3 u=pow(n,vec3(4.));
    u/=max(.001,u.x+u.y+u.z);
    return u.x*texture2D(mottle,coord.zy).rgb+
           u.y*texture2D(mottle,coord.zx).rgb+
           u.z*texture2D(mottle,coord.xy).rgb;
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 s=stationLocal;
   float x=abs(s.x),y=s.y,z=s.z;
   vec3 stain=marble(s/${cruiser?'322.':'31.'});
   float ao=.32+.68*smoothstep(.04,.94,cover);
   vec3 glow=vec3(0.);
   float streak=stain.r-.5,grain=stain.b-.5;
   ${cruiser?`
    // Sharlin. Purple cross-bands on the blades and tail fade into
    // the blue longitudinal ridges. The recesses carry no cabin lights.
    float flank=smoothstep(200.,368.,abs(y+40.));
    float arch=sin(.026*y+.64*sin(z*.021)+4.*streak);
    float frill=.5+.5*cos(.057*z+arch*.86+.007*y+stain.g*.61);
    float barb=.5+.5*cos(.087*y-.022*z+.88*arch+.33*sin(.054*z));
    float tail=smoothstep(182.,355.,z);
    float bands=pow(mix(frill,barb,flank),2.15);
    float wash=clamp(.66+.2*flank+.88*streak+.13*abs(shellNormal.y),0.,1.);
    vec3 dye=mix(vec3(.019,.087,.23),vec3(.05,.415,.74),wash);
    dye=mix(dye,vec3(.067,.055,.29),bands*(.42+.43*max(flank,tail)));
    float ribbed=(1.-smoothstep(155.,223.,abs(y+65.)))*(1.-smoothstep(291.,357.,abs(z+165.)));
    float inset=ribbed*(1.-smoothstep(.27,.76,cover));
    dye=mix(dye,vec3(.018,.021,.084),inset);

    // Metal tips, suspended underwing guns and rear-facing barrels.
    float guns=max(smoothstep(517.,524.,-z),stripe(y+595.,47.)*smoothstep(192.,214.,-z));
    guns=max(guns,stripe(y-138.,50.)*smoothstep(94.,110.,x)*smoothstep(213.,224.,z));
    guns=max(guns,stripe(y-180.,79.)*smoothstep(307.,319.,-z));
    float pod=mix(463.,284.,smoothstep(120.,160.,x));
    guns=max(guns,stripe(y+306.,32.)*smoothstep(pod,pod+6.,-z));
    dye=mix(dye,vec3(.104,.116,.317)*(1.+.7*streak+.27*shellNormal.y),guns);

    // Inlaid louvres on the dorsal blade and both lower blades. Measure
    // from each fin's swept trailing edge in the print's local metres.
    bool upper=y>0.;
    float h=upper?(y-200.)/318.:(-y-370.)/291.;
    float span=upper?z-(.43*y-51.):z+(.34*y+113.);
    float width=mix(29.,21.,clamp(h,0.,1.));
    float face=smoothstep(.35,.72,abs(shellNormal.x))*(upper?1.:smoothstep(85.,106.,x));
    float panel=stripe(h-.5,.5)*stripe(span,width)*face;
    float surround=stripe(h-.5,.513)*stripe(span,width+4.)*face;
    float row=h*12.;
    float fade=1.-smoothstep(.22,.92,fwidth(row));
    float phase=fract(row);
    float bevel=smoothstep(.06,.82,phase)*(1.-smoothstep(.86,1.,phase));
    vec3 steel=mix(vec3(.055,.077,.093),vec3(.32,.39,.45),mix(.48,bevel,fade));
    steel*=.56+.44*smoothstep(0.,3.,width-abs(span));
    dye=mix(dye,vec3(.07,.29,.46),surround);
    dye=mix(dye,steel,panel);
    float metal=max(max(panel*.64,guns*.5),inset*.45);
   `:`
    // White Star skin. Swept pale veins surround violet islands, with
    // graphite recesses at the nacelles and a gold ventral emitter.
    float flow=sin(.22*z+.116*x+.32*y+1.4*sin(.275*x+.081*z));
    float mottling=streak+.042*flow+.21*(stain.g-.5);
    float patches=smoothstep(-.109,.041,mottling);
    vec3 dye=mix(vec3(.61,.62,.67),vec3(.145,.071,.268),patches);
    dye=mix(dye,vec3(.079,.055,.17),smoothstep(.08,.22,mottling));
    float vein=.61*stripe(mottling+.03,.013);
    dye=mix(dye,vec3(.65,.56,.81),vein);
    float rib=stripe(x-11.9-.11*z+.00105*z*z,1.2);
    dye=mix(dye,vec3(.62,.6,.7),rib*.65);
    float seam=stripe(x-10.1-.038*z-1.8*sin(.07*z),.17);
    dye*=1.-.61*seam;
    float core=stripe(x,4.)*stripe(y+13.,2.5)*stripe(z+13.,10.);
    glow+=vec3(1.9,1.07,.13)*core;
    float port=stripe(y-3.+.03*z,.29)*stripe(fract(z*.9)-.5,.25);
    glow+=vec3(.35,1.,1.35)*port*smoothstep(6.,12.,x)*step(z,-48.);
    // The flat triangular exhausts are recessed at Z 16.49. The long
    // spines above and below each nacelle extend another 33 metres aft.
    float drive=stripe(z-16.49,.12)*stripe(x-54.59,2.34)*stripe(y+8.98,2.85);
    glow+=vec3(.1,1.32,2.9)*drive*smoothstep(.67,.94,shellNormal.z);
    dye*=1.-.35*smoothstep(52.,57.,x);
   `}
   diffuseColor.rgb=dye*ao*(.92+.19*grain+.27*(stain.g-.5));
  `).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow;')
  if(cruiser)shader.fragmentShader=shader.fragmentShader
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.69,metal);')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.32,metal);')
 }
 return paint
}
