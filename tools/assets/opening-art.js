// Offline title render. Input paths from the bundled SVG share a 1000 x 567 artboard.
// Extrude each outline and light its bevel from a chamfer distance field.
function openingArt(paths){
 const canvas=document.createElement('canvas')
 const c=canvas.getContext('2d',{willReadFrequently:true})
 let state=2262
 const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const clip=x=>Math.min(1,Math.max(0,x)),g=x=>Math.exp(-x*x)
 function ramp(stops,q){
  let k=1
  while(k<stops.length-1&&stops[k][0]<q)k++
  const a=stops[k-1],b=stops[k],u=clip((q-a[0])/(b[0]-a[0]))
  return [1,2,3].map(i=>a[i]+(b[i]-a[i])*u)
 }
 function metal(gold){
  const s=3,w=canvas.width=1000*s,h=canvas.height=567*s
  c.scale(s,s);c.lineJoin='round'
  const path=new Path2D(paths[gold?1:2])
  c.fillStyle='#fff';c.fill(path)
  if(!gold){c.fillStyle='#000';c.fill(new Path2D(paths[3]))}
  const im=c.getImageData(0,0,w,h),pixels=im.data
  const d=new Float32Array(w*h)
  for(let k=0;k<d.length;k++)d[k]=pixels[k*4+3]/255*100
  for(let k=w;k<d.length;k++){
   if(d[k])d[k]=Math.min(d[k],d[k-w]+1,d[k-1]+1,d[k-w+1]+1.414,d[k-w-1]+1.414)
  }
  for(let k=d.length-w-1;k>=0;k--){
   if(d[k])d[k]=Math.min(d[k],d[k+w]+1,d[k+1]+1,d[k+w+1]+1.414,d[k+w-1]+1.414)
  }
  const brass=[[0,170,92,22],[.045,255,196,77],[.125,255,226,133],[.168,255,249,201],[.235,255,213,94],[.34,213,122,23],[.42,250,176,46],[.54,255,226,119],[.668,244,167,49],[.72,225,133,24],[.814,255,205,79],[.915,255,239,172],[.978,255,212,107],[1,205,122,40]]
  const cobalt=[[0,105,134,239],[.17,66,77,176],[.36,54,54,135],[.49,44,43,115],[.52,30,29,82],[.64,36,37,108],[.95,66,66,171],[1,97,106,203]]
  const silver=[[0,255,254,229],[.12,204,210,220],[.4,123,117,140],[.55,255,224,142],[.73,191,174,145],[1,247,227,178]]
  const line=Array.from({length:h},()=>rnd()-.5)
  for(let k=0;k<d.length;k++){
   if(!d[k])continue
   const x=(k%w)/s,y=Math.floor(k/w)/s,j=k*4
   const t=gold?(y+9*Math.sin(x*.012+1)) /567:(y-230)/89
   let rgb=ramp(gold?brass:cobalt,t)
   const dist=d[k]/s
   const bevel=gold?7:2.45
   const nx=d[k-4]-d[k+4]+.33*(d[k-7]-d[k+7])
   const ny=d[k-4*w]-d[k+4*w]+.33*(d[k-7*w]-d[k+7*w])
   const length=Math.hypot(nx,ny)||1,ax=nx/length,ay=ny/length
   const light=clip(.53-.4*ay-.28*ax)
   const flare=g((ax+.56)*7)*Math.max(0,-ay)+.64*g((ay-.41)*13)*Math.max(0,ax)
   const edge=ramp(silver,t+.08*ax)
   if(!gold){
    let u=pixels[j]/255
    for(let i=0;i<3;i++)rgb[i]+=u*(edge[i]-rgb[i])
   }
   let power=gold?1-.25*g((y-330)/17):1-.16*g((x-421)/170)
   const fine=(rnd()-.5)*5+line[Math.floor(k/w)]*3
   for(let i=0;i<3;i++){
    let v=power*(rgb[i]+fine)
    if(dist<bevel){
     const f=dist/bevel
     const spec=.6*light+.26*g((f-.24)*10)+.22*flare+light*.25
     v=(gold?[255,174,73]:[226,228,247])[i]*(.16+spec)+flare*107+(f<.18?63:0)
     if(f>.78)v*=.51
    }else{
     v+=54*g((dist-bevel-.6)*1.4)
     v+=gold?21*g((x+y*.38-561)/100):10*Math.cos(x*.023)
    }
    pixels[j+i]=v
   }
  }
  c.clearRect(0,0,1000,567)
  const depth=gold?8:5
  for(let i=depth*s;i>0;i--){
   c.save();c.translate(i/s*.28,i/s)
   const sheen=i/s
   c.fillStyle=gold?('rgb('+(68+55*g(sheen-5))+',37,12)'):('rgb('+(41+32*g(sheen-2))+',33,52)')
   c.strokeStyle=gold?'#441f09':'#161229';c.lineWidth=1.5
   c.stroke(path);c.fill(path);c.restore()
  }
  const top=document.createElement('canvas');top.width=w;top.height=h
  top.getContext('2d').putImageData(im,0,0)
  c.drawImage(top,0,0,1000,567)
  return canvas.toDataURL('image/webp',.96).split(',')[1]
 }
 function sky(){
  const w=canvas.width=2400,h=canvas.height=1350
  const noise=Float32Array.from({length:65536},()=>rnd())
  function n(x,y){
   let i=Math.floor(x),j=Math.floor(y)
   x-=i;y-=j;x=x*x*(3-2*x);y=y*y*(3-2*y)
   i=(i+j*257)&65535
   return (noise[i]*(1-x)+noise[(i+1)&65535]*x)*(1-y)+(noise[(i+257)&65535]*(1-x)+noise[(i+258)&65535]*x)*y
  }
  function gas(x,y){
   let r=0,amp=.54
   for(let i=0;i<8;i++){
    r+=amp*n(x,y);amp*=.48
    const k=x;x=1.82*x-.92*y+8;y=.92*k+1.82*y
   }
   return r
  }
  const img=c.createImageData(w,h),data=img.data
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=(i-w/2)/h,y=(j-h/2)/h
   const a=gas(5*x+33,4*y+18)
   const b=y+.38*x+.085*Math.sin(x*4)+.19*(a-.48)
   const f=gas(4*x+a,10*b+a*1.5),q=gas(7*x+1.6*f,26*b+a+2*f)
   const u=b+(f-.56)*.145
   const strength=clip(.85-Math.abs(x)*.23)*(.39+.61*clip(3.8*Math.abs(x)))
   const fog=clip((q+f-.63)*1.52)
   const primary=g((u-.1)*6)*strength*(.2+fog*fog)
   const spine=g((u-.065)*27)*strength*clip((q-.42)*3)**2
   const violet=g((u+.055)*9)*strength*(.35+f*f*2)
   const ember=g((u+.169)*25)*clip((a+q-.85)*2.9)*strength
   const veil=g((y-.3*x+.28+(q-.5)*.095)*16)*clip((f-.49)*3)*.4
   const grain=(rnd()-.5)*3,tint=n(5*x,10*y)
   const k=(i+j*w)*4
   data[k]=2+grain+primary*14+violet*29+ember*92+veil*32+spine*53
   data[k+1]=2+grain+primary*(29+28*tint)+violet*12+spine*145+ember*12+veil*25
   data[k+2]=7+grain+primary*119+violet*81+spine*155+ember*34+veil*114
   data[k+3]=255
  }
  c.putImageData(img,0,0)
  for(let i=0;i<6300;i++){
   const x=rnd()*w,y=rnd()*h,v=rnd()**5,size=.3+v*.95
   c.fillStyle='rgba(210,222,255,'+(.16+v*.67)+')'
   c.beginPath();c.arc(x,y,size,0,Math.PI*2);c.fill()
  }
  return canvas.toDataURL('image/webp',.93).split(',')[1]
 }
 return {gold:()=>metal(true),letters:()=>metal(false),sky}
}
