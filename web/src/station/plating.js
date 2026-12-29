import {T,canvas,rnd} from '../render/model.js'
// Derive normals from panel relief, not from the illuminated windows.
// The same tiled coordinate drives the linear occlusion/roughness channels.
function relief(map){
 const w=2048,h=1024
 const plane=document.createElement('canvas');plane.width=w;plane.height=h
 const c=plane.getContext('2d')
 c.drawImage(map.image,0,0,w,h)
 const source=c.getImageData(0,0,w,h).data
 const n=new Uint8Array(w*h*4),orm=new Uint8Array(w*h*4)
 const tex=data=>{
  const t=new T.DataTexture(data,w,h)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=true
  t.generateMipmaps=true;t.anisotropy=8
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true
  return t
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const j=(y*w+x)*4,k=source[j],l=source[(y*w+((x-1)&2047))*4],r=source[(y*w+((x+1)&2047))*4]
  const u=source[(((y-1)&1023)*w+x)*4],d=source[(((y+1)&1023)*w+x)*4]
  const a=(l-r)*.005,b=(d-u)*.005,f=127/Math.sqrt(1+a*a+b*b)
  n[j]=128+a*f;n[j+1]=128+b*f;n[j+2]=128+f;n[j+3]=255
  orm[j]=255-Math.min(108,Math.max(0,((u+d+l+r)*.25-k)*1.1)+Math.max(0,140-k)*.54)
  orm[j+1]=Math.min(255,Math.max(117,305-k*.64+Math.abs(l-r)*.2))
  orm[j+2]=206;orm[j+3]=255
 }
 const packed=tex(orm)
 return {normalMap:tex(n),normalScale:new T.Vector2(.55,.55),roughnessMap:packed,aoMap:packed}
}
// A band is mapped in station units. Keep texel density proportional to the
// circumference instead of stretching the same square across every barrel.
export const surface={time:{value:0},lights:{value:1},wear:{value:1}}
export function plating(blue){
 // Extra detailing uses a separate stream so it cannot affect the other scenes.
 let seed=blue?7401:9103
 const roll=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const map=canvas(4096,2048,(c,W,H)=>{
  c.scale(2,2);W/=2;H/=2
  function panel(x,y,w,h){
   const at=(colour,u,v,a,b)=>{c.fillStyle=colour;c.fillRect(x+u,y+v,a,b)}
   // Scribed joints, fasteners, staining beneath access covers.
   at('#fffef370',.45,.55,w-1,.5);at('#f4f9ff50',.45,1,.5,h-1.6)
   at('#030e223b',w-1.45,.6,.7,h-1);at('#08162a30',1,h-1.5,w-2,.75)
   const iw=4+Math.floor(roll()*(w-9)),ix=1.5+Math.floor(roll()*(w-iw-3))
   const stain=c.createLinearGradient(0,y,0,y+26)
   stain.addColorStop(0,'#14223c52');stain.addColorStop(1,'#101b2700')
   at(stain,ix,0,iw,26)
   for(let j=0;j<5;j++)at(stain,ix+roll()*iw,0,.5+roll()*2,6+roll()*18)
   if(w>19&&roll()<.63){
    const x0=w-5-Math.floor(roll()*8),y0=2+Math.floor(roll()*6)
    at('#151f33ab',x0,y0,3,10);at('#dedbd9c4',x0+.5,y0+.65,2,7)
    at('#ece2c9',x0+.5,y0+8.5,2,.55)
   }
   if(roll()<.48){
    const sx=2+Math.floor(roll()*(w-12)),sy=19+Math.floor(roll()*4)
    at('#1924358f',sx,sy,7.5,6.5);at('#9a9ba6',sx+.5,sy+.5,6.5,5.5)
    for(let j=0;j<4;j++)at('#202735c3',sx+1,sy+j*1.25+1,5.5,.75)
   }
   if(roll()<.54){
    for(let i=0;i<3;i++)at(i===0?'#c36836':'#f9fbef',2+i*2,26,1.5,2.8)
    at('#47536b',2,24.5,6,.7)
   }
   for(let i=2;i<w-1;i+=7.5){
    at('#1519248e',i,1.5,.75,.8);at('#fff9ecb4',i,2.3,.75,.5)
   }
  }
  c.fillStyle='#646775';c.fillRect(0,0,W,H)
  for(let y=0;y<H;y+=32)for(let x=0;x<W;){
   let w=(2+Math.floor(rnd()*6))*8,h=32
   let v=blue?158+43*rnd():166+44*rnd()
   c.fillStyle='rgb('+v+','+v+','+(v+3)+')';c.fillRect(x,y,w-.65,h-.7)
   let g=c.createLinearGradient(x,y,x,y+32)
   g.addColorStop(0,'#01061d31');g.addColorStop(.83,'#10142600')
   c.fillStyle=g;c.fillRect(x+2,y,w*rnd()*.85,h)
   if(rnd()<.72){
    c.fillStyle='#0f1c334d';c.fillRect(x+3,y+3,w*.38,4+rnd()*13)
    c.fillStyle='#ffffff5e';c.fillRect(x+3,y+3,w*.38,1)
   }
   if(rnd()<.4)for(let j=0;j<4;j++){
    c.fillStyle='#141d3773';c.fillRect(x+w-10,y+19+j*3,7,1.5)
   }
   panel(x,y,w,h);x+=w
  }
  if(blue){
   for(let i=0;i<4;i++){
    const x=i*512
    c.fillStyle='#bcbccc90';c.fillRect(x+4,0,27,H)
    for(let j=0;j<16;j++){
     c.fillStyle='#31374e';c.fillRect(x+7,j*64+4,21,55)
     c.fillStyle='#b0b2c3';c.fillRect(x+9,j*64+6,17,50)
    }
   }
  }
  for(let y=0;y<H;y+=128){
   c.fillStyle='#22263488';c.fillRect(0,y,W,2)
   c.fillStyle='#ffffff80';c.fillRect(0,y+2,W,2)
  }
  // Expansion seams break up the smallest scale of tiles.
  for(let y=0;y<H;y+=128)for(let x=0;x<W;x+=128){
   let u=x+16*Math.floor(roll()*4)
   c.fillStyle=roll()<.42?'#14132c16':'#fffff211';c.fillRect(x,y,128,128)
   c.fillStyle='#22293d82';c.fillRect(u,y,2.25,128)
   c.fillStyle='#f3f4f97c';c.fillRect(u+2.25,y,.85,128)
   for(let i=0;i<8;i++){
    c.fillStyle='#b0b2bd';c.fillRect(u+.25,y+3+i*16,1.25,9)
   }
   for(let i=0;i<5;i++){
    const a=u+8+i*14,b=y+3
    c.fillStyle='#232b3d99';c.fillRect(a,b,13,4)
    c.fillStyle='#d1d0c6';c.fillRect(a+.75,b+.5,11,1.5)
   }
  }
  // Replaced sheets, differently toned primer and directional streaks.
  for(let i=0;i<203;i++){
   const x=Math.floor(roll()*128)*16,y=Math.floor(roll()*32)*32
   const w=6+roll()*9
   if(i%4===0){
    c.fillStyle=i%8?'#eff7ff44':'#595c7045';c.fillRect(x+1,y+2,14,28)
    c.fillStyle='#dee0d9';c.fillRect(x+1,y+1,14,.83)
    c.fillStyle='#2f4055';c.fillRect(x+1,y+30,14,.85)
   }else{
    const plume=c.createLinearGradient(x,y+6,x,y+48)
    plume.addColorStop(0,'#251a1866');plume.addColorStop(1,'#1e151100')
    for(let j=0;j<12;j++){
     c.fillStyle=plume;c.fillRect(x+j*w/12,y+6,w/12,7+roll()*35)
    }
    c.fillStyle='#222835';c.fillRect(x,y+2,w,4)
    c.fillStyle='#94989d';c.fillRect(x,y+3,w,.86)
   }
  }
  // Break the repeating courses into offset sub-assemblies. Bake the
  // dark recesses and bright returns into the mip chain so they integrate
  // into the skin before the drum's rotation makes them sub-pixel.
  for(let row=0;row<16;row++){
   for(let x=0;x<W;){
    const w=Math.min(W-x,(2+Math.floor(roll()*5))*16),y=row*64
    const h=roll()>.46?64:32
    c.fillStyle=roll()<.36?'#0810244d':'#f5f3dc24'
    c.fillRect(x+1,y+1,w-2,h-2)
    const u=x+4+Math.floor(roll()*(w/16-1))*16
    const v=y+(roll()<.5?5:32)
    c.fillStyle='#0e172ae0';c.fillRect(u,v,14,25)
    c.fillStyle='#e8e7dfed';c.fillRect(u+.7,v+.8,12.6,2.6)
    c.fillStyle='#737682';c.fillRect(u+2,v+6,10,17)
    for(let j=0;j<4;j++){
     c.fillStyle=j===2?'#dfddd6':'#262940'
     c.fillRect(u+2,v+6+j*4,10,2.3)
    }
    if(w>=48){
     const a=u<x+w/2?x+w-14:x+3
     c.fillStyle='#192439a0';c.fillRect(a,y+13,10,37)
     c.fillStyle='#d7d9dced';c.fillRect(a+1,y+14,3,28)
     c.fillRect(a+1,y+39,7,3)
    }
    x+=w
   }
  }
  c.fillStyle='#a6a8b312';c.fillRect(0,0,W,H)
 })
 const emissiveMap=canvas(2048,1024,c=>{
  c.fillStyle='black';c.fillRect(0,0,2048,1024)
  for(let i=0;i<64;i++){
   let y=Math.floor(rnd()*32)*32+23,x=Math.floor(rnd()*30)*64
   for(let j=0;j<16;j++)if(rnd()<.78){
    c.fillStyle=rnd()<.73?'#ffe3a5':'#c7eaff';c.fillRect(x+j*7,y,4,2.6)
   }
  }
 })
 const layer=new T.MeshStandardMaterial({...relief(map),map,color:blue?0x6a72c3:0xc5c6c4,roughness:.89,metalness:.23,emissiveMap,emissive:0xfff8e4,emissiveIntensity:.93})
 // Limit spatial frequencies on revolving skin. Both maps use identical UVs.
 layer.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{watchTime:surface.time,litPort:surface.lights,wear:surface.wear})
  shader.fragmentShader='uniform float watchTime,litPort,wear;\n'+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   vec2 panel=vMapUv*vec2(32.,32.);
   vec2 border=abs(fract(panel)-.5);
   float edge=max(border.x,border.y);
   float close=1.-smoothstep(.068,.45,max(length(dFdx(panel)),length(dFdy(panel))));
   float metal=fract(52.982*fract(dot(floor(panel),vec2(.06711,.00584))));
   float seam=smoothstep(.42,.497,edge);
   float weathered=wear*close;
   diffuseColor.rgb*=1.+weathered*((metal-.47)*.21-.28*seam);
   diffuseColor.rgb+=weathered*vec3(.055,.028,.01)*smoothstep(.84,.99,metal)*seam;
   roughnessFactor=clamp(roughnessFactor-weathered*(.11+.085*metal-.19*seam),.26,1.);
   // Stagger the outer courses. Key the finish to a sheet across the
   // whole drum, independently of the repeating small access-panel map.
   vec2 sheet=vMapUv*vec2(5.,3.);
   vec2 fw=max(fwidth(sheet),vec2(.0002));
   float row=floor(sheet.y);
   sheet.x+=.5*mod(row,2.);
   vec2 id=floor(sheet);
   float batchTone=fract(52.982*fract(dot(id,vec2(.06711056,.00583715))));
   float renewed=step(.89,batchTone);
   vec2 cell=fract(sheet);
   vec2 margin=min(cell,1.-cell);
   vec2 rebate=1.-smoothstep(vec2(.004)-fw*.5,vec2(.019)+fw*.5,margin);
   float joint=max(rebate.x,rebate.y);
   vec2 ridge=smoothstep(.011-fw*.5,.023+fw*.5,cell)*(1.-smoothstep(.023-fw*.5,.035+fw*.5,cell));
   float reliefFade=1.-smoothstep(.026,.29,max(fw.x,fw.y));
   float grime=exp(-17.*margin.y)*(.42+.58*metal)+exp(-28.*margin.x)*.58;
   float flank=1.-smoothstep(.22,.88,max(fw.x,fw.y));
   float age=clamp(wear*.79,0.,1.45);
   vec3 coat=mix(vec3(.87,.896,.925),vec3(1.085,1.055,1.025),batchTone);
   coat=mix(coat,vec3(1.23,1.27,1.32),renewed*.82);
   diffuseColor.rgb*=mix(vec3(1.),coat,flank*(.56+.43*age));
   diffuseColor.rgb*=1.+reliefFade*(.26*max(ridge.x,ridge.y)-.48*joint-.24*age*grime);
   diffuseColor.rgb+=vec3(.039,.017,.005)*age*reliefFade*grime*step(.64,batchTone);
   roughnessFactor=clamp(roughnessFactor+flank*(.04-.15*renewed)+.09*reliefFade*joint,.29,1.);
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
   #include <lights_fragment_end>
   // Each bank has its own phase, stable in the rotating hull UVs.
   vec2 bank=floor(vMapUv*vec2(26.,32.));
   float shift=fract(dot(bank,vec2(.2513,.3679)));
   float glow=.5+.5*sin(shift*47.+watchTime*(.06+.16*shift));
   totalEmissiveRadiance*=litPort*mix(1.,.23+2.9*smoothstep(.02,.68,glow),close);
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   vec3 baseNormal=normal;
   #include <normal_fragment_maps>
   float pixels=max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*2048.;
   normal=normalize(mix(baseNormal,normal,1.-smoothstep(.5,3.5,pixels)));
   // Brushed finish, about a centimetre between machining marks.
   float fine=1.-smoothstep(.06,.14,pixels);
   diffuseColor.rgb*=1.+fine*.045*sin(vMapUv.y*135000.);
  `)
  for(const [chunk,tex,uv] of [['map_fragment','map','vMapUv'],['emissivemap_fragment','emissiveMap','vEmissiveMapUv']]){
   let filtered=T.ShaderChunk[chunk].replace(/texture2D\(\s*\w+,\s*\w+\s*\)/,'texture2D('+tex+', '+uv+', 0.24)')
   if(tex==='map')filtered=filtered.replace('diffuseColor *= sampledDiffuseColor;',`
    // Suppress far-field contrast once joints are well below one pixel.
    float footprint=max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*3000.;
    float blend=.19*smoothstep(4.,13.,footprint);
    vec3 mean=vec3(.385,.39,.42);
    sampledDiffuseColor.rgb=max(vec3(.026),mix(mean,sampledDiffuseColor.rgb,
       mix(1.,1.58,smoothstep(5.,28.,footprint))*(1.-blend)));
    diffuseColor *= sampledDiffuseColor;`)
   shader.fragmentShader=shader.fragmentShader.replace('#include <'+chunk+'>',filtered)
  }
 }
 return layer
}

// Project metres of plating per face of each instanced box. Standard box
// UVs would squeeze an entire texture onto the end of each conduit.
export function machinery(atlas,colour,warPaint=null){
 const m=new T.MeshStandardMaterial({map:atlas.map,aoMap:atlas.aoMap,roughnessMap:atlas.roughnessMap,normalMap:atlas.normalMap,normalScale:new T.Vector2(.41,.41),color:colour,roughness:.91,metalness:.25})
 if(warPaint)m.customProgramCacheKey=()=> 'cargo-door'
 m.onBeforeCompile=shader=>{
  if(warPaint){
   shader.uniforms.warPaint=warPaint
   shader.fragmentShader='uniform float warPaint;\n'+shader.fragmentShader.replace('#include <color_fragment>',
    '#include <color_fragment>\n diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.057,.036),warPaint);')
  }
  const detail='varying vec2 edgeUV; varying vec2 extentM;\n'
  shader.vertexShader=detail+shader.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    #ifdef USE_INSTANCING
     mat3 basis=mat3(instanceMatrix);
    #else
     mat3 basis=mat3(modelMatrix)/8.2661;
    #endif
    vec3 s=vec3(length(basis[0]),length(basis[1]),length(basis[2]));
    vec2 extent=abs(normal.z)>.99?s.xy:(abs(normal.x)>.99?s.zy:s.xz);
    edgeUV=uv;extentM=extent*8.266;
    vMapUv=uv*extent/vec2(55.,27.5)+fract(vec2(.178*s.x+.08*s.y,.129*s.z));
    vAoMapUv=vRoughnessMapUv=vNormalMapUv=vMapUv;
   `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   vec3 unperturbed=normal;
   #include <normal_fragment_maps>
   normal=normalize(mix(normal,unperturbed,smoothstep(1.,4.,span)));
  `)
  shader.fragmentShader=detail+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float span=max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*3000.;
   vec3 average=diffuse*vec3(.391,.396,.427);
   diffuseColor.rgb=mix(diffuseColor.rgb,average,.65*smoothstep(1.45,5.4,span));
   vec2 edge=min(edgeUV,1.-edgeUV)*extentM;
   float d=min(edge.x,edge.y);
   float footprint=max(fwidth(d),.01);
   float lip=.17*(1.-smoothstep(.02,.24+footprint,d))*min(1.,.38/footprint);
   diffuseColor.rgb+=lip*vec3(.89,.93,1.);
  `)
 }
 return m
}

