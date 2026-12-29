import * as T from '../../vendor/three/three.js'
export {T}
export const V=(...a)=>new T.Vector3(...a),pi=Math.PI,tau=2*pi
let seed=2262
export const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
export function canvas(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=12;map.minFilter=T.LinearMipmapLinearFilter
 map.wrapS=map.wrapT=T.RepeatWrapping;return map
}
const cache=new Map()
export function mat(color,opts={}){
 if(color.isMaterial)return color
 const k=color+JSON.stringify(opts)
 if(!cache.has(k))cache.set(k,new T.MeshStandardMaterial({color,roughness:.66,metalness:.24,...opts}))
 return cache.get(k)
}
export function lit(color){
 if(!cache.has('l'+color))cache.set('l'+color,new T.MeshBasicMaterial({color}))
 return cache.get('l'+color)
}
export function group(p,x=0,y=0,z=0,ry=0){
 const o=new T.Group();o.position.set(x,y,z);o.rotation.y=ry;p?.add(o);return o
}
export function mesh(p,g,m,x=0,y=0,z=0){
 const o=new T.Mesh(g,mat(m));o.position.set(x,y,z);p.add(o);return o
}
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),sphere=new T.SphereGeometry(1,24,16),geos={}
export function box(p,m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
 let o=mesh(p,cube,m,x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);return o
}
export function flat(p,m,x,y,z,w,h,ry=0,rx=0){
 let o=mesh(p,plane,m,x,y,z);o.scale.set(w,h,1);o.rotation.set(rx,ry,0,'YXZ');return o
}
export function ball(p,m,x,y,z,w,h=w,d=w){let o=mesh(p,sphere,m,x,y,z);o.scale.set(w,h,d);return o}
export function cyl(p,m,x,y,z,r,h,n=32,rx=0,t=1){
 const k='c'+n+','+t
 let o=mesh(p,geos[k]??=new T.CylinderGeometry(t,1,1,n),m,x,y,z)
 o.scale.set(r,h,r);o.rotation.x=rx;return o
}
export function ring(p,m,x,y,z,r,s,n=64){
 const k='r'+n+','+(s/r).toFixed(4)
 const o=mesh(p,geos[k]??=new T.TorusGeometry(1,s/r,8,n),m,x,y,z);o.scale.setScalar(r);return o
}
export function beam(p,m,a,b,w,d=w){
 const start=V(...a),end=V(...b),o=box(p,m,...start.clone().lerp(end,.5).toArray(),w,d,start.distanceTo(end))
 o.quaternion.setFromUnitVectors(V(0,0,1),end.sub(start).normalize());return o
}
export function batch(root){
 root.updateWorldMatrix(true,true)
 const inv=root.matrixWorld.clone().invert(),groups={}
 root.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.material.transparent)(groups[o.geometry.id+'_'+o.material.id]??=[]).push(o)})
 for(const a of Object.values(groups)){
  if(a.length<2)continue
  const b=new T.InstancedMesh(a[0].geometry,a[0].material,a.length)
  a.forEach((o,i)=>{b.setMatrixAt(i,o.matrixWorld.premultiply(inv));o.removeFromParent()});root.add(b)
 }
}
export function label(p,str,x,y,z,w,h,fg='#cbeeff',bg='#0c1623',ry=0,font='Arial'){
 let key=[str,fg,bg,font,w/h].join('/')
 if(!cache.has(key)){
 let map=canvas(Math.round(Math.min(2048,192*w/h)),192,(c,W,H)=>{
  c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=fg;c.textBaseline='middle';c.textAlign='center'
  c.font='bold 126px '+font;c.fillText(str,W/2,103,W*.92)
 })
 cache.set(key,new T.MeshBasicMaterial({map,alphaTest:.4}))
 }
 return flat(p,cache.get(key),x,y,z,w,h,ry)
}
export function skin(base,windows=false,tiles=1){
 const map=canvas(1024,1024,(c,w,h)=>{
 c.fillStyle='#636973';c.fillRect(0,0,w,h)
 for(let x=0;x<w;x+=32)for(let y=0;y<h;){
 let H=(1+Math.floor(rnd()*4))*8,b=135+rnd()*105
 c.fillStyle='rgb('+b+','+b+','+(b+4)+')';c.fillRect(x+1,y+1,31,H-1)
 c.fillStyle='#ffffff44';c.fillRect(x+1,y+1,31,1)
 if(rnd()<.45){c.fillStyle='#12172455';c.fillRect(x+3,y+3,4+rnd()*23,2+rnd()*3)}
 if(rnd()<.17)for(let i=0;i<6;i++)c.fillRect(x+4+i*4,y+H-6,2,4)
 y+=H
 }
 for(let i=0;i<5200;i++){c.fillStyle=rnd()<.5?'#02061918':'#ffffff23';c.fillRect(rnd()*w,rnd()*h,rnd()*12,rnd()*30)}
 })
 map.repeat.set(tiles,1)
 let glow=null
 if(windows){
 glow=canvas(1024,1024,c=>{c.fillStyle='black';c.fillRect(0,0,1024,1024)
 for(let i=0;i<85;i++){let x=Math.floor(rnd()*30)*32,y=Math.floor(rnd()*63)*16+5
 for(let j=0;j<10;j++)if(rnd()<.8){c.fillStyle=rnd()<.75?'#fff5c0':'#b9e3ff';c.fillRect(x+j*6,y,3,2)}}})
 glow.repeat.copy(map.repeat)
 }
 return new T.MeshStandardMaterial({color:base,map,bumpMap:windows?null:map,bumpScale:.008,metalness:.26,roughness:.69,emissive:windows?0xffffff:0,emissiveMap:glow,emissiveIntensity:1.35})
}
