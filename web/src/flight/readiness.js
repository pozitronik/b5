import {pi,T} from '../render/model.js'
import {omega} from '../station/cobra.js'
import {patrolEnd,orbitPeriod} from './patrol.js'

const names=['Normal','Heightened readiness','Red alert']
const holdAt=46,quarter=pi/2
// The bay has four identical launch bearings. Wait until the next arm
// reaches the safe release angle, without moving the station or player.
export function stationReadiness(rotor,grid){
 const {bay,gates}=rotor
 let level=0,time=-1,orbit=0,previous=0,seal=0,cue=''
 let queued=false,prior=null
 function set(value){
  prior=null
  level=value
  grid.readiness(level)
 }
 // An incursion borrows red alert until it ends or the operator takes over.
 function respond(active){
  if(active&&prior===null){
   const saved=level
   set(2);prior=saved
  }else if(!active&&prior!==null)set(prior)
 }
 function dispatch(){
  if(time<0&&level!==2)queued=!queued
 }
 function finish(){
  if(time>=0){bay.select(previous);bay.reset()}
  time=-1;orbit=0
 }
 function reset(){
  finish();set(0);seal=0;cue='';queued=false
  gates.seal(0)
 }
 function restore(){
  gates.seal(T.MathUtils.smoothstep(seal,0,1))
  if(time>=0)bay.cycle(time,null,null,null,orbit)
 }
 function step(dt,pos,manual,busy){
  if(!dt)return
  const red=level===2
  const atPort=pos.z>=-20&&pos.z<165&&Math.hypot(pos.x,pos.y)<72
  if((red||queued)&&time<0&&manual<0){
   const angle=rotor.rotation.z-pi/8
   const arm=Math.floor(angle/quarter),since=(angle-arm*quarter)/omega
   if(since<dt){
    previous=bay.number-1;queued=false
    bay.select((-arm%4+4)%4);bay.reset()
    time=since
   }
  }else if(time>=0){
   // Insert complete loops into the patrol. Recovery resumes on the
   // same tangent. A renewed alert respects a committed recovery.
   if(time<=holdAt&&(red||orbit>0)&&time+dt>=holdAt){
    orbit+=time+dt-holdAt
    time=holdAt
    if(orbit>=orbitPeriod){
     orbit-=orbitPeriod
     if(!red){time+=orbit;orbit=0}
    }
   }else time+=dt
   if(time>=patrolEnd)finish()
  }
  const recovering=manual>=0||time>holdAt
  const canSeal=red&&!busy&&!atPort&&!recovering
  seal=T.MathUtils.clamp(seal+(canSeal?dt:-dt)/4.4,0,1)
  restore()
  cue=!red?(seal>0?'Reopening port':time>holdAt?'Patrol returning':''):
   atPort?'Clear the docking collar':busy?'Clearing traffic':recovering?'Recovering patrol':
   seal<1?'Sealing port':'Port sealed'
 }
 function status(){
  const launch=time<0?level===2||queued?'Awaiting launch':'':time<7?'Scrambling':time<=holdAt?'On patrol':''
  return [names[level],cue,launch].filter(Boolean).join('   /   ')
 }
 return {set,reset,restore,step,status,dispatch,respond,get queued(){return queued},get name(){return names[level]},get level(){return level},
  get closed(){return level===2||seal>0},get time(){return time},get active(){return level>0||queued||time>=0||seal>0}}
}
