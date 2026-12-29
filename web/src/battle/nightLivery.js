// Draw in local metre coordinates (longitudinal Z, distance from
// centreline |X|). Bow is right. sRGB swatches convert to linear on sample.
import {T,canvas} from '../render/model.js'

function drawing(length,beam,scale,paint){
 const map=canvas(length*scale,beam*scale,c=>{
  c.setTransform(scale,0,0,scale,length*scale/2,0)
  function rect(col,z,x,w,h){c.fillStyle=col;c.fillRect(z,x,w,h)}
  function path(d,col,edge,width=.5){
   const p=new Path2D(d)
   if(col){c.fillStyle=col;c.fill(p)}
   if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
  }
  function oval(z,x,w,h,col,edge,width=.5){
   c.beginPath();c.ellipse(z,x,w,h,0,0,Math.PI*2)
   c.fillStyle=col;c.fill()
   if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
  }
  paint(c,rect,path,oval)
 })
 map.flipY=false
 map.wrapS=map.wrapT=T.ClampToEdgeWrapping
 return map
}

// A folded fan around a spiral eye. Inlaid in the skin so the mark follows
// the step between the recessed wing panels, even after the ship breaks up.
function crest(c,path,oval){
 c.save()
 c.translate(60,122);c.rotate(Math.PI/2)
 const gilt=c.createLinearGradient(-14,-15,15,12)
 for(const [t,v] of [[0,'#967137'],[.32,'#d9b754'],[.65,'#c49b42'],[1,'#947039']])gilt.addColorStop(t,v)
 path('M-19 1 Q-14 -18 2 -16 Q15 -15 20 -3 Q12 -8 5 -7 Q-6 -7 -8 2 Q-9 12 1 13 Q10 14 15 5 Q12 17 0 17 Q-12 17 -16 7 Z',gilt,'#65402c')
 path('M-18 -3 C-13 -17 5 -22 14 -12 C5 -17 -9 -14 -18 -3 Z','#edc76d')
 path('M18 1 C16 12 -1 17 -6 7 C-10 -4 8 -10 12 0 C15 7 3 11 1 5 Q0 2 4 2 Q2 6 6 5 Q11 1 5 -1 Q-3 -2 -2 5 C0 12 13 9 14 0 L13 -4 L19 -2 Z',gilt,'#775030',.34)
 oval(5.2,3.3,1.25,1.25,'#e3bd65')
 for(let i=0;i<4;i++){
  const x=-17+i*2.45,y=3+i*2.3
  path('M'+x+' '+y+'l.5 8 1.6 1.9 -.2 -7.4Z',gilt)
 }
 c.restore()
}

