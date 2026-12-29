const ice='#8eeafa',orange='#ffc072',pale='#e4faff',dim='#548699'
export function instruments(c,W,H,state){
 const {speed,dist,ship,drift,aim,roll,guide,walk,external,hidden,marker,caption,rate,forward,velocity,near}=state
 c.clearRect(0,0,W,H)
 if(hidden&&!state.markerOnly||state.freeCam&&!marker)return
 let w=W/2,h=H/2,u=Math.min(W/1440,H/810),b=H*.86
 function poly(pts,fill,stroke,width=1){
 c.beginPath();for(let [x,y] of pts)c.lineTo(x,y);if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
 }
 function line(x,y,X,Y,col,width=1){poly([[x,y],[X,Y]],null,col,width)}
 function txt(str,x,y,size,col=ice,align='center'){
 c.font='bold '+size+'px Consolas,monospace';c.textAlign=align;c.fillStyle=col;c.fillText(str,x,y)
 }
 function arc(x,y,r,col,width=1,a=0,d=Math.PI*2){c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.arc(x,y,r,a,d);c.stroke()}
 function plate(pts){
 let g=c.createLinearGradient(0,H*.78,0,H)
 ;['#596579','#2a3444','#121722','#070912','#171c26'].forEach((col,i)=>g.addColorStop(i/4,col))
 poly(pts,g,'#05080e',6);poly(pts,null,'#687686',1)
 }
 if(!walk&&!external&&!state.seated&&!state.markerOnly){
 for(let s of [-1,1]){
 c.save();if(s<0){c.translate(W,0);c.scale(-1,1)}
 let pts=[[.263*W,-4],[.054*W,.392*H],[.105*W,.84*H]]
 poly(pts,null,'#03060c',46*u);poly(pts,null,'#465265',33*u);poly(pts,null,'#151c29',30*u);poly(pts,null,'#070c14',19*u)
 poly([[0,.33*H],[.054*W,.39*H]],null,'#0d1119',32*u)
 for(let j=0;j<4;j++){
 let x=.054*W+j*.012*W,y=H*(.39+j*.106)
 arc(x,y,6*u,'#03050a',5*u);arc(x,y,4*u,'#707987',1.5*u)
 }
 plate([[-6,H*.71],[W*.19,H*.829],[W*.34,H*.89],[W*.4,H+6],[-6,H+6]])
 for(let n=0;n<9;n++){
 let x=(.255-.021*n)*W,y=(.01+.0394*n)*H
 line(x-6*u,y-5*u,x+6*u,y+5*u,'#788195',1.5*u)
 arc(x,y,2.8*u,'#131925',3*u)
 }
 for(let j=0;j<14;j++)line(8+j*7*u,H*.755+j*4*u,8+j*7*u,H*.802+j*4*u,'#050911',4*u)
 c.restore()
 }
 c.save();c.translate(w,H);c.scale(u,u)
 plate([[-595,4],[-543,-113],[-220,-109],[-177,-149],[177,-149],[220,-109],[543,-113],[595,4]])
 for(let j of [-1,1]){
 c.save();c.scale(j,1)
 plate([[178,0],[201,-107],[517,-104],[552,1]])
 poly([[223,-91],[461,-91],[486,-5],[208,-5]],'#05131e','#4e6a75',2)
 for(let k=0;k<5;k++){line(482+k*3,-76+k*14,505+k*3,-76+k*14,'#03070c',10)
 if(!hidden)line(484+k*3,-77+k*14,503+k*3,-77+k*14,k===1?orange:k<3?ice:dim,4)}
 c.restore()
 }
 poly([[-168,-131],[168,-131],[188,0],[-188,0]],'#041421','#61869a',2)
 // Left and right pod pairs mirror the fighter as seen from behind.
 for(let side=0;side<2;side++)for(let top=0;top<2;top++){
  const p=state.pods[side*2+top],x=side?82:-143,y=top?-135:-125
  line(x,y,x+61,y,'#07121d',7)
  for(let j=0;j<8;j++){
   const u=x+7.67*j
   line(u,y,u+5.85,y,j<p*8?(j>=6?'#e3faff':'#5dcfff'):'#284154',4)
  }
 }
 txt('THRUST',0,-126,13,ice)
 if(!hidden){
 for(let y=-126;y<0;y+=4)line(-167,y,167,y,'#80cdf408')
 txt('VELOCITY',-442,-69,14,ice,'left');txt(speed.toFixed(1),-443,-32,33,pale,'left');txt('M/S',-244,-32,14,ice,'right')
 txt('DOCK  01     /     RANGE',242,-69,14,orange,'left');txt(dist>999?(dist/1000).toFixed(2):dist.toFixed(1),242,-32,33,pale,'left');txt(dist>999?'KM':'M',446,-32,14,ice,'right')
 for(let k=0;k<31;k++){let x=-441+k*6.45;line(x,-22,x,-15,k<speed/8?ice:dim,4);line(-x,-22,-x,-15,k<dist/220?orange:dim,4)}
 for(let j=1;j<4;j++){c.beginPath();c.ellipse(0,-60,j*27,j*14,0,0,Math.PI*2);c.strokeStyle=dim;c.stroke()}
 for(let i of [-1,1]){line(-84,-60,84,-60,dim);line(-56,-60-31*i,56,-60+31*i,dim)}
 let k=68/Math.max(1,dist),x=ship.x*k,y=ship.z*k*.52
 line(x,y-60,x,y-60-ship.y*k*.5,ice);arc(x,y-60-ship.y*k*.5,3,orange,3)
 poly([[-8,-55],[0,-66],[8,-55],[0,-59]],ice)
 txt('SA-23E',-150,-105,14,pale,'left');txt(state.spin>.1?state.spin.toFixed(1)+'°/S':state.inertial?'INERTIAL':'DIRECT',150,-105,14,orange,'right')
 txt('DRIFT',-151,-57,12,dim,'left');txt(drift.toFixed(1),-151,-37,16,ice,'left')
 txt('ROLL',151,-57,12,dim,'right');txt(roll.toFixed(0)+'°',151,-37,16,ice,'right')
 }
 c.restore()
 }
 c.shadowColor='#000';c.shadowBlur=4
 if(state.turned&&!marker){c.shadowBlur=0;return}
 if(walk){arc(w,h,1.6,pale,2)}
 else if(!state.turned&&!state.freeCam&&!state.markerOnly){
 if(state.seated){
  // Collimated aiming mark and roll cue. Leave the centre clear for
  // the docking tunnel and keep the approaching target behind the ticks.
  c.save();c.translate(w,h);c.scale(u,u)
  for(const dark of [true,false]){
   const col=dark?'#05131de3':ice,t=dark?4:1.55
   for(const a of [-1,1]){
    line(a*13,0,a*30,0,col,t)
    line(a*30,-3,a*30,3,col,t)
    const start=a>0?0:Math.PI
    arc(0,0,18,col,t,start-.59,start+.59)
    line(a*6,10,0,6,col,t)
   }
   arc(0,0,1.1,dark?col:pale,t)
  }
  if(state.spin>.1&&!guide)txt('C   '+state.spin.toFixed(1)+'°/S',0,40,13,ice)
  if(guide){
   const col=Math.abs(roll)>10?orange:ice
   c.rotate(-roll*Math.PI/180)
   for(const a of [-1,1]){
    line(a*44,0,a*65,0,col,2);line(a*65,0,a*65,-6,col,2)
   }
  }
  c.restore()
 }else{
  for(let s of [-1,1]){
   line(w+s*12,h,w+s*26,h,ice,1.5)
   line(w+s*12,h,w+s*12,h+5,ice,1.5)
  }
  arc(w,h,1.4,ice,2)
  if(state.spin>.1)txt('C   /   '+state.spin.toFixed(1)+'°/S',w,h+46,12,ice)
 }
 if(velocity)arc(...velocity,6,ice,1.4)
 if(external)txt(speed.toFixed(1)+' M/S'+(state.contact?'':'     •     '+dist.toFixed(0)+' M'),w,H-35,15)
 }
 if(marker){
 let [x,y,off]=marker,r=12
 if(state.seated&&!state.turned){
  if(y>H*.535){y=H*.535;off=true}
  if(!off&&Math.hypot(x-w,y-h)<14*u)r=35*u
 }
 poly([[x-r,y],[x,y-r],[x+r,y],[x,y+r],[x-r,y]],null,orange,1.7)
 const label=(off?'TURN   •   ':'')+caption
 const size=Math.min(15,Math.max(11,13*u)),margin=Math.min(w,label.length*size*.32+8)
 txt(label,Math.min(W-margin,Math.max(margin,x)),y+(r>20?r+17:32),size,orange)
 }
 if(state.markerOnly){c.shadowBlur=0;return}
 if(guide&&state.seated){
  const top=W*.47-228*u<405?Math.max(.112*H,H*.03+54+47*u):H*.112
  c.save();c.translate(w,top);c.scale(u,u)
  poly([[-228,-47],[228,-47],[228,-21],[195,34],[-195,34],[-228,-21]],'#03101cce','#448499',1.25)
  line(-221,-16,221,-16,'#3e6a80',1)
  const cue=(x,label,val,ok)=>{
   txt(label,x,0,13,dim)
   txt(val,x,20,16,ok?pale:orange)
  }
  const val=x=>Math.abs(x)>999?(x/1000).toFixed(2)+' KM':x.toFixed(1)+' M'
  txt('DOCK 01    /    '+(dist>650?'APPROACH':'FINAL')+'    /    '+val(dist),0,-27,15,ice)
  cue(-151,'X',val(state.offset.x),Math.abs(state.offset.x)<=22)
  cue(-76,'Y',val(state.offset.y),Math.abs(state.offset.y)<=9)
  cue(0,'ANGLE',aim.toFixed(1)+'°',aim<=8)
  cue(76,'ROLL',roll.toFixed(1)+'°',Math.abs(roll)<=10)
  cue(151,'M/S',forward.toFixed(1),forward<=12&&forward>=0)
  c.restore()
 }else if(guide&&!walk){
 let y=H*.15
 c.fillStyle='#041322cc';c.fillRect(w-206,y-18,412,55)
 txt('DOCK 01    X '+state.offset.x.toFixed(0)+'    Y '+state.offset.y.toFixed(0)+'    Z '+ship.z.toFixed(0)+' M',w,y,14,orange)
 txt('ANGLE '+aim.toFixed(1)+'°    ROLL '+roll.toFixed(1)+'°    CLOSING '+forward.toFixed(1)+' M/S',w,y+23,13,ice)
 }
 if(state.corridor)for(const corners of state.corridor){
  for(let i=0;i<4;i++){
   const [x,y]=corners[i]
   for(const j of [1,3]){
    const [endX,endY]=corners[(i+j)%4]
    line(x,y,x+(endX-x)*.21,y+(endY-y)*.21,state.wait?'#ffb55fce':'#8df9dbd1',1.6)
   }
  }
 }
 if(state.vector&&marker){
  const [x,y]=state.vector
  const a=Math.atan2(y-marker[1],x-marker[0])
  if(Math.hypot(y-marker[1],x-marker[0])>12){
   line(marker[0],marker[1],x,y,orange,1.6)
   for(let s of [-1,1])line(x,y,x-8*Math.cos(a+s*.49),y-8*Math.sin(a+s*.49),orange,1.6)
  }
 }
 if(state.intercept){
  const [x,y]=state.intercept
  arc(x,y,8,ice,1.6)
  txt('LEAD  '+state.eta.toFixed(1)+' S',x,y-16,12,ice)
 }
 if(state.warning)txt('COLLISION   /   '+state.warning.toFixed(1)+' S',w,H*.265,18,'#ff724b')
 if(state.alert)txt(state.alert.toUpperCase(),w,H*.09,Math.max(11,Math.min(17*u,W/40)),state.closed?'#ff8064':orange)
 if(guide&&(state.wait||state.cleared))txt(state.closed?'PORT CLOSED':state.wait?'HOLD   •   194 M':'CLEARED   /   AXIAL 01',w,H*.31,15,state.wait?orange:'#6efbb8')
 if(rate)txt(rate+' FPS',W-12,H*.12,12,ice,'right')
 c.shadowBlur=0
}
