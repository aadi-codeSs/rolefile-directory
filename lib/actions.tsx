'use client'
import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Check,Copy,Download,LoaderCircle,Share2,Maximize2,X,ChevronDown,FileText,Ellipsis,ArrowUpRight,RotateCcw} from 'lucide-react'
import {type Rule,tools,canonical} from './catalog'
import {Icon} from './brand'

import {Picker,Variant,useRole,useSelection} from './session'
import {copyLabel,fileName,platforms,mapTools} from './ports'
import {resolve,download,type Resolved} from './export-client'
import {ConfigTools} from './config-ui'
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
type Props={rule:Rule,ready?:Resolved,mode?:'row'|'pane'|'page'|'icons'}
export function Actions(props:Props){
 const selection=useSelection(props.rule.slug)
 return <ActionSet key={selection.key} {...props}/>
}
function ActionSet({rule,ready,mode='row'}:Props){
 const {active,i,pack,epoch}=useSelection(rule.slug)
 const label=copyLabel(active,i)
 const mounted=useRef(true)
 useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[])

 const [pending,setPending]=useState<Task>(),[feedback,setFeedback]=useState(''),[manual,setManual]=useState(''),[failed,setFailed]=useState<Task>()
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 useEffect(()=>()=>clearTimeout(timer.current),[])
 async function run(action:Task){
  if(pending)return
  const seq=epoch.current,valid=()=>mounted.current&&epoch.current===seq
  setPending(action);setFailed(undefined);clearTimeout(timer.current);setFeedback('')
  try{
   const data=action==='Share link'?undefined:ready||await resolve(rule.slug,active,i,pack)
   if(!valid())return
   const value=data?data.piece.text:new URL(canonical(rule.slug),process.env.NEXT_PUBLIC_BASE_URL||location.origin).href
   if(action==='Download'&&data){
    const name=fileName(data.piece.path)
    download(new Blob([value],{type:data.piece.mime+';charset=utf-8'}),name)
    setFeedback('Download requested · '+name)
   }else{
    try{await navigator.clipboard.writeText(value);if(!valid())return;setFeedback(action==='Share link'?'Link copied':active?platforms[active]+' · '+fileName(data!.piece.path)+' copied':rule.title+' prompt copied')}
    catch{if(valid())setManual(value)}
   }
   timer.current=setTimeout(()=>setFeedback(''),2600)
  }catch{if(valid())setFailed(action)}finally{setPending(undefined)}
 }
 const button=(task:Task,wide=false)=>{
  const Glyph=task==='Share link'?Share2:task==='Download'?Download:Copy
  const ok=task==='Copy prompt'&&feedback.endsWith(' copied')&&feedback!=='Link copied'
  const text=task==='Copy prompt'?label:task
  const title=active&&task!=='Share link'?text+' · '+platforms[active]+(active==='chatgpt'?' · '+['Instructions.txt','Setup.txt','Reference.md'][i]:'')+(pack?' · Personalized':''):text
  return <button className={wide?'primary':'square'} title={title} aria-label={title+' · '+rule.title} disabled={!!pending||!!(active&&mode!=='row'&&!ready&&task!=='Share link')} onClick={()=>run(task)}>{pending===task?<LoaderCircle className="animate-spin" size={16}/>:ok?<Check size={16}/>:<Glyph size={16}/>}{wide&&(ok?'Copied':label)}</button>
 }
 return <>{mode==='row'?<><div className="rowcopy">{button('Copy prompt')}</div><details className="pop overflow-actions"><summary aria-label={'More actions for '+rule.title} className="square"><Ellipsis size={18}/></summary><div className="popup">{(['Download','Share link'] as Task[]).map(t=><button key={t} disabled={!!pending} onClick={e=>{const menu=e.currentTarget.closest('details')!;menu.open=false;menu.querySelector('summary')?.focus({preventScroll:true});run(t)}}>{t}{active&&t==='Download'?' · '+platforms[active]:''}</button>)}<a href={'/data/rules/'+rule.slug+'.md'}>{active?'Original Markdown':'Markdown'}</a></div></details></>:<>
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
type ReaderProps={rule:Rule,initial?:string,close?:()=>void,restoreScroll?:number}
export function Reader(props:ReaderProps){
 const {key}=useSelection(props.rule.slug)
 return <Reading {...props} key={key}/>
}
function Reading({rule,initial,close,restoreScroll=0}:ReaderProps){
 const {active,i,pack}=useSelection(rule.slug)
 const [data,setValue]=useState<Resolved|undefined>(!active&&initial?{piece:{text:initial,mime:'text/markdown',path:rule.slug+'.md'}}:undefined),[error,setError]=useState(false),[attempt,retry]=useState(0)
 const value=data?.piece.text
 useEffect(()=>{
  if(!active&&initial)return
  const ac=new AbortController()
  setError(false)
  resolve(rule.slug,active,i,pack,initial,ac.signal).then(v=>{if(!ac.signal.aborted)setValue(v)}).catch(()=>{if(!ac.signal.aborted)setError(true)})
  return ()=>ac.abort()
 },[rule.slug,initial,attempt,active,i,pack])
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
 <div className="filebar"><FileText size={16}/><span className="filename">{active?(data?fileName(data.piece.path):platforms[active]):rule.slug+'.md'}</span>
 {!close&&<Picker short/>}<Variant/>
 {close&&<><a className="square" id={'open-'+rule.slug} href={canonical(rule.slug)} title="Open full page" aria-label="Open full page"><Maximize2 size={16}/></a><button className="square" onClick={close} aria-label="Close preview" title="Close preview"><X size={19}/></button></>}</div>
 <div className="reader-head"><div className="name-line"><Title>{rule.title}</Title>
 <div className="reader-actions"><Actions rule={rule} ready={data} mode={close?'pane':'page'}/></div></div>
 <div className="tool-line"><ToolList rule={rule}/>{active&&<span className="target">{platforms[active]}</span>}{close&&<div className="mini-actions"><Actions rule={rule} ready={data} mode="icons"/></div>}</div>
 {data?.pack&&<ConfigTools pack={data.pack} i={i}/>}
 </div>
 {error?<div role="alert" className="load"><RotateCcw size={28}/><h3>Couldn’t load this prompt.</h3><p>Check your connection and try again.</p><button className="btn" onClick={()=>retry(x=>x+1)}>Retry</button></div>:value?<Prompt content={value}/>:<div role="status" className="load"><LoaderCircle className="animate-spin"/>Loading {rule.title}…</div>}
 </section>
}
export function Row({rule,selected,preview,explained=false,reason,extra}:{reason?:string,extra?:React.ReactNode,rule:Rule,selected?:boolean,preview?:(r:Rule,button:HTMLButtonElement,keyboard:boolean)=>void,explained?:boolean}){
 const {active}=useRole()
 const selection=useSelection(rule.slug)
 const partial=active&&mapTools(rule.slug,rule.libs,active).some(c=>c.status!=='supported')
 return <article data-agent={rule.slug} className={'result '+(selected?'selected ':'')+(explained?'explained':'')}>
 <div className="agent-icon"><Icon slug={rule.slug} group={rule.tags[0]} size={25}/></div>
 <div className="row-body"><h3><a id={'link-'+rule.slug} href={canonical(rule.slug)} aria-current={selected?'true':undefined}>{rule.title}</a></h3>
 <p>{reason||rule.description}</p>{active&&<div className="row-target">{platforms[active]}{active==='chatgpt'?' · '+['Instructions.txt','Setup.txt','Reference.md'][selection.i]:''}{selection.pack?' · Personalized':''}{partial?' · Check access':''}</div>}
 <div className="row-foot"><ToolList rule={rule} compact/>
 {preview&&<button className="show-preview" id={'preview-'+rule.slug} aria-pressed={selected} onClick={e=>preview(rule,e.currentTarget,e.detail===0)}>{selected?'Viewing':'Preview'}<ArrowUpRight size={14}/></button>}
 </div>{extra}</div>
 <div className="row-actions"><Actions rule={rule}/></div>
 </article>
}
