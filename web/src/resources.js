// The offline packager substitutes a byte-stream loader for this module.
const root=new URL('../assets/',import.meta.url)

export function loadModel(loader,name){
 return loader.loadAsync(new URL('models/'+name,root).href)
}
export function loadBinary(name){
 return fetch(new URL(name,root))
}
