// Each entry has one home. Flight starts live outside the catalogue because
// they move the fighter and reset the encounter.
const groups=[
 ['Jumpgate & ships','M12 2v5m0 10v5M2 12h5m10 0h5M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  'agamemnon gate arrival trafficView fleetView planet'],
 ['Station views','M2 10h20v4H2zM6 4v16m3-16v16m9-13v10M13 7h4',
  'layout fore aft oblique reverse profileView range9200'],
 ['Docking','M8 2h8l6 6v8l-6 6H8l-6-6V8zM7 10h10v4H7zM12 2v5m0 10v5',
  'approach clearance port angle collar leaves sill'],
 ['Command & ports','M3 18V9l5-5h8l5 5v9H3Zm5 0v-7l4-3 4 3v7M3 12h5m8 0h5M7 21h10',
  'well watch dome spoke mooring service'],
 ['Activities','M4 4h16v16H4zM10 8l6 4-6 4z',
  'photograph alertView replayTitle watchFight joinFight nightView'],
 ['Hull','M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  'neck spine range2500 range850 detail shade'],
 ['Cobra bay','M2 5l9 5h2l9-5-3 7 3 7-9-5h-2l-9 5 3-7zM2 3v4m20-4v4M2 17v4m20-4v4',
  'strut scale fighter ramp eva patrol'],
 ['Station systems','M3 7h18M3 17h18M7 4v6m10 4v6M5 12h14',
  'guns aerial spindle cooling wing array fins']
]
const actions={
 alertView:['Station alert'],
 photograph:['Photo mode','P'],replayTitle:['Replay opening'],watchFight:['Watch battle'],
 joinFight:['Join battle'],nightView:['Historical battles'], profileView:['Port profile','','profile'],trafficView:['Civilian traffic','', 'traffic'],
 fleetView:['Alliance ships','', 'fleet'],patrol:['Follow patrol','', 'patrol']
}
const hints={
 alertView:'Coordinate port traffic, the defence grid and Cobra patrols in free flight.',
 trafficView:'B   Cycle ferries and automatic tracking     /     H   Hide port status',
 guns:'← →   Choose a mount     /     Space   Deploy or retract     /     Drag   Orbit',
 gate:'B   Blue arrival     /     Shift + B   Amber departure',
 arrival:'Watch the gate approach from a fixed camera.',
 approach:'Look down the docking lane from the final approach.',
 fleetView:'B   Switch between the White Star and Sharlin',
 patrol:'B   Switch patrol groups',
 scale:'Space   Launch from Cobra bay     /     B   Change bay camera',
 strut:'1–4   Select a strut     /     Space   Launch     /     B   Bay views',
 nightView:'The Fall of Night   /   Centauri attack on Babylon 5   /   2259',
 watchFight:'Watch the exercise. Press J to take control of your fighter.',
 joinFight:'Fly the combat exercise in your Starfury.',
 layout:'L   Station layout     /     B   Exploded view',
 photograph:'P   Move the camera and adjust the lens',
 replayTitle:'Replay the opening sequence, then return to flight.'
}
const synonyms={alertView:'normal heightened readiness red alert scramble blast doors defence grid station systems',trafficView:'docking queue ferries cargo',
 nightView:'The Fall of Night 2259 S02E22 Primus Centauri GQuan GTok G’Tok Narn',fleetView:'sharlin white star minbari',agamemnon:'eas destroyer omega',
 fighter:'starfury fighter launch',well:'command and control',watch:'command and control',dome:'command and control',
 layout:'exploded view structure fixed spine rotating habitat sectors',
 guns:'defense weapons turret pulse cannon plasma interceptor particle battery', profileView:'broadside',joinFight:'exercise combat',watchFight:'exercise combat',wing:'cooling'}

export function viewMenu(cameras,select){
 const $=id=>document.getElementById(id)
 const list=$('viewList'),search=$('findView'),help=$('viewHint')
 const entries=new Map(cameras.map(([id,name,...coords])=>[id,{name,coords}]))
 const buttons=[]
 const normalize=s=>s.toLowerCase().replaceAll('&','and').replace(/[^a-z0-9]+/g,'')
 function item(id,parent){
  if(id==='nightView'&&!$('nightBar'))return
  const b=document.createElement('button')
  const entry=entries.get(id)
  let key
  if(entry){
   b.dataset.view=id
   b.textContent=entry.name
   b.onclick=()=>select(id,entry.coords)
   if(id==='flight')key='V'
  }else{
   b.id=id
   const action=actions[id]
   b.textContent=action[0];key=action[1]
  }
  if(key){
   const k=document.createElement('kbd')
   k.textContent=key;b.append(k)
  }
  parent.append(b)
  if(id!=='flight')buttons.push(b)
  return b
 }
 const resume=item('flight',$('resume'))
 for(const [title,path,ids] of groups){
  const group=document.createElement('div'),heading=document.createElement('h2')
  heading.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'
  heading.append(title);group.append(heading)
  group.setAttribute('role','group');group.setAttribute('aria-label',title)
  for(const id of ids.split(' '))item(id,group)
  list.append(group)
 }
 const arrival=list.querySelector('[data-view=agamemnon]')
 const current=()=>resume.classList.contains('firstMatch')?[resume]:buttons.filter(b=>!b.hidden&&!b.disabled)
 const defaultHint='Select a camera to hold your position. Use the wheel to zoom.'
 function hint(b){
  const id=b?.dataset.view||b?.id
  help.textContent=b?.title||hints[id]||defaultHint
 }
 list.addEventListener('pointerover',e=>hint(e.target.closest('button')))
 list.addEventListener('pointerleave',()=>hint(list.querySelector(':focus')))
 list.addEventListener('focusin',e=>hint(e.target))
 function filter(){
  const terms=search.value.trim().split(/\s+/).map(normalize).filter(Boolean)
  const query=terms.join(''),active=query.length>0
  if(active&&!list.classList.contains('filtered'))$('menu').style.setProperty('--menuTop',$('menu').getBoundingClientRect().top+'px')
  const exact=active&&buttons.find(b=>normalize(b.firstChild.textContent)===query)
  const flight=query==='flight'||query==='resume'||query==='resumeflight'
  resume.classList.toggle('firstMatch',flight)
  for(const b of buttons){
   const id=b.dataset.view||b.id
   const words=[b.firstChild.textContent,b.parentNode.getAttribute('aria-label'),synonyms[id]||''].map(normalize)
   b.hidden=exact?b!==exact:!terms.every(term=>words.some(w=>w.includes(term)))
  }
  for(const g of list.children)g.hidden=!g.querySelector('button:not([hidden])')
  list.classList.toggle('filtered',active)
  $('starts').hidden=active
  $('noViews').hidden=flight||buttons.some(b=>!b.hidden)
  const first=active?current()[0]:null
  for(const b of buttons)b.classList.toggle('firstMatch',b===first)
  help.textContent=first?'Enter   Open '+first.firstChild.textContent:defaultHint
 }
 search.oninput=filter
 function refresh(id,arrivalHint,patrol){
  arrival.title=arrivalHint
  $('patrol').disabled=!patrol
  for(const [key,why] of [['patrol','Launch from Cobra bay to follow a patrol.'],
   ['trafficView','Enable civilian traffic in Settings.'],['fleetView','Enable Alliance ships in Settings.']]){
   $(key).title=$(key).disabled?why:''
  }
  resume.setAttribute('aria-current',String(id==='flight'))
  for(const b of buttons)b.setAttribute('aria-current',String(id===(b.dataset.view||actions[b.id]?.[2]||(b.id==='watchFight'?'battle':null))))
  search.value='';filter()
 }
 function keydown(e){
  const k=e.key
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(k==='Escape'&&search.value){
   e.preventDefault();search.value='';filter();search.focus()
  }else if(k==='/'){
   e.preventDefault();search.focus()
  }else if(k==='ArrowDown'||k==='ArrowUp'){
   e.preventDefault()
   const items=current(),index=items.indexOf(e.target)
   const next=index<0?(k==='ArrowDown'?0:items.length-1):(index+(k==='ArrowDown'?1:-1)+items.length)%items.length
   items[next]?.focus()
  }else if(e.target===search&&k==='Enter'){
   e.preventDefault();if(search.value.trim())current()[0]?.click()
  }else if(k.toLowerCase()==='v'&&!e.repeat&&(e.target!==search||!search.value)){
   e.preventDefault();resume.click()
  }else if(e.target!==search&&k.length===1&&k!==' '){
   e.preventDefault();search.focus();search.value+=k;filter()
  }
 }
 return {arrival,refresh,keydown}
}
