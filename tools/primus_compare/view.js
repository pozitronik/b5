import {packedHull,importedHull,Comparison} from 'primus/scene'

const $=id=>document.getElementById(id),stage=$('stage'),canvas=$('view')
const picks=[],records=[],selected=[-1,-1],generation=[0,0]
const ui=['a','b'].map((letter,side)=>{
 const elem=$('label').content.firstElementChild.cloneNode(true)
 elem.classList.add(letter)
 elem.querySelector('b').textContent=letter.toUpperCase()
 const select=elem.querySelector('select')
 select.setAttribute('aria-label','Model '+letter.toUpperCase())
 select.onchange=()=>{
  if(select.value==='load'){select.value=selected[side];pick(side)}
  else selectModel(side,+select.value)
 }
 picks.push(select)
 const align=elem.querySelector('button')
 align.setAttribute('aria-label','Align model '+letter.toUpperCase())
 align.onclick=()=>showAlignment(side)
 stage.append(elem)
 return {name:elem.querySelector('label span'),dims:elem.querySelector('.dims'),align}
})
let rig,stacked=false,frameRequest=0,notice,opening=1,adjusting=1
const pending=new Map()
let worker,nextId=0
function readFile(file,entry){
 if(!worker){
  const url=URL.createObjectURL(new Blob([$('reader').textContent],{type:'text/javascript'}))
  worker=new Worker(url)
  URL.revokeObjectURL(url)
  worker.onmessage=({data})=>{
   const task=pending.get(data.id)
   pending.delete(data.id)
   if(data.error)task.reject(Error(data.error))
   else task.resolve(data)
  }
  worker.onerror=()=>{
   for(const task of pending.values())task.reject(Error('Could not read that model.'))
   pending.clear();worker.terminate();worker=null
  }
 }
 return new Promise((resolve,reject)=>{
  const id=++nextId
  pending.set(id,{resolve,reject});worker.postMessage({id,file,entry})
 })
}
function message(s,delay=0){
 clearTimeout(notice)
 const node=$('loading')
 node.hidden=!s;node.textContent=s
 node.classList.toggle('toast',!!rig?.models[0])
 if(delay)notice=setTimeout(()=>message(''),delay)
}
function addRecord(record){
 const i=records.push(record)-1
 for(const [side,picker] of picks.entries()){
  if(!i)picker.add(new Option('Open local file…','load'))
  picker.add(new Option(record.name,i),picker.options.length-1)
  picker.value=selected[side]
 }
 return i
}
function pick(side){opening=side;$('files').click()}
async function readFiles(files,side){
 if(!files.length)return
 message('Reading local files…')
 try{
  const items=[]
  for(const file of files){
   const {entries}=await readFile(file)
   for(const entry of entries)items.push({name:entry.name,file,entry})
  }
  const first=records.length
  for(const item of items)addRecord(item)
  if(side!==null)await selectModel(side,first)
  else message('')
 }catch(e){message(e.message,5500)}
}
async function selectModel(side,i){
 const token=++generation[side],record=records[i]
 if(record.file)message('Loading '+record.name+'…')
 try{
  const active=selected.indexOf(i)
  let model=active>=0?rig.models[active]:record.model
  if(!model){
   if(record.file){
    model=await importedHull(await readFile(record.file,record.entry))
    if(record.alignment)model.align(record.alignment)
   }else model=record.model=await packedHull(record)
  }
  if(token!==generation[side]){
   if(!record.model&&!rig.models.includes(model))model.mesh.geometry.dispose()
   return
  }
  const old=rig.models[side],prev=records[selected[side]]
  rig.models[side]=model;selected[side]=i
  if(old&&!prev?.model&&!rig.models.includes(old))old.mesh.geometry.dispose()
  rig.finish=rig.models.every(m=>!m||m.paint)?'paint':'clay'
  rig.fit();refresh();message('')
 }catch(e){
  picks[side].value=selected[side]
  if(!rig.models[0])throw e
  message(e.message,6500)
 }
}
function showAlignment(side){
 adjusting=side
 $('filename').textContent=records[selected[side]].name
 $('axis').selectedIndex=rig.models[side].options.axis
 $('alignment').showModal()
}
function align(change){
 const hull=rig.models[adjusting]
 hull.align({...hull.options,...change})
 records[selected[adjusting]].alignment=hull.options
 $('axis').selectedIndex=hull.options.axis
 rig.fit();refresh()
}
$('axis').onchange=()=>align({axis:$('axis').selectedIndex,roll:0})
$('reverse').onclick=()=>align({reverse:!rig.models[adjusting].options.reverse})
$('roll').onclick=()=>align({roll:(rig.models[adjusting].options.roll+1)%4})
$('automatic').onclick=()=>align(rig.models[adjusting].auto)
$('files').onchange=e=>{readFiles([...e.target.files],opening);e.target.value=''}
$('load').onclick=()=>pick(1)
$('pick').onclick=()=>pick(1)
const sideAt=(x,y)=>rig.mode==='pair'&&stacked?+(y>=stage.clientHeight/2):+(x>=stage.clientWidth/2)
function dropSide(e){
 const r=stage.getBoundingClientRect()
 return sideAt(e.clientX-r.left,e.clientY-r.top)
}
addEventListener('dragover',e=>{
 e.preventDefault()
 if(!rig)return
 $('drop').hidden=false
 $('drop').textContent='Drop to open in '+(dropSide(e)?'B':'A')
})
addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true})
addEventListener('drop',e=>{
 e.preventDefault();$('drop').hidden=true
 if(rig)readFiles([...e.dataTransfer.files],dropSide(e))
})

