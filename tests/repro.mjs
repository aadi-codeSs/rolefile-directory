// Pass two independent build roots. The catalog must agree byte for byte.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const roots=process.argv.slice(2)
assert.ok(roots.length>=2&&new Set(roots.map(p=>path.resolve(p))).size===roots.length)
const sha=b=>createHash('sha256').update(b).digest('hex')
const reports=[]
for(const root of roots){
 const read=p=>fs.readFileSync(path.join(root,p))
 const manifest=read('generated/packages.json')
 const index=JSON.parse(manifest)
 const combined=createHash('sha256')
 let pairs=0
 for(const [slug,agent] of Object.entries(index.items)){
  for(const [platform,h] of Object.entries(agent.packages)){
   const bytes=read('public/data/exports/'+index.version+'/'+slug+'/'+platform+'.json')
   assert.equal(sha(bytes),h,slug+'/'+platform)
   combined.update(bytes);pairs++
  }
 }
 assert.equal(pairs,996)
 const hashes={packages:combined.digest('hex'),manifest:sha(manifest),definitions:sha(read('generated/definitions.json')),originalManifest:sha(read('generated/manifest.json'))}
 if(reports.length)assert.deepEqual(hashes,reports[0].hashes)
 reports.push({build:read('.next/BUILD_ID').toString().trim(),pairs,hashes})
}
assert.equal(new Set(reports.map(r=>r.build)).size,roots.length)
fs.writeFileSync('evidence/reproducibility.json',JSON.stringify(reports,null,2))
console.log(reports.length,'builds agree across 996 pairs',reports[0].hashes.packages)
