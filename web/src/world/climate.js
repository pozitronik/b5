import {V,T,pi} from '../render/model.js'
import {sunlight,planetDirection,planetCentre,planetRadius} from './orbit.js'
import {surface} from '../station/plating.js'

// Advance the sunlight in the station frame. Keep its projected path in the
// plane through the initial sun and the planet's centre so it crosses the disc.
export function climate(sun,fill,hemi,stars,controls,rotor,renderer){
 // Lift the unlit side for instrument-free inspection. The key, sky and
 // phase direction stay aligned with the historical light rig.
 const key=sun.color.clone(),day=sun.intensity
 fill.color.setHex(0xc1d3ff)
 const warm=new T.Color(.98,.32,.115)
 const windows=habitats(rotor)
 // Blue reflected light comes from Epsilon III. It diminishes when
 // the sun moves behind the planet and the bright crescent narrows.
 const bounce=new T.DirectionalLight(0x9cb9e7,0)
 bounce.position.copy(planetDirection)
 sun.parent.add(bounce)
 const base=sunlight.clone(),axis=V().crossVectors(base,planetDirection).normalize()
 const mid=base.angleTo(planetDirection),edge=Math.asin(planetRadius/planetCentre.length())
 const planet=stars.getObjectByName('Epsilon III').material.uniforms
 const halo=stars.getObjectByName('Limb')
 let phase=0,mode='',elapsed=0
 return (dt,opening)=>{
  const m=controls.orbitMode.value
  if(mode!==m){phase=m==='eclipse'?mid:m==='dusk'?mid-edge-.085:0;mode=m}
  if(m==='slow'||m==='fast')phase+=dt*2*pi/(m==='fast'?180:1200)
  sunlight.copy(base).applyAxisAngle(axis,phase)
  const light=T.MathUtils.smoothstep(sunlight.angleTo(planetDirection),edge-.041,edge+.041)
  const sunrise=opening!==undefined&&opening<4?T.MathUtils.smoothstep(opening,.5,3.7):1
  sun.intensity=day*light*(.045+.955*sunrise)
  sun.color.copy(key).lerp(warm,4*light*(1-light))
  bounce.intensity=.34*(1-sunlight.dot(planetDirection))*.5*light*sunrise
  fill.intensity=.29+1.24*light*(.22+.78*sunrise)
  hemi.intensity=.19+.46*light
  elapsed+=dt
  planet.weather.value=elapsed
  planet.airLevel.value=+controls.atmosphere.value
  halo.visible=planet.airLevel.value>0
  surface.time.value=controls.windowLight.value==='2'?elapsed:0
  surface.lights.value=+controls.windowLight.value===0?0:(1+2.9*(1-light))
  windows.visible=surface.lights.value>0
  windows.material.uniforms.res.value=renderer.domElement.height
  surface.wear.value=+controls.finish.value
 }
}

// A single point batch for occupied decks. Indices stay tied to their local
// hull panels as the drum spins. Attenuate sub-pixel windows instead of blinking.
function habitats(rotor){
 const points=[],state=[]
 let seed=2718
 const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
 for(const [r,levels] of [[49,[402,404,422,425,566,570,593,595]],[46,[461,462,495,505,518,521,529,624,625,666,675,678]],[54,[706,708,752,753,755,757]]]){
  for(const z of levels)for(let run=0;run<94;run++){
   if(rand()<.39)continue
   const hue=rand(),phase=rand(),len=4+rand()*6
   for(let i=0;i<len;i++){
    if(rand()<.24)continue
    const a=2*pi*(run+i*.074)/94
    points.push((r+.052)*Math.cos(a),(r+.052)*Math.sin(a),z)
    state.push(phase,hue,rand())
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('bank',new T.Float32BufferAttribute(state,3))
 const m=new T.ShaderMaterial({uniforms:{res:{value:1080},lights:surface.lights,clock:surface.time},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`#include <common>
   #include <logdepthbuf_pars_vertex>
   attribute vec3 bank;
   uniform float clock,res,lights;
   varying vec3 light;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    vec3 outward=normalize(mat3(modelViewMatrix)*vec3(position.xy,0.));
    float facing=smoothstep(.04,.55,dot(outward,normalize(-view.xyz)));
    float size=res*projectionMatrix[1][1]*1.45/max(1.,-view.z);
    float shift=.7+.3*sin(bank.x*83.+clock*(.053+.124*bank.y));
    light=mix(vec3(1.,.62,.25),vec3(.35,.69,1.),step(.58,bank.y));
    light*=lights*shift*facing*min(1.,size*.54)*(.7+.65*bank.z);
    gl_PointSize=clamp(size,1.4,13.);
    gl_Position=projectionMatrix*view;
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:`#include <logdepthbuf_pars_fragment>
   varying vec3 light;
   void main(){
    vec2 q=gl_PointCoord-.5;
    gl_FragColor=vec4(light,exp(-12.*dot(q,q)));
    #include <logdepthbuf_fragment>
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
 const banks=new T.Points(g,m)
 rotor.add(banks)
 return banks
}
