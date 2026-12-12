'use client'
import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Check,Copy,Download,LoaderCircle,Share2,Maximize2,X,ChevronDown,FileText,Ellipsis,ArrowUpRight,RotateCcw} from 'lucide-react'
import {type Rule,tools,canonical} from './catalog'
import {Icon} from './brand'

const cache=new Map<string,string>()
async function read(slug:string,signal?:AbortSignal){
 const existing=cache.get(slug)
 if(existing)return existing
 const response=await fetch('/data/rules/'+slug+'.json',{signal})
 if(!response.ok)throw Error('Unavailable')
 const {data}=await response.json()
 if(data?.slug!==slug||typeof data.content!=='string'||!data.content)throw Error('Invalid prompt')
 cache.set(slug,data.content)
 return data.content as string
}
export function ToolList({rule,compact=false}:{rule:Rule,compact?:boolean}){
 const got=rule.libs
 return <details className={'pop tool-pop '+(compact?'compact':'')}><summary aria-label={'Show all '+got.length+' tools for '+rule.title}>
 {got.slice(0,compact?2:3).map(t=><span key={t}>{t}</span>)}{got.length>(compact?2:3)&&<b>+{got.length-(compact?2:3)}</b>}<ChevronDown size={13}/>
 </summary><div className="popup"><div className="label">Tools · {got.length}</div>{got.map(t=>tools.some(x=>x.name===t)?<a href={'/agents/tools/'+t.toLowerCase()+'/'} key={t}>{t}<ArrowUpRight size={13}/></a>:<span key={t}>{t}</span>)}</div></details>
}
type Task='Copy prompt'|'Share link'|'Download'
function Manual({value,close}:{value:string,close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{ref.current?.showModal();ref.current?.querySelector('textarea')?.select()},[])
 return createPortal(<dialog className="manual" ref={ref} aria-label="Copy manually" onClose={close} onClick={e=>{if(e.target===e.currentTarget)ref.current?.close()}}><div className="p-6"><h2>Copy manually</h2><p>Clipboard access was blocked. Select the text and use your device’s Copy command.</p><textarea aria-label="Full text" readOnly value={value} onFocus={e=>e.target.select()}/><div className="buttons"><button className="btn" onClick={()=>ref.current?.querySelector('textarea')?.select()}>Select all</button><button className="primary" onClick={()=>ref.current?.close()}>Done</button></div></div></dialog>,document.body)
}
export function Actions({rule,content,mode='row'}:{rule:Rule,content?:string,mode?:'row'|'pane'|'page'|'icons'}){
 const [pending,setPending]=useState<Task>(),[feedback,setFeedback]=useState(''),[manual,setManual]=useState(''),[failed,setFailed]=useState<Task>()
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 useEffect(()=>()=>clearTimeout(timer.current),[])
 async function run(action:Task){
  if(pending)return
  setPending(action);setFailed(undefined);clearTimeout(timer.current);setFeedback('')
  try{
   const value=action==='Share link'?new URL(canonical(rule.slug),process.env.NEXT_PUBLIC_BASE_URL||location.origin).href:content||await read(rule.slug)
   if(action==='Download'){
    const url=URL.createObjectURL(new Blob([value],{type:'text/markdown;charset=utf-8'}))
    const a=document.createElement('a');a.href=url;a.download=rule.slug+'.md';document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
    setFeedback('Download requested · '+rule.slug+'.md')
   }else{
    try{await navigator.clipboard.writeText(value);setFeedback(action==='Share link'?'Link copied':rule.title+' prompt copied')}
    catch{setManual(value)}
   }
   timer.current=setTimeout(()=>setFeedback(''),2600)
  }catch{setFailed(action)}finally{setPending(undefined)}
 }
 const button=(task:Task,wide=false)=>{
  const Glyph=task==='Share link'?Share2:task==='Download'?Download:Copy
  const ok=task==='Copy prompt'&&feedback.endsWith('prompt copied')
  return <button className={wide?'primary':'square'} title={task} aria-label={task+' · '+rule.title} disabled={!!pending} onClick={()=>run(task)}>{pending===task?<LoaderCircle className="animate-spin" size={16}/>:ok?<Check size={16}/>:<Glyph size={16}/>}{wide&&(ok?'Copied':'Copy prompt')}</button>
 }
 return <>{mode==='row'?<><div className="rowcopy">{button('Copy prompt')}</div><details className="pop overflow-actions"><summary aria-label={'More actions for '+rule.title} className="square"><Ellipsis size={18}/></summary><div className="popup">{(['Download','Share link'] as Task[]).map(t=><button key={t} disabled={!!pending} onClick={e=>{const menu=e.currentTarget.closest('details')!;menu.open=false;menu.querySelector('summary')?.focus({preventScroll:true});run(t)}}>{t}</button>)}<a href={'/data/rules/'+rule.slug+'.md'}>Markdown</a></div></details></>:<>
 {mode==='page'&&button('Copy prompt',true)}
 {mode==='pane'?button('Copy prompt',true):<>{button('Download')}{button('Share link')}<a className="square" aria-label="View Markdown" title="View Markdown" href={'/data/rules/'+rule.slug+'.md'}><FileText size={16}/></a></>}
 </>}
 {manual&&<Manual value={manual} close={()=>setManual('')}/>}
 {(feedback||failed)&&createPortal(<div className="toast" role={failed?'alert':'status'}>{failed?<><span>Couldn’t load {rule.title}.</span><button onClick={()=>run(failed)}>Retry</button><button aria-label="Dismiss" onClick={()=>setFailed(undefined)}><X size={16}/></button></>:<><Check size={16}/>{feedback}</>}</div>,document.body)}
 </>
}
export function Prompt({content}:{content:string}){
 return <pre tabIndex={0} aria-label="Full prompt" className="prompt"><code>{content.split('\n').map((line,i,all)=><span className={'line '+(/^(#{1,4} |[^-\s].{2,65}:$)/.test(line)?'emphasis':'')} key={i} data-n={i+1}>{line}{i+1<all.length?'\n':''}</span>)}</code></pre>
}
export function Reader({rule,initial,close,restoreScroll=0}:{rule:Rule,initial?:string,close?:()=>void,restoreScroll?:number}){
 const [value,setValue]=useState(initial),[error,setError]=useState(false),[attempt,retry]=useState(0)
 useEffect(()=>{
  if(initial)return
  const ac=new AbortController()
  setError(false)
  read(rule.slug,ac.signal).then(v=>{if(!ac.signal.aborted)setValue(v)}).catch(()=>{if(!ac.signal.aborted)setError(true)})
  return ()=>ac.abort()
 },[rule.slug,initial,attempt])
 const panel=useRef<HTMLElement>(null)
 const preview=!!close
 useEffect(()=>{const p=panel.current?.querySelector('pre');if(p&&restoreScroll)p.scrollTop=restoreScroll},[restoreScroll,value])
 useEffect(()=>{
  if(!preview)return
  const fit=()=>{
   const el=panel.current
   if(el)el.style.setProperty('--space',Math.max(300,innerHeight-el.getBoundingClientRect().top-18)+'px')
  }
  fit()
  window.addEventListener('scroll',fit,{passive:true})
  window.addEventListener('resize',fit)
  const ro=new ResizeObserver(fit);ro.observe(document.body)
  return ()=>{ro.disconnect();window.removeEventListener('scroll',fit);window.removeEventListener('resize',fit)}
 },[preview])
 const Title=close?'h2':'h1'
 return <section ref={panel} aria-label={close?'Prompt preview':'Agent prompt'} className={'reader '+(close?'preview':'full')}>
 <div className="filebar"><FileText size={16}/><span className="filename">{rule.slug}.md</span>
 {close&&<><a className="square" href={canonical(rule.slug)} title="Open full page" aria-label="Open full page"><Maximize2 size={16}/></a><button className="square" onClick={close} aria-label="Close preview" title="Close preview"><X size={19}/></button></>}</div>
 <div className="reader-head"><div className="name-line"><Title>{rule.title}</Title>
 <div className="reader-actions"><Actions rule={rule} content={value} mode={close?'pane':'page'}/></div></div>
 <div className="tool-line"><ToolList rule={rule}/>{close&&<div className="mini-actions"><Actions rule={rule} content={value} mode="icons"/></div>}</div>
 </div>
 {error?<div role="alert" className="load"><RotateCcw size={28}/><h3>Couldn’t load this prompt.</h3><p>Check your connection and try again.</p><button className="btn" onClick={()=>retry(x=>x+1)}>Retry</button></div>:value?<Prompt content={value}/>:<div role="status" className="load"><LoaderCircle className="animate-spin"/>Loading {rule.title}…</div>}
 </section>
}
export function Row({rule,selected,preview,explained=false}:{rule:Rule,selected?:boolean,preview?:(r:Rule,button:HTMLButtonElement,keyboard:boolean)=>void,explained?:boolean}){
 return <article data-agent={rule.slug} className={'result '+(selected?'selected ':'')+(explained?'explained':'')}>
 <div className="agent-icon"><Icon slug={rule.slug} group={rule.tags[0]} size={25}/></div>
 <div className="row-body"><h3><a id={'link-'+rule.slug} href={canonical(rule.slug)} aria-current={selected?'true':undefined}>{rule.title}</a></h3>
 <p>{rule.description}</p>
 <div className="row-foot"><ToolList rule={rule} compact/>
 {preview&&<button className="show-preview" id={'preview-'+rule.slug} aria-pressed={selected} onClick={e=>preview(rule,e.currentTarget,e.detail===0)}>{selected?'Viewing':'Preview'}<ArrowUpRight size={14}/></button>}
 </div></div>
 <div className="row-actions"><Actions rule={rule}/></div>
 </article>
}
