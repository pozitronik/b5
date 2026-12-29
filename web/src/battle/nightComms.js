// The flight clock drives both voice activity and the little four-pose
// monitors. No timers or microphone input, including on a reverse seek.
import {hasAsset} from '../assets.js'
import {loadBinary} from '../resources.js'

const signals='sounds/night-signals.json'
const portraits=hasAsset(signals)&&hasAsset('textures/night-comms.webp')
const readyRoom=hasAsset(signals)&&hasAsset('textures/night-scramble.webp')
export const hasComms=portraits||readyRoom
const {calls,mollari,scramble,sheridan}=hasComms?await (await loadBinary(signals)).json():{calls:[]}

const crew=[
 ['SHERIDAN','COMMAND'],['IVANOVA','COMMAND'],['CORWIN','OPS'],
 ["NA'KAL","G'TOK"],['LANTZ','EARTH'],['MOLLARI','CENTAURI'],
 ['ZETA LEADER','ZETA 01'],['ZETA LEADER','ZETA 01']
]
const clamp=x=>Math.min(1,Math.max(0,x))
const tint=['#81dfff','#81dfff','#81dfff','#ffac74','#c2cced','#e5aaff','#ffd27a','#ffd27a']
const tx=calls.map(([start,end,id,levels])=>({
 start,end,id,levels,side:id===0||id===6||id===7?0:1
}))
// Keep the same channel open for short pauses. During a handoff the
// outgoing image loses carrier as the other receiver lights up.
for(let i=0;i<tx.length;i++){
 const call=tx[i],prev=tx[i-1],next=tx[i+1]
 if(prev&&prev.id!==call.id&&prev.end>call.start&&prev.side===call.side)call.side=1-prev.side
 call.on=call.start-.075
 call.off=call.end+.30
 if(next?.id===call.id&&next.start-call.end<1.05){
  call.off=next.start
  call.hold=true
 }
 if(prev?.hold)call.on=call.start
}
// Hold the Narn link through each of Sheridan's questions. Only
// Na’Kal's own replies drive his meter and mouth.
const [first,reply,gate]=tx.filter(call=>call.id===3)
if(first&&reply&&gate){
 first.on=5
 first.off=reply.on=reply.start
 first.hold=true
 gate.on=134.092
 gate.off=140.431
}
// Mollari stays on the receiving end of Sheridan's order until the
// screen disconnects. Only his own line drives this channel's meter.
const channel=tx.find(call=>call.id===5)
if(channel){
 channel.on=mollari.poses[0][0]*1001/24000
 channel.off=mollari.disconnect*1001/24000
}
const frameAt=t=>Math.floor(t*24000/1001+1e-6)
function listeningPose(frame){
 for(let i=mollari.poses.length-1;i>=0;i--){
  const [at,tile]=mollari.poses[i]
  if(frame>=at)return tile
 }
 return mollari.poses[0][1]
}
let screen,pilots
export async function prepareComms(){
 if(screen||pilots||!hasComms)return
 const source=portraits&&document.getElementById('nightFaces')
 const room=readyRoom&&document.getElementById('nightScramble')
 await Promise.all([source,room].filter(Boolean).map(image=>{
  image.src=image.dataset.src
  return image.decode()
 }))
 pilots=room
 if(!source)return
 const map=document.createElement('canvas')
 map.width=source.naturalWidth;map.height=source.naturalHeight
 const c=map.getContext('2d')
 c.drawImage(source,0,0)
 const pixels=c.getImageData(0,0,map.width,map.height),p=pixels.data
 // Slightly lift dark recesses and quantise the video feed once. Retain
 // the different colours of the Narn bridge and the red flight lights.
 for(let i=0;i<p.length;i+=4){
  const gain=1.26+.48*(1-(p[i]+2*p[i+1]+p[i+2])/1020)
  p[i]=Math.round(p[i]*gain*.88/6)*6
  p[i+1]=6+Math.round(p[i+1]*gain*.96/6)*6
  p[i+2]=11+Math.round(p[i+2]*gain/6)*6
 }
 c.putImageData(pixels,0,0)
 screen=map
}

