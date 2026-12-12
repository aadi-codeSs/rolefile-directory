import {catIds,toolIds,caseIds,useCases,pairPaths} from './reference.mjs'
import fs from 'node:fs'
const git=JSON.parse(fs.readFileSync('snapshot/git.json','utf8'))
const live=JSON.parse(fs.readFileSync('snapshot/live.json','utf8'))
const directory='snapshot/live.json'
const pinned='snapshot/git.json'
export function evidenceFor(id){
 const sources={
  home:'lib/desk.tsx',search:'lib/desk.tsx',hash:'lib/desk.tsx',loadbutton:'lib/desk.tsx',
  menu:'lib/header.tsx',facets:'snapshot/metadata.json',compare:'lib/pages.tsx',servers:'snapshot/metadata.json',tutorial:'snapshot/metadata.json',exports:'lib/actions.tsx',detail:'lib/actions.tsx',long:'lib/actions.tsx'
 }
 return sources[id]||directory
}
export function manifest(crawl,UI,controls){
 const operations=[]
 const groups={
  home:['initial groups','all server links','previous and next'],
  search:['title match','URL query','refresh'],
  detail:['root-level link','expand tools','reader copy','download','share URL','reopen URL path','Back','Forward'],
  keyboard:['Ctrl+K','next option','previous option','Escape','focus return','outside click','Cmd+K','Enter'],
  clear:['no match','clear','Back to query','Forward to empty query','find late result'],
  hash:['progressive loading','late section hash','category navigation'],
  facets:['tool members','use case members','category members','member to reader'],
  compare:['pair URL','common tools','exclusive tools per side','expand FAQ'],
  servers:['server filter','open detail','configuration','installation href','return to filter'],
  tutorial:['eight thumbnails or play controls','activate embed','creator watch URL'],
  long:['whole body','last line'],phone:['touch preview','copy on phone','Back to query','open mobile menu','comparison index'],
  exports:['clipboard input','clipboard readback','filename','download bytes'],
  notfound:['missing URL status','error page','return home'],menu:['More destinations','contribution link','wordmark'],
  loadbutton:['manual load'], 'row-share':['compact share','Markdown destination','dismiss actions'],
  'command-empty':['empty dialog','clear dialog','pointer selection'],
  'mcp-empty':['view all','empty server filter','clear filter','restore filter']
 }
 for(const c of controls){
  if(c.scope!=='functional')continue
  const actions=groups[c.id]||[c.acceptance]
  actions.forEach((label,i)=>operations.push({...c,id:c.id+'-'+(i+1),action:label,scenario:c.id,status:c.status==='pass'?'pass':'unverified'}))
 }
 const requested=Object.entries(crawl.requests).map(([path,got])=>{
  const expected=path.startsWith('/rules')?308:/^\/(?:not-a-rolefile|agents\/unknown|mcp\/unknown|data\/rules\/unknown|api(?:\/|$)|openapi\.json|generate|login|auth\/callback|g\/test|members|advertise|checkout)/.test(path)?404:200
  return {id:'http:'+path,destination:path,evidence:'tests/check.mjs',expected,got,status:expected===got?'pass':'fail',test:'tests/check.mjs'}
 })
 const data=JSON.parse(fs.readFileSync('snapshot/metadata.json','utf8'))
 return {
  observation:git.observed,revision:git.revision,reference:directory,source:pinned,
  operations,requested,ordered:{agents:live.order,catIds,toolIds,caseIds,useCases,pairPaths,serverNames:data.servers.map(x=>x.name),tutorials:data.tutorials.map(x=>x.url),related:crawl.linkedAgents},
  searches:[
   {path:'/?q=typescript+pro',expected:['typescript-pro'],test:'search'},
   {path:'/?q=react',expected:[107,116,118,123,135,61,62].map(i=>live.order[i]),test:'preview'},
   {path:'/?q=No-match-zzz-9977',expected:[],test:'clear'},
   {path:'/?q=WebFetch',tool:'/agents/tools/webfetch/',test:'clear'},
   {path:'/?q=Upstash',server:'/mcp/upstash/',test:'clear'},
   {path:'/mcp/?q=figma',expected:['figma'],test:'mcp-empty'},
   {path:'/',input:'Ctrl+K, React Specialist, Enter',expected:'/react-specialist/',test:'keyboard'}
  ].map(s=>({...s,status:UI.results.find(r=>r.id===s.test)?.pass?'pass':'unverified'})),
  limits:['Hosted video playback','Field Web Vitals','External image loading','Full WCAG conformance','Source-only services','Exhaustive search queries and keyboard rankings'],
  sourceOnlyUI:['Install command','Claude and ChatGPT handoffs','ad banner and dismissal','sign-in and generator','sponsored checkout'].map(name=>({name,status:'not observed on deployment',enabled:false})),
  differences:['Deployed 200+ marketing label vs 166 data records','212 comparisons indexed vs 100 in reference sitemap','Static data files instead of stale API links','Body headers preserved on eight malformed records','Deployed installer variant','Extra archives alongside source destinations','Extra raw Markdown links and tool/server search groups']
 }
}

