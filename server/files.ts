export type Bucket={put:(key:string,value:Uint8Array,options?:unknown)=>Promise<unknown>;get:(key:string)=>Promise<{body:ReadableStream;httpMetadata?:{contentType?:string};customMetadata?:Record<string,string>}|null>};
export function fileReferences(input:unknown,found=new Set<string>()):Set<string>{if(Array.isArray(input)){input.forEach(v=>fileReferences(v,found));}else if(input&&typeof input==='object'){const o=input as Record<string,unknown>;if(typeof o.name==='string'&&typeof o.data==='string'&&/^\/api\/files\/[a-f0-9]{64}$/.test(o.data))found.add(o.data);Object.values(o).forEach(v=>fileReferences(v,found));}else if(typeof input==='string'&&input.startsWith('[')){try{const a=JSON.parse(input);if(Array.isArray(a)&&a.every(v=>v&&typeof v.name==='string'&&typeof v.data==='string'))fileReferences(a,found);}catch{}}return found;}
export async function persistFiles(input:unknown,bucket:Bucket,uploads:{key:string;name:string;size:number;mime:string}[]=[]) :Promise<unknown>{
 if(Array.isArray(input))return Promise.all(input.map(v=>persistFiles(v,bucket,uploads)));
 if(input&&typeof input==='object'){
  const item=input as Record<string,unknown>;
  if(typeof item.name==='string'&&typeof item.data==='string'&&item.data.startsWith('data:')){
   const match=/^data:(application\/pdf|image\/png|image\/jpeg|text\/plain);base64,([A-Za-z0-9+/=]+)$/.exec(item.data);if(!match)throw new Error('نوع المرفق غير مدعوم.');const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));if(bytes.length>500000)throw new Error('حجم المرفق يتجاوز 500 كيلوبايت.');
   const nameBytes=new TextEncoder().encode(item.name+'\0'),digestInput=new Uint8Array(nameBytes.length+bytes.length);digestInput.set(nameBytes);digestInput.set(bytes,nameBytes.length);const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',digestInput))).map(v=>v.toString(16).padStart(2,'0')).join('');await bucket.put(digest,bytes,{httpMetadata:{contentType:match[1]},customMetadata:{name:item.name.slice(0,150)}});uploads.push({key:digest,name:item.name,size:bytes.length,mime:match[1]});return {...item,data:'/api/files/'+digest};
  }
  const out:Record<string,unknown>={};for(const [key,value] of Object.entries(item))out[key]=await persistFiles(value,bucket,uploads);return out;
 }
 if(typeof input==='string'&&input.startsWith('[')&&input.includes('data:')){try{const decoded=JSON.parse(input);if(Array.isArray(decoded)&&decoded.every(v=>v&&typeof v.name==='string'&&typeof v.data==='string'))return JSON.stringify(await persistFiles(decoded,bucket,uploads));}catch{throw new Error('مرفق الخاصية غير صالح.');}}
 return input;
}
