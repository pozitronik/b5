import {T,V} from '../render/model.js'
import {gateCentre,gateRange,planetCentre,planetRadius} from '../world/orbit.js'
import {omega} from '../station/cobra.js'
import {launchZ,launchRadius} from '../station/profile.js'
import {throat,projectExit} from '../world/omega.js'

// Cast only on selection. A node can have thousands of instances, but it
// contributes just one contact. Store points relative to stable parents,
// never to instance indices which the detail controller reorders each frame.
export function sightlines({localTracks,ops,space,world,rotor,arrival,craft,camera,windowAt}){
 const caster=new T.Raycaster(),centre=new T.Vector2()
 const globe=new T.Sphere(planetCentre,planetRadius)
 const relay=space.getObjectByName('Epsilon relay')
 const drone=space.getObjectByName('Inspection drone')
 const gate={id:'gate',label:'JUMPGATE',point:gateCentre}
 const dock={id:'dock',label:'DOCK 01',point:V()}
 let lock=null
 function hit(root,filter,skip){
  let nearest=null
  function visit(o){
   if(!o.visible||skip?.has(o))return
   if(o.isMesh&&o.material.visible&&o.geometry.attributes.position){
    const hits=[]
    o.raycast(caster,hits)
    for(const h of hits)if((!nearest||h.distance<nearest.distance)&&(!filter||filter(h)))nearest=h
   }
   for(const child of o.children)visit(child)
  }
  visit(root)
  return nearest
 }
 function candidates(freeCam){
  caster.setFromCamera(centre,camera)
  caster.near=camera.near;caster.far=camera.far
  const ray=caster.ray,origin=ray.origin,dir=ray.direction,contacts=[]
  function add(contact,distance){
   if(distance>caster.near&&distance<caster.far)contacts.push({contact,distance})
  }
  function crossing(point){
   return Math.abs(dir.z)>1e-8?(point.z-origin.z)/dir.z:-1
  }
  function mounted(id,label,root,point){
   return {id,label,root,point:root.worldToLocal(point.clone())}
  }
  function inside(obj,group){
   for(let o=obj;o;o=o.parent)if(o===group)return true
   return false
  }
  // The open docking lane and gate aperture have no triangles to hit.
  const lip=crossing(V(0,0,95))
  const p=ray.at(lip,V()).applyAxisAngle(V(0,0,1),-rotor.rotation.z)
  if(lip>0&&Math.abs(p.x)<35&&Math.abs(p.y)<18)add(dock,lip)
  // Allow the physical half-span plus ~22 pixels at 1080p. Use the
  // camera's actual zoom and ignore gaps between wings and changes of LOD.
  const slope=.04*Math.tan(camera.getEffectiveFOV()*Math.PI/360)
  const delta=V(),airborne=new Set()
  for(const {contact:wing,fighter} of rotor.bay.cells){
   if(!wing?.active)continue
   airborne.add(fighter)
   const depth=delta.subVectors(wing.point,origin).dot(dir)
   if(depth<=caster.near)continue
   const radius=9+depth*slope
   if(delta.lengthSq()-depth*depth<=radius*radius)add(wing,depth)
  }
  for(const c of localTracks){
   if(!c.active)continue
   const depth=delta.subVectors(c.point,origin).dot(dir)
   if(depth<=caster.near)continue
   const radius=c.radius*(c.transitScale??1)+slope*depth
   if(delta.lengthSq()-depth*depth<radius*radius)add(c,depth)
  }
  // The fighters remain children of the bay for drawing. Do not also
  // raycast their triangles as part of the station.
  const surface=hit(world,null,airborne)
  if(surface){
   const {object,point,distance}=surface
   if(inside(object,rotor)){
    const mount=mounted('station','BABYLON 5',rotor,point)
    const {x,y,z}=mount.point
    if(Math.abs(z-launchZ)<6.65&&Math.abs(Math.hypot(x,y)-launchRadius)<2.8&&
       Math.abs(Math.abs(x)-Math.abs(y))<3.72){
     const index=(Math.round((Math.atan2(y,x)-3*Math.PI/4)*2/Math.PI)+4)%4
     mount.id='bay';mount.label='COBRA BAY 0'+(index+1)
    }else if(point.distanceTo(windowAt.clone().applyAxisAngle(V(0,0,1),rotor.rotation.z))<12){
     mount.id='control';mount.label='C&C'
     rotor.worldToLocal(mount.point.copy(windowAt).applyAxisAngle(V(0,0,1),rotor.rotation.z))
    }
    add(mount,distance)
   }
   else add({id:'station',label:'BABYLON 5',point},distance)
  }
  const aperture=crossing(gateCentre)
  const through=aperture>0&&ray.at(aperture,V()).distanceTo(gateCentre)<770
  const rail=hit(relay)
  // A ship inside the open funnel is in front of its dark end. Keep a
  // physical rail hit at its real depth when cycling overlapping targets.
  const depth=through&&dir.z>0&&(arrival.energy||ops.energy)?throat/dir.z:0
  if(through||rail)add(gate,Math.min(through?aperture+depth:Infinity,rail?.distance??Infinity))
  const ship=arrival.ship
  if(arrival.active&&ship?.visible){
   if(ship.userData.tunnel.depth> -858){
    const h=arrival.pick(ray)
    if(h)add({id:'omega',label:'EAS AGAMEMNON',root:h.root,point:h.point},h.distance)
   }else{
    const h=hit(ship,h=>h.object.material.isMeshStandardMaterial)
    if(h)add(mounted('omega','EAS AGAMEMNON',inside(h.object,ship.children[0])?ship.children[0]:ship,h.point),h.distance)
   }
  }
  if(drone.visible){
   const h=hit(drone)
   if(h)add({id:'drone',label:'INSPECTION POD',root:drone,point:V()},h.distance)
  }
  if(freeCam&&craft.visible){
   const h=hit(craft)
   if(h)add({id:'fighter',label:'STARFURY',root:craft,point:V()},h.distance)
  }
  // Only the star field follows the camera. Keep a selected surface
  // point fixed on the actual planet as the ship changes course.
  const ground=ray.intersectSphere(globe,V())
  if(ground)add({id:'planet',label:'EPSILON III',point:ground},ground.distanceTo(origin))
  return contacts.sort((a,b)=>a.distance-b.distance).map(c=>c.contact)
 }
 function select(freeCam,shortcut){
  if(shortcut){
   lock=lock===gate?null:gate
   return lock?'Jumpgate   •   Shift + N  Clear marker':'Marker cleared'
  }
  const list=candidates(freeCam)
  const i=list.findIndex(c=>c.id===lock?.id)
  const next=i<0?0:(i+1)%list.length
  const had=!!lock
  lock=list.length===1&&i===0?null:list[next]??null
  if(!lock)return had?'Marker cleared':'No contact in sight   •   Shift + N  Jumpgate'
  return lock.label+(list.length>1?'   '+(next+1)+' / '+list.length+'   •   N  Next target':'   •   N  Clear marker')
 }
 function track(origin,velocity,freeCam){
  if(!lock)return null
  const {id,label,root}=lock
  if(lock.active===false||(id==='omega'&&!arrival.ship?.visible)||(id==='drone'&&!drone.visible)||(id==='fighter'&&!freeCam)){
   lock=null;return null
  }
  const point=root?lock.point.clone():lock.point
  const scale=id==='omega'?projectExit(point,arrival.ship.userData.tunnel):1
  if(root)root.localToWorld(point)
  const relative=freeCam?V():velocity.clone()
  if(id==='omega')relative.addScaledVector(arrival.pose.aim,-arrival.pose.speed*scale)
  if(lock.velocity)relative.sub(lock.velocity)
  if(id==='drone')relative.sub(drone.userData.velocity)
  if(root===rotor)relative.sub(V(-point.y*omega,point.x*omega,0))
  const range=id==='gate'?gateRange(origin):origin.distanceTo(point)
  const closing=relative.dot(point.clone().sub(origin).normalize())
  return {id,label,point,range,closing,relative,drift:Math.sqrt(Math.max(0,relative.lengthSq()-closing*closing))}
 }
 return {select,track,lock(c){lock=c||null},clear(){lock=null},gate(){lock=gate},get id(){return lock?.id}}
}
