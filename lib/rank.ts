import type {Candidate,Finding} from './ports.ts'
type RecordMeta={slug:string,title:string,description:string,tags:string[]}
const ignored=new Set('i am im m we us me use want using with in the a an are to by can do help create building build make better on is my our app application apps and or this for of improve need fix check should what how implement project will please support work user users expert agent developer as it into up write new have review more about add design from at also task find get some all you someone'.split(' '))
const words=(s:string)=>[...new Set(s.toLowerCase().replace(/['’]/g,'').match(/[a-z0-9]+/g)?.filter(t=>t.length>1&&!ignored.has(t))||[])]
// Terms describe skills, never agent IDs. Actual owners are scored from the current catalog.
const skills=[
 ['React Native','react native','react native','Build and review the mobile client','Client changes and device checks'],
 ['authentication','authentication|authenticate|auth|oauth|login|sign in|sign-in|sso','auth|authentication|oauth','Review identity and session flows','Sign-in flow and access checks'],
 ['PostgreSQL','postgres|postgresql|supabase','postgres|postgresql','Review schema, access boundaries and queries','Schema review and migration notes'],
 ['performance','performance|slow|latency|profiling|bottleneck','performance|profiling|bottleneck','Measure bottlenecks and validate improvements','Before and after measurements'],
 ['testing','testing|automated tests|unit tests|test suite','testing|test automation|automator','Plan and verify regression coverage','Test results and outstanding risks'],
 ['accessibility','accessibility|wcag|screen reader','accessibility|wcag','Check keyboard and assistive access','Accessibility findings and retests'],
 ['landing page copy','landing page|headline|copywriting','landing page|copywriter','Draft copy for the target audience','Reviewed page copy'],
 ['documentation','documentation|readme','documentation|readme','Document the workflow and examples','Reviewed documentation'],
 ['research','market research|competitive analysis','market research|competitive','Review the market evidence','Source-backed findings']
]
const has=(s:string,term:string)=>new RegExp('\\b(?:'+term+')\\b','i').test(s)
export const skillTerms=(s:string)=>skills.filter(x=>has(s,x[1])).map(x=>x[0])
export function lexical(rules:RecordMeta[],task:string){
 const terms=words(task),needed=skills.filter(s=>has(task,s[1]))
 const all=rules.map(r=>({...r,terms:words(r.title+' '+r.description),name:r.title.toLowerCase()}))
 const idf=new Map(terms.map(t=>[t,Math.log((all.length+1)/(1+all.filter(r=>r.terms.includes(t)).length))]))
 const scored=all.map(r=>{
  const hits=terms.filter(t=>r.terms.includes(t)),label=words(r.name)
  const lexical=hits.filter(t=>hits.length>1||terms.length===1||!['machine','reader','manager','studio','data','native','specialist','engineer','pro','expert','assistant','enterprise','cloud','team'].includes(t)).reduce((sum,t)=>sum+(idf.get(t)||0)*(label.includes(t)?3:1),0)
  const scores=needed.map(s=>(has(r.name,s[2])?24:has(r.description,s[2])?13:0)+(s[0]==='performance'&&/profiling|bottleneck/i.test(r.description)?8:0))
  const exact=r.name.length>3&&task.toLowerCase().includes(r.name)?35:0
  const specialized=['expo','flutter','aws','azure','wordpress','powershell','django','graphql','laravel'].some(k=>has(r.name,k)&&!has(task,k))
  const score=(lexical+exact+Math.max(0,...scores)+scores.filter(Boolean).length*2)*(specialized?.18:1)
  return {r,hits,score,scores,lexical,specialized}
 }).sort((a,b)=>b.score-a.score)
 const team:Candidate[]=[],suggestions:Candidate[]=[]
 const coverage:{skill:string,slug:string}[]=[]
 for(const [i,skill] of needed.entries()){
  const best=scored.filter(s=>!s.specialized&&s.scores[i]&&!team.some(m=>m.slug===s.r.slug)).sort((a,b)=>b.scores[i]-a.scores[i]||b.score-a.score)[0]
  if(best&&team.length<5)coverage.push({skill:skill[0],slug:best.r.slug})
  if(best&&team.length<5)team.push({slug:best.r.slug,reason:skill[0]+' · '+skill[3].charAt(0).toLowerCase()+skill[3].slice(1)+'.',responsibility:skill[3],handoff:skill[4]})
 }
 for(const entry of scored.filter(x=>!x.specialized&&x.score>=3.5&&x.r.slug!=='penetration-tester')){
  const {r,hits}=entry
  const topics=hits.slice(0,3).join(', ')
  suggestions.push(team.find(t=>t.slug===r.slug)||{slug:r.slug,reason:'Matches '+(topics||needed.find((_,i)=>entry.scores[i])?.[0]||r.title)+' in your brief. '+r.description.split(/(?<=\.) /)[0],responsibility:r.title+' review',handoff:'Reviewed '+r.title+' recommendations and remaining checks'})
 }
 const ordered=[...team,...suggestions]
 const items=ordered.filter((v,i)=>ordered.findIndex(x=>x.slug===v.slug)===i).slice(0,6)
 const keys=team.length>1?team.map(t=>t.slug):[]
 const found:Finding=!terms.length||/^(?:help|something|improve|fix|better|agent|stuff|task|problem|website|software|code|things|whatever|\s|[.?!])+$/i.test(task.trim())?
  {status:'clarify',message:'What should the finished work do, and which technology or audience is it for?',source:'local',team:[],items:[]}:
  !items.length?
  {status:'none',message:'No credible match in this catalog. Try describing a specific deliverable or browse the directory.',source:'local',team:[],items:[]}:
  {status:'match',source:'local',message:'',items,team:keys}
 return {found,coverage,ranked:scored.filter(x=>x.score>0).map(x=>x.r.slug),baseline:scored.filter(x=>x.lexical>=3.5).sort((a,b)=>b.lexical-a.lexical).slice(0,3).map(x=>x.r.slug)}
}
