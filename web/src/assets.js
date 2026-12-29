import {loadBinary} from './resources.js'

// Both entry points supply the same inventory. Never fetch a missing file,
// including when the standalone document is opened directly from disk.
const available=new Set(JSON.parse(document.getElementById('assets')?.textContent||'[]'))
export const hasAsset=name=>available.has(name)

export async function readPacked(file){
 const name='models/'+file
 if(!hasAsset(name))return null
 const response=await loadBinary(name)
 if(!response.ok)throw Error('Cannot load '+name)
 return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
