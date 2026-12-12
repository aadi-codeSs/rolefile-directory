import fs from 'node:fs'
import {createHash} from 'node:crypto'
import type {Agent} from '../lib/ports.ts'
import {features,model,dimensions,indexVersion} from './features.ts'
type Meta={slug:string,content_hash:string,embedding_model:string,dimensions:number,index_version:number}
type Doc=Meta&{searchable:string}
export const agents=JSON.parse(fs.readFileSync('generated/definitions.json','utf8')) as Record<string,Agent>
export const rules=(JSON.parse(fs.readFileSync('generated/index.json','utf8')) as {rules:{title:string,description:string,slug:string,tags:string[],libs:string[]}[]}).rules
export const docs:Doc[]=rules.map(r=>{
 const a=agents[r.slug]
 const searchable=[r.title,r.tags[0],r.description,...r.libs,...a.knowledge.slice(0,16)].join(' ').slice(0,2400)
 return {slug:r.slug,searchable,content_hash:createHash('sha256').update(a.hash+searchable).digest('hex'),embedding_model:model,dimensions,index_version:indexVersion}
})
export class Upstream extends Error{
 status:number
 constructor(code:number){super('Integration unavailable');this.status=code}
}
export async function jsonCall(url:string,body:unknown,headers:Record<string,string>,signal:AbortSignal,method='POST'){
 const response=await fetch(url,{method,headers:{...headers,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal,cache:'no-store',redirect:'error'})
 if(!response.ok)throw new Upstream(response.status)
 if(response.status===204||response.headers.get('content-length')==='0')return null
 const text=await response.text()
 if(text.length>5000000)throw new Upstream(502)
 return text?JSON.parse(text):null
}
export function groq(body:unknown,signal:AbortSignal){
 const key=process.env.GROQ_API_KEY?.trim()
 if(!key)throw new Upstream(503)
 return jsonCall('https://api.groq.com/openai/v1/chat/completions',body,{Authorization:'Bearer '+key},signal)
}
export function hosted(){
 return !!(process.env.SUPABASE_URL||process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_PUBLISHABLE_KEY||process.env.ROLEFILE_READER_TOKEN)
}
export function db(path:string,body:unknown,signal:AbortSignal,method='POST'){
 const {SUPABASE_URL:base,SUPABASE_PUBLISHABLE_KEY:pub,ROLEFILE_READER_TOKEN:reader}=process.env
 const reading=path==='rpc/rolefile_search'&&!!(pub||reader)
 const key=reading?pub:process.env.SUPABASE_SERVICE_ROLE_KEY
 if(!base||!key||reading&&(!pub?.startsWith('sb_publishable_')||!reader||!/^[0-9a-f]{64}$/.test(reader)))throw new Upstream(503)
 const origin=new URL(base)
 if(origin.protocol!=='https:'&&!(origin.protocol==='http:'&&['localhost','127.0.0.1'].includes(origin.hostname)))throw new Upstream(503)
 const headers:Record<string,string>={apikey:key}
 if(reading)headers['x-rolefile-reader']=reader!
 else if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key
 if(path.includes('on_conflict='))headers.Prefer='resolution=merge-duplicates,return=minimal'
 return jsonCall(base.replace(/\/$/,'')+'/rest/v1/'+path,body,headers,signal,method)
}
function aligned(a:Doc,b?:Meta){
 return b&&b.content_hash===a.content_hash&&b.embedding_model===model&&b.dimensions===dimensions&&b.index_version===indexVersion
}
let cached:number[][]|undefined
export function inMemory(task:string){
  const query_embedding=features(task)
  const vectors=cached??=docs.map(d=>features(d.searchable))
  return docs.map((d,i)=>({slug:d.slug,similarity:vectors[i].reduce((sum,x,j)=>sum+x*query_embedding[j],0)})).sort((a,b)=>b.similarity-a.similarity||a.slug.localeCompare(b.slug))
}
export async function retrieve(task:string,signal:AbortSignal){
 signal.throwIfAborted()
 if(!hosted())return inMemory(task)
 const query_embedding=features(task)
 const rows:(Meta&{similarity:number})[]=await db('rpc/rolefile_search',{query_embedding},signal)
 if(!Array.isArray(rows)||rows.length!==docs.length||!rows.every(x=>Number.isFinite(x.similarity)&&Math.abs(x.similarity)<=1.001))throw new Upstream(409)
 const map=new Map(rows.map(x=>[x.slug,x]))
 if(!docs.every(a=>aligned(a,map.get(a.slug))))throw new Upstream(409)
 return rows.sort((a,b)=>b.similarity-a.similarity)
}
export async function refresh(){
 const timeout=()=>AbortSignal.timeout(60000)
 const rows:Meta[]=await db('rolefile_catalog?select=slug,content_hash,embedding_model,dimensions,index_version',undefined,timeout(),'GET')
 if(!Array.isArray(rows))throw new Upstream(502)
 const seen=new Map(rows.map(r=>[r.slug,r])),changed=docs.filter(d=>!aligned(d,seen.get(d.slug)))
 for(let i=0;i<changed.length;i+=16){
  const batch=changed.slice(i,i+16)
  const vectors=batch.map(d=>features(d.searchable))
  await db('rolefile_catalog?on_conflict=slug',batch.map((d,j)=>({...d,embedding:vectors[j]})),timeout())
 }
 const obsolete=rows.filter(r=>!Object.hasOwn(agents,r.slug))
 for(const stale of obsolete)await db('rolefile_catalog?slug=eq.'+encodeURIComponent(stale.slug),undefined,timeout(),'DELETE')
 return {indexed:changed.length,removed:obsolete.length,unchanged:docs.length-changed.length}
}