// Paint in the print's coordinates, before rotation. The blue checks
// continue across triangles, UV islands and the sphere's meridian.
export function bowPaint(atlas,warPaint){
 const m=atlas.clone()
 m.onBeforeCompile=shader=>{
  shader.uniforms.warPaint=warPaint
  atlas.onBeforeCompile(shader)
  const attrs='varying vec3 hullP; varying vec2 casting;\n'
  shader.vertexShader=attrs+'attribute float zone,sky;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   hullP=position;
   casting=vec2(zone,sky);
  `)
  shader.fragmentShader='uniform float warPaint;\n'+attrs+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float z=hullP.z, r=length(hullP.xy), kind=casting.x;
   float az=atan(hullP.y,hullP.x);
   float axial=max(.002,.56*fwidth(z));
   float da=max(.00001,length(fwidth(hullP.xy))/max(.1,r));
   vec3 blue=vec3(.254,.303,.97);
   vec3 shell=vec3(.96,.94,.88);
   vec3 soot=vec3(.112,.124,.153);
   vec3 colour=shell;
   float lamps=0.;
   float patina=.49;
   // The broad shoulder band, bearing race, and radial cutouts on the
   // smaller end ring are independent of the shaft's longitudinal ribs.
   float edging=abs(sin(6.*az));
   float rails=1.-smoothstep(.163-5.*da,.163+5.*da,edging);
   rails*=1.-smoothstep(.025,.09,da);
   float marks=cos(72.*az);
   float indexMark=smoothstep(.26-min(.98,32.*da),.26+min(.98,32.*da),marks)
                   *(1.-smoothstep(.02,.08,da));
   float check=sin(22.*az)*sin(.785398*(z-713.4));
   float blur=.82*fwidth(check)+.003;
   float checked=mix(smoothstep(-blur,blur,check),.5,smoothstep(.5,1.6,22.*da+axial));
   if(kind<.5){
    if(z<644.1){
     colour=r<34.7?soot:mix(vec3(.47,.49,.53),shell,indexMark*.49+.28);
    }else if(z<670.1){
     colour=mix(blue,shell,rails*.46);
     patina=.86;
     if(abs(z-647.3)<.37||abs(z-668.2)<.36)colour*=.43;
     lamps=1.;
    }else if(z<676.89&&r>19.1){
     colour=z>675.8?vec3(.62,.64,.68):mix(shell,soot,indexMark*.74);
     if(abs(z-671.6)<.4)colour=vec3(.28);
    }else if(z<706.8&&r<21.7){
     colour=mix(soot,vec3(.41,.47,.52),.51*smoothstep(14.6,17.,r));
    }else if(z<713.4){
     colour=mix(vec3(.48,.49,.51),shell,smoothstep(706.,713.,z));
    }else if(z<729.4){
     colour=mix(shell*1.16,blue,checked);
     patina=.82;
     if(abs(z-721.4)<1.23)colour=mix(colour,blue,.74);
     lamps=.71;
    }else if(z<745.4){
     colour=mix(blue,shell,rails);
     patina=.84;
     if(z<730.08)colour=shell;
     if(abs(z-730.6)<.46)colour=soot;
     if(z>743.63)colour=mix(soot,shell,smoothstep(-.42,-.39,cos(10.*az)));
     lamps=.95;
    }else{
     colour=mix(shell*1.12,vec3(.72,.75,.8),smoothstep(745.,754.,z));
     patina=.32;
    }
   }else if(kind<1.5){
    // Ribbed traction beams and the flared shoes that span the sphere.
    patina=.25;
    colour=mix(vec3(.64,.67,.71),vec3(1.51,1.47,1.33),smoothstep(22.,26.5,r));
    if(z>683.&&z<702.7&&r>25.4)colour=vec3(.87,.89,.92);
    if(z>704.&&r<25.8+.303*(z-704.))colour*=.68;
    // The red and white Cobra stripe in the 2259 exterior shot runs
    // along the four castings and across their attachment shoes.
    float x=abs(abs(hullP.x)-abs(hullP.y))*.707107;
    float size=1.23+.57*smoothstep(702.,711.,z);
    float stripe=1.-smoothstep(size-axial,size+axial,x);
    if(z>676.&&z<724.&&r>24.8&&abs(z-713.3)>1.5){
     colour=mix(colour,vec3(1.05,.132,.072),warPaint*stripe);
    }
    if(abs(z-699.)<.74||abs(z-684.8)<.74)colour=mix(colour,vec3(.64,.092,.065),warPaint);
   }else if(kind<2.5){
    patina=.25;
    colour=mix(vec3(.65,.67,.7),vec3(1.36,1.32,1.22),smoothstep(35.7,36.9,r));
   }else if(kind<3.5){
    colour=vec3(1.31,1.29,1.19);
   }else{
    patina=.41;
    if(hullP.y>16.){
     colour=mix(vec3(.28,.3,.35),shell*1.31,smoothstep(9.,11.6,abs(hullP.x)));
    }else{
     // Three staggered rows on the fixed bearing behind the moving lip.
     // Filter the slots at oblique angles and keep the end faces dark.
     float row=(z-756.38)*.64;
     float u=az*7.639437+.5*mod(floor(row),2.);
     vec2 footprint=vec2(da*7.64,axial*1.28)+.001;
     vec2 edge=abs(fract(vec2(u,row))-.5)-vec2(.37,.316);
     vec2 slot=1.-smoothstep(-footprint,footprint,edge);
     float coverage=mix(slot.x*slot.y,.468,smoothstep(.15,.6,max(footprint.x,footprint.y)));
     float wall=smoothstep(19.44,19.51,r)*smoothstep(-.07,.05,row)*(1.-smoothstep(2.95,3.07,row));
     colour=mix(vec3(.19,.2,.23),mix(shell*.94,soot,coverage),wall);
    }
   }
   // Fewer seams on cast metal than on the inhabited spherical decks.
   diffuseColor.rgb=mix(diffuse*vec3(.39,.40,.42),diffuseColor.rgb,patina);
   diffuseColor.rgb*=colour*(.43+.74*casting.y);
  `).replace('#include <lights_fragment_begin>',`
   totalEmissiveRadiance*=lamps;
   #include <lights_fragment_begin>
  `)
 }
 return m
}
