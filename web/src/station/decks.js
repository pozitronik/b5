import {T,V,pi,tau,rnd,group,mesh,box,flat,ball,cyl,ring,beam,batch,mat,lit,skin,canvas,label} from '../render/model.js'
import {RoundedBoxGeometry} from '../../vendor/three/RoundedBoxGeometry.js'
import {garden} from './garden.js'
import {fighter} from './space.js'
const shell=skin(0x8a8d97),alloy=skin(0x474857),gun=0x252735,trim=0x55586b,coal=0x131625,
 gold=mat(0xd29b4e,{metalness:.52,roughness:.33}),red=0x8b3028,cyan=lit(0x91edff),lamp=lit(0xffebce),amber=lit(0xff982d),
 blue=0x2256b8,green=0x237153,brown=0x784630,burgundy=0x641731
const records=[
 ['Docking bay',1,0,36,34,12],['Customs',-1,0,11,15,4],
 ['Command & Control',1,48,13,12,4.3],['Medlab',-1,48,14,15,4],
 ['Council chamber',1,108,19,19,5.8],['Delenn',-1,108,14,14,4],
 ["G’Kar",1,144,14,14,4],['Londo Mollari',-1,144,14,14,4],
 ['Drazi delegation',1,184,14,14,4],['The Zócalo',-1,240,10,39,6.4],
 ['Casino',1,240,30,26,6],['Downbelow',-1,316,36,37,8]]
