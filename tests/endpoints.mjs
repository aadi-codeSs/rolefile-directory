import {start} from './server.mjs'
import {expected} from './reference.mjs'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const alt=process.env.ROLEFILE_SOURCE_EXTRAS==='true'
const {url,close}=await start()
const dest=process.env.AUDIT_DIR||'evidence'
const routes=alt?null:JSON.parse(fs.readFileSync('evidence/routes.json','utf8'))
const build=fs.readFileSync('.next/BUILD_ID','utf8')
const files=dir=>fs.readdirSync(dir,{recursive:true}).filter(f=>fs.statSync(path.join(dir,f)).isFile()).map(f=>f.replaceAll('\\','/'))
const mime={ttf:/ttf/,js:/javascript/,css:/text\/css/,json:/json/,md:/text\/markdown/,woff2:/woff2/,svg:/svg/,ico:/icon/,png:/png/,txt:/text\/plain/,xml:/xml/}
const tasks=new Map(),results=[]
function add(group,route,status=200,options={}){
 assert(!tasks.has(route),'Duplicate '+route)
 tasks.set(route,{group,route,status,...options})
}
const variants=route=>route==='/'?[route]:[route.replace(/\/$/,''),route.replace(/\/$/,'')+'/']
if(!alt){
 assert.equal(routes.pages.length,432)
 for(const page of routes.pages)for(const route of variants(page.path))add('page',route,200,{title:page.title})
 for(const file of files('public'))add(file.startsWith('data/')?'data':'asset','/'+file,200,{file:'public/'+file,ext:file.split('.').at(-1)})
 for(const file of files('.next/static'))add('bundle','/_next/static/'+file.split('/').map(encodeURIComponent).join('/'),200,{file:'.next/static/'+file,ext:file.split('.').at(-1)})
 for(const route of ['/robots.txt','/llms.txt','/sitemap.xml'])add('discovery',route,200,{ext:route.split('.').at(-1)})
 for(const slug of ['',...expected.map(x=>x.slug)]){
  const target=slug?'/'+slug+'/':'/agents/'
  for(const variant of variants('/rules'+(slug?'/'+slug:'')))for(const query of ['','?q=rolefile&via=test'])add('legacy',variant+query,308,{location:target+query})
 }
 for(const p of ['/not-a-rolefile','/agents/unknown','/agents/compare/unknown','/agents/tools/unknown','/agents/for/unknown','/mcp/unknown','/api','/api/typescript-pro','/api/download/typescript-pro','/api/install/typescript-pro','/generate','/login','/auth/callback','/api/generate','/g/test','/members','/advertise','/checkout','/checkout/success'])for(const variant of variants(p))add('missing',variant,404)
 for(const p of ['/data/rules/unknown.json','/data/rules/unknown.md','/openapi.json'])add('missing',p,404)
}else{
 for(const route of variants('/api'))add('index',route,200,{file:'public/data/rules.json',ext:'json'})
 for(const {slug} of expected)for(const variant of variants(slug)){
  add('agent','/api/'+variant,200,{file:'public/data/rules/'+slug+'.json',ext:'json'})
  add('download','/api/download/'+variant,200,{file:'public/data/rules/'+slug+'.md',ext:'md'})
 }
 for(const p of ['/api/unknown','/api/download/unknown','/api/install/typescript-pro','/api/generate'])for(const variant of variants(p))add('missing',variant,404)
 for(const route of ['/','/typescript-pro/','/sitemap.xml','/llms.txt','/robots.txt'])add('configured origin',route,200,{ext:route.endsWith('/')?'html':route.split('.').at(-1),origin:process.env.NEXT_PUBLIC_BASE_URL})
}
const queue=[...tasks.values()]
async function worker(){
 while(queue.length){
  const {group,route,status,title,file,ext,origin,location}=queue.shift()
  for(const method of ['GET','HEAD']){
   const item={group,route,method,expected:status,pass:false}
   results.push(item)
   try{
    const r=await fetch(url+route,{method,redirect:'manual',signal:AbortSignal.timeout(18000)})
    item.status=r.status;item.type=r.headers.get('content-type')
    const bytes=Buffer.from(await r.arrayBuffer());item.bytes=bytes.length
    assert.equal(r.status,status)
    if(location){item.location=r.headers.get('location');assert.equal(item.location,location)}
    if(method==='HEAD')assert.equal(bytes.length,0)
    if(status===200){
     assert.match(item.type||'',mime[ext]||/text\/html/)
     if(method==='GET'){
      assert(bytes.length>0)
      if(file)assert(bytes.equals(fs.readFileSync(file)),'Body differs from '+file)
      if(title)assert(bytes.toString().includes('<title>'+title.replaceAll('&','&amp;').replaceAll("'",'&#x27;')+'</title>'),'Wrong document title')
      if(origin){assert(bytes.includes(origin),'Configured origin missing');assert(!bytes.includes('localhost:3000'))}
     }
    }
    item.pass=true
   }catch(error){item.error=error.message.slice(0,180)}
  }
 }
}
try{await Promise.all(Array.from({length:7},worker))}finally{await close()}
results.sort((a,b)=>a.route.localeCompare(b.route)||a.method.localeCompare(b.method))
const failed=results.filter(x=>!x.pass)
const groups={}
for(const item of results){
 const g=groups[item.group]??={total:0,pass:0}
 g.total++;if(item.pass)g.pass++
}
const summary={build,paths:tasks.size,checks:results.length,failed:failed.length,groups}
console.log(summary,failed.slice(0,3))
fs.mkdirSync(dest,{recursive:true})
fs.writeFileSync(dest+'/'+(alt?'extras':'endpoints')+'.json',JSON.stringify({summary,results},null,2))
process.exit(failed.length?1:0)