function bezel(c,x,y,w,h,r){
 c.beginPath()
 c.moveTo(x+r,y);c.lineTo(x+w,y);c.lineTo(x+w,y+h-r)
 c.lineTo(x+w-r,y+h);c.lineTo(x,y+h);c.lineTo(x,y+r);c.closePath()
}
function monitor(c,call,t,w,h,guide,scale,margin){
 const {start,end,on,off,hold,id,side,levels}=call
 const active=t>=start&&t<end
 const y=guide&&side?Math.ceil(68*Math.max(.62,Math.min(w/1920,h/1080))):margin
 const alpha=(on===start?1:clamp((t-on)/.095))*(hold?1:clamp((off-t)/.22))
 const bin=Math.floor((t-start)*12)
 const level=k=>k<0||k>=levels.length?0:parseInt(levels[k],16)
 const strength=active?(level(bin)*2+level(bin-1))/3:0
 const frame=frameAt(t)
 // Both of Sheridan's reactions play at the episode's own frame rate.
 const take=id===0&&sheridan.find(shot=>frame>=shot.first&&frame<shot.after+2)
 const tile=take?take.tile+Math.min(frame,take.after-1)-take.first:
  call===channel?listeningPose(frame):4*id+(strength<5?0:strength<9?1:strength<12.5?2:3)
 const s=screen.width/4
 panel(c,side?w-margin-Math.round(166*scale):margin,y,scale,alpha,152,146,tint[id],
  crew[id],active?strength*.65:-1,t,()=>{
   c.drawImage(screen,s*(tile%4),s*Math.floor(tile/4),s,s,7,28,152,152)
  })
}
function panel(c,x,y,scale,alpha,pw,ph,accent,[label,header],meter,t,feed){
 const width=pw+14,height=ph+61
 c.save()
 c.translate(x,y)
 c.scale(scale,scale)
 c.globalAlpha*=alpha
 bezel(c,0,0,width,height,13)
 const edge=c.createLinearGradient(0,0,width*.81,height)
 edge.addColorStop(0,'#95adbb');edge.addColorStop(.27,'#304357')
 edge.addColorStop(.69,'#1d2a3b');edge.addColorStop(1,'#8897a8')
 c.fillStyle=edge;c.fill()
 bezel(c,2,2,width-4,height-4,12);c.fillStyle='#080f1c';c.fill()
 c.fillStyle='#1c2b3c';c.fillRect(12,5,width-17,19)
 c.fillStyle=accent
 c.fillRect(17,11,6,6)
 c.font='bold 13px "Segoe UI",sans-serif'
 c.textAlign='left';c.textBaseline='middle'
 c.fillText(header,29,15,width-90)
 // An illuminated level ladder above the portrait doubles as a quiet
 // indicator during natural pauses, including when playback is muted.
 for(let j=0;j<10;j++){
  c.fillStyle=j<=meter?accent:'#3b4c60'
  c.fillRect(width-58+5*j,17-j*.74,3,3+j*.74)
 }
 c.save()
 bezel(c,7,28,pw,ph,8);c.clip()
 c.fillStyle='#030910';c.fillRect(7,28,pw,ph)
 feed()
 const glass=c.createLinearGradient(0,28,0,ph+28)
 glass.addColorStop(0,'#7dd6ff30');glass.addColorStop(.25,'#3057a107')
 glass.addColorStop(.65,'#00162705');glass.addColorStop(1,'#010513a0')
 c.fillStyle=glass;c.fillRect(7,28,pw,ph)
 c.fillStyle='rgba(4,9,18,.22)'
 for(let j=28;j<ph+28;j+=3)c.fillRect(7,j,pw,.98)
 c.fillStyle='rgba(155,222,255,.085)'
 c.fillRect(7,25+(t*.59%1)*(ph+5),pw,4)
 c.restore()
 c.fillStyle=accent;c.fillRect(8,ph+35,3,17)
 c.fillStyle='#f3f6fa'
 c.font='bold 17px "Segoe UI",sans-serif'
 c.fillText(label,18,ph+43,pw-19)
 c.restore()
}
export function drawComms(c,w,h,t,guide=false,controls=null){
 if(!screen&&!pilots)return
 const scale=Math.min(w/950,Math.max(.61,Math.min(w/1740,h/1010)))
 const margin=Math.max(10,Math.round(26*scale))
 const frame=frameAt(t)
 if(pilots&&frame>=scramble.first&&frame<scramble.after){
  const i=frame-scramble.first,pw=240,ph=180
  const sw=pilots.naturalWidth/scramble.columns,sh=pilots.naturalHeight/scramble.rows
  const x=w-margin-Math.round((pw+14)*scale)
  let bottom=h
  if(controls){
   const rect=controls.getBoundingClientRect()
   if(rect.right*w/innerWidth>x)bottom=rect.top*h/innerHeight
  }
  panel(c,x,Math.round(bottom-margin-(ph+61)*scale),scale,
   Math.min(1,(i+1)/3,(scramble.after-frame)/3),pw,ph,tint[6],
   ['ZETA SQUADRON','PILOT READY ROOM'],9,t,()=>{
    c.drawImage(pilots,i%scramble.columns*sw,Math.floor(i/scramble.columns)*sh,sw,sh,7,28,pw,ph)
   })
 }
 if(!screen)return
 const shown=[]
 for(let j=tx.length-1;j>=0;j--){
  const call=tx[j]
  if(call.on<=t&&t<call.off&&!shown[call.side]){
   monitor(c,call,t,w,h,guide,scale,margin)
   shown[call.side]=true
  }
 }
}
