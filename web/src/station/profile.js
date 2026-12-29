// Longitudinal stations in the modeller's frame. Positive Z is forward.
// Analytic sections share their breakpoints with the flight display.
export const captureZ=916.55
// Distance behind the capture plane to the centre of the freight slots, in metres.
export const transferDepth=185
// Forward battery on the fixed shoulders at the cargo fork, in dock metres.
export const deckSite=Object.freeze([-24,507.65,-349])
// Sheet 2 gives counts, not dimensions in our five-mile frame.
export const vaneCount=6,supportRings=[171,210,249],vaneRadius=23.72
export const disconnectZ=281
// Each finish belongs to the strip ENDING at that station.
export const power=[
 [9,14],[11.37,14,'iron'],[11.69,24.4,'dark'],[11.86,25,'rim'],[12,26.1,'iron'],
 [37,26.1,'rim'],[39,25,'steel'],[40,21,'dark'],[43,16.6,'iron'],
 [106,16.6,'steel'],[108,19,'iron'],[110,39.8,'iron'],[112,42.3,'rim'],
 [120,42.3,'steel'],[122,39.1,'rim'],[136,31.5,'iron'],[140,20,'dark'],
 [143,16,'rim'],[275,16,'iron'],[277,23,'iron'],[279.5,23,'blue'],
 [280,21.6,'iron'],[282,21.6,'dark'],[282.5,23,'iron'],[285,23,'blue'],
 [287,20,'rim'],[328,24,'dark'],[330,35,'iron'],[334,36,'rim'],
 [356,36,'iron'],[361,40,'steel'],[367,45.6,'rim'],[370,45.6,'steel'],
 [371.2,44.8,'iron'],[372,35.8,'dark'],[374.7,35.8,'iron'],[375.1,34,'dark']
]
export const banks=[[413,49],[578,49],[730,54]]
export const decks=[[450,541],[613,687]]
export const galleryPitch=([a,b])=>(b-a)/Math.round((b-a)/6.6)
export const hatchRadius=47.83
export const drumProfile=[
 [376,39],[389,48,'rim'],[397,49,'steel'],[429,49,'blue'],[441,49,'rim'],
 [450,46,'iron'],[541,46,'steel'],[551,49,'rim'],[560,49,'steel'],
 [596,49,'blue'],[606,48,'rim'],[613,46,'iron'],[687,46,'steel'],
 [693,51,'rim'],[697,53,'steel'],[703,54,'blue'],[710,54,'steel'],
 [751,54,'blue'],[758.4,54,'rim']
]
// The STL shoulder meets the last 54-unit drum at its 74-sided ring.
// Use one uniform scale for the rotor, the fixed bearing and their fields.
export const bowScale=54/42.7101,bowOrigin=758.4-632.42926*bowScale
export const bowZ=s=>bowOrigin+bowScale*s
// Centres on the flat, parallel length of each printed diagonal casting.
export const launchStation=691.4,launchZ=bowZ(launchStation),launchRadius=33.92
// Principal sections for the pilot display and the procedural bow.
export const bowOutline=[[636,41.4],[641,34.4],[641.5,29.6],[645,32.5],[656,34.1],
 [666,32.6],[676.37,27.65],[676.88,14.35],[706,14.35],[710.5,20.56],
 [715,24.11],[722,27.35],[730.5,28.63],[738,27.6],[744,25.13],
 [750,20.8],[754,16.15],[755.92,16.15],[756,19.54],[761.64,19.54]]
 .map(([z,r])=>[bowZ(z),r*bowScale])
export const spine=[[349,61],[373,63],[498,62],[640,62],[671,62],[765,62],[797,55],[843,53],[884,55]]
export const cargo=[514,536,558,580,602,624],tanks=[432,724]
export const finZ=[396,437,478]
export function spineHeight(z){
 const i=spine.findIndex(([end])=>end>=z)
 if(i<=0)return spine[i===0?0:spine.length-1][1]
 const [a,y]=spine[i-1],[b,h]=spine[i]
 return y+(h-y)*(z-a)/(b-a)
}
// The last two print stations belong to the fixed bearing. The working
// drum projects beyond it, following the uncut gravity_block lip in depth.
export const rimBack=922.04,rimFront=927.22,rimRadius=23.08,rimBore=19.42
export const outline=[...power,...drumProfile,...bowOutline]
// The forward print is tested separately in its moving and fixed frames.
// Include the convex end shield, which sits proud of the aft bulkhead.
export const envelope=[[9,22.4],[9.37,24.15],[10.55,25.7],...power.slice(3),...drumProfile].map(([z,r])=>[z,r+(
 z<42?1.2:z<108?1.1:z<140?2:z<277?7.8:z<330?4:z<376?1.5:1.65)])
envelope.push([759,55])
// The recessed face and the outer annulus leave a clear trough between
// the spokes. The narrow retaining clips share the annular envelope.
export const portProfile=[[911,20.8],[921.7,21.3],[rimBack,22.4],[924.5,17.6],[926,14.55],[928,9]]
export function rimContact(r,z){
 if(z<rimBack-.75||z>rimFront+1.55||r>rimRadius+1.26)return false
 const t=Math.max(0,Math.min(1,(z-924.4)/(rimFront-924.4)))
 return r>=17.12+(rimBore-17.12)*t-1.1
}
