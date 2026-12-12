import {jsonCall,docs,retrieve,inMemory,db,hosted} from '../server/index.ts'
import {features} from '../server/features.ts'
import assert from 'node:assert/strict'
const query='typescript interfaces'
assert.ok(hosted()&&process.env.SUPABASE_PUBLISHABLE_KEY&&process.env.ROLEFILE_READER_TOKEN&&!process.env.SUPABASE_SERVICE_ROLE_KEY,'Run this test with the restricted reader only.')
const start=Date.now()
const evidence={date:new Date().toISOString().slice(0,10),service:'Supabase pgvector',app:'Rolefile',authentication:'Publishable key plus server-only reader token',status:'verified',queries:[]}
for(const text of [query,'React Native and Supabase','Postgres performance','Review the application authentication layer']){
 const before=Date.now()
 const actual=await retrieve(text,AbortSignal.timeout(14000))
 const expected=new Map(inMemory(text).map(r=>[r.slug,r.similarity]))
 assert.equal(actual.length,166)
 const maxDelta=Math.max(...actual.map(x=>Math.abs(expected.get(x.slug)-x.similarity)))
 assert.ok(maxDelta<1e-5)
 evidence.queries.push({syntheticQuery:text,valid:actual.length,maxDelta,milliseconds:Date.now()-before})
}
const raw=path=>jsonCall(new URL('/rest/v1/'+path,process.env.SUPABASE_URL).href,undefined,{apikey:process.env.SUPABASE_PUBLISHABLE_KEY,'x-rolefile-reader':process.env.ROLEFILE_READER_TOKEN},AbortSignal.timeout(15000),'GET')
const vectors=await raw('rolefile_catalog?select=slug,embedding')
assert.equal(vectors.length,docs.length)
const source=new Map(docs.map(d=>[d.slug,features(d.searchable).map(Math.fround)]))
for(const row of vectors){
 const data=JSON.parse(row.embedding)
 assert.ok(source.has(row.slug)&&data.length===1536&&data.every((n,i)=>Math.fround(n)===source.get(row.slug)[i]),'Stored vector mismatch for '+row.slug)
 source.delete(row.slug)
}
assert.equal(source.size,0)
evidence.vectorsCompared=vectors.length
let rawDenied=false
try{await raw('rolefile_catalog?select=searchable&limit=1')}catch(e){rawDenied=[401,403].includes(e.status)}
assert.equal(rawDenied,true)
evidence.rawCatalogReadDenied=rawDenied
process.env.ROLEFILE_READER_TOKEN='0'.repeat(64)
const absent=await db('rpc/rolefile_search',{query_embedding:features(query)},AbortSignal.timeout(14000))
assert.deepEqual(absent,[])
evidence.rowsForWrongCredential=absent.length
console.log(JSON.stringify(evidence),Date.now()-start)
await import('node:fs').then(fs=>fs.writeFileSync('evidence/supabase.json',JSON.stringify(evidence,null,2)+'\n'))
