import {T,V,pi,mesh,group,box,flat,cyl,canvas,mat,lit,batch} from '../render/model.js'
import {panels} from '../ui/avionics.js'
import {sunlight,gateCentre} from '../world/orbit.js'

// Faint reflected instrument light near the pane edges. These use the
// actual canopy normals and the moving eye, with no tint over the sight.
function canopy(){
 const glass=new T.ShaderMaterial({
  depthWrite:false,transparent:true,side:T.BackSide,blending:T.AdditiveBlending,
  vertexShader:`
   #include <common>
   #include <logdepthbuf_pars_vertex>
   varying vec3 localPoint,face;
   void main(){
    localPoint=position;
    face=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:`
   #include <common>
   #include <logdepthbuf_pars_fragment>
   varying vec3 localPoint,face;
   void main(){
    #include <logdepthbuf_fragment>
    vec3 eye=normalize(cameraPosition-localPoint);
    vec3 ray=reflect(-eye,normalize(face));
    float edge=1.-abs(dot(eye,normalize(face)));
    vec3 rgb=vec3(.018,.035,.069)*edge;
    vec3 p=vec3(abs(localPoint.x),localPoint.yz);
    vec3 q=vec3(ray.x*sign(localPoint.x),ray.yz);
    float halo=max(0.,dot(q,normalize(vec3(.51,.63,-4.7)-p)));
    rgb+=vec3(.052,.008,.006)*pow(halo,18.);
    float lamp=max(0.,dot(q,normalize(vec3(.42,.16,-4.61)-p)));
    rgb+=vec3(.01,.045,.084)*pow(lamp,24.);
    gl_FragColor=vec4(rgb,1.);
   }`
 })
 return glass
}

// Project a separate near scene after the orbital pass. A millimetre of
// instrument relief should never compete with the depth of a distant planet.
export function flightDeck(craft){
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(72,16/9,.018,8)
 const screens=panels(),frame=group(scene),sticks=[]
 const m=new T.Matrix4(),body=new T.Matrix4()
 const dark=mat(0x10151b),trim=mat(0x667589,{metalness:.53,roughness:.44})
 function display(geo,uvs,x,y,w,h){
  const uv=[]
  for(const [u,v] of uvs)uv.push((x+2+(w-4)*u)/1536,1-(y+2+(h-4)*v)/1024)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh(scene,geo,screens.material)
 }
 function face(pts,x,y,w,h){
  const g=new T.BufferGeometry().setFromPoints(pts)
  g.setIndex([0,3,1,1,3,2])
  display(g,[[0,0],[1,0],[1,1],[0,1]],x,y,w,h)
 }
 craft.updateWorldMatrix(true,true)
 craft.traverse(o=>{
  if(!o.isMesh)return
  const source=o.material
  if(source.transparent){
   o.getMatrixAt(0,m)
   mesh(frame,o.geometry.clone().applyMatrix4(body.multiplyMatrices(o.matrixWorld,m)),canopy())
   return
  }
  if(!['3corehull','4interior','6display','8displays','0wingtop'].includes(source.name))return
  o.getMatrixAt(0,m);body.multiplyMatrices(o.matrixWorld,m)
  if(source.name==='6display'){
   const g=o.geometry.clone().applyMatrix4(body),a=g.attributes.position,uv=[]
   const bb=new T.Box3().setFromBufferAttribute(a)
   for(let i=0;i<a.count;i++)
    uv.push([(a.getX(i)-bb.min.x)/(bb.max.x-bb.min.x),(bb.max.y-a.getY(i))/(bb.max.y-bb.min.y)])
   display(g,uv,0,0,768,512)
   return
  }
  if(source.name==='8displays'){
   // The display group also includes light diffusers on the side walls.
   const g=o.geometry.clone().applyMatrix4(body),v=g.attributes.position
   const p=i=>V().fromBufferAttribute(v,i)
   for(let i=0;i<2;i++){
    const pts=i?[p(28),p(30),p(29),p(31)]:[p(14),p(13),p(15),p(12)]
    for(const a of pts)a.z+=.002
    face(pts,i?0:768,i?512:0,768,512)
   }
   for(const [i,x,h] of [[184,768,438],[112,1024,360]]){
    const f=[p(i),p(i+2),p(i+1),p(i+3)]
    const extra=f[1].clone().sub(f[0]).multiplyScalar(.38)
    for(let j=0;j<4;j++){
     f[j].addScaledVector(extra,j===0||j===3?-1:1)
     f[j].z+=.003
    }
    face(f,x,512,240,h)
   }
   mesh(frame,g,mat(0x0c1d2a,{emissive:0x051520}))
   return
  }
  const b=o.geometry.boundingSphere
  if(b&&b.center.clone().applyMatrix4(body).z> -1.7)return
  const finish=source.clone()
  finish.roughness=.79;finish.metalness=.2
  if(finish.emissiveMap)finish.emissiveIntensity=1.62
  let geometry=o.geometry
  if(source.name==='4interior'){
   // Split the original two handgrips at their gimbals. Positions are in
   // the scaled fighter frame. The exterior and parked fighters share
   // the original buffer, so only the interior copy gets new indices.
   const {index,attributes}=geometry,point=V()
   const bin=new Uint8Array(attributes.position.count)
   const faces=[[],[],[]]
   for(let i=0;i<bin.length;i++){
    const {x,y,z}=point.fromBufferAttribute(attributes.position,i).applyMatrix4(body)
    if(Math.abs(Math.abs(x)-.369)<.052&&z< -4.39&&z> -4.519&&y>.009&&y<.16)bin[i]=x<0?1:2
   }
   for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    faces[bin[a]===bin[b]&&bin[b]===bin[c]?bin[a]:0].push(a,b,c)
   }
   const partGeometry=indices=>{
    const g=new T.BufferGeometry()
    for(const k of Object.keys(attributes))g.setAttribute(k,attributes[k])
    g.setIndex(indices);return g
   }
   geometry=partGeometry(faces[0])
   for(const i of [1,2]){
    const x=i===1?-.369:.369,pivot=group(frame,x,.011,-4.43)
    const handle=mesh(pivot,partGeometry(faces[i]),finish)
    handle.matrix.makeTranslation(-x,-.011,4.43).multiply(body);handle.matrixAutoUpdate=false
    sticks.push(pivot)
   }
  }
  const part=mesh(frame,geometry,finish)
  part.matrix.copy(body);part.matrixAutoUpdate=false
 })
 // Additional rail fittings, recessed switches, service markings and
 // local lamps are attached to the fighter, independent of the chase mesh.
 const red=lit(0xff2e16),amber=lit(0xffb748),ice=lit(0x99e5ff)
 const hardware=group(scene)
 const rubber=mat(0x161922),bodywork=mat(0x34434c,{metalness:.48})
 function stencil(label,warn=false){
  return new T.MeshBasicMaterial({map:canvas(768,128,c=>{
   c.fillStyle='#13181e';c.fillRect(0,0,768,128)
   c.fillStyle=warn?'#efaa33':'#8fa6be'
   if(warn)for(let j=-1;j<15;j++){
    c.beginPath();c.moveTo(j*58,0);c.lineTo(j*58+21,0)
    c.lineTo(j*58+57,128);c.lineTo(j*58+36,128);c.fill()
   }
   c.fillStyle='#161a20';c.fillRect(86,4,596,120)
   c.fillStyle=warn?'#f6ba58':'#c5dbea';c.font='bold 80px Consolas, monospace'
   c.textAlign='center';c.fillText(label,384,91,548)
   c.strokeStyle='#93939a';c.lineWidth=5;c.strokeRect(3,3,762,122)
  })})
 }
 // Amber indicators along the lip of the centre CRT.
 for(let i=0;i<8;i++){
  const x=(i-3.5)*.031
  box(hardware,dark,x,.205,-5.216,.019,.023,.023)
  box(hardware,amber,x,.207,-5.202,.010,.014,.006)
 }
 // Upper emergency controls are out of the pilot's normal line of sight.
 const head=group(hardware,0,.899,-4.47)
 head.rotation.x=.76
 box(head,bodywork,0,0,0,.325,.108,.041)
 box(head,dark,0,0,.018,.318,.099,.011)
 flat(head,stencil('CANOPY RELEASE',true),0,-.021,.025,.233,.035)
 for(let j=-5;j<=5;j++){
  const x=j*.025
  box(head,trim,x,.021,.026,.021,.025,.006)
  box(head,j===0?mat(0xbd3921):rubber,x,.021,.033,.017,.02,.009)
  box(head,Math.abs(j)===5?amber:Math.abs(j)<2?red:trim,x,.023,.039,.009,.004,.004)
 }
 for(const s of [-1,1]){
  const pt=(x,y,z)=>V(s*x,y,z)
  const rest=group(hardware,s*.369,.006,-4.24)
  box(rest,rubber,0,0,0,.116,.021,.217)
  box(rest,bodywork,0,.009,0,.111,.009,.211)
  flat(rest,stencil(s<0?'TRANSLATE':'ROTATE'),0,.015,-.083,.099,.016,0,-pi/2)
  box(rest,rubber,0,.012,.044,.105,.014,.112)
  for(let j=0;j<11;j++)box(rest,dark,0,.019,j*.009,.086,.004,.004)
  for(let j=-2;j<=2;j++){
   box(rest,dark,j*.019,.017,-.041,.016,.015,.035)
   box(rest,j===-2*s?amber:j===s?ice:trim,j*.019,.024,-.05,.011,.004,.008)
  }
  for(const k of [-1,1])for(const n of [-1,1])
   cyl(rest,trim,k*.05,.014,n*.098,.003,.004,8)

  // Bridge from the central scope out to the two articulated monitors.
  const a=pt(.351,.022,-5.086),b=pt(.417,.112,-4.743)
  const delta=b.clone().sub(a),along=delta.clone().normalize()
  const normal=pt(-.85,.29,.38).normalize(),vert=V().crossVectors(normal,along).normalize()
  if(vert.y<0)vert.negate()
  const controls=group(hardware)
  const lateral=V().crossVectors(vert,normal).normalize()
  controls.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(lateral,vert,normal))
  controls.position.lerpVectors(a,b,.5)
  box(controls,dark,0,0,0,.316,.125,.023)
  for(let row of [-1,1])for(let i=0;i<9;i++){
   const x=(i-4)*.033,y=row*.026
   box(controls,trim,x,y,.012,.032,.041,.009)
   box(controls,dark,x,y,.019,.029,.036,.009)
   const hue=(i+row+s+12)%8
   box(controls,hue===0?amber:hue===3?ice:hue===5?red:mat(0x424a52),x,y+.005,.024,.019,.009,.003)
  }
  for(let sign of [-1,1])box(controls,trim,0,.062*sign,.012,.309,.003,.003)
 }
 batch(hardware)
 const sun=new T.DirectionalLight(0xffedd0,2.5)
 const fill=new T.DirectionalLight(0xc0ddff,2.06)
 fill.position.set(0,1,2)
 scene.add(sun,fill,new T.HemisphereLight(0xd2e5ff,0x8a82b4,1.42))
 for(const s of [-1,1]){
  const lamp=new T.PointLight(0xff3015,.39,1.1,2)
  lamp.position.set(s*.55,.6,-4.72);scene.add(lamp)
  const screen=new T.PointLight(0x33b8ff,.14,.77,2)
  screen.position.set(s*.32,.207,-4.78);scene.add(screen)
 }
 let yaw=0,pitch=0,bank=0,lookX=0,lookY=0
 const rotation=new T.Euler(0,0,0,'YXZ'),inv=new T.Quaternion()
 function reset(){yaw=pitch=bank=lookX=lookY=0}
 function track(x,y,dt,look,head=[0,0,0]){
  lookX=look?T.MathUtils.clamp(lookX-x,-1.3,1.3):lookX*Math.exp(-dt*14)
  lookY=look?T.MathUtils.clamp(lookY-y,-.92,.78):lookY*Math.exp(-dt*14)
  if(Math.abs(lookX)+Math.abs(lookY)<.0005)lookX=lookY=0
  yaw=T.MathUtils.clamp(lookX-head[0],-1.3,1.3)
  pitch=T.MathUtils.clamp(lookY+head[1],-.92,.78)
  bank=T.MathUtils.clamp(-head[2],-.65,.65)
 }
 return {reset,track,
  compile(renderer){renderer.compile(scene,eye)},
  orient(camera){camera.quaternion.multiply(inv.setFromEuler(rotation.set(pitch,yaw,bank)))},
  get turned(){return Math.abs(yaw)+Math.abs(pitch)>.015},
  render(renderer,camera,att,state,target,t,dt){
   inv.copy(att).invert()
   const local=p=>p.clone().sub(state.ship).applyQuaternion(inv)
   screens.update({...state,port:local(V()),gate:local(gateCentre),inverse:inv,target},t)
   const f=state.force,r=state.turn
   const decay=-Math.expm1(-14*dt)
   for(let i=0;i<sticks.length;i++){
    const o=sticks[i].rotation
    o.x+=((i?r.x:f.z)*.28-o.x)*decay
    o.z+=((i?r.y:-f.x)*.24-o.z)*decay
    o.y+=((i?r.z:f.y)*.36-o.y)*decay
   }
   sun.position.copy(sunlight).applyQuaternion(inv)
   eye.aspect=camera.aspect
   eye.fov=360/pi*Math.atan(Math.tan(pi/5)*Math.max(1,1.68/camera.aspect)*(state.entry??1))
   eye.position.set(-Math.sin(yaw)*.064,.545+Math.sin(pitch)*.052,-4.081+.056*(1-Math.cos(yaw)))
   eye.rotation.set(pitch-.112,yaw,bank,'YXZ')
   eye.updateProjectionMatrix()
   const clear=renderer.autoClear
   renderer.autoClear=false;renderer.clearDepth()
   renderer.render(scene,eye)
   renderer.autoClear=clear
  }}
}
