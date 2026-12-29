import {T,pi,group,mesh,box,cyl,ball,beam,lit} from '../render/model.js'

// Same dimensions for the visual mooring arms and the flight collision test.
// Each station is [axial position, outer edge, underside, upper surface].
// Only the outboard fairings taper. The two guide rails remain parallel.
export const gapHalf=6.45,railHeight=49
const sections=[
 [876,12.7,49.26,59.72],[885,16.72,48.4,58.7],[901,20.1,46.95,55.57],[915,19.5,46.1,53.15],
 [931,17.1,46.4,52.37],[951,13.41,46.8,51.55],
 [968,10.8,47.41,50.74],[977,9.96,47.68,50.39],[982,9.16,48.09,49.91]
]
export function mooringContact(x,y,z){
 if(z>=889&&z<900&&x<4.4&&y>54&&y<70)return true
 if(z<876||z>983.4)return false
 const i=Math.max(1,sections.findIndex(s=>s[0]>=Math.min(982,z)))
 const a=sections[i-1],b=sections[i],f=Math.min(1,(z-a[0])/(b[0]-a[0]))
 const at=j=>a[j]+(b[j]-a[j])*f
 return (z<924.6||x>gapHalf-.69)&&x<at(1)+1.56&&y>at(2)-1.41&&y<at(3)+1.12
}
const sides=[-1,1]

