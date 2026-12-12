'use client'
import {useState,useEffect,useRef} from 'react'
import {ArrowLeft,ArrowRight,Check,Plus,Users,LoaderCircle} from 'lucide-react'
import {Brief,Disclosure,request,ReviewBundle} from './config-ui'
import {useRole} from './session'
import {get,rules,type Rule} from './catalog'
import {platforms,setupHint,type Finding} from './ports'
import {Reader,Row} from './actions'

export const wide='(min-width: 980px) and (min-height: 401px)'
type Props={requireAI:(missing:boolean)=>void,visible:boolean,search:()=>void,desktop:boolean}
export function Finder({visible,search,desktop,requireAI}:Props){
 const {task,edit,active,platform,variant,revision,draftId}=useRole()
 const [result,set]=useState<{v:number,data:Finding}>(),[busy,wait]=useState(false),[problem,fail]=useState('')
 const [invalid,validate]=useState<'task'|'platform'|null>(null)
 useEffect(()=>{
  if(platform&&invalid==='platform')validate(null)
  requireAI(invalid==='platform'&&!platform&&visible)
 },[platform,invalid,visible,requireAI])
 const [selected,choose]=useState(''),[members,team]=useState<string[]>([]),[review,show]=useState(false)
 const [full,read]=useState(''),[closed,close]=useState(false),[recovered,recover]=useState(false)
 const [position,restore]=useState(0)
 const fresh=useRef(!task)
 const entry=useRef({top:0,focus:'',reader:0}),run=useRef<AbortController|null>(null)
 const found=result?.v===draftId?result.data:undefined
 const items=found?.items||[],item=items.find(c=>c.slug===selected)||items[0]
 const chosen=members.flatMap(slug=>items.filter(x=>x.slug===slug))
 const open=desktop&&!closed&&!!item
 function reset(text:string){
  validate(null)
  run.current?.abort();run.current=null;wait(false);fail('');edit(text);set(undefined);choose('');team([]);show(false);restore(0);recover(false)
 }
 useEffect(()=>{
  if(location.hash==='#find'&&fresh.current)recover(true)
  return ()=>{run.current?.abort()}
 },[]) // Initial state belongs only to this document.
 useEffect(()=>{
  const historyChange=()=>{
   if(history.state?.roleRead&&location.hash==='#from-match'&&found){
    read(history.state.roleRead);window.scrollTo(0,0)
   }else if(full){read('');restore(entry.current.reader);requestAnimationFrame(()=>requestAnimationFrame(()=>{
    window.scrollTo(0,entry.current.top)
    document.getElementById(entry.current.focus)?.focus({preventScroll:true})
   }))}
  }
  const escape=(e:KeyboardEvent)=>{
   if(!visible||e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open]')||e.isComposing)return
   if(full){history.back();return}
   if(open&&item&&!document.activeElement?.matches('textarea,input,select')){close(true);document.getElementById('preview-'+item.slug)?.focus()}
  }
  window.addEventListener('popstate',historyChange);window.addEventListener('keydown',escape)
  return ()=>{window.removeEventListener('popstate',historyChange);window.removeEventListener('keydown',escape)}
 },[found,full,visible,open,item])
 async function submit(){
  if(run.current)return
  if(!task.trim()||!platform){
   fail('');recover(false)
   validate(!task.trim()?'task':'platform')
   document.querySelector<HTMLElement>(!task.trim()?'.finder textarea':'.mode-line select')?.focus()
   return
  }
  validate(null)
  const ac=new AbortController(),v=revision.current
  run.current=ac;wait(true);fail('');recover(false);variant(true);close(false);restore(0)
  try{
   let data:Finding
   try{
    data=await request<Finding>('match',{task,platform},ac.signal)
   }catch(e){
    if(ac.signal.aborted)return
    if(e instanceof Error&&e.message.startsWith('Check the task'))throw e
    const {lexical}=await import('./rank')
    data={...lexical(rules,task).found,note:(e instanceof Error&&e.message.startsWith('Too many')?e.message:'The matching service could not be reached.')+' Showing local keyword matches.'}
   }
   if(ac.signal.aborted||v!==revision.current)return
   if(!Array.isArray(data.items)||!data.items.every(x=>get(x.slug)&&typeof x.reason==='string')||!Array.isArray(data.team))throw Error('Invalid response. Please retry.')
   set({data,v});choose(data.items[0]?.slug||'');team(data.items.length?[data.items[0].slug]:[])
   if(!matchMedia(wide).matches)requestAnimationFrame(()=>document.querySelector('.match-source')?.scrollIntoView({block:'start'}))
  }catch(e){if(!ac.signal.aborted)fail(e instanceof Error?e.message:'Please retry.')}
  finally{if(run.current===ac){run.current=null;wait(false)}}
 }
 function inspect(slug:string,focus:string){
  entry.current={top:scrollY,focus,reader:document.querySelector('.preview pre')?.scrollTop||0}
  history.pushState({roleRead:slug},'','/'+slug+'/#from-match')
  read(slug);requestAnimationFrame(()=>{window.scrollTo(0,0);document.getElementById('find-back')?.focus({preventScroll:true})})
 }
 function preview(r:Rule,button:HTMLButtonElement,keyboard:boolean){
  choose(r.slug);close(false);restore(0)
  if(!matchMedia(wide).matches)inspect(r.slug,button.id)
  else if(keyboard)requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.preview .primary')?.focus({preventScroll:true}))
 }
 if(!visible)return null
 if(full&&get(full))return <div className="match-read"><button className="back" id="find-back" onClick={()=>history.back()}><ArrowLeft size={16}/>Back to matches</button><Reader rule={get(full)}/></div>
 const editDraft=()=>{document.querySelector<HTMLTextAreaElement>('.finder textarea')?.focus();document.querySelector('.mode-line')?.scrollIntoView({block:'start'})}
 return <section className="finder" aria-label="Find my agent">
 <div className="task-area"><Brief invalid={invalid==='task'} value={task} change={reset} submit={submit}/>
 <div className="submit-line"><div><Disclosure/>{!!task&&<button className="textlink" onClick={()=>reset('')}>Clear task</button>}</div>
 <button className="primary find-submit" onClick={submit} disabled={busy}>{busy?<LoaderCircle className="animate-spin" size={16}/>:null}{busy?'Matching…':'Find matches'}<ArrowRight size={16}/></button></div></div>
 {invalid&&<p className="notice input-error" id="match-validation" role="alert">{invalid==='task'?'Describe the task first.':'Choose an AI platform to continue.'}</p>}
 {recovered&&<p role="status" className="notice">Private drafts expire on reload. Enter a new task to find matches.</p>}
 {problem&&<div role="alert" className="notice">{problem} <button className="textlink" onClick={submit}>Retry</button></div>}
 {busy&&<p className="notice" role="status">Checking skills and tool requirements… <button className="textlink" onClick={()=>{run.current?.abort();run.current=null;wait(false)}}>Cancel</button></p>}
 {found&&!busy&&<>
 <div className="match-source" role="status"><b>{found.source==='ai'?'AI-ranked':'Local keyword matches'}</b>{found.note&&<span>{found.note}</span>}{found.note&&!found.note.includes('not configured')&&<button className="textlink" onClick={submit}>Retry</button>}</div>
 {found.status!=='match'?<div className="notice"><h2>{found.message}</h2><button className="btn" onClick={editDraft}>Edit task</button> <button className="btn" onClick={search}>Search agents</button></div>:<>
 <div className={'split recommendations '+(open?'open':'')} onClick={e=>{
  const a=(e.target as HTMLElement).closest<HTMLAnchorElement>('.result h3 a,.preview [title="Open full page"]')
  if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey)return
  e.preventDefault();inspect(a.pathname.split('/')[1],a.id||'preview-'+item.slug)
 }}>
 <div><div className="group-head"><h2>Best match</h2><button className="textlink" onClick={editDraft}>Edit task</button></div>
 {active&&<p className="hint-match">{platforms[active]} · {setupHint(active)}</p>}
 {items.map((m,index)=>{
 const inTeam=members.includes(m.slug)
 return <div key={m.slug}>
 {index===1&&found.team.length>1&&<div className="team-block"><h3><Users size={17}/>Recommended team</h3>
 {found.team.map(slug=>{const role=items.find(c=>c.slug===slug);return role&&<p key={slug}><button className="textlink" id={'member-'+slug} onClick={()=>{choose(slug);close(false);if(!desktop)inspect(slug,'member-'+slug)}}>{get(slug).title}</button> · {role.responsibility}</p>})}
 <div className="team-buttons"><button className="btn" onClick={()=>team(found.team)}>Select team</button><button className="textlink" onClick={()=>team([items[0].slug])}>Best match only</button>{active&&chosen.length>1&&<button className="btn" onClick={()=>show(true)}>Review team ({chosen.length})</button>}</div></div>}
 {index===1&&<h2 className="alt-heading">Alternatives</h2>}
 <Row explained selected={open&&item.slug===m.slug} rule={get(m.slug)} reason={m.reason} preview={preview} extra={items.length>1&&<button className="team-toggle" aria-pressed={inTeam} onClick={()=>team(inTeam?members.filter(x=>x!==m.slug):[...members,m.slug])}>{inTeam?<Check size={14}/>:<Plus size={14}/>}{inTeam?'Selected · Remove':'Add to team'}</button>}/>
 </div>})}
 {items.length>1&&<aside className="team-block selection"><h3>Your selection · {chosen.length}</h3>
 {chosen.map((m,i)=><p key={m.slug}>{i+1}. <strong>{get(m.slug).title}</strong> · {m.handoff}</p>)}
 {chosen.length>0&&<p>Final review · {get(chosen.at(-1)!.slug).title}</p>}
 {active?<button className="primary" disabled={!chosen.length} onClick={()=>show(true)}>Review {chosen.length>1?'team':'bundle'} · {platforms[active]}</button>:<p>Select Adapted to review and download files.</p>}</aside>}
 </div>
 {open&&<Reader key={item.slug} restoreScroll={position} rule={get(item.slug)} close={()=>{close(true);document.getElementById('preview-'+item.slug)?.focus()}}/>}
 </div>
 {review&&active&&<ReviewBundle members={chosen} p={active} close={()=>show(false)}/>}</>}
 </>}
 </section>
}
