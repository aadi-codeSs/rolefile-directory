// An independent oracle for order, grouping and route discovery.
// This module reads only the pinned input files and live observation.
// It has no dependency on the application, importer or generated data.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const json=name=>JSON.parse(fs.readFileSync('snapshot/'+name+'.json','utf8'))
const git=json('git'), capture=json('live')
const items={}
for(const path of Object.keys(git.shas)){
 const md=fs.readFileSync(path.replace('content/','snapshot/raw/'),'utf8')
 const slug=/^name: (.+)$/m.exec(md)[1].trim()
 const libs=/^tools: (.+)$/m.exec(md)[1].split(',').map(s=>s.trim())
 const tag=git.folders[path.split('/')[1]]
 assert(!items[slug])
 items[slug]={slug,tag,libs}
}
export const expected=capture.order.map(id=>items[id])
export const catNames=['Language Specialists','Quality & Security','Business & Product','Infrastructure','Developer Experience','Specialized Domains','Core Development','Data & AI','Meta Orchestration','Research & Analysis']
export const toolNames=['Read','Glob','Grep','Write','Edit','Bash','WebFetch','WebSearch']
export const useCases=['api-development','testing-automation','security-audit','code-review','data-pipeline','frontend-development','mobile-development','database-design','performance-optimization','documentation']
export const catIds=catNames.map(c=>expected.filter(r=>r.tag===c).map(r=>r.slug))
export const toolIds=toolNames.map(t=>expected.filter(r=>r.libs.includes(t)).map(r=>r.slug))
export const caseIds=capture.cases.map(group=>group.map(i=>capture.order[i]))
// Build the candidate graph by token postings and materialize in observation order.
const index=new Map(),pairs=new Map()
for(const [i,record] of expected.entries()){
 for(const token of record.slug.split('-')){
  if(token.length<4&&token!=='pro')continue
  const key=record.tag+'|'+token
  if(!index.has(key))index.set(key,[])
  for(const j of index.get(key)){
   if(j>=i||!expected[j].libs.some(t=>record.libs.includes(t)))continue
   const orient=[expected[j].slug,record.slug].sort((a,b)=>a.localeCompare(b,'en'))
   pairs.set(j*expected.length+i,'agents/compare/'+orient.join('-vs-'))
  }
  index.get(key).push(i)
 }
}
export const pairPaths=[...pairs].sort(([a],[b])=>a-b).map(entry=>entry[1])
assert.equal(pairPaths.length,212)
export function related(slug){
 const r=items[slug],scores=new Map()
 for(const sibling of expected){
  if(sibling.slug===slug)continue
  const inCommon=new Set(r.libs.filter(t=>sibling.libs.includes(t)))
  scores.set(sibling.slug,Number(r.tag===sibling.tag)*5+inCommon.size)
 }
 return [...scores].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([key])=>'/'+key+'/')
}