export const rooms=records.map(([name,s,d,w,l,h],i)=>({i,name,s,d,w,l,h,sector:i<4?'Blue':i<9?'Green':i<11?'Red':'Brown'}))
// Station-local coordinates: d increases aft. The three inclined links
// lie between room blocks, with joints on exact 4 m module boundaries.
export function pathAt(d){
 const t=(a,b)=>Math.max(0,Math.min(1,(d-a)/(b-a)))
 const u=t(58,90),v=t(194,226),w=t(258,294)
 return V(18*u-28*v+22*w,3.2*u-3.2*v-6.4*w,-d)
}
export function centre(r,x=0){let p=pathAt(r.d);p.x+=r.s*x;p.y+=1.68;return p}
export function eye(p){return 1.68+pathAt(-p.z).y}
export function waypoints(from,to){
 const a=-from.z,b=to.d
 let list=[58,90,194,226,258,294].filter(v=>v>Math.min(a,b)&&v<Math.max(a,b))
 if(a>b)list.reverse()
 return list.map(d=>pathAt(d).add(V(0,1.68,0))).concat([centre(to),centre(to,6)])
}
const colors={Blue:blue,Green:green,Red:red,Brown:brown}
function zone(d){return d<80?'Blue':d<210?'Green':d<280?'Red':'Brown'}
const floorMap=canvas(512,512,c=>{
 c.fillStyle='#343947';c.fillRect(0,0,512,512)
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
 let x=i*128,y=j*128;c.fillStyle='hsl(222 9% '+(62+rnd()*6)+'%)';c.fillRect(x+1,y+1,126,126)
 c.fillStyle='#ddd';c.fillRect(x+1,y+1,125,1)
 for(let a of [6,122])for(let b of [6,122]){c.fillStyle='#555';c.fillRect(x+a,y+b,2,2)}
 }
 for(let i=0;i<25000;i++){c.fillStyle='#00000012';c.fillRect(rnd()*512,rnd()*512,2,1)}
})
const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvas(128,128,c=>{
 let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#000c');g.addColorStop(.6,'#0007');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128)
})})
const panels=Array.from({length:4},(_,i)=>new T.MeshBasicMaterial({map:canvas(512,256,c=>{
 c.fillStyle='#041225';c.fillRect(0,0,512,256)
 c.strokeStyle='#3a7997';c.lineWidth=2
 for(let n=0;n<8;n++){c.strokeRect(12+n*26,34,26,207);c.strokeRect(12,34+n*26,208,26)}
 c.strokeStyle=i===2?'#74ffac':'#5cdcff'
 for(let j=0;j<4;j++){c.beginPath();for(let x=14;x<220;x+=2)c.lineTo(x,65+j*45+Math.sin(x*.14)*8+rnd()*8+(x%65<5?-24:0));c.stroke()}
 c.font='bold 17px monospace';c.fillStyle='#b5ffff';c.fillText(['B5   /   TRAFFIC CONTROL','LINK   05   •   ACTIVE','MEDLAB    /    VITALS','SECTOR   /   STATUS'][i],12,21)
 if(i!==2){
 c.fillStyle='#031524';c.fillRect(11,31,212,213)
 c.strokeStyle=i===1?'#fea846':'#45e6fa'
 for(let j=1;j<=5;j++){c.beginPath();c.ellipse(116,136,j*20,j*(i===0?20:9),i*.4,0,tau);c.stroke()}
 for(let j=0;j<14;j++){let a=j*2.44;c.fillStyle=j%2?'#fffddc':'#fa7140';c.fillRect(115+Math.sin(a)*j*7,134+Math.cos(a)*j*7,6,6)}
 c.fillStyle='#7abbff';c.fillRect(112,36,2,201);c.fillRect(16,135,200,2)
 }
 for(let j=0;j<15;j++){c.fillStyle=j%4?'#75caff':'#ffae41';c.fillRect(248,29+j*14,40+rnd()*156,6);c.fillText(Math.floor(rnd()*90),467,38+j*14)}
})}))
const obstacles=[],sources=[]
function glow(g,x,y,z,color=0xffdfbe,power=24,range=10){
 sources.push({p:g.localToWorld(V(x,y,z)),color,power,range})
}
function solid(g,x,z,w,d){
 let p=g.localToWorld(V(x,0,z)),q=g.localToWorld(V(x+w/2,0,z+d/2))
 obstacles.push([p.x,p.z,Math.abs(p.x-q.x)+.24,Math.abs(p.z-q.z)+.24])
 flat(g,shadow,x,.018,z,w*1.8+.7,d*1.8+.7,0,-pi/2)
}
function floor(g,w,d,color){
 let map=floorMap.clone();map.repeat.set(w/4,d/4)
 flat(g,new T.MeshStandardMaterial({color,map,roughness:.41,metalness:.19,bumpMap:map,bumpScale:.015}),0,0,-d/2,w,d,0,-pi/2)
}
const cushionGeo=new RoundedBoxGeometry(1,1,1,2,.13)
function cushion(...args){let o=box(...args);o.geometry=cushionGeo;return o}
function chair(g,x,z,angle=0,col=burgundy){
 let a=group(g,x,0,z,angle)
 cyl(a,gun,0,.24,0,.085,.48);cyl(a,trim,0,.045,0,.3,.08)
 cushion(a,col,0,.49,0,.58,.13,.53);cushion(a,col,0,.85,.25,.58,.73,.12,.12)
 for(let s of [-1,1])box(a,trim,s*.3,.64,0,.055,.19,.45)
}
function consoleAt(g,x,z,angle=0,i=0){
 let a=group(g,x,0,z,angle)
 box(a,gun,0,.5,0,1.58,1,.78);box(a,trim,0,1,0,1.75,.12,1.04)
 box(a,coal,0,1.31,-.27,1.52,.72,.14,-.35)
 flat(a,panels[i],0,1.34,-.18,1.33,.56,0,-.35)
 for(let j=0;j<16;j++)box(a,j%3?cyan:amber,(j-7.5)*.085,1.07,.22,.06,.026,.07)
 chair(a,0,1,0,gun);solid(g,x,z,1.54,1.23)
}
function arch(g,x,z,angle,color,title){
 let a=group(g,x,0,z,angle)
 for(let s of [-1,1]){
 box(a,gun,1.87*s,1.65,0,.42,3.3,.69)
 box(a,color,1.86*s,1.42,.38,.3,2.82,.09)
 box(a,cyan,1.62*s,1.52,0,.06,2.75,.1)
 beam(a,trim,[1.71*s,2.47,0],[1.16*s,3.18,0],.34,.45)
 }
 box(a,gun,0,3.38,0,4.1,.73,.72)
 label(a,title.toUpperCase(),0,3.36,.371,3.44,.47)
 box(a,lamp,0,3.02,0,2,.055,.21)
}
const park=garden()
function passage(root){
 for(let d=-20;d<=336;d+=4){
 let a=pathAt(d-2),b=pathAt(d+2),p=pathAt(d)
 let g=group(root,...p.toArray()),color=colors[zone(d)]
 g.matrixAutoUpdate=false
 g.matrix.set(1,0,(a.x-b.x)/4,p.x,0,1,(a.y-b.y)/4,p.y,0,0,1,-d,0,0,0,1)
 let f=group(g,0,0,2);floor(f,6,4,d<280?0x858b98:0x685c57)
 if(a.x!==b.x)for(let s of [-1,1]){
 box(g,trim,s*2.53,1.05,0,.086,.086,4)
 box(g,amber,s*2.31,.02,0,.06,.014,3.7)
 }

 box(g,alloy,0,4.2,0,6,.4,4)
 box(g,coal,0,3.97,0,2,.1,3.95)
 box(g,lamp,0,3.89,0,1.45,.08,2.95)
 if((d+20)%8===0)glow(g,0,3.45,0,0xc9deff,36,10)
 for(let s of [-1,1]){
 let r=rooms.find(r=>r.s===s&&r.d===d)
 if(r)arch(g,s*3,0,-s*pi/2,color,r.name)
 else if(s<0&&d>=156&&d<=176){
 flat(g,park.windowPane,-3,2,0,4,4,pi/2)
 box(g,gun,-2.95,.34,0,.25,.68,4)
 box(g,trim,-2.73,.81,0,.065,.065,4)
 box(g,gun,-2.95,3.75,0,.23,.5,4)
 if(d===164)label(g,'THE GARDEN',-2.8,.47,0,2,.28,'#dcffea','#15393c',pi/2)
 }
 else{
 box(g,d>280?alloy:0x85858a,s*3.12,2,0,.24,4,4)
 for(let j=0;j<5;j++){
 box(g,gun,s*2.97,2.85,-1.52+j*.76,.09,.6,.72)
 box(g,trim,s*2.91,2.85,-1.52+j*.76,.065,.5,.61)
 box(g,0x90949c,s*2.86,2.85,-1.52+j*.76,.048,.66,.081,.73)
 }
 if(d%12===0){
 box(g,lamp,s*2.92,2.14,0,.08,.39,3.6)
 for(let j=0;j<15;j++)box(g,gun,s*2.84,2.14,-1.68+j*.24,.11,.41,.032,.38)
 }
 for(let j=0;j<15;j++)box(g,gun,s*2.83,1.39,-1.68+j*.24,.15,.53,.1)
 box(g,gun,s*2.95,1.38,0,.12,.52,4)
 box(g,color,s*2.87,1.42,0,.06,.34,4)
 box(g,trim,s*2.97,.37,0,.12,.74,4)
 if(d%12===4)label(g,zone(d).toUpperCase()+'  •  '+String(Math.abs(d)).padStart(3,'0'),s*2.85,2.1,0,2,.48,'#ffffff','#111625',-s*pi/2)
 }
 box(g,gun,s*2.89,2,-1.92,.28,4,.16)
 beam(g,trim,[s*2.8,2.9,-1.91],[s*1.8,4,-1.91],.28,.28)
 box(g,color,s*2,.008,0,.16,.012,4)
 box(g,gun,s*2.19,.008,0,.12,.01,4)
 box(g,cyan,s*2.7,.22,-1.92,.1,.08,.23)
 for(let j=0;j<3;j++)box(g,j===1?color:alloy,s*(1.44+.28*j),3.76,0,.21,.22,4)
 }
 if(d%40===20||d===-20){
 box(g,gun,0,3.37,0,3.35,.55,.15)
 for(let s of [-1,1])label(g,s>0?(d<80?'GREEN   /   RED   ↑':d<210?'ZÓCALO   /   CASINO   ↑':'DOWNBELOW   ↑'):'DOCKING BAY   ↑',0,3.38,s*.08,3,.38,'#ffcc79','#111625',s>0?0:pi)
 }
 if((d+20)%32===28||d===334){batch(g)}
 }
 for(let z of [20,-336]){let p=pathAt(-z);box(root,alloy,p.x,p.y+2,z,6,4,.3)}
 batch(root)
}
function room(root,r){
 let {s,d,w,l,h,i,sector}=r,g=group(root,s*3,0,-d,-s*pi/2),color=colors[sector]
 g.position.add(pathAt(d).setZ(0))
 r.g=g
 if([1,2,3,9].includes(i)){
  buildSet(g,r);batch(g);return
 }
 const deco=i>=5&&i<=8,wall=deco?[0x8796ab,0x38211b,0x694053,0x425850][i-5]:i===3?0xb6cad2:i===11?alloy:i===4?0x53576a:shell
 floor(g,w,l,i===3?0xced9dc:i===10?0x8b3147:i===11?0x66594f:deco?0x936e6b:0x858a9a)
 box(g,deco?0x817a76:alloy,0,h+.16,-l/2,w,.32,l)
 box(g,wall,0,h/2,-l-.16,w,h,.32)
 for(let k of [-1,1]){
 box(g,wall,k*w/2+k*.16,h/2,-l/2,.32,h,l)
 box(g,wall,k*(w/4+.9),h/2,.1,w/2-1.8,h,.2)
 for(let j=1;j<l;j+=3){
 box(g,gun,k*(w/2-.13),h/2,-j,.26,h,.26)
 box(g,deco?gold:color,k*(w/2-.28),h*.52,-j,.07,h*.86,.16)
 }
 box(g,gun,k*(w/2-.1),.23,-l/2,.22,.46,l)
 box(g,deco||i===4?slate:color,k*(w/2-.1),h*.68,-l/2,.22,.35,l)
 }
 box(g,wall,0,(h+3.5)/2,0,3.6,h-3.5,.22)
 arch(g,0,-.42,pi,color,'Concourse')
 const tint=[0xb6ceff,0xffdbc2,0x92bdff,0xd2faff,0xffd293,0xffe1bd,0xfe5426,0xffc072,0x85ecba,0xffcf9b,0xf66590,0xff9638][i]
 for(let z=3;z<l;z+=deco?5:6){
 box(g,gun,0,h-.15,-z,w,.3,.38)
 for(let x=-w/2+3;x<w/2;x+=6){
 box(g,coal,x,h-.32,-z,2.8,.18,.92)
 box(g,lit(tint),x,h-.43,-z,2.4,.05,.65)
 glow(g,x,Math.min(h-.7,5.6),-z,tint,(i===6?12:deco?18:i===11?19:i===3?72:48),13)
 }}
 furnish(g,r);batch(g)
}


