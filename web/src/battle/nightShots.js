// Zero-based source frames were measured at their actual presentation times.
// Positive IDs follow effects shots. Negative IDs cover live-action intervals.
import {T,V,pi} from '../render/model.js'
import {gateCentre,path} from './nightRoute.js'
import {rescueView} from './nightRescue.js'
import {inbound,starboard} from './nightJump.js'
import {planetBearing,planetCentre,planetRadius,primusAttitude} from './nightRoute.js'
export const endTime=280.173
export const cuts=[
 [0,-1],[15.473,1],[25.4,-2],[73.865,2],[78.411,3],[88.338,-3],[127.043,4],
 [130.004,5],[132.132,6],[134.092,-4],[140.431,7],[145.395,8],[150.316,-5],
 [152.735,9],[156.447,-6],[167,10],[169.961,-7],[194.611,11],[196.07,12],[197.989,-8],
 [199.073,13],[200.658,14],[202.66,15],[207.415,-9],[208.333,16],[210.835,17],
 [212.295,18],[214.297,-10],[218.593,19],[219.802,20],[221.221,21],[222.972,22],
 [223.932,23],[226.893,-11],[234.984,24],[236.444,25],[237.528,26],[239.03,27],
 [244.994,28],[248.915,29],[256.881,-12],[263.763,30],[266.724,-13],[268.977,31],[endTime,0]]
// Use the same half-open time intervals for the director and the review
// overlay. Source IDs match the shot log even across identical camera holds.
const shotIndex=t=>cuts.findLastIndex(([a])=>a<=Math.min(t,endTime-.0001))
export function drawShotGuide(ctx,w,h,t){
 const id=cuts[shotIndex(t)][1]
 const tint=id>0?'#49e78a':'#ff5a58'
 const scale=Math.max(.62,Math.min(w/1920,h/1080)),edge=Math.round(7*scale)
 ctx.save()
 ctx.fillStyle=tint
 ctx.fillRect(0,0,w,edge);ctx.fillRect(0,h-edge,w,edge)
 ctx.fillRect(0,edge,edge,h-2*edge);ctx.fillRect(w-edge,edge,edge,h-2*edge)
 ctx.translate(w-22*scale,22*scale)
 ctx.scale(scale,scale)
 ctx.textBaseline='middle'
 ctx.textAlign='right'
 ctx.font='600 19px "Segoe UI",sans-serif'
 const label=id>0?'RECREATED':'ADDED',width=Math.ceil(ctx.measureText(label).width)+79
 ctx.fillStyle='rgba(3,9,18,.88)'
 ctx.fillRect(-width,0,width,38)
 ctx.fillStyle='#f0f5ff';ctx.fillText(label,-62,18)
 ctx.fillStyle=tint;ctx.fillRect(-49,0,49,38)
 ctx.font='bold 21px Consolas,monospace'
 ctx.fillStyle='#04111a';ctx.textAlign='center'
 ctx.fillText(String(Math.abs(id)).padStart(2,'0'),-24,20)
 ctx.restore()
}
export const chapters=[
 [0,'Under protection'],[15.473,'Centauri arrival'],[73.865,'Cobra launch'],[127.043,'Defence grid'],
 [140.431,'Narn departure'],[194.611,'First salvo'],[218.593,'Attack run'],[234.984,'Return fire'],
 [248.915,'Escape'],[263.763,'Last stand']]
