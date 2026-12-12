import {payloadPath,version,type Pack,type Piece,type Platform} from './ports'
import release from '@/generated/release.json'
const cache=new Map<string,Pack>()
export async function standard(slug:string,p:Platform,signal?:AbortSignal):Promise<Pack>{
 const url=payloadPath(slug,p)+'?v='+release.hash
 const found=cache.get(url)
 if(found)return found
 const r=await fetch(url,{signal})
 if(!r.ok)throw Error('Unavailable')
 const result:Pack=await r.json()
 validate(result,slug,p,false);cache.set(url,result);return result
}
export function validate(pack:Pack,slug:string,p:Platform,privateResult:boolean){
 if(pack.slug!==slug||pack.platform!==p||pack.version!==version||!pack.files.length||pack.personalized!==privateResult)throw Error('Invalid result')
 for(const file of pack.files)if(!file.text?.trim()||!/^[a-zA-Z0-9._/-]+$/.test(file.path)||file.path.includes('..')||file.path.startsWith('/'))throw Error('Invalid file')
}
export type Resolved={piece:Piece,pack?:Pack}
export async function resolve(slug:string,p:Platform|'',i:number,custom?:Pack,initial?:string,signal?:AbortSignal):Promise<Resolved>{
 if(p){
  const pack=custom||await standard(slug,p,signal)
  validate(pack,slug,p,!!custom)
  if(!pack.files[i])throw Error('Missing file')
  return {pack,piece:pack.files[i]}
 }
 let text=initial||original.get(slug)
 if(!text){
  const r=await fetch('/data/rules/'+slug+'.json',{signal})
  if(!r.ok)throw Error('Unavailable')
  const {data}=await r.json()
  if(data?.slug!==slug||typeof data.content!=='string'||!data.content)throw Error('Invalid prompt')
  text=data.content as string
  original.set(slug,text)
 }
 return {piece:{text,mime:'text/markdown',path:slug+'.md'}}
}
const original=new Map<string,string>()
export function download(bytes:Blob,name:string){
 const url=URL.createObjectURL(bytes)
 const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
