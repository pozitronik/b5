// Runs before opening.js and before creation of the WebGL context in both editions.
;(()=>{
 const key='babylon5.2262.preferences.v1'
 const $=id=>document.getElementById(id)
 const controls=Array.from($('settings').querySelectorAll('input[id],select[id]'))
 const status=$('saveStatus'),transfer=$('transferStatus')
 const file=location.protocol==='file:'
 // Only the local launcher supplies a settings object. A standalone file never
 // contacts a server, even when a launcher is running on the same machine.
 const profile=file?undefined:window.b5LauncherSettings
 const values=Object.create(null),pending=Object.create(null)
 let timer,writing,cached=false,failed=false

 const current=el=>String(el.type==='checkbox'?el.checked:el.value)
 function apply(el,value){
  if(el.type==='checkbox')el.checked=value==='true'
  else el.value=value
 }
 function valid(el,value){
  if(typeof value!=='string')return false
  if(el.type==='checkbox')return value==='true'||value==='false'
  if(el.type==='range')return /^\d+$/.test(value)&&+value>=+el.min&&+value<=+el.max
  return Array.from(el.options).some(o=>o.value===value)
 }
 function read(name){
  try{return localStorage.getItem(name)}catch{return null}
 }
 function stored(){
  try{
   const data=JSON.parse(read(key))
   if(data&&typeof data==='object'&&!Array.isArray(data))return data
  }catch{}
  return {}
 }
 function cache(changes){
  try{
   const json=JSON.stringify({...stored(),...changes})
   localStorage.setItem(key,json)
   cached=read(key)===json
   // Earlier launcher builds use individual keys.
   if(!file)for(const [id,value] of Object.entries(changes))localStorage.setItem('b5-'+id,value)
  }catch{cached=false}
 }
 function report(){
  const saving=profile&&!failed&&Object.keys(pending).length
  const shared=profile&&!failed
  const limited=profile===null||failed
  status.dataset.saved=saving?'pending':String(!!shared||cached&&!limited)
  if(saving)status.textContent='Saving on this PC…'
  else if(shared)status.textContent='Saved on this PC across launcher versions'
  else if(!cached)status.textContent='Changes last until reload. Export to keep them.'
  else if(limited)status.textContent='Browser only. Could not save the launcher file.'
  else status.textContent=file?'Saved in this browser for this file path':'Saved in this browser for this address'
 }
 // Keep the last unconfirmed edits across a fast reload. Other tabs and
 // launcher ports use the confirmed profile and send only their own changes.
 function remember(){
  try{
   if(Object.keys(pending).length)sessionStorage.setItem(key,JSON.stringify(pending))
   else sessionStorage.removeItem(key)
  }catch{}
 }
 async function flush(){
  clearTimeout(timer)
  if(!profile)return cached
  while(writing)await writing
  if(!Object.keys(pending).length)return true
  const patch={...pending}
  writing=fetch('./settings',{method:'POST',mode:'same-origin',keepalive:true,
   headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)})
   .then(response=>response.ok,()=>false)
  const ok=await writing
  writing=null
  failed=!ok
  if(ok){
   for(const id in patch)if(pending[id]===patch[id])delete pending[id]
   remember()
  }
  report()
  return ok
 }
 function record(el){
  const value=current(el)
  values[el.id]=value
  cache({[el.id]:value})
  if(profile){
   pending[el.id]=value
   remember()
   clearTimeout(timer)
   timer=setTimeout(flush,el.type==='range'?140:0)
  }
  report()
 }
 async function restart(el){
  el.disabled=true
  if(await flush()){
   location.reload()
  }else{
   el.disabled=false
   el.checked=!el.checked
   values[el.id]=current(el)
   delete pending[el.id]
   remember()
   cache({[el.id]:current(el)})
   transfer.textContent='Antialiasing needs a saved setting to restart.'
   transfer.dataset.saved='false'
  }
 }

 const local=stored(),migrated={}
 let retry
 if(profile)try{retry=JSON.parse(sessionStorage.getItem(key))}catch{}
 for(const el of controls){
  const id=el.id,legacy=read('b5-'+id)
  const fallback=file?[local[id],legacy]:[legacy,local[id]]
  const value=[retry?.[id],profile?.[id],...fallback].find(v=>valid(el,v))
  if(value!==undefined){
   apply(el,value)
   migrated[id]=value
   if(profile&&profile[id]!==value)pending[id]=value
  }
  values[id]=current(el)
  el.addEventListener('change',()=>{
   if(current(el)!==values[id])el.dispatchEvent(new Event('input'))
   if(profile)flush()
  })
 }
 // Defaults are not edits. An unused launch must not overwrite an older setup.
 cache(migrated)
 report()
 if(profile){
  remember()
  flush()
  window.addEventListener('pagehide',flush)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
 }

 $('exportSettings').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(values,null,2)],{type:'application/json'}))
  link.download='Babylon5-settings.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 const picker=$('settingsFile')
 $('importSettings').onclick=()=>picker.click()
 picker.onchange=async()=>{
  const source=picker.files[0]
  picker.value=''
  if(!source)return
  let entries
  try{
   if(source.size>16384)throw Error()
   const data=JSON.parse(await source.text())
   entries=controls.filter(el=>Object.hasOwn(data,el.id))
   if(!entries.length||entries.some(el=>!valid(el,data[el.id])))throw Error()
   // A changed antialiasing flag restarts the renderer, so apply it last.
   entries.sort((a,b)=>Number(a.id==='aa')-Number(b.id==='aa'))
   for(const el of entries){
    if(values[el.id]===data[el.id])continue
    apply(el,data[el.id])
    el.dispatchEvent(new Event('input'))
   }
  }catch{
   transfer.dataset.saved='false'
   transfer.textContent='Choose a valid Babylon 5 settings JSON file.'
   return
  }
  await flush()
  transfer.dataset.saved='true'
  transfer.textContent='Imported '+entries.length+' settings.'
 }
 window.b5Preferences={controls,record,restart}
})()
