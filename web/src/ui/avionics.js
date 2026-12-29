import {contours} from '../station/contours.js'
import {T,pi,tau} from '../render/model.js'

// One texture upload for all the screens. Coordinates are in the instrument
// faces' own pixels. The geometry clips the corners of the centre display.
const cyan='#6cf4ff',white='#e1feff',ice='#8eceff',blue='#367aca',line='#245380'
const amber='#ffba4d',green='#76ffbb'
const clamp=(x,max=1)=>Math.min(max,Math.max(-max,x))
const fixed=(n,d=1)=>(Math.abs(n)<.5*10**-d?0:n).toFixed(d)
const distance=d=>d>=1000?(d/1000).toFixed(2):d.toFixed(1)
const ticks=(n,f)=>{for(let i=0;i<n;i++)f(i)}
export function panels(){
 const canvas=document.createElement('canvas')
 canvas.width=1536;canvas.height=1024
 const c=canvas.getContext('2d',{alpha:false})
 const map=new T.CanvasTexture(canvas)
 // Keep the Canvas → WebGL transfer in RGBA8. Let the stock Three.js
 // fragment shader decode the sRGB samples after upload, avoiding a
 // synchronous browser colour conversion on every instrument refresh.
 map.colorSpace=T.NoColorSpace;map.anisotropy=4
 const material=new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide})
 material.defines={DECODE_VIDEO_TEXTURE:1}
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function text(s,x,y,h=28,color=ice,align='center',max=740){
  c.font='bold '+h+'px Consolas, monospace';c.fillStyle=color;c.textAlign=align
  c.textBaseline='middle';c.fillText(s,x,y,max)
 }
 function path(points,color,width=2,fill=false){
  c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  if(fill){c.fillStyle=color;c.fill()}
  else{c.lineWidth=width;c.strokeStyle=color;c.stroke()}
 }
 function arc(x,y,r,color,w=2,a=0,b=tau){
  c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=w;c.strokeStyle=color;c.stroke()
 }
 function bezel(x,y,w,h){
  c.save();c.translate(x,y)
  c.beginPath();c.rect(0,0,w,h);c.clip()
  const g=c.createRadialGradient(w*.46,h*.45,0,w*.48,h*.5,w*.62)
  g.addColorStop(0,'#0a2e50');g.addColorStop(.78,'#061429');g.addColorStop(1,'#020812')
  rect(0,0,w,h,g)
  for(let i=16;i<w;i+=32)rect(i,0,1,h,'#1c79cc28')
  for(let i=16;i<h;i+=32)rect(0,i,w,1,'#1c79cc28')
 }
 function finish(){
  for(let i=0;i<512;i+=6)rect(0,i,768,1,'#00040d55')
  c.restore()
 }
 function band(x,y,w,n,value,col){
  const step=w/n
  ticks(n,i=>rect(x+i*step,y,step-4,16,i<value*n?col:'#204369'))
 }
 function header(label,right,col=cyan){
  rect(22,20,724,57,'#113971');rect(22,20,10,57,col)
  text(label,51,51,33,white,'left')
  text(right,720,51,30,col,'right')
  rect(22,83,724,3,blue)
 }
 function value(n,unit,col){
  text(n,44,156,110,white,'left',498)
  text(unit,719,159,51,col,'right')
 }
 function propulsion(s){
  bezel(768,0,768,512)
  header('VELOCITY',s.inertial?'INERTIAL':'DIRECT')
  value(fixed(s.speed),'M/S',cyan)
  band(46,219,681,36,s.speed/300,cyan)
  const max=Math.max(...s.pods)
  text('THRUST',49,260,26,ice,'left')
  text(Math.round(max*100)+'%',720,260,30,max?cyan:ice,'right')
  for(let i=0;i<4;i++){
   const x=i<2?45:416,y=i%2?297:341
   text(['L2','L1','R2','R1'][i],x,y+7,26,ice,'left')
   band(x+49,y,258,14,s.pods[i],s.pods[i]>.9?amber:cyan)
  }
  rect(40,406,688,3,line)
  text('ROTATION',44,453,32,ice,'left')
  text(fixed(s.spin)+'°/S',719,454,37,s.spin>.5?amber:cyan,'right')
  finish()
 }
 function docking(s){
  bezel(0,512,768,512)
  const target=s.contact
  header(target?.label??'DOCK 01',target?'TRACK':s.guide?'GUIDE ON':'RANGE',amber)
  const d=target?.range??s.dist
  value(distance(d),d>=1000?'KM':'M',amber)
  const closing=target?.closing??s.forward,drift=target?.drift??s.drift
  const safe=closing>=0&&closing<=12
  path([43,227,723,227],line,4)
  const pair=(x,title,n,ok)=>{
   text(title,x,267,30,ice)
   text(n,x,322,52,s.guide&&!ok?amber:white,'center',308)
  }
  pair(195,'CLOSING',fixed(closing),safe)
  pair(570,'DRIFT',fixed(drift),drift<2)
  rect(383,248,3,103,line)
  for(let j=0;j<49;j++)rect(49+j*14,398-j%2*5,3,j%6?14:24,blue)
  let v=385+clamp(closing/50)*330
  rect(385,386,79,7,green)
  path([v-13,362,v,385,v+13,362],safe?cyan:amber,1,true)
  text('−50',48,456,26,ice,'left');text('0   M/S',385,456,27,ice);text('+50',721,456,26,ice,'right')
  finish()
 }
 function scope(s){
  if(!s.guide){
   c.save()
   c.beginPath();c.rect(0,0,768,512);c.clip()
   contours(c,s)
   finish()
   return
  }
  bezel(0,0,768,512)
  const ok=s.aim<=8&&Math.abs(s.roll)<=10&&s.drift<2&&s.forward>=0&&s.forward<=12
  const aligned=Math.abs(s.offset.x)<=22&&Math.abs(s.offset.y)<=9
  rect(207,18,354,49,'#12457c')
  text('DOCK  01',384,44,33,white)
  const x=384,y=255
  c.save();c.translate(x,y)
  for(let d=1;d<=3;d++)arc(0,0,d*50,d===3?ice:line,2.5)
  ticks(72,i=>{
   const a=tau*i/72,u=Math.sin(a),v=-Math.cos(a)
   const r=i%6?156:144
   path([u*r,v*r,u*164,v*164],i%6?blue:cyan,i%6?2:4)
  })
  for(const d of [-1,1]){
   path([d*38,0,d*175,0],blue)
   path([0,d*31,0,d*150],blue)
   arc(0,0,175,cyan,4,d*pi/2-.28,d*pi/2+.28)
  }
  c.rotate(-s.roll*pi/180)
  const q=aligned?green:amber
  for(const a of [-1,1])for(const b of [-1,1])
   path([a*46,b*34,a*71,b*34,a*71,b*16],q,5)
  let dx=clamp(-s.offset.x/22*71,121),dy=clamp(s.offset.y/9*34,105)
  path([dx-19,dy,dx+19,dy],white,5);path([dx,dy-19,dx,dy+19],white,5)
  arc(dx,dy,12,q,4)
  c.restore()
  for(const sign of [-1,1]){
   const left=sign<0,X=x+sign*252
   text(left?'X / M':'Y / M',X,224,26,ice)
   const val=fixed(left?s.offset.x:s.offset.y)
   text(val,X,275,40,!aligned?amber:cyan,'center',153)
   ticks(8,i=>rect(X-56+i*15,319,10,5,blue))
  }
  const status=!aligned?'OFFSET':s.forward>12||s.forward<0||s.drift>=2?'CHECK VEL':!ok?'ATTITUDE':'ALIGNED'
  text(status,384,455,30,ok&&aligned?green:amber)
  finish()
 }
 function auxiliary(s){
  bezel(768,512,240,438)
  rect(14,15,212,44,'#104681')
  text('DRIVE',120,40,37,white)
  for(let i=0;i<4;i++){
   const a=i<2?-1:1,b=i%2?-1:1,q=s.pods[i]
   path([120,209,120+a*67,209+b*72],blue,14)
   arc(120+a*67,209+b*72,33,q>.02?amber:cyan,7)
   arc(120+a*67,209+b*72,19,q>.02?white:blue,14)
  }
  path([120,162,142,211,120,250,98,211,120,162],white,4,true)
  band(16,350,213,12,Math.max(...s.pods),amber)
  text('SA-23E',120,398,32,ice)
  finish()
  bezel(1024,512,240,360)
  text('MODE',120,45,37,ice)
  rect(12,78,216,85,s.inertial?'#663512':'#096061')
  text(s.inertial?'INERT':'DIRECT',120,125,46,s.inertial?amber:green)
  text('RCS',120,226,35,ice)
  band(20,271,205,10,s.spin/60,s.spin>0?amber:cyan)
  finish()
 }
 let last=-1,scopeKey='',driveKey='',trackingKey=''
 return {material,update(s,now){
  if(now-last<42&&now>last)return
  last=now
  // Only redraw instruments whose inputs changed since the last sample.
  const view=s.guide?[s.guide,s.aim,s.roll,s.forward,s.drift,s.offset.x,s.offset.y].join('/'):
   [s.port.x,s.port.y,s.port.z,s.inverse.x,s.inverse.y,s.inverse.z,s.inverse.w,s.stationAngle,s.gateEnergy,s.wingTime,s.clock,s.contact?.id,
    s.target?.visible?s.target.children[0].rotation.z:null].join('/')
  const power=[s.inertial,fixed(s.speed),fixed(s.spin),s.spin>.5,...s.pods].join('/')
  const dest=s.contact
  const track=[s.guide,dest?.label,dest?.range??s.dist,dest?.closing??s.forward,dest?.drift??s.drift].join('/')
  if(view===scopeKey&&power===driveKey&&track===trackingKey)return
  if(view!==scopeKey){scope(s);scopeKey=view}
  if(power!==driveKey){propulsion(s);auxiliary(s);driveKey=power}
  if(track!==trackingKey){docking(s);trackingKey=track}
  map.needsUpdate=true
 }}
}
