import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {defineAgent,convert} from '../lib/convert.ts'
import {targets,version,payloadPath} from '../lib/ports.ts'
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const {data}=json('public/data/rules.json'),{manifest}=json('generated/manifest.json')
const revision=json('snapshot/git.json').revision
const ids=new Set(),names=new Set(),paths=new Set(),items={},definitions={},types={},statuses={},tools=new Set()
const hash=value=>createHash('sha256').update(value).digest('hex')
for(const r of data){
 const a=defineAgent(r,manifest[r.slug],revision)
 assert(!names.has(a.native))
 names.add(a.native)
 definitions[r.slug]=a
 a.required.forEach(t=>tools.add(t))
 items[r.slug]={hash:a.hash,packages:{}}
 for(const target of targets){
  const id=r.slug+'@'+target,pack=convert(a,target),path='public'+payloadPath(r.slug,target)
  assert(!ids.has(id));ids.add(id)
  assert.deepEqual(pack,convert(a,target))
  for(const file of pack.files){
   const key=target+'/'+file.path.toLowerCase()
   assert(!paths.has(key));paths.add(key)
  }
  for(const cap of pack.capabilities)statuses[cap.status]=(statuses[cap.status]||0)+1
  types[target]=(types[target]||0)+1
  const serialized=JSON.stringify(pack)
  fs.mkdirSync(path.slice(0,path.lastIndexOf('/')),{recursive:true})
  fs.writeFileSync(path,serialized)
  items[r.slug].packages[target]=hash(serialized)
 }
}
assert.equal(ids.size,996);assert.equal(names.size,166);assert.equal(tools.size,18)
fs.writeFileSync('generated/definitions.json',JSON.stringify(definitions))
fs.writeFileSync('generated/packages.json',JSON.stringify({version,types,statuses,tools:[...tools],items}))
fs.writeFileSync('generated/release.json',JSON.stringify({version,revision,hash:hash(JSON.stringify(items)).slice(0,20)}))
fs.writeFileSync('public/data/credits.json',JSON.stringify(['directory','VoltAgent'].map(name=>fs.readFileSync('notices/'+name+'.txt','utf8'))))
console.log('Unique packages',ids.size,types,statuses)