function pressed(element,on){element.setAttribute('aria-pressed',String(on))}
function refresh(){
 const ready=rig.models.every(Boolean)
 for(const [side,model] of rig.models.entries()){
  const {name,dims,align}=ui[side]
  name.textContent=records[selected[side]]?.name||'Choose a model'
  picks[side].value=selected[side]
  align.hidden=!model||!!model.paint
  if(model){
   const [x,y,z]=model.size.map(v=>+v.toFixed(1))
   dims.textContent=z+' × '+x+' × '+y+' m  ·  '+model.faces.toLocaleString('en-US')+' tris'
   dims.title='Length × beam × height and triangle count'
  }else dims.textContent=''
 }
 $('empty').hidden=ready
 $('switch').disabled=!ready
 $('save').disabled=!ready
 stage.dataset.mode=rig.mode
 for(const el of $('modes').children){
  pressed(el,el.dataset.mode===rig.mode)
  el.disabled=el.dataset.mode!=='pair'&&!ready
 }
 for(const el of $('finish').children){
  pressed(el,el.dataset.finish===rig.finish&&rig.mode!=='diff')
  el.disabled=rig.mode==='diff'||(el.dataset.finish==='paint'&&!rig.models.some(m=>m?.paint))
 }
 for(const [j,el] of Array.from($('presets').children).entries())pressed(el,rig.index===j)
 $('divider').hidden=rig.mode!=='pair'
 $('legend').hidden=rig.mode!=='diff'
 $('slider').hidden=rig.mode!=='wipe'
 $('lens').querySelector('span').textContent=rig.perspective?'Perspective':'Orthographic'
 pressed($('lens'),rig.perspective)
 schedule()
}