// Build a chamfered, panel-mapped casing between successive profiles.
// Flat normals preserve the facet lines on the outside of each prong.
function casing(parent,side,material,profiles=sections){
 const p=[],uv=[]
 function profile([z,x,b,t]){
  const s=Math.min(.94,(t-b)*.25),a=gapHalf
  return [[a,b+s],[a+s,b],[x-s,b],[x,b+s],[x,t-s],[x-s,t],[a+s,t],[a,t-s]].map(([u,v])=>[u*side,v,z])
 }
 function face(a,b,c,d){
  for(const q of side===1?[a,b,c,a,c,d]:[a,c,b,a,d,c]){
   p.push(...q)
   const top=Math.abs(b[0]-a[0])>Math.abs(b[1]-a[1])
   uv.push(q[2]/48,(top?q[0]:q[1])/24)
  }
 }
 for(let i=1;i<profiles.length;i++){
  const u=profile(profiles[i-1]),v=profile(profiles[i])
  for(let j=0;j<8;j++)face(u[j],u[(j+1)%8],v[(j+1)%8],v[j])
 }
 for(const sign of sides){
  const t=profile(sign===1?profiles.at(-1):profiles[0])
  for(let j=1;j<7;j++)for(const q of sign*side>0?[t[0],t[j],t[j+1]]:[t[0],t[j+1],t[j]]){
   p.push(...q);uv.push(q[0]/48,q[1]/24)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.computeVertexNormals()
 if(!parent)return geo
 const o=mesh(parent,geo,material);o.name='Mooring fairing '+side
 return o
}

// Splice the port arm at the first full rib beyond the service port,
// so neither rail nor fairing can bridge the breach.
export const fractureZ=sections[4][0]
export function fracturedCasing(){
 return [casing(null,-1,null,sections.slice(0,5)),casing(null,-1,null,sections.slice(4))]
}
export function moorings(p,{dark,iron,rim,steel,rust,hullGrey,white}){
 const arm=group(p.parent);arm.name='Port mooring assembly'
 const alloy=new T.MeshStandardMaterial({map:hullGrey.map,color:0x818491,metalness:.32,roughness:.59})
 const graphite=0x252934,pewter=0x969599
 const amber=lit(0xffb061),red=lit(0xff4530)
 // A shallow transverse cap seats the two parallel arms on the printed
 // pier (top 46.39). Its inboard web rises away from the turning sphere.
 beam(p,iron,[0,54.18,881],[0,50.17,913.8],15.34,7.15)
 box(p,steel,0,47.28,918.1,29.93,2.61,7.68)
 box(p,iron,0,46.53,917.97,28.2,1.31,6.79)
 for(const s of sides){
  // Louvered side channels between the two raised edges of the pier.
  const cheek=group(p,s*15.14,32.16,918.16)
  cheek.rotation.z=s*.077
  for(const k of sides)box(cheek,steel,s*.19,0,k*3.14,.63,26.93,.67)
  for(let j=0;j<8;j++){
   const y=-9.33+j*2.74
   box(cheek,iron,s*.18,y,0,.65,2.57,4.83)
   box(cheek,pewter,s*.66,y,0,.67,1.02,4.51,-.12)
   box(cheek,steel,s*1.02,y+.37,0,.32,.32,4.74)
  }
  // Retain the recessed panels on the face.
  beam(p,steel,[s*15.98,18.62,921.86],[s*13.87,46.25,921.86],.47,.52)
  for(let j=0;j<7;j++){
   const y=24.83+j*2.92
   box(p,iron,s*6.46,y,921.81,11.91,.16,.14)
   box(p,pewter,s*6.34,y+.13,921.82,11.67,.072,.13)
   box(p,iron,s*(3+(j%3)*2.73),y+1.39,921.84,.19,2.77,.2)
  }
  for(let j=0;j<9;j++){
   const z=900+j*2.64
   box(p,steel,s*7.28,50.34,z,1.6,4.04,1.29)
   box(p,iron,s*7.28,52.52,z,1.42,.51,.82)
  }
 }
 // The small service port faces forward between the two roots.
 const port=group(p,0,railHeight,919.8)
 box(port,iron,0,0,-3.68,14.55,8.51,9.21)
 box(port,steel,0,0,.83,12.8,6.62,1.38)
 box(port,graphite,0,0,1.53,11.17,5.48,.37)
 box(port,lit(0x722020),0,0,1.755,9.92,3.92,.12)
 for(let j=-5;j<=5;j++){
  box(port,0x6b2923,j*.876,0,1.87,.51,3.81,.25)
  box(port,red,j*.876,0,2.04,.078,3.51,.08)
 }
 for(const s of sides){
  box(port,dark,0,s*2.13,2.01,10.64,.54,.76)
  box(port,rim,0,s*2.49,2.17,10.93,.26,.67)
  box(port,steel,s*5.39,0,2.18,.7,4.99,.99)
  // Carry the reveal forward from the shutter, stopping short of the
  // parallel guides. This remains a service lock inside the fixed pier.
  box(port,graphite,s*5.29,0,3.12,.58,4.42,1.65)
  box(port,iron,0,s*2.19,3.13,10.77,.39,1.62)
  box(port,steel,0,s*2.37,3.97,10.23,.46,.38)
  box(port,rim,s*5.31,0,3.96,.35,3.24,.36)
  for(let j=-6;j<=6;j++)box(port,pewter,j*.68,s*1.98,3.14,.29,.21,1.27)
  for(const k of sides){
   beam(port,iron,[s*3.92,k*2.07,2.42],[s*5.19,k*1.08,2.42],.57,.49)
   beam(port,steel,[s*4.31,k*2.33,3.95],[s*5.29,k*1.31,3.95],.41,.47)
   box(port,amber,s*4.54,k*2.39,4.23,.47,.19,.13)
  }
  for(let j=-7;j<=7;j++)box(port,j%4?pewter:graphite,j*.531,s*2.82,1.77,.39,.29,.52)
  const shell=casing(p,s,alloy)
  if(s<0)arm.shell=shell
  const outer=s<0?arm:p
  // A continuous guide along the inside face, flanked by two straight
  // lips. Both end lamps lie on the same transverse plane.
  for(const [parent,a,b] of [[p,921.74,fractureZ],[outer,fractureZ,980.94]]){
   box(parent,graphite,s*6.49,railHeight,(a+b)/2,.31,1.18,b-a)
   for(const k of sides)box(parent,steel,s*6.41,railHeight+k*.63,(a+b)/2,.26,.18,b-a)
  }
  for(let j=0;j<19;j++){
   const z=923.44+j*3.06,clamp=z<fractureZ?p:outer
   box(clamp,j%3?pewter:iron,s*6.32,railHeight,z,.15,.73,2.69)
   if(j%3===0)box(clamp,amber,s*6.19,railHeight,z,.14,.29,.65)
  }
  for(let j=1;j<sections.length;j++){
   const [a,x,y,t]=sections[j-1],[b,X,Y,T]=sections[j]
   const edge=(m,u,v,w,h)=>beam(a>=fractureZ?outer:p,m,[s*u[0],u[1],a],[s*v[0],v[1],b],w,h)
   edge(iron,[x,(y+t)/2],[X,(Y+T)/2],.42,Math.min(2.22,(T-Y)*.46))
   edge(steel,[x-.86,t],[X-.86,T],.52,.25)
   edge(iron,[7.84,t],[7.84,T],.94,.19)
   edge(rim,[7.52,t+.12],[7.52,T+.12],.16,.13)
   if(j===1)continue
   const n=Math.ceil((b-a)/3.2)
   for(let i=0;i<n;i++){
    const f=(i+.5)/n,z=a+(b-a)*f,outer=x+(X-x)*f,top=t+(T-t)*f,bot=y+(Y-y)*f
    const part=s<0&&z>=fractureZ?arm:p
    const width=outer-9.54
    if(width>.5){
     const u=outer-1.23-width/2,depth=(b-a)/n-.24
     box(part,i%4===0?iron:dark,s*u,top+.03,z,width,.19,depth,-Math.atan2(T-t,b-a))
     const lid=group(part,s*u,top+.08,z)
     lid.rotation.x=-Math.atan2(T-t,b-a)
     box(lid,(i+j)%3?steel:iron,0,.105,0,width*.93,.14,depth*.84)
     if(width>2.6){
      box(lid,dark,-s*width*.18,.2,0,width*.38,.08,depth*.58)
      for(let n=-1;n<=1;n++)box(lid,pewter,-s*width*.18,.265,n*depth*.18,width*.32,.11,depth*.089)
      box(lid,iron,s*width*.25,.207,0,width*.21,.088,depth*.34)
      box(lid,(i+j)%4?pewter:rust,s*width*.245,.26,0,width*.17,.09,depth*.18)
     }
     box(part,iron,s*u,bot-.1,z,width,.31,.52)
    }
    if(z<947){
     box(part,steel,s*(outer+.21),(top+bot)*.5,z,1.03,top-bot-.36,1.09,0,s*Math.atan2(X-x,b-a),s*.15)
     box(part,iron,s*(outer+.87),(top+bot)*.5,z,.43,top-bot-1.24,.89)
    }
   }
  }
  for(let j=0;j<4;j++){
   const z=970.1+2.68*j
   box(outer,j%2?iron:steel,s*8.23,railHeight,z,3.82-j*.28,3.71-j*.45,1.96)
  }
  cyl(outer,graphite,s*7.81,railHeight,981.86,.79,.86,12,pi/2)
  ball(outer,white,s*7.81,railHeight,982,.46)
 }
 // Dorsal navigation beacon seated on the upper port fairing.
 box(p,iron,0,56.52,892.5,9.95,2.79,12.32)
 box(p,steel,0,57.92,892.5,8.5,.87,9)
 cyl(p,pewter,0,58.68,892.5,3.61,1.26,12)
 beam(p,steel,[0,58.7,892.5],[0,66,896.9],3.14,3.81)
 cyl(p,graphite,0,66.07,896.9,2.7,.85,12)
 cyl(p,rim,0,67.06,896.9,2.41,1.17,12,0,.68)
 ball(p,amber,0,67.8,896.9,.49,.32,.49)
 return arm
}
