// Each entry has one home. Flight starts live outside the catalogue because
// they move the fighter and reset the encounter.
const groups=[
 ['Highlights','M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',
  'layout agamemnon guns photograph replayTitle flyHere'],
 ['Jumpgate & ships','M12 2v5m0 10v5M2 12h5m10 0h5M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  'gate trafficView fleetView sharlinView planet'],
 ['Station views','M2 10h20v4H2zM6 4v16m3-16v16m9-13v10M13 7h4',
  'fore aft oblique reverse profileView range9200'],
 ['Command & ports','M3 18V9l5-5h8l5 5v9H3Zm5 0v-7l4-3 4 3v7M3 12h5m8 0h5M7 21h10',
  'watch dome spoke port mooring service'],
 ['Hull','M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  'neck spine range2500 range850 detail shade'],
 ['Cobra bay','M2 5l9 5h2l9-5-3 7 3 7-9-5h-2l-9 5 3-7zM2 3v4m20-4v4M2 17v4m20-4v4',
  'strut scale fighter ramp eva patrol']
]
const actions={
 flyHere:['Fly from this view'],
 photograph:['Photo mode','P'],replayTitle:['Replay opening'],profileView:['Port profile','','profile'],trafficView:['Civilian traffic','', 'traffic'],
 fleetView:['White Star','', 'fleet'],sharlinView:['Minbari cruiser','', 'sharlin'],patrol:['Follow patrol','', 'patrol']
}
const hints={
 flyHere:'Move your Starfury to this camera and match its heading. Keeps the current flight.',
 trafficView:'WASD   Move     /     Drag   Look     /     B   Cycle ferries and auto track     /     H   Hide status',
 guns:'← →   Choose a mount     /     Space   Deploy or retract     /     Drag   Orbit',
 gate:'B   Blue arrival     /     Shift + B   Amber departure',
 port:'View the docking ring, blast doors and final approach along the centreline.',
 fleetView:'Follow the White Star. WASD to move, drag to look. B switches ships when both are present.',
 sharlinView:'Follow the Sharlin. WASD to move, drag to look. B switches ships when both are present.',
 patrol:'B   Switch patrol groups',
 scale:'Space   Launch from Cobra bay     /     B   Change bay camera',
 strut:'1–4   Select a strut     /     Space   Launch     /     B   Bay views',
 layout:'L   Station layout     /     B   Exploded view',
 photograph:'P   Move the camera and adjust the lens',
 replayTitle:'Replay the opening sequence, then return to flight.'
}
const synonyms={readiness:'station alert normal heightened readiness red alert scramble blast doors defence grid station systems squadron launch patrol retract deploy',trafficView:'docking queue ferries cargo',
 simulation:'raid raider incursion watch battle join battle combat escort exercise defend horizon convoy battle fly starfury',
 flyHere:'pilot fighter move here position relocate',
 archive:'The Fall of Night 2259 S02E22 Primus Centauri GQuan GTok G’Tok Narn',fleetView:'alliance ships',sharlinView:'alliance ships sharlin minbary',agamemnon:'eas destroyer omega',
 fighter:'starfury fighter launch',port:'docking ring docking collar docking panels port camera port detail final approach',watch:'command and control',dome:'command and control',
 layout:'exploded view structure fixed spine rotating habitat sectors',
 guns:'defense weapons turret pulse cannon plasma interceptor particle battery', profileView:'broadside'}

export function viewMenu(cameras,select){
 const $=id=>document.getElementById(id)
 const list=$('viewList'),search=$('findView'),help=$('viewHint')
 const entries=new Map(cameras.map(([id,name,...coords])=>[id,{name,coords}]))
 const buttons=[],tabs=[...$('viewTabs').children]
 const panel=b=>$(b.getAttribute('aria-controls'))
 let active=tabs[0]
 const defaults={
  observation:'Cameras hold your fighter in place. Use the wheel to zoom.',
  archive:'Start playback, then use J to join or V to move the camera.',
  simulation:'J   Take control     /     Y   Target nearest     /     Z or mouse   Fire',
  readiness:'Alert orders override manual controls. R resets the flight and all orders.'
 }
 const normalize=s=>s.toLowerCase().replaceAll('&','and').replace(/[^a-z0-9]+/g,'')
 function item(id,parent){
  const b=document.createElement('button')
  const entry=entries.get(id)
  let key
  if(entry){
   b.dataset.view=id
   b.textContent=entry.name
   b.onclick=()=>select(id,entry.coords)
   if(id==='flight')key='V'
   if(id==='layout')key='L'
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
 // Index the other panels without cloning the controls or their state.
 const matches=document.createElement('div')
 matches.setAttribute('aria-label','Sections')
 matches.innerHTML='<h2>Sections</h2>'
 list.append(matches)
 const starts=[...$('starts').querySelectorAll('button')]
 for(const tab of tabs){
  if(!panel(tab)){tab.remove();continue}
  tab.onclick=()=>open(tab)
  if(tab===tabs[0])continue
  const link=document.createElement('button')
  link.textContent=tab.textContent
  link.dataset.panel=panel(tab).id
  link.onclick=()=>{open(tab);tab.focus()}
  matches.append(link);buttons.push(link)
 }
 const arrival=list.querySelector('[data-view=agamemnon]')
 const current=()=>resume.classList.contains('firstMatch')?[resume]:[...buttons,...starts].filter(b=>!b.hidden&&!b.disabled)
 const defaultHint=()=>search.value?'Enter   Open first match     /     Esc   Clear search':defaults[panel(active).id]
 function hint(b){
  const id=b?.dataset.view||b?.id
  help.textContent=b?.title||hints[id]||defaultHint()
 }
 list.addEventListener('pointerover',e=>hint(e.target.closest('button')))
 list.addEventListener('pointerleave',()=>hint(list.querySelector(':focus')))
 list.addEventListener('focusin',e=>hint(e.target))
 function open(tab){
  active=tab;search.value='';filter()
  $('menu').scrollTop=0
 }
 function filter(){
  const terms=search.value.trim().split(/\s+/).map(normalize).filter(Boolean)
  const query=terms.join(''),searching=query.length>0
  for(const tab of tabs){
   if(!panel(tab))continue
   const selected=searching?tab===tabs[0]:tab===active
   tab.setAttribute('aria-selected',String(selected))
   tab.tabIndex=selected?0:-1
   panel(tab).hidden=!selected
  }
  const exact=searching&&buttons.find(b=>normalize(b.firstChild.textContent)===query)
  const flight=query==='flight'||query==='resume'||query==='resumeflight'
  resume.classList.toggle('firstMatch',flight)
  for(const b of buttons){
   const id=b.dataset.view||b.dataset.panel||b.id
   const words=[b.firstChild.textContent,b.parentNode.getAttribute('aria-label'),synonyms[id]||''].map(normalize)
   b.hidden=searching?(exact?b!==exact:!terms.every(term=>words.some(w=>w.includes(term)))):!!b.dataset.panel
  }
  for(const g of list.children)g.hidden=!g.querySelector('button:not([hidden])')
  list.classList.toggle('filtered',searching)
  for(const b of starts){
   const title=normalize('new flight '+b.textContent)
   b.hidden=searching&&(!!exact||flight||!terms.every(term=>title.includes(term)))
  }
  $('starts').hidden=starts.every(b=>b.hidden)
  $('noViews').hidden=flight||buttons.some(b=>!b.hidden)||!$('starts').hidden
  const first=searching?current()[0]:null
  for(const b of [...buttons,...starts])b.classList.toggle('firstMatch',b===first)
  help.textContent=first?'Enter   Open '+first.firstChild.textContent:defaultHint()
 }
 search.oninput=filter
 function refresh(id,arrivalHint,patrol,section='observeView'){
  arrival.title=arrivalHint
  $('patrol').disabled=!patrol
  for(const [key,why] of [['patrol','Launch from Cobra bay to follow a patrol.'],
   ['trafficView','Enable civilian traffic in Settings.'],['fleetView','Enable White Star under Alliance ships in Settings.'],
   ['sharlinView','Enable Sharlin under Alliance ships in Settings.']]){
   $(key).title=$(key).disabled?why:''
  }
  resume.setAttribute('aria-current',String(id==='flight'))
  for(const b of buttons)b.setAttribute('aria-current',String(id===(b.dataset.view||actions[b.id]?.[2])))
  open($(section))
 }
 function keydown(e){
  const k=e.key
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if((e.target===search||tabs.includes(e.target))&&(!search.value||e.target!==search)&&['ArrowLeft','ArrowRight'].includes(k)){
   e.preventDefault()
   const options=tabs.filter(panel)
   open(options[(options.indexOf(active)+(k==='ArrowRight'?1:-1)+options.length)%options.length])
   active.focus()
  }else if(k==='Escape'&&search.value){
   e.preventDefault();search.value='';filter();search.focus()
  }else if(k==='/'){
   e.preventDefault();search.focus()
  }else if(k==='ArrowDown'||k==='ArrowUp'){
   e.preventDefault()
   const items=$('observation').hidden?[...panel(active).querySelectorAll('button:enabled:not([hidden])')]:current()
   const index=items.indexOf(e.target)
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
 return {arrival,refresh,keydown,observe:id=>list.querySelector('[data-view='+id+']').click()}
}
