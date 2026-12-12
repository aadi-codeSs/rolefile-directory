'use client'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {X,Download} from 'lucide-react'
import {fileName,platforms,type Candidate,type Pack,type Piece,type Platform} from './ports'
import {useRole} from './session'
import {download,standard,validate} from './export-client'
import {get} from './catalog'

export function Modal({title,children,close}:{title:string,children:ReactNode,close:()=>void}){
 const d=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=d.current;el?.showModal();return ()=>el?.close()},[])
 return createPortal(<dialog ref={d} className="config-modal" aria-label={title} onCancel={close} onClick={e=>{if(e.currentTarget===e.target)close()}}>
 <div><div className="modalbar"><h2>{title}</h2><button aria-label="Close dialog" className="square" onClick={close}><X size={19}/></button></div>{children}</div></dialog>,document.body)
}
export function Disclosure(){
 return <p className="disclosure">When configured, Groq receives your task and relevant catalog details on submission. Optional Supabase search receives a query vector. Leave out secrets. Drafts clear on reload.</p>
}
export function Brief({value,change,submit,invalid}:{invalid?:boolean,value:string,change:(v:string)=>void,submit?:()=>void}){
 return <label className="brief">What do you want to accomplish?
 <textarea aria-invalid={invalid||undefined} aria-describedby={invalid?'match-validation':undefined} rows={3} maxLength={2500} placeholder="For example, improve sign-in and performance in my React Native app." value={value} onChange={e=>change(e.target.value)} autoComplete="off" onKeyDown={e=>{
  if(!e.nativeEvent.isComposing&&e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();submit?.()}
 }}/></label>
}
export async function request<T>(path:'match'|'personalize',body:unknown,signal:AbortSignal):Promise<T>{
 const response=await fetch('/api/rolefile/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal,cache:'no-store',referrerPolicy:'no-referrer'})
 if(!response.ok)throw Error(response.status===429?'Too many requests. Wait a minute and retry.':response.status===400?'Check the task and platform. Remove any sensitive information.':response.status===503?'AI is unavailable. Standard files are still available.':'Request failed. Please retry.')
 return response.json()
}
export function ReviewBundle({members,p,close}:{members:Candidate[],p:Platform,close:()=>void}){
 const {privateFiles,epoch}=useRole()
 const [approved,setApproved]=useState<string[]>([]),[files,setFiles]=useState<Piece[]>([]),[sel,select]=useState(0),[failed,fail]=useState(false),[attempt,retry]=useState(0)
 const ids=members.map(m=>m.slug).join('|')
 const persona=approved.join('|')
 const [busy,wait]=useState(false)
 useEffect(()=>{
  let live=true
  const ac=new AbortController()
  fail(false);setFiles([]);select(0)
  async function make(){
   const {bundle}=await import('./archive')
   const items=await Promise.all(members.map(async member=>{
    const pack=approved.includes(member.slug)?privateFiles[member.slug+p]:await standard(member.slug,p,ac.signal)
    validate(pack,member.slug,p,approved.includes(member.slug))
    return {member,pack}
   }))
   const list=await bundle(items)
   if(live)setFiles(list)
  }
  make().catch(()=>{if(live)fail(true)})
  return ()=>{live=false;ac.abort()}
 },[ids,persona,p,attempt,members,approved,privateFiles])
 const current=files[sel]
 return <Modal title={'Review '+platforms[p]+' bundle'} close={close}>
 <p>Review the files and permissions before downloading. Setup is manual.</p>
 {members.filter(m=>privateFiles[m.slug+p]).map(m=><label className="consent" key={m.slug}><input type="checkbox" checked={approved.includes(m.slug)} onChange={e=>{setFiles([]);setApproved(e.target.checked?[...approved,m.slug]:approved.filter(s=>s!==m.slug))}}/> Include personalized {get(m.slug).title}</label>)}
 {failed?<div role="alert">Couldn’t prepare all files. <button className="btn" onClick={()=>retry(x=>x+1)}>Retry</button></div>:!current?<p role="status">Preparing files…</p>:<>
 <div className="filechoices">{files.map((f,i)=><button key={f.path} aria-pressed={sel===i} onClick={()=>select(i)}>{f.path}</button>)}</div>
 <pre className="inspect" tabIndex={0}>{current.text}</pre>
 <button className="primary" disabled={busy} onClick={async()=>{
  wait(true);const v=epoch.current
  try{const {zip}=await import('./archive');if(epoch.current===v)download(zip(files),'rolefile-'+p+'-'+(members.length>1?'team':members[0].slug)+'.zip')}
  catch{fail(true)}finally{wait(false)}
 }}><Download size={16}/>Download {members.length>1?'team':'bundle'} ZIP</button></>}
 </Modal>
}
function Personalize({pack,close}:{pack:Pack,close:()=>void}){
 const {task,edit,save,epoch}=useRole()
 const [pending,setPending]=useState(false),[error,setError]=useState(''),[draft,setDraft]=useState<Pack>(),[idx,setIdx]=useState(0)
 const [fromMatch]=useState(()=>location.hash==='#find'||location.hash==='#from-match')
 const active=useRef<AbortController|null>(null)
 useEffect(()=>()=>active.current?.abort(),[])
 async function submit(){
  if(!task.trim()||active.current)return
  const ac=new AbortController(),rev=epoch.current
  active.current=ac;setPending(true);setError('')
  try{
   const result=await request<Pack>('personalize',{task,slug:pack.slug,platform:pack.platform},ac.signal)
   validate(result,pack.slug,pack.platform,true)
   if(!ac.signal.aborted&&rev===epoch.current)setDraft(result)
  }catch(e){if(!ac.signal.aborted)setError(e instanceof Error?e.message:'Personalization unavailable.')}
  finally{active.current=null;setPending(false)}
 }
 return <Modal title={draft?'Review personalized files':'Personalize for this task'} close={close}>
 <p>{get(pack.slug).title} · {platforms[pack.platform]}</p>
 {draft?<><div className="filechoices">{draft.files.map((x,i)=><button aria-pressed={idx===i} onClick={()=>setIdx(i)} key={x.path}>{x.path}</button>)}</div>
 <pre className="inspect" tabIndex={0}>{draft.files[idx].text}</pre>
 <button className="primary" onClick={()=>{save(pack.slug,pack.platform,draft);close()}}>Use personalized files</button></>:<>
 {fromMatch?<p className="notice">{task}</p>:<Brief value={task} change={v=>{if(!pending)edit(v)}} submit={submit}/>}<Disclosure/>
 <p>Changing your task clears earlier matches and personalized files. Only this agent will be personalized.</p>
 {error&&<p role="alert">{error}</p>}
 <div className="buttons"><button className="primary" disabled={pending||!task.trim()} onClick={submit}>{pending?'Personalizing…':error?'Retry':'Preview changes'}</button>
 {!fromMatch&&<button className="btn" disabled={pending} onClick={()=>{edit('');close()}}>Clear task</button>}<button className="btn" onClick={close}>Cancel</button></div></>}
 </Modal>
}
export function ConfigTools({pack,i}:{pack:Pack,i:number}){
 const {save,file}=useRole(),[dialog,open]=useState('')
 const member={slug:pack.slug,reason:'',responsibility:get(pack.slug).title,handoff:'Return the reviewed result and outstanding checks.'}
 const close=()=>open('')
 return <div className="config-controls">
 <div className="cfg-inline">
 {pack.files.length>1&&<select aria-label="File to copy" value={i} onChange={e=>file(pack.slug,Number(e.target.value))}>{pack.files.map((f,j)=><option key={f.path} value={j}>{fileName(f.path)}</option>)}</select>}
 <button className="textlink" onClick={()=>open('setup')}>Setup & access</button>
 {pack.files.length>1&&<button className="textlink" onClick={()=>open('zip')}>Review bundle</button>}
 {pack.personalized?<><strong>Personalized</strong><button className="textlink" onClick={()=>save(pack.slug,pack.platform)}>Reset to standard</button></>:<button className="textlink" onClick={()=>open('personalize')}>Personalize for this task</button>}
 </div>
 {!!pack.warnings.length&&<p className="limits">{pack.warnings.join(' ')}</p>}
 {dialog==='personalize'&&<Personalize pack={pack} close={close}/>}
 {dialog==='zip'&&<ReviewBundle members={[member]} p={pack.platform} close={close}/>}
 {dialog==='setup'&&<Modal title={platforms[pack.platform]+' setup'} close={close}>
 <code>{pack.files[i].path}</code><ol>{pack.steps.map(s=><li key={s}>{s}</li>)}</ol>
 <h3>Tool compatibility</h3><p>Support describes the format. It does not confirm access on your device.</p>
 {pack.capabilities.map(c=><div key={c.tool} className="cap"><b>{c.tool} → {c.name}</b><span>{c.status}</span><p>{c.step}</p></div>)}
 <small>Converter {pack.version}</small></Modal>}
 </div>
}
