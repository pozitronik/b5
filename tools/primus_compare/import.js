// Read local files in a worker. A ZIP is indexed once. Only the selected
// mesh is inflated, so the high and low versions never need to coexist.
const decoder=new TextDecoder()
const limit=384*1024*1024
const valid=/\.(obj|stl|glb)$/i
const bytes=async(file,start,size)=>new DataView(await file.slice(start,start+size).arrayBuffer())
const u16=(d,i)=>d.getUint16(i,true),u32=(d,i)=>d.getUint32(i,true)

async function entries(file){
 if(valid.test(file.name))return [{name:file.name}]
 if(!/\.zip$/i.test(file.name))throw Error('Choose a ZIP, STL, OBJ or GLB file.')
 const n=Math.min(65557,file.size),tail=await bytes(file,file.size-n,n)
 let i=n-22
 while(i>=0&&u32(tail,i)!==0x06054b50)i--
 if(i<0)throw Error('Could not read this ZIP. Try the extracted STL or OBJ.')
 const count=u16(tail,i+10),size=u32(tail,i+12),offset=u32(tail,i+16)
 if(size>16777216||offset+size>file.size)throw Error('Extract the model before opening this archive.')
 const dir=await bytes(file,offset,size),list=[]
 let k=0
 for(let j=0;j<count;j++){
  if(u32(dir,k)!==0x02014b50)throw Error('Incomplete ZIP directory.')
  const length=u16(dir,k+28),path=decoder.decode(new Uint8Array(dir.buffer,k+46,length))
  const name=path.split(/[\\/]/).pop()
  if(valid.test(name)&&!name.startsWith('.')&&!path.includes('__MACOSX/')){
   list.push({name,flags:u16(dir,k+8),method:u16(dir,k+10),size:u32(dir,k+24),
    start:u32(dir,k+42),packed:u32(dir,k+20)})
  }
  k+=46+length+u16(dir,k+30)+u16(dir,k+32)
 }
 if(!list.length)throw Error('No STL, OBJ or GLB found in this ZIP.')
 function rank({name}){
  if(/^primus_standard\.stl$/i.test(name))return 0
  if(/primus_original|primus-bc/i.test(name))return 1
  if(/primus/i.test(name)&&!/mass/i.test(name))return 2
  return 3
 }
 return list.sort((a,b)=>rank(a)-rank(b))
}

async function unpack(file,entry){
 if((entry.size??file.size)>limit)throw Error('Open a smaller model or use the low-poly version.')
 if(entry.start===undefined)return file.arrayBuffer()
 if(entry.flags&1)throw Error('Extract the password-protected archive first.')
 const header=await bytes(file,entry.start,30)
 if(u32(header,0)!==0x04034b50)throw Error('Incomplete ZIP entry.')
 const at=entry.start+30+u16(header,26)+u16(header,28)
 const chunk=file.slice(at,at+entry.packed)
 if(!entry.method)return chunk.arrayBuffer()
 if(entry.method!==8)throw Error('Extract this archive before opening its models.')
 const reader=chunk.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
 const dst=new Uint8Array(entry.size)
 let offset=0
 for(;;){
  const {value,done}=await reader.read()
  if(done)break
  if(value.length+offset>dst.length){await reader.cancel();throw Error('Invalid ZIP length.')}
  dst.set(value,offset);offset+=value.length
 }
 if(offset!==dst.length)throw Error('Truncated ZIP entry.')
 return dst.buffer
}

function stl(buf){
 const d=new DataView(buf),n=buf.byteLength>=84?u32(d,80):0
 if(n&&84+50*n<=buf.byteLength){
  const p=new Float32Array(n*9)
  for(let i=0;i<n;i++)for(let j=0;j<9;j++)p[9*i+j]=d.getFloat32(96+50*i+4*j,true)
  return p
 }
 const text=decoder.decode(buf)
 if(!/^\s*solid\b/i.test(text))throw Error('Invalid binary STL file.')
 const re=/\bvertex\s+(\S+)\s+(\S+)\s+(\S+)/gi
 const p=new Float32Array((text.match(/\bvertex\s+/gi)||[]).length*3)
 let m,k=0
 while((m=re.exec(text))){p[k++]=+m[1];p[k++]=+m[2];p[k++]=+m[3]}
 if(k!==p.length)throw Error('Incomplete STL facet.')
 return p
}

function obj(buf){
 const text=decoder.decode(buf)
 const v=new Float32Array((text.match(/^\s*v[ \t]/gm)||[]).length*3)
 let p=new Float32Array(Math.max(1024,v.length)),n=0,k=0
 for(const row of text.matchAll(/^[ \t]*([vf])[ \t]+([^\r\n#]+)/gm)){
  const fields=row[2].trim().split(/\s+/)
  if(row[1]==='v'){
   v[n++]=+fields[0];v[n++]=+fields[1];v[n++]=+fields[2]
   continue
  }
  const ids=fields.map(s=>{
   const i=parseInt(s,10),j=i<0?n+3*i:3*(i-1)
   if(!Number.isInteger(j)||j<0||j>=n)throw Error('Invalid OBJ face index.')
   return j
  })
  for(let j=2;j<ids.length;j++){
   if(k+9>p.length){
    if((k+9)*4>limit)throw Error('This OBJ has too many triangles.')
    const next=new Float32Array(Math.min(p.length*2,limit/4));next.set(p);p=next
   }
   for(const b of [ids[0],ids[j-1],ids[j]]){
    p[k++]=v[b];p[k++]=v[b+1];p[k++]=v[b+2]
   }
  }
 }
 return p.slice(0,k)
}

onmessage=async({data:{id,file,entry}})=>{
 try{
  if(!entry){postMessage({id,entries:await entries(file)});return}
  const buf=await unpack(file,entry)
  if(/\.glb$/i.test(entry.name)){postMessage({id,glb:buf},[buf]);return}
  const positions=/\.stl$/i.test(entry.name)?stl(buf):obj(buf)
  if(!positions.length||positions.length%9||!positions.every(Number.isFinite))
   throw Error('No valid triangular surface found.')
  postMessage({id,positions},[positions.buffer])
 }catch(error){postMessage({id,error:error.message})}
}
