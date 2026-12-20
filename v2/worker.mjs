import {Inflate} from './fflate.mjs';
import {MAX_NOTE,zipEntries,crc32,decode,changes} from './core.mjs';
async function read(record) {
 if(record.file.size>(record.entry?64:12)*1024*1024) throw Error('File exceeds size limit.');
 if(!record.entry) return new Uint8Array(await record.file.arrayBuffer());
 const bytes=new Uint8Array(await record.file.arrayBuffer());
 const entry=zipEntries(bytes)[record.index];
 if(!entry || entry.name!==record.entry.name) throw Error('ZIP entry changed.');
 const input=bytes.subarray(entry.dataOffset,entry.dataOffset+entry.compressed);
 let result;
 if(entry.method===0) result=input;
 else {
   const chunks=[]; let total=0;
   const stream=new Inflate((chunk)=>{total+=chunk.length;if(total>MAX_NOTE)throw Error('Expanded ZIP note exceeds 12 MiB.');chunks.push(chunk);});
   for(let i=0;i<input.length;i+=1024) stream.push(input.subarray(i,i+1024),i+1024>=input.length);
   result=new Uint8Array(total);let at=0;for(const chunk of chunks){result.set(chunk,at);at+=chunk.length;}
 }
 if(result.length!==entry.length||crc32(result)!==entry.crc)throw Error('ZIP integrity check failed.');
 return result;
}
self.onmessage=async({data})=>{try{
 if(data.type==='index'){const entries=zipEntries(new Uint8Array(await data.file.arrayBuffer()));postMessage({entries});return;}
 const a=await read(data.a),b=await read(data.b);
 const left=decode(a),right=decode(b);
 const identical=a.length===b.length&&a.every((v,i)=>v===b[i]);
 postMessage({identical,rows:changes(left,right),left,right});
}catch(e){postMessage({error:e.message});}};