function crate(g,x,y,z,s=1){
 let a=group(g,x,y,z)
 box(a,alloy,0,s/2,0,s,s,s)
 for(let k of [-1,1]){
 box(a,trim,k*.42*s,s/2,0,.08*s,s*1.04,s*1.04)
 box(a,brown,0,s/2,k*.51*s,s*.73,s*.61,.04)
 }
 box(a,amber,0,s*.7,s*.54,s*.28,.055,.03)
}
function bottle(g,x,y,z,col){
 cyl(g,col,x,y+.13,z,.075,.26,12);cyl(g,col,x,y+.31,z,.032,.13,12)
 cyl(g,gold,x,y+.13,z,.077,.08,12)
}
function furnish(g,{i,l,w,h}){
 if(i===0){
 let f=fighter(g);f.position.set(0,4.8,-19);f.rotation.y=pi+.28
 cyl(g,gun,0,1.65,-19,1.2,3.3);solid(g,0,-19,4,5)
 ring(g,amber,0,.03,-19,10,.07).rotation.x=pi/2
 for(let s of [-1,1]){
 for(let j=0;j<16;j++)box(g,j%2?gun:amber,3*s,.015,-j*.53,.55,.025,.53,0,.32)
 for(let j=0;j<7;j++){
 let z=-3-j*4.7
 box(g,alloy,s*15,6,z,1,12,1)
 beam(g,trim,[s*15,7,z],[s*10,12,z],.73,.73)
 box(g,cyan,s*14.45,4,z,.1,4,.36)
 for(let k=0;k<1+j%3;k++)crate(g,s*12,k*1.6,z,1.6)
 solid(g,s*12,z,1.7,1.7)
 }
 box(g,gun,s*10,10,-17,.5,1,34)
 }
 box(g,coal,0,5,-33.8,26,10,.3)
 for(let j=-10;j<=10;j++)box(g,alloy,j*1.16,4,-33.4,1.12,8,.37)
 label(g,'BAY   05     /     COBRA',0,9,-33.5,14,1.24,'#ffc576')
 for(let x of [-6,6])consoleAt(g,x,-6,0,0)
 }else if(i===4)council(g)
 else if(i<=8)suite(g,i-5)

 else if(i===10)casino(g)
 else below(g)
}
function suite(g,i){
 const velvet=[0x829bca,0x893921,burgundy,0x316052][i],wood=[0xc1a173,0x47302a,0x733c25,0x455350][i]
 quarters(g,i,velvet)
 box(g,velvet,0,.015,-7,6,.02,5)
 for(let s of [-1,1]){
 box(g,gold,s*2.86,.033,-7,.07,.01,4.77)
 box(g,gold,0,.033,-7+s*2.36,5.77,.01,.07)
 box(g,wood,s*3.6,.48,-6,.96,.53,3.62)
 cushion(g,velvet,s*3.98,.89,-6,.32,1.12,3.62)
 solid(g,s*3.6,-6,1,3.6)
 for(let j=-1;j<=1;j++)cushion(g,velvet,s*3.49,.73,-6+j*1.15,.84,.27,1.1)
 cyl(g,gold,s*5.6,.95,-9,.06,1.9)
 cyl(g,lamp,s*5.6,1.95,-9,.46,.66,16,0,.56)
 glow(g,s*5.6,1.9,-9,0xffaf61,12,5)
 }
 cyl(g,wood,0,.35,-6,.51,.7);cyl(g,wood,0,.72,-6,1.16,.1);solid(g,0,-6,2,2)
 box(g,wood,3,.48,-11.8,4,.96,1.25);solid(g,3,-11.8,4,1.25)
 box(g,wood,-2.82,.3,-11.39,3.2,.6,2.93)
 cushion(g,velvet,-2.82,i===0?1.34:.76,-11.39,3,.36,3,i===0?.57:0)
 cushion(g,0xe2d3be,-2.82,i===0?2.08:1.06,-12.24,2.26,.26,.62,i===0?.57:0)
 solid(g,-2.82,-11.39,3.2,3)
 if(i===0){
 cyl(g,gold,0,.86,-6,.17,.16,32,0,2.16)
 for(let j=0;j<4;j++)box(g,bone,-.65,.79+j*.026,-6.21,.42,.024,.56,0,j*.16)
 for(let j=0;j<3;j++)cyl(g,0xb49b7e,.52+j*.11,.85,-5.94,.048,.59,14,pi/2)
 glow(g,0,1.5,-6,0x71e4ff,6)
 }else if(i===1){
 for(let j=0;j<17;j++)box(g,j%2?wood:red,1.38+j*.14,1.27,-11.73,.12,.6+rnd()*.17,.45)
 for(let s of [-1,1])box(g,0xdec992,s*.31,.86,-6,.64,.12,.92,0,0,s*.19)
 for(let j=0;j<7;j++){cyl(g,lamp,2+j*.28,1.18,-11.1,.06,.44);ball(g,amber,2+j*.28,1.47,-11.1,.04,.084,.04)}
 }else if(i===2){
 for(let j=0;j<12;j++)bottle(g,1.6+j*.25,.96,-11.7,j%2?green:burgundy)
 for(let j=0;j<2;j++){bottle(g,.55*j,.78,-6,red);cyl(g,gold,-.44,.91,-6+j*.46,.048,.27,16,0,2)}
 }else{
 for(let j=0;j<5;j++){let o=mesh(g,new T.IcosahedronGeometry(.24),j%2?green:gold,1.5+j*.7,1.29,-11.8);o.scale.y=1.44}
 }
 for(let j=0;j<4;j++)ring(g,gold,2.8,2.45,-13.35,1-j*.19,.04,i===3?5:40)
}
function woodTint(j){return [red,green,gold,brown,burgundy][j%5]}
function casino(g){
 for(let s of [-1,1]){
 for(let j=0;j<10;j++){
 let a=group(g,s*13,0,-3-j*2.17,-s*pi/2)
 box(a,gun,0,1.18,0,1.45,2.36,.98)
 box(a,gold,0,1.66,.5,1.3,.84,.1)
 label(a,j%3?'7  ♠  7':'♦  ♦  ♦',0,1.66,.57,1.19,.61,'#ffcb6f','#6d081e')
 box(a,j%2?amber:cyan,0,2.35,0,1.4,.17,.96)
 chair(a,0,1.2)
 }
 solid(g,13*s,-13,1.1,22)
 for(let j=0;j<3;j++){
 let x=s*5,z=-5-j*7
 cyl(g,brown,x,.47,z,1.4,.94);cyl(g,green,x,.98,z,1.99,.15);solid(g,x,z,3.7,3.7)
 ring(g,gold,x,1.06,z,1.99,.085).rotation.x=pi/2
 for(let k=0;k<8;k++){
 let a=k*pi/4
 chair(g,x+Math.sin(a)*2.57,z+Math.cos(a)*2.57,a)
 box(g,0xffe9cd,x+Math.sin(a),1.07,z+Math.cos(a),.16,.018,.26,0,a)
 cyl(g,k%2?red:blue,x+Math.sin(a)*1.4,1.13,z+Math.cos(a)*1.4,.077,.16,12)
 }
 cyl(g,gold,x,1.12,z,.6,.12);ring(g,coal,x,1.19,z,.46,.06).rotation.x=pi/2
 cyl(g,gun,x,4.5,z,.05,3);cyl(g,lamp,x,3,z,1.12,.33,24,0,.65)
 glow(g,x,2.8,z,0xffcd83,21,5)
 }}
 label(g,'CASINO',0,3.7,-25.65,10,1.75,'#ffce68','#51092e',0,'Georgia')
}
function below(g){
 for(let s of [-1,1]){
 for(let j=0;j<8;j++)cyl(g,j%2?alloy:0x492e1d,s*(2+j*1.35),6.3,-18.5,.2+j%3*.13,37,16,pi/2)
 for(let j=0;j<7;j++){
 let z=-3-j*5
 for(let n=0;n<6;n++){
 let x=s*(2+rnd()*3),zz=z+rnd()*3
 box(g,n%2?trim:0xa18c74,x,.034,zz,.23,.012,.3,0,rnd()*pi)
 }
 let t=group(g,s*4,0,z-1.46,rnd()*pi)
 for(let k=0;k<j%3;k++)crate(t,0,k*.83,0,.83)
 if(j%3)solid(g,s*4,z-1.46,1,1)
 for(let k=0;k<7;k++)beam(g,coal,[s*5,5,z+k*.22],[s*1.3,4.4+rnd()*.5,z-1+k*.18],.055)
 for(let k=0;k<6;k++)ring(g,ironTrim(),s*(2+k*1.35),6.3,z,.2+k%3*.13,.059,16)
 function ironTrim(){return j%2?trim:gun}
 box(g,alloy,s*6,3.5,z,.58,7,.62)
 beam(g,brown,[s*6,4,z],[s*3,7,z],.4,.35)
 for(let k=0;k<5;k++)for(let n=0;n<(k+j)%4+1;n++)crate(g,s*(6+k*1.5),n*1.46,z,1.46)
 solid(g,9*s,z,7.6,1.6)
 cyl(g,gun,s*3,.59,z,.52,1.18);solid(g,3*s,z,1,1)
 if(j%3===0){cyl(g,amber,s*3,1.18,z,.43,.08);glow(g,s*3,1.6,z,0xff6922,42,6)}
 box(g,0x554338,s*11,2.42,z+1,8,.08,3.75,.12,0,s*.15)
 }
 }
 label(g,'BROWN   84    /    SERVICE',0,2.6,-36.75,8,1,'#e7aa5d','#30251f')
}
export function decks(){
 let scene=new T.Scene();scene.background=new T.Color(0x0a0c16);scene.fog=new T.FogExp2(0x111426,.021)
 passage(group(scene));for(let r of rooms){
 room(scene,r)
 if(r.i!==9&&r.i!==11)r.shutters=airlock(scene,r)
 }
 scene.add(new T.HemisphereLight(0xd8dfff,0xb99b9a,1.04))
 bakeLighting(scene)
 let lights=Array.from({length:8},()=>{let l=new T.PointLight();scene.add(l);return l})
 function update(p,quality){
 let r=locate(p)
 for(let a of rooms){
 a.g.visible=Math.abs(a.d+p.z)<54
 if(a.shutters){
 const distance=centre(a,3).distanceTo(p)
 const open=1-T.MathUtils.smoothstep(distance,2.1,4.8)
 for(let b of a.shutters)b.position.x=b.userData.side*open*1.91
 }
 }
 for(let a of sources)a.dist=a.p.distanceToSquared(p)
 sources.sort((a,b)=>a.dist-b.dist)
 lights.forEach((l,i)=>{let a=sources[i];l.position.copy(a.p);l.color.setHex(a.color);l.intensity=i<quality?a.power*.7*Math.max(0,1-a.dist/(sources[quality].dist+.1)):0;l.distance=a.range})
 return r?r.name:zone(-p.z)+' concourse'
 }
 return {scene,update,renderGarden:park.render}
}
export function locate(p){
 return rooms.find(r=>{const x=(p.x-pathAt(r.d).x)*r.s
 return x>3&&x<3+r.l&&Math.abs(p.z+r.d)<r.w/2})
}
export function free(p){
 let inside=Math.abs(p.x-pathAt(-p.z).x)<2.51&&p.z<19.5&&p.z>-335.4
 if(!inside)inside=rooms.some(r=>{
 const x=(p.x-pathAt(r.d).x)*r.s
 return x>2.48&&x<r.l+2.45&&Math.abs(p.z+r.d)<(x<3.92?1.32:r.w/2-.64)
 })
 return inside&&!obstacles.some(([a,b,w,d])=>Math.abs(p.x-a)<w&&Math.abs(p.z-b)<d)
}

