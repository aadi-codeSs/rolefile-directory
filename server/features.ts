import {skillTerms} from '../lib/rank.ts'

// Signed feature hashing keeps document vectors independent of the other records.
// Use the same representation for in-process search and Supabase cosine search.
// This is a local lexical and skill representation, not a neural embeddings API.
export const dimensions=1536, indexVersion=2, model='rolefile-skills-hash-v2'
const stop=new Set('to and a in is i for it the this my on of as use with or you by are from an can we do help when need your that into at agent using'.split(' '))
export function features(text:string):number[]{
 const out=Array<number>(dimensions).fill(0)
 const normalized=text.normalize('NFKC').toLowerCase()
 const words=(normalized.match(/[\p{L}\p{N}][\p{L}\p{N}+#]*/gu)||[]).filter(t=>!stop.has(t))
 const seen=new Set<string>()
 function add(term:string,weight:number){
  if(seen.has(term))return
  seen.add(term)
  let hash=2166136261
  for(let i=0;i<term.length;i++)hash=Math.imul(hash^term.charCodeAt(i),16777619)
  out[(hash>>>1)%dimensions]+=hash&1?weight:-weight
 }
 for(const [i,w] of words.entries()){
  add('term:'+w,1)
  if(i)add('pair:'+words[i-1]+' '+w,1.3)
  for(let j=0;j+4<=w.length;j++)add('part:'+w.slice(j,j+4),.22)
 }
 for(const s of skillTerms(normalized))add('skill:'+s,3)
 if(!seen.size)add('unspecified',1)
 const norm=Math.hypot(...out)
 if(!Number.isFinite(norm)||!norm)throw Error('Invalid retrieval vector')
 return out.map(x=>x/norm)
}