function primus(c,rect,path,oval){
 // The wing is two thin skins separated by a raised rail at X=154.
 // The flash of pearl on each leading edge stops clear of the insignia.
 rect('#843b53',-384,0,768,256)
 path('M-103 96 Q-43 131 -71 153 L-98 161 Z','#672338')
 path('M-80 98 Q-31 134 -59 149 M-72 99 Q-28 133 -53 150',null,'#ad5968',.74)
 path('M-95 154 L-58 203 H-9 Q-31 181 -22 154 Z','#762b46')
 path('M79 91 Q90 110 83 133 Q80 148 73 157 Q26 177 9 213 L170 213 V91 Z',
      '#b6aeb0','#532433',1.14)
 path('M76 92 Q87 110 80 132 Q76 148 70 157 Q25 176 6 213',null,'#deb8a4',.62)
 path('M94 96 Q101 125 84 151 M67 167 Q47 170 25 208',null,'#6b5a63',.81)
 path('M-99 154 Q-63 185 -55 215 L-100 216Z','#b1a6a8')
 crest(c,path,oval)
 // The engraved fan radiates across the curved canopy around the raised
 // fitting in the print. Draw one half and mirror across the keel in GLSL.
 path('M80 0 Q83 30 110 33 Q134 32 140 0Z','#571e33','#3b1828',.92)
 path('M82 0 Q85 28 110 31 Q132 30 138 0Z','#8b3e52','#c69e6e',.75)
 for(let k=0;k<10;k++){
  const a=.105+k*.299,z=110-26*Math.cos(a),x=28*Math.sin(a)
  const p=110-13*Math.cos(a),q=15*Math.sin(a)
  path('M113 0 Q'+(p-2.4)+' '+q+' '+z+' '+x+' Q'+(p+2.4)+' '+(q-.4)+' 113 0Z',
       k%2?'#ad7b39':'#cb9e52','#5c3725',.36)
 }
 oval(113,0,5,5,'#d6a957','#4b2931')
 oval(113,0,2.5,2.5,'#783e38')
 for(const z of [88,133])oval(z,8,1.72,1.72,'#d7ad63','#432532')
}
// The rear delta, forward armour and flying bridge overlap in plan.
// The last strip of the atlas holds the bridge, unrolled along its sweep.
function gquan(c,rect,path,oval){
 const red='#a83320',black='#241e1f',ivory='#e3cba5',silver='#999aa1'
 c.lineJoin='round'
 function marks(...paths){
  for(const d of paths)path('M'+d+'Z',black,ivory,3.2)
 }
 rect(red,-768,0,1536,412)
 // Port and starboard stern wedges.
 marks('-718 67 L-660 140 -632 122 -614 92 -601 98 -617 141 -651 166 -593 213 -580 175 -590 165 -564 109 -570 66',
       '-548 83 L-528 113 -546 153 -516 170 -493 111 -509 85',
       '-595 233 L-560 206 -577 190 -559 153 -533 174 -500 185 -491 205 -559 203',
       '-541 244 L-496 220 -475 188 -432 215 -441 235 -464 224 -467 263 -494 294',
       '-474 166 L-464 95 -414 108 -421 152 -438 124 -450 134',
       '-466 273 L-420 245 -403 186 -347 160 -362 194 -383 204 -388 260 -413 293',
       '-415 356 L-411 307 -390 290 -340 284 -322 311 -354 359',
       '-380 270 L-358 225 -317 211 -300 236 -316 267 -338 253 -350 267',
       '-304 187 L-252 217 -246 259 -284 269 -305 215')
 // Midships and the narrow forward prongs. Each tip has its own taper.
 marks('-315 105 L-266 123 -247 170 -212 193 -237 146 -194 113 -219 104',
       '-201 203 L-149 185 -125 157 -156 146 -168 168 -189 154 -216 185',
       '-152 118 L-88 100 -105 136 -88 178 -116 165 -125 135',
       '-155 234 L-70 230 -49 203 -69 151 -40 145 -22 204 -41 239',
       '-67 96 L-13 73 -37 116 -11 157 -24 176 -51 130',
       '-14 228 L15 189 -5 128 22 102 46 119 21 136 44 192 16 222',
       '8 236 L67 206 80 250',
       '70 181 L43 146 84 118',
       '139 67 L192 85 207 106 178 132 152 124 164 108 143 92',
       '144 157 L174 148 223 184 248 175 232 151 266 164 274 207 240 221 219 209 200 186 177 179',
       '149 193 L188 201 220 240 135 240',
       '237 68 L216 116 264 151 312 128 319 96 272 122 248 108 272 65',
       '277 205 L309 162 355 146 383 160 333 195',
       '318 66 L350 126 385 139 419 127 409 107 377 115 363 107 339 63',
       '403 169 L437 143 428 101 399 68 436 65 466 93 469 119 450 154',
       '477 148 L498 108 463 65 512 68 531 92 509 139',
       '526 67 L555 99 548 135 592 111 572 68',
       '591 65 L619 104 671 82 643 60')
 // Titanium rim and the sharp graphite margin around the open keel.
 path('M-730 77 L-690 116 -305 131 -100 123 -63 92 132 57 156 84 327 82 359 63 710 63 V0 H-730Z','#55545d','#d1c2ad',2.4)
 path('M-712 80 L-400 93 -278 116 -70 116 -41 86 135 55 161 77 328 76 360 57 666 57 V0 H-720Z','#2c2e37')
 path('M-700 97 L-288 102 -273 127 -69 123 -60 119 M156 90 L329 90 372 70 H673',null,silver,7)
 path('M-674 119 L-305 117 -102 129 M156 96 L326 96 372 77 H663',null,'#4c413d',1.2)
 // Separating bare outer edge. It follows the actual silhouette, including
 // the break in slope between the rear delta and the central plate.
 path('M-710 69 L-629 90 -308 363 -195 334 -210 302 -267 172 -68 233 157 233 706 66',null,'#58525a',27)
 path('M-710 69 L-629 90 -308 363 -195 334 -210 302 -267 172 -68 233 157 233 706 66',null,'#a19fa0',23)
 path('M-710 69 L-629 90 -308 363 -195 334 -210 302 -267 172 -68 233 157 233 706 66',null,'#75747b',14)

 // Raised trim runs from Z 70.5 to 160.2. The three stamped bosses aren't
 // equidistant. The open arrow is fitted to the relief on this specific hull.
 rect('#1a2121',70.5,47,89.7,189)
 rect('#546651',72,47,86,189)
 rect('#103b31',76,47,79,189)
 rect('#235945',79.6,47,71.2,189)
 for(const z of [72.5,77,153,157.5])rect('#c2ac85',z,52,1,180)
 for(const [z,x] of [[102.3,88.4],[95.9,127],[130.9,117]]){
  oval(z,x,14.1,14.1,'#321f1b',ivory,1.35)
  oval(z,x,12.3,12.3,'#bf3c20','#511816',1)
 }
 const arrow='M84.4 186 L104.4 166.7 101.1 186.9 111.7 197.5 133.4 176.3 111.7 139.1 147.6 176.6 112.2 212.9Z'
 path(arrow,'#b8361c',ivory,2.2)
 path(arrow,null,'#6a2015',.77)
 // Dorsal/ventral flying bridges. Their coordinates now run tipward.
 c.save();c.translate(-200,432)
 rect('#9f301e',-2,-9,416,320)
 marks('22 13 L33 60 14 97 -2 62 -1 41 9 48 12 15',
       '10 118 L56 95 82 119 63 129 46 121 26 154',
       '43 50 L74 33 122 69 101 85 77 56 48 72',
       '83 100 L112 90 125 114 183 99 169 131 133 143 105 121',
       '101 54 L129 29 155 54 146 64 129 53 116 74',
       '159 70 L200 45 230 88 211 125 203 101 206 82 202 73 170 92',
       '185 168 L199 132 235 101 226 142',
       '218 51 L268 17 283 58 252 96 239 85 260 52',
       '232 172 L282 75 317 113 309 137 287 108 266 166',
       '282 33 L347 92 323 102 296 71',
       '326 157 L341 131 327 112 352 93 394 142 374 178 341 207 357 147 351 137')
 path('M4 211 L53 155 119 151 58 181 22 233Z',black,ivory,3)
 rect('#7b231d',367,5,41,316)
 for(const x of [373,380,387])rect('#541e1e',x,31,2.1,235)
 c.restore()
}

export function liveries(){
 return {primus:drawing(768,256,4,primus),gquan:drawing(1536,768,2,gquan)}
}