// Store indirect light for the whole promenade. Only nearby highlights need live lights.
function bakeLighting(scene){
 const W=116,H=24,D=368,grid=new Uint8Array(W*H*D*4)
 for(const {p,color,power,range} of sources){
  let a=p.x+58,b=p.y+9,c=p.z+342,r=range
  let rgb=new T.Color(color).toArray()
  for(let z=Math.max(0,Math.floor(c-r));z<Math.min(D,c+r);z++)
  for(let y=0;y<H;y++)
  for(let x=Math.max(0,Math.floor(a-r));x<Math.min(W,a+r);x++){
   let d2=(x-a+.5)**2+(y-b+.5)**2+(z-c+.5)**2
   if(d2>=r*r)continue
   let f=power*31*(1-d2/(r*r))**2/(d2+3.2),j=4*(x+W*(y+H*z))
   for(let k=0;k<3;k++)grid[j+k]=Math.min(255,grid[j+k]+rgb[k]*f)
  }
 }
 const map=new T.Data3DTexture(grid,W,H,D)
 map.format=T.RGBAFormat;map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
 const grain=canvas(256,256,c=>{
 for(let x=0;x<256;x++)for(let y=0;y<256;y++){
 let v=138+rnd()*114;c.fillStyle='rgb('+v+','+v+','+v+')';c.fillRect(x,y,1,1)
 }})
 const mats=new Map()
 scene.traverse(o=>{
 if(!o.material?.isMeshStandardMaterial)return
 if(!mats.has(o.material)){
 let m=o.material.clone()
 m.onBeforeCompile=s=>{
 s.uniforms.volume={value:map};s.uniforms.grain={value:grain}
 s.vertexShader='varying vec3 roomPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
 vec4 wp = vec4(transformed,1.);
 #ifdef USE_INSTANCING
 wp=instanceMatrix*wp;
 #endif
 roomPos=(modelMatrix*wp).xyz;
 #include <project_vertex>`)
 s.fragmentShader='uniform highp sampler3D volume;uniform sampler2D grain; varying vec3 roomPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec2 uvw=roomPos.xz+vec2(.47,.82)*roomPos.y;
 diffuseColor.rgb*=.8+texture2D(grain,uvw*.64).r*.35;
 `).replace('#include <lights_fragment_end>',`
 #include <lights_fragment_end>
 vec3 bounced=texture(volume,(roomPos+vec3(58.,9.,342.))/vec3(116.,24.,368.)).rgb;
 reflectedLight.indirectDiffuse+=diffuseColor.rgb*bounced*1.35;
 `)
 }
 mats.set(o.material,m)
 }
 o.material=mats.get(o.material)
 })
}

// Details studied from the Axis Images set panoramas. Coordinates in metres.
const pewter=0x818182, slate=0x373c49, ink=0x13141b, bone=0xb8b3a6
const warm=lit(0xffdfa2),strip=lit(0x39a5f8)
function pattern(type){
 const map=canvas(512,256,(c,w,h)=>{
 c.fillStyle=type==='hazard'?'#161416':'#232126';c.fillRect(0,0,w,h)
 if(type==='hazard'){
 for(let x=-256;x<w;x+=128){
 c.fillStyle='#eea43b';c.beginPath();c.moveTo(x,0);c.lineTo(x+64,0);c.lineTo(x+320,h);c.lineTo(x+256,h);c.fill()
 }
 }else for(let x=1;x<w;x+=16)for(let y=1;y<h;y+=32){
 c.fillStyle=rnd()<.08?'#d4b191':'#fff2ce';c.fillRect(x,y,12,26)
 }
 })
 return new T.MeshBasicMaterial({map})
}
const grille=pattern('grid'),hazard=pattern('hazard')
const readouts=Array.from({length:10},(_,i)=>new T.MeshBasicMaterial({map:canvas(768,320,c=>{
 const colors=['#ff6444','#fda13d','#fbe493','#99ed69','#30d5e6','#eb9bb2']
 c.fillStyle='#09090d';c.fillRect(0,0,768,320)
 for(let j=0;j<4;j++){
 const x=10+j*190,a=colors[(i+j)%6]
 c.fillStyle=a;c.font='bold 17px monospace';c.fillText(['B5 • DOCKSIDE','THERMAL','ENVIRONMENT','LINK / 01','TRAFFIC','MEDLAB','SECTOR INDEX','RECOVERY','BIO SCAN','STATUS'][i],x,24)
 c.fillRect(x,31,178,5)
 if((i+j)%3===0){
 c.strokeStyle=a;c.lineWidth=5
 for(let k=0;k<5;k++){c.beginPath();c.arc(x+85,132,21+k*14,k,5.6+k);c.stroke()}
 c.fillRect(x+8,128,144,3);c.fillRect(x+81,58,4,141)
 }else{
 for(let k=0;k<14;k++){
 c.fillStyle=k%4?a:colors[(i+2)%6];c.fillRect(x+5,50+k*11,20+rnd()*88,6)
 c.fillStyle='#fae8be';c.font='11px monospace';c.fillText((105*rnd()).toFixed(2),x+121,56+k*11)
 }}
 for(let k=0;k<10;k++){c.fillStyle=colors[(k+i+j)%6];c.fillRect(x+k*17,218,12,12+rnd()*38)}
 c.fillStyle=a;c.fillRect(x,267,178,6);c.fillRect(x,283,82,23)
 c.fillStyle='#fff7be';c.fillRect(x+94,283,84,23)
 }
})}))
function terminal(g,x,z,angle,id=0,w=1.24){
 const a=group(g,x,0,z,angle)
 box(a,slate,0,.54,0,w*.84,1.08,.57)
 for(let k=0;k<4;k++)box(a,pewter,0,.16+k*.225,.293,w*.8,.21,.03)
 const screen=group(a,0,1.07,0);screen.rotation.x=-1.14
 box(screen,ink,0,0,0,w,.73,.16)
 flat(screen,readouts[id%10],0,.032,.087,w*.92,.48)
 for(let k=0;k<10;k++)box(screen,k%3?warm:strip,(k-4.5)*w*.088,-.293,.097,w*.065,.059,.035)
 solid(g,x,z,w,.64)
}
function buildSet(g,r){
 const {w,l,h,i}=r
 let cladding=i===2?0x777475:i===1?0x53665e:i===3?0x869997:pewter
 if(i!==2)floor(g,w,l,i===3?0x94afa6:i===1?0x475b57:0x968e84)
 box(g,slate,0,h+.11,-l/2,w+.2,.22,l)
 box(g,cladding,0,h/2,-l-.1,w,h,.2)
 for(const s of [-1,1]){
 box(g,cladding,s*(w/2+.1),h/2,-l/2,.2,h,l)
 box(g,cladding,s*(w/4+.88),h/2,.1,w/2-1.76,h,.2)
 }
 box(g,cladding,0,(h+3.1)/2,0,3.52,h-3.1,.23)
 arch(g,0,-.28,pi,colors[r.sector],'Concourse')
 if(i===2)observation(g)
 if(i===9)market(g)
 if(i===3)medlab(g)
 if(i===1)customs(g)
}
function observation(g){
 const pit=group(g,0,0,-6.9)
 // A real opening in the raised deck around the operations well.
 const deck=new T.Shape()
 deck.moveTo(-6.5,-12);deck.lineTo(6.5,-12);deck.lineTo(6.5,0);deck.lineTo(-6.5,0);deck.closePath()
 const hole=new T.Path();hole.absarc(0,-5.1,2.48,0,tau,true);deck.holes.push(hole)
 mesh(g,new T.ShapeGeometry(deck,72),0x5b6069,0,0,-12).rotation.x=-pi/2
 const well=new T.MeshStandardMaterial({color:slate,side:T.DoubleSide})
 mesh(pit,new T.CylinderGeometry(2.49,2.49,1.12,80,1,true),well,0,-.55,0)
 cyl(pit,0x552629,0,-1.1,0,2.51,.09,80)
 cyl(pit,ink,0,-.53,0,.67,1.03);cyl(pit,0x6b3038,0,.04,0,1.02,.12)
 ring(pit,hazard,0,.006,0,2.5,.037,96).rotation.x=pi/2
 for(let j=0;j<16;j++){
 const a=group(pit,0,0,0,j*pi/8)
 cyl(a,0xb8b4a9,0,.445,2.6,.026,.89,10)
 if(j%2===1){
 box(a,ink,0,-.56,2,1.44,1,.59)
 box(a,gun,0,-.12,1.94,1.5,.14,.85,.24)
 flat(a,readouts[j%10],0,-.035,1.94,1.3,.57,0,-1.33)
 }
 solid(g,Math.sin(j*pi/8)*2.58,-6.9+Math.cos(j*pi/8)*2.58,.6,.6)
 }
 for(let y of [.43,.89])ring(pit,0xbab6ab,0,y,0,2.6,.034,96).rotation.x=pi/2
 for(let radius of [2.82,4.21])ring(pit,slate,0,3.75,0,radius,.12,96).rotation.x=pi/2
 for(let j=0;j<32;j++){
 const a=group(pit,0,0,0,tau*j/32)
 box(a,slate,0,3.91,3.55,.78,.3,1.57)
 box(a,warm,0,3.74,3.55,.6,.05,1.14)
 beam(a,slate,[-.3,3.69,3],[.3,3.69,4.1],.076)
 if(j%4===0){
 box(a,grille,0,.013,3.15,.84,.023,.42)
 glow(a,0,3.46,3.48,0xffd8a5,13,5)
 }
 }
 for(let s of [-1,1]){
 const side=group(g,s*6.5,0,-6,-s*pi/2)
 for(let y of [.12,.97,1.98,3.04]){
 box(side,ink,0,y,.058,12,.21,.1)
 box(side,y===1.98?strip:lamp,0,y,.116,12,.116,.04)
 }
 for(let j=-5;j<=5;j++)box(side,slate,j*1.08,1.62,.14,.045,3.24,.085)
 box(side,grille,0,3.81,.05,12,.83,.12,-.43)
 for(let j=0;j<3;j++){
 box(side,ink,-3+j*3,2.49,.18,2.74,.84,.11)
 flat(side,readouts[j+(s>0?2:0)],-3+j*3,2.49,.25,2.58,.71)
 terminal(g,s*5.52,-2.75-j*3.13,-s*pi/2,j+1)
 }
 for(let j=0;j<2;j++){
 terminal(g,s*(3.18+j*1.4),-10.96,-s*.21,4+j)
 flat(g,readouts[j],s*(3.28+j*1.49),2.46,-11.94,1.35,.64)
 }
 for(let y of [.12,.97,1.98,3.04])box(g,y===1.98?strip:lamp,s*4.75,y,-11.92,3.45,.104,.07)
 for(let j=0;j<3;j++)box(g,grille,s*5.46,4.22,-2-j*3.8,2,.08,3.7)
 glow(g,s*5.6,2.2,-6,0x5399ff,14,6)
 }
 const space=new T.MeshBasicMaterial({map:canvas(1024,1024,c=>{
 c.fillStyle='#01030b';c.fillRect(0,0,1024,1024)
 for(let j=0;j<1100;j++){c.fillStyle='#d3e5ff';c.fillRect(rnd()*1024,rnd()*1024,rnd()*2,1.4)}
 const grad=c.createRadialGradient(390,1520,540,390,1520,810)
 grad.addColorStop(0,'#462c28');grad.addColorStop(.94,'#a8866a');grad.addColorStop(.99,'#abd5ff');grad.addColorStop(1,'#00030d')
 c.fillStyle=grad;c.beginPath();c.arc(390,1520,810,0,tau);c.fill()
 })})
 box(g,ink,0,2,-11.91,6.07,4,.16)
 mesh(g,new T.CircleGeometry(1.69,96),space,0,1.93,-11.79)
 for(let radius of [1.7,2.42])ring(g,bone,0,1.93,-11.66,radius,.065,96)
 for(let j=0;j<22;j++){
 let a=group(g,0,1.93,-11.67);a.rotation.z=tau*j/22
 box(a,bone,0,2.04,0,.086,.69,.115,0,0,.24)
 if(j%3===0)ring(a,pewter,0,2.06,.01,.216,.043,24)
 }
 for(let j=-1;j<=1;j++)terminal(g,j*1.38,-10.94,-j*.14,3+j)
}
function market(g){
 // The uninterrupted illuminated inspection trench runs through the stalls.
 for(let j=0;j<39;j++){
 const z=-.5-j
 box(g,ink,0,.011,z,.8,.021,.998)
 for(let s of [-1,1]){
 box(g,hazard,s*.441,.016,z,.08,.025,.999)
 box(g,lamp,s*.161,.027,z,.117,.015,.69)
 }
 for(let n=0;n<12;n++)box(g,slate,0,.044,z-.47+n/12,.77,.01,.014)
 if(j%4===1)glow(g,0,.48,z,0xffbe77,4,3)
 }
 for(let s of [-1,1]){
 let wall=group(g,5*s,0,-19.5,-s*pi/2)
 for(let y of [1.88,2.07,2.27,3.34]){
 box(wall,y===2.07?0x1b4564:slate,0,y,.12,39,.136,.17)
 }
 for(let j=-18;j<=18;j++){
 box(wall,slate,j,2.81,.062,.94,.69,.1)
 box(wall,pewter,j,2.81,.136,.1,.96,.08,.0,0,.94)
 for(let k=-2;k<=2;k++)box(wall,ink,j+.19*k,.66,.1,.158,.43,.18)
 }
 for(let j=-4;j<=4;j++){
 const x=j*4
 box(wall,lit([0xe98378,0x6fccbc,0xffe5bd][(j+4)%3]),x,1.37,.05,3.79,.73,.1)
 box(wall,lamp,x,3.97,.05,3.76,.98,.11)
 for(let y of [1.26,1.52])box(wall,slate,x,y,.13,3.79,.019,.032)
 for(let k of [-1,1]){
 box(wall,slate,x+k*1.33,1.35,.14,.063,.92,.04,0,0,k*.76)
 box(wall,slate,x+k*.95,3.97,.15,.087,2.1,.04,0,0,k*1.08)
 }
 if(j%2===0){
 box(wall,ink,x,1.43,.17,1.27,.75,.1)
 flat(wall,readouts[(j+5)%10],x,1.43,.23,1.15,.63)
 }
 }
 for(let j=0;j<7;j++){
 let z=-3.7-j*5.3
 const a=group(g,0,0,z)
 // Rolled steel braces and split pipe supports
 let pts=[[2.83,0],[2.18,.76],[1.89,1.76],[1.91,2.48],[2.24,3.31],[2.98,4.17],[4.85,5.04]]
 for(let n=1;n<pts.length;n++){
 let [x,y]=pts[n-1],[u,v]=pts[n]
 let beamSide=box(a,0x204e6c,s*(x+u)/2,(y+v)/2,0,.164,Math.hypot(u-x,v-y)+.03,.25,0,0,-s*Math.atan2(u-x,v-y))
 box(a,0xa9a9a5,beamSide.position.x,beamSide.position.y,.143,.054,beamSide.scale.y,.051,0,0,beamSide.rotation.z)
 }
 beam(a,pewter,[3.03*s,0,0],[2.41*s,4.66,0],.18)
 ring(a,pewter,2.47*s,2.64,0,.456,.055,24)
 box(a,red,s*2.83,.118,0,.48,.23,.59)
 box(a,lamp,s*1.87,3.56,0,.37,.14,.24)
 glow(a,s*1.87,3.31,.2,0xffd496,28,6)
 solid(g,2.38*s,z,1.01,.34)
 }
 for(let j=0;j<3;j++){
 let z=-6.1-j*12.5
 const stall=group(g,s*3.38,0,z,-s*pi/2+.08)
 box(stall,slate,0,.51,0,2.32,1.02,1.06)
 box(stall,0x724431,0,1.06,0,2.43,.14,1.18)
 for(let k of [-1,1])box(stall,trim,k*1.08,1.52,0,.066,3,.079)
 box(stall,j===1?burgundy:0x34474b,0,2.61,0,2.58,.1,1.62,.18)
 box(stall,warm,0,2.42,.49,2,.05,.08)
 for(let n=-5;n<=5;n++){
 if(j===1)for(let b=0;b<4;b++)ball(stall,[red,gold,green][(n+6+b)%3],n*.184,1.22,b*.19-.32,.104)
 else if(s<0)bottle(stall,n*.179,1.12,0,n%2?green:brown)
 else for(let b=0;b<5;b++)box(stall,bone,n*.19,1.14+b*.031,0,.185,.029,.53,0,rnd()*.13)
 }
 solid(g,s*3.38,z,1.3,2.41)
 }
 const bench=group(g,s*4.21,0,-11.57,-s*pi/2)
 for(let j of [-1,1]){
 cyl(bench,trim,.97*j,.26,0,.037,.51)
 ring(bench,trim,.97*j,.53,0,.35,.025,24).rotation.y=pi/2
 }
 cushion(bench,red,0,.49,0,2.13,.11,.6)
 cushion(bench,red,0,.84,-.24,2.13,.49,.12,-.15)
 solid(g,s*4.21,-11.57,.7,2.12)
 for(let z of [-8.5,-24.5]){
 box(g,0x673d78,s*1.73,1.91,z,.46,3.82,.116)
 for(let k=0;k<6;k++)cyl(g,ink,s*1.73,.61+k*.526,z+.06,.136,.044,16,pi/2)
 }
 }
 for(let z of [-9,-25]){
 box(g,trim,0,3.87,z,10,.26,2.7)
 for(let j=-3;j<=3;j++)box(g,gun,0,3.68,z+j*.38,10,.19,.096)
 for(let j=-4;j<=4;j++)box(g,trim,j,4.53,z+1.28,.053,1.2,.077)
 box(g,trim,0,5.1,z+1.28,10,.064,.064)
 }
 for(let j=0;j<9;j++){
 box(g,slate,0,5.53,-2-j*4,10,.29,.22)
 box(g,grille,0,6.31,-2-j*4,2.65,.16,3.48)
 }
 const neon=new T.MeshBasicMaterial({map:canvas(1024,256,c=>{
 c.fillStyle='#040813';c.fillRect(0,0,1024,256)
 c.font='italic 187px Georgia';c.textAlign='center';c.strokeStyle='#64efff';c.lineWidth=4;c.shadowBlur=27;c.shadowColor='#0185ff'
 for(let i=0;i<4;i++)c.strokeText('Zócalo',512,189)
 c.beginPath();c.ellipse(512,129,465,94,-.044,0,tau);c.strokeStyle='#cc69ff';c.stroke()
 })})
 flat(g,neon,0,3.94,-7.55,4.6,1.15)
 for(let j=-4;j<=4;j++){
 box(g,0x6c3529,j*.87,.59,-35,.88,1.18,1.1)
 for(let k=0;k<5;k++)bottle(g,j*.87+k*.16-.28,1.18,-35,woodTint(k))
 }
 solid(g,0,-35,8,1.12)
 label(g,'ZÓCALO   •   BAR',0,2.86,-38.8,5,.7,'#9dddfb')
}
function customs(g){
 for(let s of [-1,1]){
 const side=group(g,5.5*s,0,-7.5,-s*pi/2)
 for(let j=-3;j<=3;j++){
 box(side,slate,2*j,1.96,.073,.15,3.92,.17)
 if(j%2===0){
 box(side,grille,2*j,2.09,.09,1.9,.42,.18)
 }else{
 flat(side,readouts[(j+4)%10],j*2,1.39,.23,1.37,.72)
 label(side,j===1?'CUSTOMS':'BABYLON 5',j*2,2.68,.23,1.42,.36,'#eaffd3','#40843b')
 flat(side,readouts[j+5],2*j,2.21,.23,1.44,.58)
 }}
 for(let j=0;j<2;j++){
 let z=-3-j*2.4
 box(g,trim,s*2.64,.29,z,2.77,.11,.11)
 for(let k=0;k<4;k++)chair(g,s*(1.54+k*.73),z,j?pi:0,k%2?0x254539:0xab3820)
 solid(g,2.64*s,z,2.84,.7)
 }
 box(g,0x535c42,s*3.95,1.76,-8.78,3.12,3.52,.79)
 box(g,0x243928,s*2.47,1.28,-8.76,.51,2.56,1.15)
 box(g,lamp,s*2.43,1.92,-8.14,.25,.33,.11)
 terminal(g,s*3.94,-7.41,-s*.37,3)
 flat(g,readouts[4],s*3.94,1.92,-8.32,1.93,.92)
 label(g,s===1?'ARRIVALS':'CUSTOMS',s*3.94,2.64,-8.32,1.93,.37,'#ccff8a','#36532b')
 beam(g,0x654031,[2.3*s,2.62,-8.68],[.12*s,3.19,-8.68],.27,.53)
 solid(g,s*3.95,-8.78,3.13,.78)
 for(let j=0;j<4;j++){
 let z=-9.63-j*1.04
 box(g,trim,1.97*s,1.31,z,.14,2.62,.12)
 box(g,lit(0x42ff64),1.87*s,1.31,z,.042,2.54,.05)
 }
 glow(g,s*1.54,2.34,-11,0x54ff6a,14,5)
 }
 box(g,0x633d32,0,3.42,-8.8,11,1.16,.8)
 label(g,'GATES  1 thru 11',0,3.26,-8.36,3.71,.41,'#fff5ab')
 label(g,'WELCOME TO BABYLON 5',0,3.26,-9.24,4.2,.41,'#ddf6ff','#132b54',pi)
 for(let x of [-3.5,0,3.5]){
 box(g,grille,x,3.91,-4,2.7,.15,7.83);glow(g,x,3.54,-4,0xffe6b6,23)
 }
 box(g,bone,0,1.76,-14.93,4.1,3.52,.08)
 for(let r=1;r<6;r++)ring(g,[red,0x395265,gold,gun][r%4],-.52,1.73,-14.83,r*.328,.116,56)
 for(let j=0;j<7;j++)cyl(g,[slate,blue,red][j%3],1.23,.34+j*.46,-14.67,.12+j*.02,.076,32,pi/2)
 box(g,ink,0,1.75,-14.59,.047,3.5,.036)
 label(g,'DEPARTURES',0,3.57,-14.72,2.4,.39)
}
function medlab(g){
 const pane=new T.MeshStandardMaterial({color:0x9dffff,transparent:true,opacity:.105,roughness:.15,metalness:.22,side:T.DoubleSide,depthWrite:false})
 function glassWall(x,z,angle,w){
 let a=group(g,x,0,z,angle)
 for(let s of [-1,1]){
 box(a,slate,s*w/2,1.94,0,.26,3.88,.31)
 box(a,grille,s*w/2,1.58,.17,.152,2.91,.055)
 box(a,gun,s*w/2,1.58,-.17,.19,2.96,.045)
 box(a,red,s*(w/2-.17),1.62,.073,.027,3.12,.06)
 box(a,bone,0,2.12+s*.057,.025,w,.063,.025)
 }
 box(a,slate,0,.18,0,w,.36,.16)
 box(a,0x4c3d63,0,3.62,0,w,.76,.21)
 box(a,0x22403e,0,3.13,0,w,.25,.21)
 for(let k=0;k<32;k++)box(a,0x4a565f,w*(k/32-.5),3.14,.12,.041,.22,.043)
 box(a,pane,0,1.67,0,w,2.65,.025)
 solid(g,x,z,angle?.18:w,angle?w:.18)
 }
 for(let s of [-1,1]){
 for(let j=0;j<5;j++)for(let k=0;k<14;k++){
 let m=(k+j)%2?0x465d72:0xb9a3b3
 box(g,m,s*6.91,j*.79+.395,-k-1,.156,.778,.98)
 if(j===2&&k%2)box(g,lamp,s*6.78,1.96,-k-1,.12,.81,.23,-.67)
 }
 glassWall(s*3,-4.5,pi/2,5.5)
 glassWall(s*4.97,-7.25,0,3.96)
 glassWall(s*2.09,-10.45,0,4.18)
 for(let j=0;j<2;j++){
 const a=group(g,s*4.93,0,-3.47-j*7)
 box(a,slate,0,.53,0,1.18,1.06,2.5)
 cushion(a,0x3d5056,0,1.12,0,1.15,.18,2.38)
 cushion(a,bone,0,1.26,-.77,.84,.21,.42)
 for(let k of [-1,1]){
 box(a,trim,.63*k,1.39,0,.065,.067,2.49)
 for(let n of [-1,1])box(a,trim,.63*k,1.2,n*1.16,.065,.41,.066)
 }
 solid(g,s*4.93,-3.47-j*7,1.45,2.49)
 }
 terminal(g,s*2.24,-5.68,-s*1.24,8)
 terminal(g,s*5.32,-13.71,-s*.41,7)
 for(let j=0;j<4;j++){
 box(g,grille,s*3.21,3.91,-1.8-j*3.7,2.5,.12,2.87)
 glow(g,s*3.21,3.31,-1.8-j*3.7,0xe2fff7,29,6)
 }
 }
 // Enclosed treatment table
 const bed=group(g,0,0,-7.51)
 box(bed,slate,0,.52,0,1.39,1.04,2.53);cushion(bed,ink,0,1.06,0,1.19,.16,2.4)
 for(let s of [-1,1]){
 for(let k of [-1,1]){
 box(bed,trim,k*.67,1.29,1.24*s,.084,.5,.08)
 beam(bed,bone,[k*.67,1.49,1.24*s],[k*.43,1.79,1.24*s],.086)
 }
 box(bed,pewter,0,1.79,1.24*s,.92,.066,.09)
 box(bed,trim,s*.44,1.79,0,.09,.08,2.51)
 box(bed,pane,s*.67,1.29,0,.02,.47,2.46)
 }
 box(bed,pane,0,1.78,0,.85,.021,2.48)
 solid(g,0,-7.51,1.4,2.54)
 box(g,slate,0,1,-13.94,5,2,.85)
 flat(g,readouts[8],0,1.42,-13.48,3.6,.88)
 label(g,'MEDLAB   01',0,2.8,-14.73,3.2,.45)
 for(let j=0;j<12;j++)bottle(g,j*.31-1.76,2,-13.72,j%2?blue:burgundy)
}
function quarters(g,i,velvet){
 const trimColor=[0x596477,0x3d2825,0x513227,0x2e463c][i]
 for(let k=-22;k<=22;k++)cyl(g,velvet,k*.29,2,-13.75,.169,4,12)
 if(i===1){
 box(g,0x201519,0,2,-13.38,13.7,4,.24)
 for(let j=1;j<=6;j++)box(g,red,0,j*.61,-13.21,13.5,.08,.1)
 for(let s of [-1,1]){
 box(g,ink,s*4.98,2,-12.98,1.28,4,.27)
 box(g,lit(0xff5725),s*4.98,2,-12.79,.79,2.61,.15)
 glow(g,4.9*s,2,-12.37,0xff2608,44,7)
 }
 }
 for(let side of [-1,1]){
 const a=group(g,side*4.59,0,-8.97)
 box(a,trimColor,0,1.91,0,4.78,3.82,.29)
 box(a,slate,-side*2.21,1.94,0,.44,3.88,.48)
 box(a,i===1?lit(0xe4501d):grille,-side*2.21,2,.27,.24,2.92,.046)
 beam(a,trimColor,[-side*2.35,2.74,0],[-side*3.48,3.85,0],.34,.38)
 solid(g,side*4.59,-8.97,4.78,.35)
 }
 if(i===0){
 for(let j=0;j<3;j++){
 const x=4.74+j*.54,h=2.89-j*.54
 cyl(g,lit(0x74aaff),x,h/2,-3.47,.208,h)
 for(let y of [.14,h-.12])cyl(g,trim,x,y,-3.47,.238,.11)
 }
 glow(g,4.2,1.87,-3.41,0x468bff,17,5)
 }
 if(i===2){
 for(let s of [-1,1])for(let j=0;j<3;j++){
 let a=group(g,6.72*s,0,-2.3-j*2.2,-s*pi/2)
 box(a,burgundy,0,1.95,0,2.08,3.75,.25)
 for(let k of [-1,1])cyl(a,gold,k*.93,1.9,.19,.054,3.8)
 ring(a,gold,0,2,.22,.66,.039)
 for(let n=0;n<12;n++)box(a,gold,0,2,.2,.032,1.38,.03,0,0,n*pi/12)
 }
 }
}
function council(g){
 const relief=group(g,0,2.79,-18.7)
 box(relief,0x344766,0,0,0,10,5.6,.42)
 for(let j=0;j<64;j++){
 let a=group(relief);a.rotation.z=j*pi/32
 let len=Math.min(4.9/Math.abs(Math.sin(a.rotation.z)),2.72/Math.abs(Math.cos(a.rotation.z)))
 box(a,j%2?bone:pewter,0,(len+.62)/2,.37,.105,len-.62,.32)
 }
 for(let r of [.54,.93,1.76,2.47])ring(relief,r===.54?lamp:bone,0,0,.59,r,.037,80)
 for(let s of [-1,1]){
 for(let j=0;j<12;j++){
 box(g,lamp,s*(5.31+.34*j),3.35,-18.75,.24,.99,.21)
 box(g,pewter,s*(5.42+.34*j),3.36,-18.52,.079,1.16,.27,0,.27)
 }
 for(let j=0;j<18;j++)box(g,lamp,9.26*s,3.39,-1-j,.09,.76,.8)
 glow(g,s*3,3,-16.8,0xe2e9ff,29,6)
 }
 // A single illuminated table and high-backed slatted seats.
 box(g,pewter,0,.6,-15.34,9.1,1.2,1.17)
 box(g,grille,0,.63,-14.73,8.81,.88,.09)
 box(g,bone,0,1.23,-15.34,9.61,.14,1.57)
 box(g,lamp,0,1.31,-15.32,8.84,.022,1.03)
 for(let j=-16;j<=16;j++)beam(g,trim,[j*.267,1.329,-15.84],[j*.161,1.329,-14.8],.019)
 solid(g,0,-15.34,9.56,1.51)
 for(let j=-2;j<=2;j++){
 let x=j*1.76
 chair(g,x,-16.61,pi,ink)
 for(let s of [-1,1])box(g,ink,x+s*.323,1.32,-16.96,.069,2.57,.087)
 for(let k=0;k<15;k++)box(g,ink,x,.8+k*.126,-16.96,.69,.06,.07)
 for(let k=-1;k<=1;k++)box(g,ink,x+k*.15,2.35,-16.96,.05,.54,.1)
 cyl(g,0x859da3,x+.37,1.466,-15.37,.068,.271)
 }
 const mosaic=new T.MeshStandardMaterial({map:canvas(1024,1024,c=>{
 c.translate(512,512);c.fillStyle='#373648';c.fillRect(-512,-512,1024,1024)
 for(let j=0;j<32;j++){
 c.rotate(pi/16)
 for(let n=0;n<4;n++){
 c.fillStyle=['#9d6853','#b6a67e','#71778a','#4d5c7f'][(j+n)%4]
 c.beginPath();c.arc(0,0,166+n*109,0,.19);c.arc(0,0,64+n*109,.19,0,true);c.fill()
 }}
 })})
 mesh(g,new T.CircleGeometry(4.53,96),mosaic,0,.014,-10).rotation.x=-pi/2
 for(let s of [-1,1])for(let j=0;j<3;j++){
 box(g,gun,4.66*s,.49,-3.46-j*1.6,6.55,.98,.52);solid(g,s*4.66,-3.46-j*1.6,6.55,.8)
 for(let k=0;k<6;k++)chair(g,s*(2.02+k*1.06),-2.74-j*1.6,0,0x473747)
 }
}


// Backlit door leaves follow the stepped edge visible at the Ob Dome.
function airlock(scene,r){
 const a=group(scene,...centre(r,3).setY(pathAt(r.d).y).toArray(),-r.s*pi/2)
 const seam=[[0,0],[0,.46],[.16,.59],[.16,.87],[-.13,1.12],[-.13,1.84],[.16,2.09],[.16,2.41],[0,2.55],[0,3.08]]
 return [-1,1].map(s=>{
 const leaf=group(a);leaf.userData.side=s
 const poly=new T.Shape()
 poly.moveTo(s*1.74,0)
 for(let [x,y] of seam)poly.lineTo(x+s*.014,y)
 poly.lineTo(s*1.74,3.08);poly.closePath()
 const body=mesh(leaf,new T.ExtrudeGeometry(poly,{depth:.122,bevelEnabled:false}),r.sector==='Green'?0x3d4850:0x656369)
 body.position.z=-.061
 for(let j=1;j<seam.length;j++){
 let [x,y]=seam[j-1],[u,v]=seam[j]
 beam(leaf,ink,[x+s*.043,y,0],[u+s*.043,v,0],.067,.067)
 }
 for(let side of [-1,1]){
 box(leaf,ink,s*.89,1.54,side*.07,1.24,2.36,.021)
 box(leaf,r.i===1||r.i===2||r.i===3?lamp:0x48515a,s*.89,1.54,side*.091,1.1,2.2,.012)
 for(let k of [-1,1])box(leaf,slate,s*.83,1.52+k*.916,side*.112,1.53,.111,.034,0,0,k*s*.58)
 box(leaf,hazard,.87*s,.151,side*.09,1.53,.13,.022)
 }
 batch(leaf)
 return leaf
 })
}
