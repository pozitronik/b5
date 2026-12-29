import {T,pi,tau,group,mesh,box,flat,beam,cyl,ring,canvas,lit,batch} from '../render/model.js'

// Centre of the observation window in the uppermost bay of the lower spoke.
// The hull, glazing and room share a single transform. Room units are metres.
export const windowY=-6.19,windowZ=926.96
const sides=[-1,1],graphite=0x292732,rib=0x42434a,skin=0x565253
const enamel=0x15182b,black=0x080811,trim=0x797889,silver=0xa4a3ae
function display(kind){
 const map=canvas(768,368,(c,w,h)=>{
  c.fillStyle='#06080f';c.fillRect(0,0,w,h)
  const colors=['#429dff','#93ff85','#ffb540','#d94523','#6af8f0']
  for(let i=0;i<4;i++){
   const x=12+i*189,p=colors[(i+kind)%5]
   c.fillStyle=p;c.fillRect(x,12,168,4);c.fillRect(x,46,120,3)
   c.font='bold 19px monospace';c.fillText(['VECTOR','TRAFFIC','PRESSURE','MOORING'][(i+kind)%4],x,38)
   if(kind===2&&i>0&&i<3){
    c.fillStyle='#12222c';c.fillRect(x,62,172,248)
    c.strokeStyle='#b7cf90';c.lineWidth=4
    for(let k=0;k<4;k++)c.strokeRect(x+k*12+9,118+k*8,149-k*24,95-k*16)
    c.fillStyle='#9eaf96';c.fillRect(x+26,263,118,11)
    continue
   }
   c.strokeStyle=p;c.lineWidth=2
   c.strokeRect(x,60,168,161)
   for(let j=0;j<17;j++){
    c.fillStyle=p+'55';c.fillRect(x+4+j*9.6,62,1,155);c.fillRect(x,64+j*9.6,168,1)
   }
   if((i+kind)%2){
    for(const r of [17,46,71]){c.beginPath();c.arc(x+84,141,r,0,tau);c.stroke()}
    c.fillStyle=colors[(i+kind+2)%5];c.fillRect(x+37,121,94,42)
    c.fillStyle='#030306';c.fillRect(x+42,124,84,35)
   }else for(let j=0;j<10;j++){
    c.fillStyle=p;c.fillRect(x+7,68+j*15,7+Math.abs(Math.sin(37*j+kind))*117,7)
   }
   for(let j=0;j<4;j++)for(let k=0;k<6;k++){
    c.fillStyle=(k+j*i)%4?p+'75':colors[(j+k+kind)%5]
    c.fillRect(x+k*29,241+j*28,21,17)
   }
  }
 })
 return new T.MeshBasicMaterial({map})
}
function approachDisplay(){
 const map=canvas(768,448,(c,w,h)=>{
  c.fillStyle='#03050b';c.fillRect(0,0,w,h)
  c.translate(w/2,h/2)
  c.lineWidth=2
  for(let j=0;j<6;j++){
   c.strokeStyle=j<2?'#f52915':j<4?'#145494':'#283247'
   const a=64+j*33,b=48+j*27
   c.strokeRect(-a,-b,2*a,2*b)
  }
  for(let i=0;i<32;i++){
   const t=tau*i/32
   c.strokeStyle=i%4?'#4f4862':'#ff4420';c.beginPath()
   c.moveTo(92*Math.cos(t),72*Math.sin(t));c.lineTo(406*Math.cos(t),265*Math.sin(t));c.stroke()
  }
  c.shadowBlur=15;c.shadowColor='#60fa16';c.strokeStyle='#aff55c';c.lineWidth=8
  c.beginPath()
  for(const s of sides)for(const [x,y] of [[-91,-42],[-49,-42],[-39,-58],[39,-58],[49,-42],[91,-42]])c.lineTo(s*x,s*y)
  c.closePath();c.stroke()
  c.shadowBlur=0;c.font='bold 17px monospace'
  for(const s of sides)for(let k=0;k<7;k++){
   c.fillStyle=k%3?'#497cbb':'#9eeeff'
   c.fillText((s>0?'A':'B')+'    0'+(k+1),s*300-31,k*28-76)
  }
  c.fillStyle='#ffbe60';c.textAlign='center';c.fillText('AXIAL  /  DOCK 01',0,-173)
 })
 return new T.MeshBasicMaterial({map})
}
function deckPlate(){
 const map=canvas(512,512,(c,w,h)=>{
  c.fillStyle='#8f7779';c.fillRect(0,0,w,h)
  for(let x=0;x<w;x+=16)for(let y=0;y<h;y+=16){
   c.fillStyle='#b99b91';c.fillRect(x,y,16,2);c.fillRect(x,y,2,16)
   c.fillStyle='#311f2a';c.fillRect(x+4,y+4,10,3);c.fillRect(x+4,y+9,10,3)
  }
 })
 return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.004,metalness:.34,roughness:.39})
}
function housing(g,plate){
 // The outer surround is a section of the spoke face. A single aperture
 // lets a pilot see the room through the central and peripheral panes.
 const bulkhead=new T.Shape()
 bulkhead.moveTo(-9.4,-3.94);bulkhead.lineTo(9.4,-3.94)
 bulkhead.lineTo(9.4,3.82);bulkhead.lineTo(-9.4,3.82);bulkhead.closePath()
 const opening=new T.Path()
 opening.moveTo(-4.66,2.07);opening.lineTo(4.66,2.07)
 opening.lineTo(3.04,-1.86);opening.lineTo(-3.04,-1.86);opening.closePath()
 bulkhead.holes.push(opening)
 const frame=new T.ExtrudeGeometry(bulkhead,{depth:.44,bevelSize:.027,bevelThickness:.025,bevelSegments:1})
 const {uv,position}=frame.attributes
 for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/27,position.getY(i)/13.5)
 mesh(g,frame,plate,0,0,-.07)
 box(g,graphite,0,2.525,.381,9.93,.913,.65)
 box(g,black,0,2.12,.323,9.38,.202,.786)
 box(g,rib,0,2.47,.72,9.09,.341,.114)
 box(g,rib,0,-2.34,.325,9.96,.81,.95)
 box(g,skin,0,-1.952,.589,7.89,.151,.287)
 box(g,graphite,0,-2.735,.662,10.4,.652,.677)
 box(g,black,0,-2.525,1.018,.807,1.212,.115)
 for(const s of sides){
  beam(g,skin,[s*4.735,2.1,.376],[s*3.101,-1.924,.376],.122,.129)
  for(let j=0;j<3;j++){
   const x=s*(.36+j*1.94)
   box(g,black,x,2.47,.728,.204,.64,.169)
   box(g,rib,x,2.58,.855,.11,.245,.12)
  }
  box(g,graphite,s*6.94,.083,.324,3.596,5.334,.334)
  box(g,black,s*6.93,.105,.514,2.986,4.94,.122)
  for(let i=-3;i<=3;i++){
   box(g,i%2?rib:graphite,s*6.86,.666*i,.628,2.612,.369,.246)
   box(g,skin,s*5.773,.666*i,.788,.239,.212,.158)
  }
  for(let j=0;j<16;j++)box(g,rib,s*(.54+.211*j),-2.154,.819,.115,.231,.183)
 }
 const glass=new T.MeshBasicMaterial({color:0x213149,transparent:true,opacity:.115,depthWrite:false,side:T.DoubleSide})
 flat(g,glass,0,0,0,9.47,4.27).name='C&C glazing'
 // The radial web is visible from both sides, including the two round
 // upper corner lights. There is no opaque disk behind the spokes.
 for(const [r,b] of [[1.584,.088],[2.735,.075]])ring(g,rib,0,0,-.192,r,b,96)
 for(let i=0;i<16;i++){
  const a=(i+.5)*tau/16,c=Math.cos(a),s=Math.sin(a)
  const r=Math.min(2.74,(s<0?1.92:2.13)/Math.abs(s))
  beam(g,rib,[1.6*c,1.6*s,-.19],[r*c,r*s,-.19],.126,.148)
 }
 for(let i=0;i<40;i++){
  const x=1.582*Math.sin(i*tau/40),y=1.582*Math.cos(i*tau/40)
  cyl(g,silver,x,y,-.19,.023,.197,8,pi/2)
 }
 for(const s of sides){
  ring(g,rib,3.167*s,1.346,-.201,.467,.079,44)
  beam(g,rib,[4.466*s,2.071,-.19],[2.93*s,-1.89,-.19],.11,.162)
  beam(g,rib,[3.04*s,-1.88,-.19],[2.44*s,-1.174,-.19],.126,.144)
  beam(g,rib,[3.6*s,1.36,-.19],[4.19*s,1.36,-.19],.142,.15)
  beam(g,rib,[3.17*s,1.776,-.19],[3.17*s,2.09,-.19],.148,.148)
  beam(g,rib,[2.76*s,1.153,-.19],[2.45*s,1.094,-.19],.143,.145)
  beam(g,rib,[3.04*s,-1.85,-.19],[3.273*s,.877,-.19],.074,.077)
  box(g,trim,s*4.635,.155,-.33,.172,4.159,.142)
 }
 box(g,rib,0,2.09,-.215,9.46,.14,.215)
 // Rear bulkhead, centre door, two practical light panels and overhead pipes.
 box(g,black,0,-.564,-11.8,13.19,7.3,.35)
 box(g,graphite,0,-.673,-11.49,4.15,4.37,.3)
 for(const s of sides){
  box(g,0x272837,s*.9,-.59,-11.282,1.72,3.88,.145)
  box(g,rib,s*.744,-.354,-11.158,1.402,3.251,.074)
  box(g,0x1b293c,s*.734,-.46,-11.086,1.323,2.927,.051)
  box(g,trim,s*1.452,-.366,-11.018,.093,2.745,.211)
  beam(g,trim,[s*1.445,1.036,-11.025],[s*1.074,1.464,-11.025],.109,.158)
  box(g,trim,s*.546,1.467,-11.025,1.081,.098,.16)
  for(let i=0;i<3;i++)box(g,lit(i===2?0xd7a449:0x65c5ee),s*1.623,.175+i*.222,-11.161,.095,.11,.121)
  box(g,trim,s*2.076,-.49,-11.28,.26,4.231,.27)
  box(g,rib,s*3.645,-.28,-11.431,2.88,4.61,.332)
  box(g,lit(0xbbb8bc),s*3.631,-.49,-11.228,2.448,3.671,.136)
  box(g,graphite,s*3.636,-.319,-11.136,.051,3.989,.181)
  for(let j=0;j<3;j++)box(g,lit(j===1?0x48beeb:0x9ac4dd),s*2.113,.77-j*.864,-11.087,1.164,.084,.037)
  box(g,black,s*6.495,-.555,-5.87,.288,6.63,11.658)
 }
 // Print the same SVG used in the menu onto a brushed metal wall plaque.
 const insignia=canvas(1024,640,(c,w,h)=>{
  const face=c.createLinearGradient(0,0,217,h)
  for(const [at,color] of [[0,'#acb8c8'],[.34,'#eef1f4'],[.63,'#c7d2db'],[1,'#95a3b9']])face.addColorStop(at,color)
  c.fillStyle=face;c.fillRect(0,0,w,h)
  for(let i=1;i<h;i+=3){c.fillStyle='rgba(26,41,67,.042)';c.fillRect(0,i,w,1)}
  c.lineWidth=8;c.strokeStyle='#253452';c.strokeRect(5,5,w-10,h-10)
  c.lineWidth=2;c.strokeStyle='#526085';c.strokeRect(20,20,w-40,h-40)
  for(const x of [38,w-38])for(const y of [38,h-38]){
   c.beginPath();c.arc(x,y,8,0,tau);c.fillStyle='#333849';c.fill()
   c.fillStyle='#939eae';c.fillRect(x-6,y-1,12,2)
  }
  const logo=document.getElementById('emblem')
  c.drawImage(logo,52,(h-920*.567)/2,920,920*.567)
 })
 const badge=flat(g,new T.MeshBasicMaterial({map:insignia,toneMapped:false}),0,1.825,-10.87,1.11,.66)
 badge.name='C&C station emblem'
 box(g,black,0,2.266,-5.87,13.13,.29,11.753)
 box(g,black,0,-3.649,-5.87,13.13,.233,11.81)
}
function underlight(){
 const map=canvas(256,128,(c,w,h)=>{
  const r=c.createRadialGradient(128,66,3,128,66,139)
  r.addColorStop(0,'#aee2fa');r.addColorStop(.39,'#417eae');r.addColorStop(1,'#111e31')
  c.fillStyle=r;c.fillRect(0,0,w,h)
  c.fillStyle='#7eabc922'
  for(let y=1;y<h;y+=5)c.fillRect(0,y,w,2)
 })
 return new T.MeshBasicMaterial({map})
}
function worktop(p,m,x,y,z,angle,width,light){
 const f=group(p,x,y,z,angle)
 box(f,black,0,-.39,.09,width,.68,.52)
 box(f,graphite,0,-.45,-.18,width-.064,.38,.068)
 flat(f,light,0,-.44,-.226,width-.14,.23,pi)
 box(f,rib,0,-.743,.02,width,.072,.76)
 box(f,graphite,0,-.953,.078,.167,.406,.184)
 box(f,trim,0,-.95,-.028,.064,.403,.026)
 for(let j=0;j<3;j++)box(f,j?graphite:rib,0,-.24-j*.112,.363,width-.082,.065,.048)
 for(const s of sides)box(f,rib,s*(width-.05)*.5,-.44,-.207,.046,.496,.079)
 const desk=group(f);desk.rotation.x=.76
 box(desk,black,0,0,0,width,.673,.101)
 flat(desk,m,0,.038,-.055,width-.079,.487,pi)
 for(let i=0;i<12;i++)box(desk,i===9?lit(0xffaf44):trim,(i-5.5)*width/13,-.258,-.064,width/16,.042,.025)
 for(const s of sides)box(desk,rib,s*(width-.03)/2,0,-.07,.031,.67,.074)
}
function room(g){
 const deck=deckPlate(),light=underlight(),traffic=approachDisplay(),panels=[display(1),display(2),display(3)]
 const floor=canvas(512,512,(c,w,h)=>{
  const g=c.createRadialGradient(226,119,42,237,153,426)
  g.addColorStop(0,'#242834');g.addColorStop(.5,'#343954');g.addColorStop(1,'#11152a')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  for(let x=0;x<w;x+=34)for(let y=0;y<h;y+=34){
   c.fillStyle='#090f216a';c.fillRect(x,y,33,33)
   c.fillStyle='#a3d6ff20';c.fillRect(x,y,33,1)
  }
 })
 const tiles=new T.MeshStandardMaterial({map:floor,bumpMap:floor,bumpScale:.002,roughness:.29,metalness:.44})
 const glow=canvas(64,256,(c,w,h)=>{
  const gr=c.createLinearGradient(0,0,0,h)
  for(const [u,a] of [[0,0],[.32,.16],[.44,.48],[.5,.9],[.56,.48],[.68,.16],[1,0]])gr.addColorStop(u,'rgba(59,123,255,'+a+')')
  c.fillStyle=gr;c.fillRect(0,0,w,h)
 })
 const aura=new T.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 for(const s of sides){
  // Taper the solid interior cheeks around the wide trapezoidal glazing.
  const side=new T.Shape()
  side.moveTo(s*4.584,2.056);side.lineTo(s*4.68,2.056)
  side.lineTo(s*4.68,-1.872);side.lineTo(s*3.03,-1.872);side.closePath()
  mesh(g,new T.ExtrudeGeometry(side,{depth:.031,bevelEnabled:false}),graphite,0,0,-.284)
  beam(g,rib,[s*3.374,-1.91,-.317],[s*4.562,1.268,-.317],.095,.082)
  const w=group(g,s*4.526,0,-.36,pi+s*1.168)
  // Interior faces are +Z in this wall's frame.
  box(w,enamel,-2.17*s,.16,-.143,4.37,4.32,.24)
  for(let k=0;k<4;k++){
   const y=1.78-k*1.07
   box(w,black,-s*2.18,y,.009,4.35,.226,.11)
   flat(w,aura,-s*2.18,y,.083,4.37,.98)
   for(let i=0;i<8;i++)box(w,lit(k===1?0x338aff:0xb0dbff),-s*(.267+i*.546),y,.07,.509,.111,.063)
  }
  for(const t of [.044,3.54,4.32])box(w,rib,-s*t,.17,.059,.057,4.24,.119)
  for(const [u,y,width] of [[1.3,1.22,.88],[1.41,.145,.45],[.742,.145,.51],[2.77,.71,1.48]]){
   if(s<0&&u<2)continue
   box(w,black,-s*u,y,.093,width+.066,width*.6+.062,.103)
   flat(w,u>2?traffic:panels[u<1?0:2],-s*u,y,.15,width,width*.61)
  }
  box(g,enamel,s*6.32,.1,-7.39,.32,4.52,8.24)
  for(let i=0;i<4;i++)box(g,lit(i===1?0x287cfa:0x8dbcdf),s*6.12,1.78-i*1.07,-7.31,.087,.103,7.76)
  box(g,tiles,s*5.36,-1.96,-6.19,1.99,.22,10.3)
  box(g,black,s*5.4,-1.842,-3.67,.972,.033,2.543)
  for(let i=0;i<20;i++)box(g,lit(0x939baa),s*5.4,-1.817,-2.51-i*.121,.84,.024,.078)
  for(let i=0;i<7;i++)box(g,graphite,s*6.063,.11,-4.18-i*1.172,.149,4.16,.086)
  box(g,graphite,s*4.37,-2.76,-7.1,.21,1.65,9.23)
  box(g,silver,s*4.34,-.93,-6.25,.05,.05,7.72)
  for(let i=0;i<5;i++)box(g,trim,s*4.34,-1.39,-2.61-i*1.84,.05,.94,.05)
 }
 box(g,tiles,0,-1.99,-1.33,8.757,.24,2.64)
 box(g,black,0,-2.72,-2.42,8.97,1.53,.38)
 box(g,enamel,0,-3.52,-6.91,13.19,.24,9.68)
 cyl(g,graphite,0,-2.7,-2.6,1.64,1.65,72)
 cyl(g,deck,0,-1.862,-2.6,1.654,.044,72)
 // Soft pools from the practicals on the catwalk and the deck plate.
 const pool=canvas(256,256,(c,w,h)=>{
  const grad=c.createRadialGradient(128,128,0,128,128,126)
  grad.addColorStop(0,'#ffffffec');grad.addColorStop(.48,'#ffffff83');grad.addColorStop(1,'#ffffff00')
  c.fillStyle=grad;c.fillRect(0,0,w,h)
 })
 const spill=new T.MeshBasicMaterial({map:pool,color:0x2245ad,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 const obscured=new T.MeshBasicMaterial({map:pool,color:0x000008,opacity:.94,transparent:true,depthWrite:false})
 const keylight=new T.MeshBasicMaterial({map:pool,color:0xc7acac,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
 for(const s of sides){
  flat(g,spill,s*5.11,-1.814,-3.72,2.02,4.82,0,-pi/2)
  flat(g,obscured,s*2.38,-1.864,-.67,3.7,1.49,0,-pi/2)
  flat(g,obscured,s*1.055,-1.836,-1.754,1.04,1.48,0,-pi/2)
 }
 flat(g,obscured,0,-1.835,-1.967,2.93,1.956,0,-pi/2)
 flat(g,keylight,-.38,-1.832,-3.231,2.19,1.89,0,-pi/2)
 ring(g,silver,0,-1.848,-2.6,1.657,.019,72).rotation.x=pi/2
 const arc=(r,y,t)=>[Math.sin(t)*r,y,-2.6-Math.cos(t)*r]
 for(let j=-16;j<16;j++)beam(g,silver,arc(1.635,-.937,j*.094),arc(1.635,-.937,(j+1)*.094),.045,.045)
 for(let j=-2;j<=2;j++)beam(g,silver,arc(1.635,-.94,j*.752),arc(1.635,-1.85,j*.752),.042,.042)
 for(const s of sides){
  box(g,trim,s*1.1,-1.583,-1.32,.093,.57,.096)
  worktop(g,panels[s+1],1.075*s,-.692,-1.209,-s*.45,1.064,light)
 }
 worktop(g,panels[1],0,-.69,-.976,0,1.19,light)
 // Right-hand descent as seen by an observer facing out to space (+Z).
 for(let j=0;j<7;j++){
  const z=-2.86-j*.392,y=-1.97-j*.224
  box(g,graphite,-2.932,y-.11,z,2.649,.212,.39)
  box(g,trim,-2.932,y-.014,z-.191,2.64,.036,.052)
  box(g,lit(0x688bb9),-4.16,y-.073,z-.202,.116,.043,.018)
 }
 // A low desk follows the left wall, turned in toward the pit.
 for(let j=0;j<3;j++){
  const px=2.006+j*.74,pz=-3.13-j*.696
  worktop(g,panels[2-j],px,-2.18,pz,.758,.989,light)
  box(g,black,px,-2.95,pz,1.007,.9,.579,0,.758)
 }
 for(const s of sides){
  const f=group(g,2.746+s*1.157,-2.19,-3.82-s*1.094,.758)
  box(f,rib,0,-.08,0,.29,.52,.87,.55)
  for(let i=0;i<5;i++)box(f,lit(0x99b1ca),0,.014-.083*i,-.342-i*.046,.107,.02,.053,.55)
 }
 box(g,black,0,-1.602,-1.09,.66,.51,.37)
 for(let j=0;j<2;j++){
  const curved=mesh(g,new T.TorusGeometry(4.33+j*.3,.42,10,64,pi),j?rib:graphite,0,2.24+j*.18,-1.5)
  curved.rotation.x=-pi/2
 }
 box(g,black,0,2.14,-6.29,12.16,.17,11.5)
 for(let j=0;j<4;j++)box(g,rib,0,2.005,-.73-j*.53,8.66,.19,.126)
 for(const [colour,power,x,y,z] of [[0xe6ebff,12.5,0,1.61,-2.42],[0x296bff,14,4.29,.15,-3.69],[0x296bff,14,-4.29,.15,-3.69]]){
  const light=new T.PointLight(colour,power,6.5,2)
  light.position.set(x,y,z);g.add(light)
 }
}
export function commandPost(rotor,scale,plate){
 const g=group(rotor,0,windowY,windowZ)
 g.scale.setScalar(1/scale)
 housing(g,plate)
 room(g)
 batch(g)
}
