import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {parse} from 'yaml'
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const source=json('snapshot/git.json'),meta=json('snapshot/metadata.json'),live=json('snapshot/live.json')
const hash=(s,alg='sha256')=>createHash(alg).update(s).digest('hex')
const write=(p,v)=>fs.writeFileSync(p,typeof v==='string'?v:JSON.stringify(v))
const slugify=name=>name.toLowerCase().replaceAll('&','and').replace(/[^a-z0-9]+/g,'-')
const dir=process.argv[2]||'snapshot/raw'
const files=fs.readdirSync(dir,{recursive:true}).map(x=>x.replaceAll('\\','/')).filter(x=>x.endsWith('.md')&&!x.endsWith('README.md'))
assert.deepEqual(files.map(x=>'content/'+x).sort(),Object.keys(source.shas).sort())
const agents=new Map(),warnings=[],manifest={}
for(const file of files){
 const raw=fs.readFileSync(dir+'/'+file,'utf8')
 assert.equal(hash('blob '+Buffer.byteLength(raw)+'\0'+raw,'sha1'),source.shas['content/'+file],file)
 const m=raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
 assert(m,'Missing metadata '+file)
 let front, fallback=false
 try{front=parse(m[1],{maxAliasCount:0})}catch{
   fallback=true
   warnings.push({file,reason:'Invalid YAML. Used first colon per line as in the reference.'})
   front=Object.fromEntries(m[1].split(/\r?\n/).filter(x=>x.includes(':')).map(line=>{
    const i=line.indexOf(':')
    return [line.slice(0,i).trim(),line.slice(i+1).trim().replace(/^(['"])(.*)\1$/,'$2')]
   }))
 }
 const slug=front.name||file.split('/').at(-1).slice(0,-3)
 const title=slug.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join(' ')
 // Live static build retains malformed headers and uses a static-file variant of Agent Installer adapted for Rolefile.
 const content=slug==='agent-installer'?fs.readFileSync('snapshot/live/agent-installer.md','utf8'):(fallback?raw:m[2]).trim(),description=front.description||''
 const libs=Array.isArray(front.tools)?front.tools:(front.tools||'').split(',').map(x=>x.trim()).filter(Boolean)
 const tags=[source.folders[file.split('/')[0]]]
 assert(!agents.has(slug)&&/^[a-z0-9][a-z0-9.-]*$/.test(slug)&&content&&description&&tags[0]&&libs.length,'Invalid or duplicate '+file)
 agents.set(slug,{title,slug,description,tags,libs,content})
 manifest[slug]={file,front,source:hash(raw),body:hash(content),copy:hash(content),download:hash(content),filename:slug+'.md'}
}
assert.deepEqual([...agents.keys()].sort(),[...live.order].sort())
const data=live.order.map(x=>agents.get(x))
const pick=r=>r.slug
const group=(name,rows)=>({name,slug:slugify(name),ids:rows.map(pick)})
const byCount=(a,b)=>b.ids.length-a.ids.length
const categories=[...new Set(data.map(r=>r.tags[0]))].map(name=>({
 ...meta.categories.find(c=>c.name===name),...group(name,data.filter(x=>x.tags[0]===name))
})).sort(byCount)
const tools=[...new Set(data.flatMap(x=>x.libs))].map(t=>group(t,data.filter(x=>x.libs.includes(t)))).filter(g=>g.ids.length>=2).sort(byCount)
const cases=meta.cases.map(def=>{
 const keys=def.keywords.map(x=>x.toLowerCase())
 const scored=data.map(r=>{
  const text=[r.title,r.description,...r.libs].join(' ').toLowerCase()
  const cat=r.tags[0].toLowerCase().replace(/[^a-z0-9]+/g,'-')
  const score=10*Number(def.relatedCategories.includes(cat))+5*keys.filter(w=>text.includes(w)).length+3*r.libs.filter(t=>keys.includes(t.toLowerCase())).length
  return {slug:r.slug,score}
 })
 return {...def,ids:scored.filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,12).map(pick)}
})
const pairs=[]
const words=r=>r.title.toLowerCase().split(/\s+/).filter(x=>x.length>3||x==='pro')
for(const [i,a] of data.entries())for(const b of data.slice(i+1)){
 if(a.tags[0]!==b.tags[0]||!a.libs.some(t=>b.libs.includes(t))||!words(b).some(w=>words(a).includes(w)))continue
 const [left,right]=[a.slug,b.slug].sort((x,y)=>x.localeCompare(y,'en'))
 pairs.push({left,right,slug:left+'-vs-'+right,category:a.tags[0]})
}
const servers=meta.servers.map(x=>({...x,slug:slugify(x.name)}))
const rules=data.map(({title,slug,description,tags,libs})=>({title,slug,description,tags,libs}))
function fold(s){
 let a=0,b=0
 for(let i=0;i<s.length;i++){a=(Math.imul(a,31)+s.charCodeAt(i))>>>0;b=(Math.imul(b,131)+s.charCodeAt(i))>>>0}
 return [a,b]
}
const counts={agents:data.length,categories:categories.length,tools:tools.length,cases:cases.length,pairs:pairs.length,servers:servers.length,tutorials:meta.tutorials.length}
console.log(counts,warnings.length+' fallback parses',fold(JSON.stringify(data)),fold(data.map(x=>x.content).join('')))
assert.deepEqual(fold(data.map(x=>x.content).join('')),source.rolefile.bodies)
assert.deepEqual(fold(JSON.stringify(data)),source.rolefile.data)
for(const [type,items] of Object.entries({categories,tools,cases,pairs,servers})){
 assert.equal(new Set(items.map(pick)).size,items.length,type)
 if(type==='categories'||type==='tools')assert.deepEqual(items.map(g=>fold(g.ids.map(x=>live.order.indexOf(x)).join(' '))),live[type],type)
}
assert.deepEqual(cases.map(c=>c.ids.map(x=>live.order.indexOf(x))),live.cases,'use cases')
assert.deepEqual(fold(pairs.map(p=>'/agents/compare/'+p.slug+(p.slug.includes('.')?'':'/')).join(' ')),live.pairLinks,'comparison order')
fs.mkdirSync('public/data/rules',{recursive:true})
fs.mkdirSync('generated',{recursive:true})
write('public/data/rules.json',{data})
for(const rule of data){
 const path='public/data/rules/'+rule.slug
 write(path+'.json',{data:rule})
 write(path+'.md',rule.content)
}
write('generated/index.json',{rules,categories,tools,servers})
write('generated/links.json',{cases,pairs,tutorials:meta.tutorials,config:meta.config})
write('generated/manifest.json',{counts,warnings,manifest})