const rad=pi/180,Y=V(0,1,0),clamp=t=>T.MathUtils.clamp(t,0,1)
const mix=(a,b,u)=>a+(b-a)*u
const at=(o,x=0,y=0,z=0)=>o.localToWorld(V(x,y,z))
const between=(a,b,u)=>a.clone().lerp(b,u)
const evolve=(o,a,b,u)=>at(o,...a.map((v,i)=>mix(v,b[i],u)))
// World bearings of the 03R pan. Once the strut clears the frame, the
// camera holds its position and the aircraft cross its sightline.
const launchDolly=[
 [1880,246.87,-532.56,-271],
 [1892,260.59,-496.39,-266.97],
 [1904,272.55,-454.98,-263.9],
 [1916,278.72,-407.96,-264.59],
 [1928,275.98,-359.9,-274.05],
 [1940,266.72,-318.2,-296.45],
 [1950,254.5,-290.86,-327.94],
 [1959,242.84,-274.6,-371.03],
 [1967,233.71,-265.85,-423.77],
 [1974,227.17,-258.63,-475.02],
 [1978,222.77,-252.95,-500.01],
 [1983,224,-253,-519]
]
const launchLens=[
 [1880,-1.1,43,0],
 [1892,-1.0197,43.1689,0],
 [1904,-0.9314,43.3113,0],
 [1916,-0.8274,43.3453,0],
 [1928,-0.7006,43.0052,0],
 [1940,-0.5444,41.8862,0],
 [1950,-0.3869,39.9995,0],
 [1959,-0.2225,37.2402,0],
 [1967,-0.0643,33.78,0],
 [1974,0.0653,30.2548,0],
 [1978,0.123,28.4387,0],
 [1983,0.164,27,0]
]
const launchPan=[
 [1880,-0.24036,0.5198,-0.81978],
 [1892,-0.25352,0.46421,-0.84867],
 [1904,-0.26339,0.41016,-0.87315],
 [1916,-0.26695,0.35347,-0.89654],
 [1928,-0.2529,0.28245,-0.92534],
 [1940,-.212,.201,-.956],
 [1950,-.14,.126,-.982],
 [1959,-.025,.041,-.999],
 [1967,.155,-.078,-.985],
 [1974,.357,-.207,-.911],
 [1978,0.48023,-0.26629,-0.83575],
 [1983,0.58584,-0.29511,-0.75478],
 [1984,.60165,-.29472,-.7424],
 [1989,.67205,-.2877,-.68233],
 [1996,.73844,-.26829,-.61865],
 [2004,.80131,-.24679,-.54497],
 [2014,.86301,-.22235,-.45362],
 [2024,.90705,-.1982,-.37145],
 [2034,.93634,-.17565,-.304],
 [2043,.95272,-.15861,-.25918],
 [2056,.96537,-.13682,-.22213],
 [2068,.97156,-.1176,-.20551],
 [2082,.97543,-.09396,-.19927],
 [2096,.9789,-.06954,-.19214],
 [2108,.981,-.04749,-.1885],
 [2117,.98282,-.0312,-.18171],
 [2127,.98439,-.016,-.17526]
]
// First salvo camera poses. Angles in degrees, offsets in metres.
const fit=[[5.232465,14.54576,5.92005,31.2779556,-47.5092109,531.7204333],
 [5.627109,14.72244,6.18542,29.2845113,-47.8145189,523.7105241],
 [6.198235,15.30570,7.94191,22.7014608,-47.8350362,503.7064499]]
