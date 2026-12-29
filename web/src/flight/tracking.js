// Optional receive-only connection to the separately launched loopback adapter.
export function headTracker(inputs,status){
 let stream,last=-Infinity
 const raw=[0,0,0],zero=[0,0,0],angles=[0,0,0]
 function set(text){if(status.textContent!==text)status.textContent=text}
 function connect(){
  if(!inputs.tracker.checked){
   stream?.close();stream=null;last=-Infinity;zero.fill(0);set('Tracking off');return
  }
  if(stream)return
  set('Waiting for OpenTrack.cmd')
  stream=new EventSource('http://127.0.0.1:4243/pose')
  stream.onopen=()=>set('Bridge connected · Waiting for OpenTrack')
  stream.onerror=()=>set('Waiting for OpenTrack.cmd on this PC')
  stream.onmessage=e=>{
   const sample=e.data.split(',').map(Number)
   if(sample.length!==3||!sample.every(Number.isFinite))return
   for(let i=0;i<3;i++)raw[i]=sample[i]
   last=performance.now();set('Receiving head rotation · T to recenter')
  }
 }
 inputs.tracker.addEventListener('input',connect)
 connect()
 return {recenter(){for(let i=0;i<3;i++)zero[i]=raw[i]},
  update(dt){
   const live=performance.now()-last<360
   if(!live&&stream?.readyState===1)set('Bridge connected · Waiting for OpenTrack')
   const k=live?+inputs.headGain.value*Math.PI/180:0
   for(let i=0;i<3;i++){
    const degrees=((raw[i]-zero[i]+540)%360)-180
    angles[i]+=(k*degrees-angles[i])*(1-Math.exp(-24*dt))
   }
   return angles
  }}
}
