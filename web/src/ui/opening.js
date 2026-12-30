// Runs before the module graph and before the embedded models in the offline build.
;(()=>{
 const first=document.getElementById('opening'),template=first.cloneNode(true)
 window.b5Title=show
 show(first,document.getElementById('openingMode').value)
 function show(layer,mode='full',replay=false){
 if(!layer){
  layer=template.cloneNode(true)
  document.body.prepend(layer)
 }
 if(mode==='off')layer.classList.add('off')
 const progress=document.getElementById('progress')
 const keys=new AbortController()
 const events={signal:keys.signal,capture:true}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const start=performance.now()
 let skip=reduced.matches||mode==='off',preview=0,settleUntil,departed=null,hideHint
 const wait=setTimeout(()=>{
  if(departed===null)progress.textContent='Preparing station…'
 },5000)
 function dismiss(fadeIn=false){
  keys.abort()
  clearTimeout(hideHint);clearTimeout(wait)
  layer.remove()
  window.b5Opening=null
  if(fadeIn)for(const el of document.querySelectorAll("header,#glass,#prompt"))el.animate({opacity:[0,1]},380)
 }
 function requestSkip(){
  skip=true
  layer.classList.add('skip')
  if(departed===null)progress.textContent='Preparing station…'
 }
 layer.addEventListener('click',requestSkip,events)
 layer.addEventListener('pointermove',()=>{
  layer.classList.add('hint')
  clearTimeout(hideHint)
  hideHint=setTimeout(()=>layer.classList.remove('hint'),1650)
 },events)
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.code==='F5'||e.code==='F11'||e.code==='F12')return
  e.stopImmediatePropagation()
  if(['Space','Enter','Escape'].includes(e.code)){
   e.preventDefault();requestSkip()
  }
 },events)
 function fail(){
  const prompt=document.getElementById('prompt')
  if(!prompt.textContent.includes('unavailable'))prompt.textContent='Station startup failed. Reload to try again.'
  dismiss()
 }
 window.addEventListener('error',e=>{
  if(e.target===window||e.target?.matches?.('script[type="module"]'))fail()
 },events)
 window.addEventListener('unhandledrejection',fail,{signal:keys.signal})
 window.b5Opening={
  fail,replay,
  get preparing(){return departed===null},
  frame(t,preloaded,previews){
   if(skip||reduced.matches){dismiss();return}
   if(departed===null){
    // One pose per frame keeps the title skippable while WebGL uploads.
    // Start the camera clock only after the opening pose is back on screen.
    const poses=mode==='short'?previews.short:previews.full
    if(preview<poses.length)return poses[preview++]
    if(settleUntil===undefined){
     // Give the background ship decoder a bounded head start. An optional
     // model that fails to load can never hold up the flight.
     settleUntil=t+1300
    }
    if(t-start<3550||(!preloaded&&t<settleUntil))return mode==='short'?12:0
    progress.textContent=''
    layer.classList.add('depart')
    departed=t
   }
   const travel=(t-departed)/1000+(mode==='short'?12:0)
   if(replay&&travel>16.1)layer.style.backgroundColor='rgba(0,0,0,'+Math.min(1,(travel-16.1)*1.45)+')'
   if(travel>=16.65){dismiss(true);return}
   return travel
  }
 }
 // One static foreground layer drifts at a different rate from the nebula.
 const c=document.getElementById('starlight').getContext('2d')
 let seed=2262
 const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
 for(let i=0;i<690;i++){
  const x=rand()*1920,y=rand()*1080,v=rand()**6,r=.55+v*1.3
  const tint=i%7?'149,186,255':'255,210,170'
  if(v>.3){
   const gradient=c.createRadialGradient(x,y,0,x,y,r*8)
   gradient.addColorStop(0,'rgba('+tint+',.9)')
   gradient.addColorStop(.24,'rgba('+tint+',.21)')
   gradient.addColorStop(1,'rgba('+tint+',0)')
   c.fillStyle=gradient;c.fillRect(x-r*8,y-r*8,r*16,r*16)
   if(v>.89){c.fillStyle='#badfff66';c.fillRect(x-10,y-.5,20,1);c.fillRect(x-.5,y-7,1,14)}
  }
  c.fillStyle='rgba(237,246,255,'+(.37+.63*v)+')'
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
 }
 }
})()
