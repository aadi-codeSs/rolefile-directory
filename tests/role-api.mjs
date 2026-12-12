import assert from 'node:assert/strict'
import fs from 'node:fs'
import {start} from './server.mjs'
for(const k of ['GROQ_API_KEY','OPENAI_API_KEY','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_PUBLISHABLE_KEY','ROLEFILE_READER_TOKEN'])process.env[k]=''
const {url,close}=await start()
const rows=[]
try{
 for(const action of ['match','personalize']){
  const route=url+'/api/rolefile/'+action
  const sample={platform:'gemini',task:'Review TypeScript interfaces',...(action==='personalize'?{slug:'typescript-pro'}:{})}
  const cases=[
   ['method',405,{method:'GET'}],['no credentials',action==='match'?200:503,{}],['wrong type',415,{headers:{'content-type':'text/plain'}}],
   ['cross origin',403,{headers:{origin:'https://elsewhere.invalid'}}],['bad JSON',400,{body:'{'}],['extra fields',400,{body:JSON.stringify({...sample,unsafe:true})}],
   ['invalid platform',400,{body:JSON.stringify({...sample,platform:'constructor'})}],['invalid task',400,{body:JSON.stringify({...sample,task:' '})}],
   ['unsafe input',400,{body:JSON.stringify({...sample,task:'<script>alert(1)</script>'})}],['payload limit',400,{body:'x'.repeat(11500)}]
  ]
  if(action==='personalize')cases.push(['unknown slug',400,{body:JSON.stringify({...sample,slug:'not-a-real-agent'})}])
  for(const [name,status,opts] of cases){
   const response=await fetch(route,opts.method?opts:{method:'POST',body:opts.body||JSON.stringify(sample),headers:{'content-type':'application/json',origin:url,...opts.headers}})
   assert.equal(response.status,status,action+' '+name)
   if(!opts.method){
    assert.match(response.headers.get('cache-control'),/private, no-store/)
    const data=await response.json()
    if(status===200)assert.equal(data.source,'local')
    else assert.ok(data.error)
   }
   rows.push([action,name,status])
  }
 }
 const extras=process.env.ROLEFILE_SOURCE_EXTRAS==='true'
 fs.writeFileSync((process.env.AUDIT_DIR||'evidence')+'/role-api-'+(extras?'on':'off')+'.json',JSON.stringify(rows,null,1))
 console.log('Route assertions',rows.length,'aliases',extras)
}finally{await close()}
process.exit()