function firstFire(cam,ship,u){
 const f=u*34,k=f<9?0:1,s=(f-(k?9:0))/(k?25:9)
 const [yaw,pitch,roll,x,y,z]=fit[k].map((v,j)=>mix(v,fit[k+1][j],s))
 const rot=new T.Quaternion().setFromEuler(new T.Euler(pitch*rad,-yaw*rad,-roll*rad,'ZYX')).invert()
 cam.quaternion.copy(ship.quaternion).multiply(rot)
 cam.position.set(-x,y,z).applyQuaternion(cam.quaternion).add(ship.position)
 cam.fov=44.43105
}
export function direct(s,t,cam){
 const {P,N,grid,wing,fx,start,rotor}=s
 const j=shotIndex(t)
 const [begin,id]=cuts[j],age=t-begin
 const u=clamp(age/(cuts[j+1][0]-begin)),smooth=(a,b)=>T.MathUtils.smoothstep(age,a,b)
 const S=(i)=>wing.fleet[i].o
 const base=V(0,0,-2650),dock=V(0,225,150),pier=V(-27,390,119)
 const frame=(eye,aim,fov=44,bank=0,up=Y)=>{
  cam.position.copy(eye);cam.up.copy(up);cam.lookAt(aim);cam.up.copy(Y);cam.rotateZ(bank);cam.fov=fov
 }
 const ship=(o,coords,aim,fov,bank=0)=>frame(at(o,...coords),at(o,...aim),fov,bank,Y.clone().applyQuaternion(o.quaternion))
 const pan=(o,a,b,c,d,fov,bank=0,v=u)=>frame(evolve(o,a,b,v),evolve(o,c,d,v),fov,bank,Y.clone().applyQuaternion(o.quaternion))
 // Look down both firing lanes from just ahead of the Primus.
 const battleWide=()=>{
  // Project the two ends of the five-mile hull and the planet limb
  // together. The Centauri firing line passes just behind this camera.
  const eye=V(-22529,1062,10861)
  const aim=eye.clone().add(V(.949311,-.070695,-.306285))
  frame(eye,aim,36.61,-.166+.126*T.MathUtils.smoothstep(t,196.07,198.15))
 }
 function battery(k,a,b,c,d,fov,bank=0){pan(grid.banks[k].port,a,b,c,d,fov,bank)}
 switch(id){
  case -1:{
   if(age<5){
    frame(V(4280-age*127,1030+age*42,2530),V(0,0,-2170+80*age),41,-.16+.016*age)
   }else if(age<10.21){
    const v=(age-5)/5.21
    ship(N,[1060-185*v,565-163*v,1550-470*v],[0,0,52+48*v],45,-.17+.1*v)
   }else{
    frame(V(1020-(age-10)*38,691,1810),V(0,106,-714),41,.06)
   }break
  }
  case 1:case -2:{
   if(t>=34.8){
    if(age<22.8){
     const v=(age-9.4)/13.4
     ship(N,[1210-281*v,268-70*v,614-877*v],[0,16,84-165*v],44,.16-.13*v)
    }else if(age<34.25){
     const v=(age-22.8)/11.45
     frame(V(-315,237,775-314*v),between(dock,pier,.62*v),53,.32-.52*v)
    }else if(age<43.68){
     const v=(age-34.25)/9.43
     ship(rotor.bay.root,[-125+80*v,-234+165*v,-173+129*v],[0,1,18-51*v],45,-pi/2)
    }else{
     const v=(age-43.68)/4.8
     ship(rotor.bay.root,[-3.4,10.85,-8.86],[.1,9.72+v*1.1,0],66,.09)
    }
    break
   }
   // The camera starts below the flight line, pitching after the bow.
   // Keep the same camera clock across the cut from 01R to 02A.
   const sweep=(a,b)=>T.MathUtils.smoothstep(t-15.473,a,b)
   const pass=sweep(6.62,9.72)
   const arc=sweep(5.31,6.95)*(1-sweep(7.25,9.59))
   const eye=inbound(1496+786*pass).addScaledVector(starboard,-228-361*pass-91*arc).add(V(0,-117+155*pass,0))
   const direction=v=>v.sub(eye).normalize()
   const target=direction(start.clone().addScaledVector(starboard,-127+304*sweep(2.7,4.61)).add(V(0,-91+176*sweep(2.7,4.61),0)))
   target.lerp(direction(P.position.clone()),sweep(5.53,6.58))
   target.lerp(planetBearing,.89*pass)
   const chase=at(P,416-774*(t-25.4)/9.4,154,-1250)
   const follow=T.MathUtils.smootherstep(t,23.82,27.86)
   const aim=between(P.position,base,.021).sub(chase).normalize()
   target.normalize().lerp(aim,follow).normalize()
   eye.lerp(chase,follow)
   const fov=48+14*sweep(6.24,7.09)-27*sweep(7.34,9.56)
   frame(eye,eye.clone().add(target),mix(fov,36,follow),mix(.05-.11*pass,-.09,follow))
   break
  }
  case 2:{
   const r=rotor.bay.root
   // Ride in the gap between the nacelles for the first quarter-turn.
   // Then pass in front of the two extended arms, down the gallery.
   const v=smooth(.67,1.76),w=smooth(2.99,4.6),d=smooth(.081,.691)
   const eye=at(r,-8.55+8.61*v+6.81*w,10.07-1.26*d-2.26*Math.sin(pi*d),
    -46.81+2.04*d-4.01*smooth(.72,1.19)+10.18*smooth(1.39,4.62))
   const look=at(r,0,10.54-4.22*d+4.15*v,-45.18+1.24*d+14.08*v+9.51*w)
   frame(eye,look,76-18*v,.012-.054*u,V(0,1,0).transformDirection(r.matrixWorld))
   break
  }
  case 3:{
   // One inertial pan. Neither the aim nor the roll is slaved to a
   // particular Starfury as the wing peels off the spinning strut.
   const f=t*24000/1001
   const eye=path(launchDolly,f),lens=path(launchLens,f)
   frame(eye,path(launchPan,f).add(eye),lens.y-9*smooth(4.34,8.24),lens.x)
   break
  }
  case -3:{
   if(age<9.5){
    // 2118–2345. Orbit the entire flight, always on the same side
    // of its course. The station falls astern as the planet comes up.
    const point=wing.transit(age)
    const v=age/9.5,p=mix(v,smooth(0,9.5),.63),arc=Math.sin(p*pi)
    const a=(-150+126*p)*rad,r=298+65*arc+70*p
    const eye=point(-r*Math.cos(a),r*(.272+.131*arc-.152*p),-r*Math.sin(a))
    const aim=point(-14+28*p,28-24*p-37*arc-6*arc*arc*p,6-14*arc)
    frame(eye,aim,39+p,-.084+.046*p+.022*arc)
   }else if(t<101.6){
    const v=(t-97.838)/11.5
    frame(at(P,319,98,-416+692*v),between(P.position,base,.007),48,-.27)
   }else if(t<111.9){
    const v=T.MathUtils.smoothstep(t,101.6,111.9)
    const aft=N.worldToLocal(S(2).position.clone())
    const eye=aft.clone().add(V(-13-34*v,12+19*v,-43-67*v))
    const aim=aft.clone().lerp(V(0,0,39),.072+.108*v)
    ship(N,eye.toArray(),aim.toArray(),43-7*v,.08-.19*v)
   }else{
    const v=T.MathUtils.smoothstep(t,111.9,118.838)
    const lead=N.worldToLocal(S(1).position.clone())
    const eye=lead.clone().add(V(-58-62*v,26+37*v,80+124*v))
    // Carry the lens around the bow on a continuous arc, keeping depth
    // as the first pair fall into place on opposite sides of the ship.
    const orbit=T.MathUtils.smootherstep(t,115.85,127.043)
    const a=mix(Math.atan2(eye.x,eye.z),Math.atan2(463,657),orbit)
    const radius=mix(Math.hypot(eye.x,eye.z),Math.hypot(463,657),orbit)+137*Math.sin(pi*orbit)
    const aim=lead.lerp(V(0,13,180),.19+.27*v).lerp(V(0,135,226),orbit)
    ship(N,[radius*Math.sin(a),mix(eye.y,238,orbit),radius*Math.cos(a)],aim.toArray(),48+5*orbit,.12-.14*v+.08*orbit)
   }break
  }
  case 4:battery(0,[-16,5,49],[-29,5,36],[0,0,1],[2,.65,19],45,-.057+.14*u);break
  case 5:battery(1,[5,1,66],[-24,-35,56],[0,1,1],[-3.8,1.2,9],37,-.32+.13*u);break
  case 6:case -4:{
   // Stay aft of the lid. Look along the fixed pier towards the canted
   // navigation beacon at the fork, past the port side of the lifting gun.
   const mount=grid.banks[2].port
   // One continuous move across the source cut at 134.092. Start
   // withdrawing while the first arc is still settling over the hatch.
   if(t<137.992){
    const sec=t-132.132,v=(a,b)=>T.MathUtils.smoothstep(sec,a,b)
    const fall=v(.12,1.64),tilt=v(.42,1.61),away=v(1.28,5.86)
    const crest=v(.38,.99)*(1-v(1.01,1.36))
    const eye=V(-21,29,-18).lerp(V(-36,11.9,-29),fall).multiplyScalar(1+.19*crest)
    const aim=V().lerp(V(-7.4,12.4,2),tilt)
    aim.y+=12.1*crest
    eye.lerp(V(-49,23,-57),away)
    aim.lerp(V(0,10,1),away)
    frame(at(mount,...eye),at(mount,...aim),44-10*fall,-.12+.12*fall)
   }else ship(N,[-689+183*(age-3.9),219,-1045],[0,3,-208],39,.36)
   break
  }
  case 7:pan(N,[-166,-171,-816],[-190,-191,-845],[-101,13,-442],[-107,14,-442],44,.27);break
  case 8:{
   // From the aft quarter, the cruiser crosses the dark limb. Compute
   // the tangent to the actual sphere as the ship clears the eclipse.
   const aim=at(N,5-28*u,45,399-197*u)
   const centre=planetCentre.clone().sub(aim)
   const radius=Math.asin(planetRadius/centre.length())
   const view=centre.normalize().applyAxisAngle(Y,radius-.228+.218*u)
   const eye=aim.clone().addScaledVector(view,-994-22*u).add(V(0,32+17*u,0))
   frame(eye,aim,31,-.026)
   const flare=eye.clone().addScaledVector(view.clone().add(V(0,.179-.027*u,0)).applyAxisAngle(Y,.205-.217*u).normalize(),42000)
   const light=smooth(1.24,3.11)
   fx.glow(flare,674,0xffeeee,6*light);fx.glow(flare,3500,0xffdfc6,4.35*light);fx.glow(flare,21200,0xfba196,1.03*light)
   fx.ghosts(flare,.63*light*light)
   break
  }
  case -5:{
   // Stay with the escort until the cut to the Centauri bow.
   const eye=at(N,558-26*u,216,-299+42*u)
   frame(eye,between(S(3).position,N.position,.036*u),43,.08)
   break
  }
  case 9:pan(P,[-108,125,708],[10,50,360],[0,-3,32],[-31,1,153],35,-.029);break
  case -6:
   if(age<5.42)pan(grid.banks[1].port,[-31,11,44],[-51,17,61],[0,0,15],[5,0,9],41,.13,age/5.42)
   else{
    const v=smooth(5.42,10.55)
    const eye=V(-602-185*v,354+228*v,-790+175*v)
    frame(eye,between(V(-1176,363,-62),P.position,.59+.41*v),27-13*v,.12-.2*v)
   }
   break
  case 10:{
   // Follow the traverse from the new broadside aperture. The original
   // lens was relative to an oblique face on the removed support.
   const arc=Math.sin(pi*u)
   const angle=(pi/2-.81)*T.MathUtils.smoothstep(t,167.2,169.73)
   const follow=(x,y,z)=>V(x,y,z-4.55).applyAxisAngle(Y,angle).add(V(0,0,4.55)).toArray()
   battery(1,follow(20,12,68-2.25*arc),follow(-11,-7,50-2.25*arc),
     follow(2.6+2.17*arc,.59,16),follow(-4.75+2.17*arc,1,17),39-7*u,.03+.148*u)
   break
  }
  case -7:
   if(age<6.82){
    const v=age/6.82
    frame(at(N,-451+28*v,246+9*v,652-30*v),between(S(1).position,N.position,.031),42,-.06)
   }else if(t<180.18){
    const v=(age-6.82)/6.18
    frame(at(N,495,250,-1100+370*v),at(N,0,0,113),46,.13)
   }else if(t<185.1){
    const v=(t-180.18)/4.92
    const up=Y.clone().applyQuaternion(rotor.quaternion)
    const eye=V(49-48*v,21-20*v,327-134*v).applyQuaternion(rotor.quaternion)
    frame(eye,V(0,0,82),31,-.043-.143*v,up)
   }else if(age<20.1){
    battleWide()
   }else{
    // Continue the very same camera move into 11R. The last source
    // interval before the guide changes holds its first relative pose.
    const lead=Math.min(0,t-194.611+1001/24000)
    firstFire(cam,P,0)
    cam.position.add(V(269,83,435).applyQuaternion(P.quaternion).multiplyScalar((lead/4.55)**2))
    const facing=cam.quaternion.clone()
    cam.lookAt(at(P,0,0,53))
    cam.quaternion.slerp(facing,smooth(20.1,24.57))
   }break
  case 11:case 17:firstFire(cam,P,clamp(age*24/34));break
  case 12:case -8:battleWide();break
  case 13:case 25:battery(2,[-43,18,3],[-41,19,9],[-7,11,6],[-7,12,7],42,.09);break
  case 14:{
   const eye=V(-471,570,-3450)
   frame(eye,between(V(169,479,-1370),V(-2260,1377,-1442),u*(1.36-.36*u)),50,-.24)
   break
  }
  case 15:case -9:rescueView(t,frame);break
  case 16:{
   // Keep the nose just inside the sunlit limb as the pair crosses the lens.
   const v=smooth(.18,2.53),eye=V(-18700,1500,11180)
   const yaw=mix(-.123,-.432,v)
   frame(eye,eye.clone().add(V(Math.cos(yaw),mix(-.212,-.068,v),Math.sin(yaw))),24.4,-.21+.07*v)
   break
  }
  case 18:{
   // The marked overhead composition is now the end of the pullback.
   // Run the lens path in reverse while the battle clock runs forward.
   const n=5137-t*24000/1001
   const eye=path([[0,24,80,48],[5,26,78,49],[23,14,51,36],
    [30,9,40,31],[35,6,33,27],[42,4,28,25],[48,3,25,24]],n)
   const axis=path([[0,.5,-3,-1.33],[5,0,-3,-1.28],[23,1,-2.6,-.92],
    [30,1,-2.2,-.65],[35,1,-1,-.55],[42,1,-.5,-.4],[48,1,0,-.31]],n)
   ship(grid.twins,eye,[axis.x,axis.y,4],38+14*(1-u)**3,axis.z)
   break
  }
  case -10:case 19:{
   // The lens keeps closing on the same three airframes across the edit.
   // Measure the offset along their attack vector in the Primus frame.
   const lead=P.worldToLocal(S(0).position.clone())
   const v=T.MathUtils.smoothstep(t,214.297,219.802)
   const eye=V(-26+112*v,lead.y+65+16*v,lead.z+307+23*v)
   const aim=eye.clone().add(V(-21-226*v,-162-34*v,-1000))
   ship(P,eye.toArray(),aim.toArray(),37,.036+.089*v)
   break
  }
  case 21:{
   const v=T.MathUtils.clamp((t-218.593)/4.379,0,1)
   const drift=T.MathUtils.smoothstep(v,0,.335)
   const aim=[-676+424*drift+192*v,88-162*drift+40*v,464-348*drift-91*v]
   ship(P,[94+243*v,194+112*v,1045-503*(1-(1-v)**2)],aim,37-.5*v,.125)
   break
  }
  case 20:
   // See the helmet through the side pane, clear of the diagonal brace.
   pan(S(0),[6.35,.78,-11.15],[7.25,1.06,-11.96],[-.27,0,-1.64],[-.5,0,-1.52],36,-.22+.15*u)
   break
  case 22:{
   // Sight down the raised port rail to the forward pair of bores.
   ship(P,[-51,26.2,147],[-46,14.6,70],39,-.064)
   break
  }
  case 23:{
   const v=smooth(0,1.26)
   frame(V(-377+51*v,27,489-32*v),between(V(-463,418,185),V(-33,331,111),v),48,-.092)
   break
  }
  case -11:{
   // One arc around the sheared pier, including the former cut at 5540.
   const v=smooth(0,8.09)
   frame(V(-599-339*v,208-66*v,633-157*v),V(-67-142*v,350-114*v,138+91*v),44+4*v,.24-.13*v)
   break
  }
  case 24:battery(1,[-12,-14,56],[-7,-17,52],[5,1,13],[6,1,14],45,.27);break
  case 26:battery(0,[-22,30,51],[-19,29,52],[2,2,18],[3,2,19],43,.32);break
  case 27:pan(P,[319,325,455],[304,293,425],[24,0,73],[20,0,74],35,-.14);break
  case 28:{
   // The same lens swings aft as the column clears the near wing.
   const swing=smooth(1.31,3.94)
   const yaw=-.647-2.44*swing
   const eye=at(P,144,79,-187-31*u)
   frame(eye,eye.clone().add(V(Math.sin(yaw),-.011-.315*Math.sin(swing*pi)+.157*swing,Math.cos(yaw)).applyQuaternion(P.quaternion)),38,-.39+.48*swing,Y.clone().applyQuaternion(P.quaternion))
   break
  }
  case 29:{
   // Interpolate the lens angles directly. A Cartesian pass a few hundred
   // metres under the ship used to whip the lens around at closest approach.
   const polar=path([
    [0,116,30,2675],[1.13,116,31,1655],[1.92,104,35,754],
    [2.44,79,39,416],[2.78,57,35,508],[3.26,31,24,1178],
    [3.88,18,15,1904],[4.78,14.2,11.2,2330],[5.8,14.2,10.7,2441]
   ],age)
   const aim=path([
    [0,0,16,199],[1.3,0,33,152],[2.26,0,39,117],[2.99,0,-4,-117],
    [3.74,0,0,-90],[4.9,0,0,-235],[6.1,0,0,-732],[7.966,0,0,-1506]
   ],age).add(N.position)
   const eye=V().setFromSphericalCoords(polar.z,pi/2-polar.y*rad,polar.x*rad).negate().add(aim)
   const settle=smooth(4.3,5.85)
   eye.lerp(gateCentre.clone().add(V(-595,-454,-2077)),settle)
   aim.lerp(gateCentre.clone().add(V(0,0,246)),settle)
   frame(eye,aim,38+7*smooth(2.21,3.46)-3*smooth(3.46,5.38),-.07+.17*smooth(1.62,4.52))
   break
  }
  case -12:case 30:case -13:{
   if(id===-12&&age<2.04){
    frame(gateCentre.clone().add(V(-595,-454,-2077)),gateCentre.clone().add(V(0,0,246)),42,.1)
    break
   }
   // Hold the inertial camera basis as the damaged cruiser rolls.
   const q=primusAttitude(263.76),v=Math.min(1,(t-263.763)/5.21)
   const point=(...v)=>V(...v).applyQuaternion(q).add(P.position)
   const approach=Math.min(0,v)**2
   frame(point(393-71*v+334*approach,342-31*v,529-98*v+51*approach),
    point(16+16*v,0,32+9*v),39,-.19+.26*v,Y.clone().applyQuaternion(q))
   break
  }
  case 31:{
   // Dolly away along the line of sight, then tilt up through the debris.
   // Never pass through the cruiser to reach the opposite side of it.
   const lift=smooth(2.85,6.76),tilt=smooth(3.46,6.55)
   const q=primusAttitude(269.1)
   const ray=V(58,-783,423).normalize().applyQuaternion(q)
   const eye=P.position.clone().addScaledVector(ray,-836).lerp(V(-24910,4119,13425),lift)
   frame(eye,eye.clone().add(ray),44.4+2.06*tilt,-.29,V(0,0,1).applyQuaternion(q))
   if(tilt>0){
    const start=cam.quaternion.clone()
    // Tilt about the camera's own horizontal axis as fragments drift by.
    const rise=T.MathUtils.clamp((age-7.93)*.077,-.164,.199)
    cam.quaternion.setFromEuler(new T.Euler(-.405,-1.0428,-.266,'YXZ'))
    cam.rotateX(rise)
    cam.quaternion.slerp(start,1-tilt)
   }
   break
  }
 }
}
