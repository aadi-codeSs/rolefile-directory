import {version,platforms,type Pack,type Candidate,type Piece} from './ports'
// STORE keeps the bytes identical. These small, local archives never need ZIP64.
const enc=new TextEncoder()
function crc32(input:Uint8Array){
 let crc=-1
 for(const byte of input){
  crc^=byte
  for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
 }
 return (crc^-1)>>>0
}
function header(...pairs:number[]){
 const values=new Uint8Array(pairs.reduce((n,v,i)=>n+(i%2?0:v),0))
 const dv=new DataView(values.buffer)
 for(let offset=0,i=0;i<pairs.length;i+=2){
  if(pairs[i]===2)dv.setUint16(offset,pairs[i+1],true)
  else dv.setUint32(offset,pairs[i+1],true)
  offset+=pairs[i]
 }
 return values
}
export function zip(files:Piece[]){
 const paths=new Set<string>(),parts:Uint8Array<ArrayBuffer>[]=[],directory:Uint8Array<ArrayBuffer>[]=[]
 let offset=0
 if(!files.length||files.length>200)throw Error('Invalid bundle size')
 for(const f of files){
  const lower=f.path.toLowerCase()
  if(!/^[a-z0-9._/-]+$/.test(lower)||lower.length>220||lower.split('/').some(x=>!x||x.endsWith('.'))||paths.has(lower)||!f.text.trim())throw Error('Unsafe or duplicate path')
  paths.add(lower)
  const name=enc.encode(f.path),bytes=enc.encode(f.text)
  const common=header(2,20,2,2048,2,0,2,0,2,33,4,crc32(bytes),4,bytes.length,4,bytes.length,2,name.length,2,0)
  directory.push(header(4,0x02014b50,2,20),common,header(2,0,2,0,2,0,4,0,4,offset),name)
  parts.push(header(4,0x04034b50),common,name,bytes)
  offset+=4+common.length+name.length+bytes.length
 }
 return new Blob([...parts,...directory,header(4,0x06054b50,2,0,2,0,2,paths.size,2,paths.size,4,directory.reduce((n,b)=>n+b.length,0),4,offset,2,0)],{type:'application/zip'})
}
export async function bundle(items:{pack:Pack,member:Candidate}[]){
 const p=items[0].pack.platform
 if(items.some(x=>x.pack.platform!==p||x.pack.version!==version||x.member.slug!==x.pack.slug))throw Error('Inconsistent team')
 const r=await fetch('/data/credits.json')
 if(!r.ok)throw Error('Attribution unavailable')
 const credits:string[]=await r.json()
 const agents=items.map(({pack,member},i)=>({
  order:i+1,slug:pack.slug,source:pack.source,sourceBody:pack.hash,personalized:pack.personalized,files:pack.files.map(x=>x.path),
  responsibility:member.responsibility,output:member.handoff,next:items[i+1]?.pack.slug||'Final review'
 }))
 const final=agents.at(-1)!.slug
 const guide=['# Rolefile · '+platforms[p],'Review every file and check for name conflicts before placing it. This archive grants no access. Work in order and pass each reviewed output to the next role. Final review belongs to '+final+'.',
 ...items.map(({pack},i)=>['## '+(i+1)+'. '+pack.slug,agents[i].responsibility,'Expected handoff — '+agents[i].output,'Next — '+agents[i].next,...pack.files.map(f=>'- '+f.path),...pack.warnings,...pack.steps,...pack.capabilities.map(c=>c.tool+' ('+c.status+') — '+c.step)].join('\n\n'))].join('\n\n')
 return [...items.flatMap(x=>x.pack.files),{path:'README.md',mime:'text/markdown',text:guide},
 {path:'rolefile.json',mime:'application/json',text:JSON.stringify({version,platform:p,agents,finalReview:final},null,2)},
 {path:'NOTICES.txt',mime:'text/plain',text:'Rolefile · Third-party notices for the catalog and VoltAgent prompts\n\n'+credits.join('\n\n')}]
}
