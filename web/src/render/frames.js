export const hasFrameLimit=mode=>mode==='limit'||mode==='sync-limit'

// Keep one callback chain across setting changes. Refresh modes follow the
// browser clock. The other modes submit independently, with at most two
// outstanding frames and a timer to sleep between capped submissions.
export function startFrames(tick,gl,setting,menu,cinematic,limit=document.getElementById('fpsLimit')){
 const tasks=new MessageChannel(),queue=[]
 const post=()=>tasks.port2.postMessage(0)
 let mode,rate,pulses=0,due=0
 function reset(){
  for(const fence of queue)gl.deleteSync(fence)
  queue.length=0
  pulses=due=0
 }
 function frame(stamp){
  const suspended=document.hidden||gl.isContextLost()
  if(suspended||menu.open){
   reset()
   if(!suspended)tick(performance.now()) // Update the paused simulation clock.
   requestAnimationFrame(frame)
   return
  }
  // During the title, present one camera pose per display refresh. Preserve
  // slower settings and leave the user's unlocked flight setting untouched.
  let next=setting.value
  if(cinematic()){
   if(next==='0')next='1'
   else if(next==='limit')next='sync-limit'
  }
  const fps=hasFrameLimit(next)?limit.valueAsNumber:0
  if(mode!==next||rate!==fps){
   reset()
   mode=next
   rate=fps
  }
  const synced=mode!=='0'&&mode!=='limit'
  if(synced){
   // A queued task can outlive a switch to VSync. Only paint on refresh.
   if(stamp===undefined||(!rate&&++pulses<Number(mode))||stamp+.2<due){
    requestAnimationFrame(frame)
    return
   }
   pulses=0
  }else{
   const wait=due-performance.now()
   if(wait>.1){
    setTimeout(post,Math.floor(wait))
    return
   }
   if(queue.length>=2){
    if(gl.clientWaitSync(queue[0],0,0)===gl.TIMEOUT_EXPIRED){
     setTimeout(post,1)
     return
    }
    gl.deleteSync(queue.shift())
   }
  }
  const now=performance.now()
  if(rate){
   // Carry fractional milliseconds and uneven refresh ratios forward.
   // Drop missed frames after a stall instead of rendering a catch-up burst.
   const period=1000/rate,clock=synced?stamp:now
   if(!due||clock-due>=period)due=clock
   due+=period
   // Limit how much of a late timer can be made up on the next frame.
   if(!synced)due=Math.max(due,clock+period*.6)
  }
  tick(now,stamp)
  if(synced)requestAnimationFrame(frame)
  else{
   const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   if(fence){queue.push(fence);gl.flush()}
   post()
  }
 }
 tasks.port1.onmessage=()=>frame()
 requestAnimationFrame(frame)
}