function stars(c,w,h){
 let seed=9531
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 c.fillStyle='#c4dafe'
 for(let i=0;i<w*h/1750;i++){
  const size=.45+1.15*random()**4
  c.globalAlpha=.12+random()**3*.46
  c.fillRect(w*random(),h*random(),size,size)
 }
 c.globalAlpha=1
}
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight
 stacked=w<700||h>1.04*w
 stage.classList.toggle('stacked',stacked)
 const sky=$('sky')
 sky.width=w;sky.height=h;stars(sky.getContext('2d'),w,h)
 schedule()
}
function redraw(){
 frameRequest=0
 rig.render(stage.clientWidth,stage.clientHeight,Math.min(2,devicePixelRatio),stacked)
 $('percent').textContent=Math.round(rig.zoom*100)+'%'
 const u=rig.units
 const length=[.1,.2,.5,1,2,5,10,20,50,100,200,500,1000].filter(m=>m<=u*125).pop()||.1
 const scale=stage.querySelector('.scale')
 scale.querySelector('i').style.width=length/u+'px'
 scale.querySelector('span').textContent=length+' m'+(rig.perspective?' at centre':'')
}
function schedule(){if(rig&&!frameRequest)frameRequest=requestAnimationFrame(redraw)}
function preset(i){rig.preset(i);refresh()}
for(const [i,b] of Array.from($('presets').children).entries())b.onclick=()=>preset(i)
for(const b of $('modes').children)b.onclick=()=>{
 rig.mode=b.dataset.mode;refresh()
}
for(const b of $('finish').children)b.onclick=()=>{rig.finish=b.dataset.finish;refresh()}
$('wipeRange').oninput=e=>{
 rig.split=+e.target.value/100;stage.style.setProperty('--div',e.target.value+'%');schedule()
}
$('switch').onclick=()=>{
 generation[0]++;generation[1]++
 rig.models.reverse();selected.reverse();refresh();message('')
}
$('lens').onclick=()=>{rig.perspective=!rig.perspective;rig.fit();refresh()}
$('frame').onclick=()=>{rig.fit();schedule()}
$('smaller').onclick=()=>{rig.changeZoom(1/1.25);schedule()}
$('bigger').onclick=()=>{rig.changeZoom(1.25);schedule()}
$('info').onclick=()=>$('instructions').showModal()
$('full').onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{message('Fullscreen is unavailable in this window.',3500)}
}
$('save').onclick=()=>{
 try{
  const w=3840,h=2160,c=document.createElement('canvas')
  c.width=w;c.height=h
  const ctx=c.getContext('2d')
  const pane=rig.mode==='pair'?w/2:w
  for(let x=0;x<w;x+=pane){
   const gradient=ctx.createRadialGradient(x+pane/2,h/2,0,x+pane/2,h/2,Math.hypot(pane,h)/2)
   gradient.addColorStop(0,'#161e30');gradient.addColorStop(.58,'#0b1120');gradient.addColorStop(1,'#060a13')
   ctx.fillStyle=gradient;ctx.fillRect(x,0,pane,h)
  }
  stars(ctx,w,h)
  rig.render(w,h,1,false)
  ctx.drawImage(canvas,0,0)
  if(rig.mode!=='diff'){
   ctx.fillStyle='#ffffff60'
   ctx.fillRect((rig.mode==='wipe'?rig.split:.5)*w,0,2,h)
  }
  c.toBlob(blob=>{
   if(!blob){message('The browser could not save the comparison.',4500);return}
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob);a.download='Primus-'+rig.mode+'.png';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
 }finally{redraw()}
}

const pointers=new Map()
function here(e){
 const r=canvas.getBoundingClientRect()
 return {x:e.clientX-r.left,y:e.clientY-r.top,pan:e.button===2||e.shiftKey||e.button===1}
}
function zoom(factor,x,y){
 const pair=rig.mode==='pair',side=sideAt(x,y)
 const w=stage.clientWidth/(pair&&!stacked?2:1),h=stage.clientHeight/(pair&&stacked?2:1)
 rig.changeZoom(factor,x-w*(.5+(pair&&!stacked?side:0)),h*(.5+(pair&&stacked?side:0))-y)
 schedule()
}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,here(e))
}
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
canvas.onpointermove=e=>{
 const last=pointers.get(e.pointerId)
 if(!last||!rig)return
 const at=here(e),x=at.x-last.x,y=at.y-last.y
 at.pan=last.pan;pointers.set(e.pointerId,at)
 if(pointers.size===2){
  const q=[...pointers.values()].find(p=>p!==at)
  const prev=Math.hypot(last.x-q.x,last.y-q.y),d=Math.hypot(at.x-q.x,at.y-q.y)
  if(prev>1&&d>1)zoom(d/prev,(at.x+q.x)/2,(at.y+q.y)/2)
  rig.dx-=x*.5*rig.units;rig.dy+=y*.5*rig.units
 }else if(at.pan||e.shiftKey){
  rig.dx-=x*rig.units;rig.dy+=y*rig.units
 }else{
  rig.az-=x*.006;rig.el=Math.max(-Math.PI/2,Math.min(Math.PI/2,rig.el+y*.006))
  if(rig.index!==-1){rig.index=-1;refresh()}
 }
 schedule()
}
canvas.onwheel=e=>{
 e.preventDefault()
 const {x,y}=here(e)
 zoom(Math.exp(-Math.sign(e.deltaY)*Math.min(.45,Math.abs(e.deltaY)*(e.deltaMode ? .04 : .0014))),x,y)
}
canvas.ondblclick=()=>$('frame').click()
addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||document.querySelector('dialog[open]')||!rig)return
 const k=e.key.toLowerCase()
 if(k==='escape'){document.body.classList.remove('quiet');return}
 if(k==='h')document.body.classList.toggle('quiet')
 if(k==='f')$('full').click()
 if(k==='s')$('switch').click()
 if(k==='p')$('lens').click()
 if(k==='?')$('info').click()
 if(k==='home'){$('frame').click();e.preventDefault()}
 if(/^[1-6]$/.test(k))preset(+k-1)
})
async function start(){
 rig=new Comparison(canvas)
 new ResizeObserver(resize).observe(stage)
 const ships=JSON.parse($('ships').textContent)
 const extra=JSON.parse($('extra').textContent)
 for(const ship of ships)addRecord(ship)
 resize()
 await selectModel(0,0)
 if(extra){
  const data=await (await fetch(extra.url)).blob()
  await readFiles([new File([data],extra.name)],extra.menuOnly?null:1)
 }
 if(!rig.models[1]&&records[1]?.data)await selectModel(1,1)
}
start().catch(e=>{console.error(e);message('Could not open the comparison. '+e.message)})
