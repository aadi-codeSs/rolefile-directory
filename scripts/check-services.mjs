import {hosted,docs,retrieve,inMemory,Upstream} from '../server/index.ts'
import {handle} from '../server/api.ts'
const task='Review a TypeScript library for generic type inference and strict type safety.'
const live=process.argv.includes('--live')
const fail=message=>{console.error('FAIL',message);process.exitCode=1}
const reference=inMemory(task)
if(!hosted())console.log('SKIP Supabase is optional. Local records:',reference.length)
else try{
 const rows=await retrieve(task,AbortSignal.timeout(12000))
 const lookup=new Map(reference.map(r=>[r.slug,r.similarity]))
 if(rows.length!==docs.length||!rows.every(r=>lookup.has(r.slug)&&Math.abs(lookup.get(r.slug)-r.similarity)<0.00001))throw new Upstream(409)
 console.log('PASS Supabase search, metadata and similarities:',rows.length,'/',docs.length)
}catch(e){
 const status=e instanceof Upstream?e.status:0
 fail(status===409?'Check reader authorization and the hosted catalog version, row count and vectors.':status?'Check Supabase URL, migration and credentials. HTTP '+status:'Supabase unavailable. Check connectivity and project status.')
}
async function request(action,slug){
 const result=await handle(new Request('http://localhost/api/rolefile/'+action,{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({task,platform:'codex',slug})
 }),action)
 if(!result.ok){fail('Groq '+action+' returned HTTP '+result.status);return}
 return result.json()
}
if(!process.env.GROQ_API_KEY?.trim()){
 const hint='Groq key missing. Set GROQ_API_KEY in .env.local to enable AI.'
 if(live)fail(hint)
 else console.log('SKIP',hint)
}else if(!live)console.log('SKIP Groq key present. Use npm run check:services -- --live to submit one synthetic task and one personalization.')
else try{
 const result=await request('match')
 const chosen=result?.items?.[0]?.slug
 if(result?.source!=='ai'||!chosen)fail('No verified Groq match. '+(result?.note||'Check model, quota and connectivity.'))
 else{
  console.log('PASS Groq ranking:',chosen)
  const pkg=await request('personalize',chosen)
  if(pkg?.personalized&&pkg.files?.[0]?.text)console.log('PASS Groq personalization and Codex conversion.')
  else fail('No verified personalized export.')
 }
}catch{fail('Live service check failed. Review credentials, model and quota.')}

