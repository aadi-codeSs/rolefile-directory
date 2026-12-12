import {expected,catIds,toolIds,caseIds,useCases,pairPaths,related} from './reference.mjs'
import {parse} from 'parse5'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {start} from './server.mjs'

const read=x=>fs.readFileSync(x,'utf8')
const json=x=>JSON.parse(read(x))
const capture=json('snapshot/live.json'),meta=json('snapshot/metadata.json'),git=json('snapshot/git.json')
const digest=s=>createHash('sha256').update(s).digest('hex')
const failures=[],visited=new Map(),records=[],groups=[],exportsChecked=[],pageResults=[]
const targets=new Set(),external=new Set(),images=new Set(),routes=new Set()
const {url,close}=await start()
// Next loads the built app’s configured base from .env.local in prepare().
const origin=(process.env.NEXT_PUBLIC_BASE_URL||'http://localhost:3000').replace(/\/$/,'')
const fold=s=>{let a=0,b=0;for(let i=0;i<s.length;i++){a=(Math.imul(a,31)+s.charCodeAt(i))>>>0;b=(Math.imul(b,131)+s.charCodeAt(i))>>>0}return [a,b]}
function compare(name,a,b){
 if(JSON.stringify(a)===JSON.stringify(b))return true
 const x=typeof a==='string'?a:JSON.stringify(a)??'',y=typeof b==='string'?b:JSON.stringify(b)??''
 let offset=0;while(offset<Math.min(x.length,y.length)&&x[offset]===y[offset])offset++
 failures.push({name,offset,actual:x.slice(offset,offset+45),expected:y.slice(offset,offset+45)})
 return false
}
async function request(path,status=200){
 const r=await fetch(url+path,{redirect:'manual'})
 visited.set(path,r.status)
 compare(path+' HTTP',r.status,status)
 return r
}
async function pool(items,fn){
 const q=Array.from(items)
 await Promise.all(Array.from({length:6},async()=>{while(q.length){
 const item=q.shift();try{await fn(item)}catch(e){failures.push({name:item,error:String(e).slice(0,250)})}
 }}))
}
const rawMap=new Map()
for(const [file,sha] of Object.entries(git.shas)){
 const source=read(file.replace('content/','snapshot/raw/'))
 compare(file,createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0'+source).digest('hex'),sha)
 const slug=source.match(/^name:\s*['"]?([-\w.]+)/m)[1]
 const noYaml=source.slice(source.indexOf('\n---',4)+4).trim()
 const content=slug==='agent-installer'?read('snapshot/live/agent-installer.md'):source.split('\n').find(x=>x.startsWith('description:'))?.includes('Triggers on:')?source.trim():noYaml
 rawMap.set(slug,{source,content,file})
}
const data=(await (await request('/data/rules.json')).json()).data
compare('index IDs in order',data.map(r=>r.slug),capture.order)
compare('all fields vs Rolefile snapshot',fold(JSON.stringify(data)),git.rolefile.data)
compare('all bodies vs Rolefile snapshot',fold(data.map(r=>r.content).join('')),git.rolefile.bodies)
compare('raw IDs',[...rawMap.keys()].sort(),capture.order.slice().sort())
const categories=['language-specialists','quality-and-security','business-and-product','infrastructure','developer-experience','specialized-domains','core-development','data-and-ai','meta-orchestration','research-and-analysis']
const tools=['read','glob','grep','write','edit','bash','webfetch','websearch']
const servers=['upstash','settlemint','postgresql','supabase','prisma','figma','convex','vercel','sentry','axiom','slack','cloudflare','e2b','obsidian-markdown-notes','raygun','github','parallel-search']
compare('use case index',meta.cases.map(x=>x.slug),useCases)
compare('exact tool lists and category names',data.map(({slug,tags,libs})=>({slug,tag:tags[0],libs})),expected)
const initial=['','agents','agents/tools','agents/for','agents/compare','learn','about','mcp','developers',...categories.map(x=>'agents/'+x),...tools.map(x=>'agents/tools/'+x),...useCases.map(slug=>'agents/for/'+slug),...servers.map(x=>'mcp/'+x),...capture.order]
const pathOf=x=>x?'/'+x+'/':'/'
const nodes=root=>{let out=[];function visit(n){if(n.tagName)out.push(n);if(!['script','style'].includes(n.tagName))n.childNodes?.forEach(visit)}visit(root);return out}
const attr=(n,key)=>n?.attrs?.find(x=>x.name===key)?.value
const text=n=>n?.value??n?.childNodes?.map(text).join('')??''
function verify(path,what,got,expected){
 const pass=compare(path+' '+what,got,expected)
 groups.push({path,what,got,expected,pass})
}
const linkedAgents=[]
async function inspect(route){
 const path=pathOf(route)
 routes.add(path)
 const page=await request(path)
 const html=await page.text(),tree=nodes(parse(html)),find=tag=>tree.filter(n=>n.tagName===tag)
 const links=find('a').map(n=>attr(n,'href')).filter(Boolean)
 const project='https://github.com/aadi-codeSs/rolefile-directory'
 const github=find('a').filter(n=>attr(n,'class')==='github'||text(n).trim()==='Rolefile on GitHub')
 compare(path+' project links',github.map(n=>attr(n,'href')),Array(route==='about'?5:4).fill(project))
 if(route==='about')compare('Rolefile contribution guide',links.filter(href=>href.endsWith('#contributing')),[project+'#contributing'])
 for(const link of find('a').filter(n=>/^(Submit an agent|Open an issue)/.test(text(n).trim())))compare(path+' contribution',attr(link,'href'),project+'/issues/new')
 for(const ref of links){
  const dest=new URL(ref,url+path)
  if(dest.origin===url)targets.add(dest.pathname)
  else external.add(ref)
 }
 for(const n of find('img')){
  const src=attr(n,'src')
  if(src?.startsWith('/'))images.add(src)
 }
 const title=text(find('title')[0]),h1=text(find('h1')[0])
 const can=attr(find('link').find(n=>attr(n,'rel')==='canonical'),'href')
 const ok=!!h1&&!!title.includes('Rolefile')&&!!find('main')[0]&&!title.includes('Page not found')&&html.includes('application/ld+json')&&!!find('meta').find(x=>attr(x,'property')==='og:image')
 if(!ok)failures.push({name:path+' page structure',title,h1})
 compare(path+' canonical',new URL(can).href,origin+path)
 pageResults.push({path,title,h1,ok,status:page.status,canonical:can,links:[...new Set(links)]})
 const ids=tree.map(n=>attr(n,'data-agent')).filter(Boolean)
 const indices=ids.map(x=>capture.order.indexOf(x))
 if(new Set(ids).size!==ids.length||indices.includes(-1))failures.push({name:path+' duplicate or unknown row'})
 const tail=route.split('/').at(-1)
 const key=categories.indexOf(tail),ti=tools.indexOf(tail),ci=meta.cases.findIndex(c=>c.slug===tail)
 if(key>=0&&route.startsWith('agents/'))verify(path,'category IDs',fold(indices.join(' ')),capture.categories[key])
 if(ti>=0&&route.startsWith('agents/tools/'))verify(path,'tool IDs',fold(indices.join(' ')),capture.tools[ti])
 if(ci>=0&&route.startsWith('agents/for/'))verify(path,'use case IDs',indices,capture.cases[ci])
 if(key>=0&&route.startsWith('agents/'))compare(path+' ordered agents',ids,catIds[key])
 if(ti>=0&&route.startsWith('agents/tools/'))compare(path+' ordered agents',ids,toolIds[ti])
 if(ci>=0&&route.startsWith('agents/for/'))compare(path+' ordered agents',ids,caseIds[ci])
 if(route==='agents/compare'){
  const hrefs=links.filter(x=>x.includes('/compare/')&&x.includes('-vs-'))
  verify(path,'ordered oriented links',fold(hrefs.map(x=>x.includes('.')?x.slice(0,-1):x).join(' ')),capture.pairLinks)
  compare('unique pairs',new Set(hrefs).size,212)
  compare('pair slug and order',hrefs,pairPaths.map(pathOf))
 }
 if(route.startsWith('agents/compare/')){
  const [a,b]=tail.split('-vs-').map(x=>data.find(r=>r.slug===x))
  const shared=a.libs.filter(x=>b.libs.includes(x))
  const chips=tree.filter(n=>attr(n,'class')==='tags').map(el=>el.childNodes.filter(x=>x.tagName&&x.tagName!=='em').map(text))
  verify(path,'tool comparison',chips,[shared,a.libs.filter(t=>!shared.includes(t)),b.libs.filter(t=>!shared.includes(t))])
  compare(path+' full links',[a,b].every(r=>links.includes(pathOf(r.slug))),true)
 }
 if(route==='learn')for(const v of meta.tutorials){
  verify(path,v.title,[links.includes(v.url.replace('/embed/','/watch?v=')),html.includes(v.author.name)],[true,true])
 }
 if(route.startsWith('mcp/')){
  const s=meta.servers[servers.indexOf(tail)]
  verify(path,s.name,[links.includes(s.url),find('pre').map(text).includes(meta.config),find('p').map(text).includes(s.description)],[true,true,true])
 }
 if(rawMap.has(route)){
  const {source,content,file}=rawMap.get(route)
  const relation=tree.find(n=>attr(n,'class')==='links'&&text(n).startsWith('Related agents'))
  const siblings=nodes(relation||{}).filter(n=>n.tagName==='a').map(n=>attr(n,'href'))
  const relatedOK=compare(route+' related agents',siblings,related(route))
  linkedAgents.push({slug:route,siblings,relatedOK})
  const summary=tree.find(n=>n.tagName==='summary'&&attr(n,'aria-label')?.startsWith('Show all '))
  compare(route+' full tool menu',summary?.parentNode.childNodes.flatMap(el=>el.tagName==='div'?el.childNodes.filter(n=>['a','span'].includes(n.tagName)).map(text):[]),expected.find(x=>x.slug===route).libs)
  // The header now has one additional titled button. Check it and the original actions in order.
  compare(route+' actions',find('button').map(n=>attr(n,'title')).filter(Boolean),['Switch to dark mode','Copy prompt','Download','Share link'])
  const record=data.find(r=>r.slug===route)
  const markdown=await (await request('/data/rules/'+route+'.md')).text()
  const single=(await (await request('/data/rules/'+route+'.json')).json()).data
  const actual=text(find('pre').find(n=>attr(n,'aria-label')==='Full prompt'))
  const checks=[compare(route+' full JSON',single,record),compare(route+' prompt',record.content,content),compare(route+' Markdown',markdown,content),compare(route+' reader',actual,content),compare(route+' title',h1,record.title)]
  records.push({slug:route,file,raw:digest(source),expected:digest(content),markdown:digest(markdown),rendered:digest(actual),json:digest(single.content),clipboard:digest(process.platform==='win32'?content.replace(/\r?\n/g,'\r\n'):content),filename:route+'.md',pass:checks.every(Boolean)})
  exportsChecked.push(route)
 }
}
await inspect('agents/compare')
await pool(initial.filter(x=>x!=='agents/compare').concat(pairPaths),inspect)
compare('catalog pages',routes.size,432)
compare('exports',exportsChecked.length,166)
const sm=await (await request('/sitemap.xml')).text()
compare('sitemap',[...sm.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]).sort(),Array.from(routes,p=>origin+p).sort())
for(const p of ['/llms.txt','/robots.txt'])compare(p+' origin',(await (await request(p)).text()).includes(origin),true)
const assets=[...images,'/social.png','/fonts/mono.ttf','/fonts/sans.ttf']
await pool([...targets,...assets].filter(x=>!visited.has(x)),async p=>{const r=await request(p);await r.arrayBuffer()})
const broken=[...targets,...assets].filter(p=>visited.get(p)!==200)
for(const p of ['/not-a-rolefile/','/agents/unknown/','/mcp/unknown/','/data/rules/unknown.json','/data/rules/unknown.md','/api','/api/typescript-pro','/api/download/typescript-pro','/api/install/typescript-pro','/openapi.json','/generate','/login','/auth/callback','/api/generate','/g/test','/members','/advertise','/checkout','/checkout/success'])await request(p,404)
for(const [p,d] of [['/rules','/agents/'],['/rules/','/agents/'],['/rules/typescript-pro','/typescript-pro/'],['/rules/typescript-pro/','/typescript-pro/']]){
 const r=await request(p,308);compare(p+' redirect',r.headers.get('location'),d)
}
for(const p of [...pairPaths.filter(k=>k.includes('.')).map(k=>'/'+k),'/dotnet-framework-4.8-expert','/powershell-5.1-expert','/agents','/typescript-pro','/mcp/figma','/agents/tools/read','/agents/for/api-development','/agents/compare/'+pairPaths[0].split('/').at(-1)])await request(p)
const summary={relations:linkedAgents.filter(r=>r.relatedOK).length,routes:pageResults.filter(x=>x.ok&&x.status===200).length,records:records.filter(x=>x.pass).length,groups:groups.filter(x=>x.pass).length,targets:targets.size,external:external.size,broken,errors:failures.length}
const ordered=items=>items.sort((a,b)=>(a.path||a.slug).localeCompare(b.path||b.slug))
fs.writeFileSync('evidence/routes.json',JSON.stringify({summary,failures,linkedAgents:ordered(linkedAgents),pages:ordered(pageResults),groups:ordered(groups),records:ordered(records),requests:Object.fromEntries(visited),external:[...external].sort()},null,2))
console.log(summary,failures.slice(0,5))
await close()
process.exit(failures.length?1:0)
