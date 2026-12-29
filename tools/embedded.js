// Only used in the single-file edition. Each source node contains one
// independently decodable piece of the original gzip stream.
function decode(text){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text)
 const raw=atob(text),bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 return bytes
}

function embedded(name){
 const chunks=document.querySelectorAll('script[data-asset="'+name+'"]')
 if(!chunks.length)throw Error('Missing embedded asset '+name)
 let index=0,start=performance.now()
 return new ReadableStream({
  async pull(controller){
   // Let the pilot continue flying during background destroyer loading,
   // including on browsers with only the older base64 decoder.
   if(performance.now()-start>4){
    await new Promise(resolve=>setTimeout(resolve,0))
    start=performance.now()
   }
   controller.enqueue(decode(chunks[index++].textContent))
   if(index===chunks.length)controller.close()
  }
 })
}

export async function loadModel(loader,name){
 const unpacked=embedded('models/'+name).pipeThrough(new DecompressionStream('gzip'))
 const data=await new Response(unpacked).arrayBuffer()
 return loader.parseAsync(data,'')
}


export function loadBinary(name){
 return Promise.resolve(new Response(embedded(name)))
}
