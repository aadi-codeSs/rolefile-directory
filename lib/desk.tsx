'use client'
import {useState,useEffect,useRef,useLayoutEffect} from 'react'
import {ArrowUpRight,ChevronRight,ChevronLeft,Search,X,LayoutGrid,GitCompareArrows,Boxes,Wrench,BookOpen,ArrowLeft,Plus,ChevronDown,SlidersHorizontal} from 'lucide-react'
import {rules,servers,categories,tools,type Rule,get,serverMatches,contribute,docs} from './catalog'
import {categoriesIcons, Icon, Stack} from './brand'
import {Finder} from './finder'
import {Picker} from './session'
import {Row,Reader} from './actions'

const wide='(min-width: 980px) and (min-height: 401px)'
export function Back({fallback='/agents/',label='All agents'}:{fallback?:string,label?:string}){
 const [previous,setPrevious]=useState('')
 const [lost,expire]=useState(false)
 useEffect(()=>{expire(location.hash==='#from-match')},[])

 useEffect(()=>{if(document.referrer&&new URL(document.referrer).origin===location.origin&&history.length>1)setPrevious(document.referrer)},[])
 if(lost)return <p className="notice">This tab was reloaded. Your private task was cleared. <a className="textlink" href="/#find">Find my agent</a></p>
 return <a className="back" href={previous||fallback} onClick={e=>{if(previous&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();history.back()}}}><ArrowLeft size={16}/>{previous?'Back to results':label}</a>
}

function useQuery(){
 const [query,setQuery]=useState('')
 useLayoutEffect(()=>{
  function sync(){setQuery(new URLSearchParams(location.search).get('q')||'')}
  sync();window.addEventListener('popstate',sync)
  return ()=>window.removeEventListener('popstate',sync)
 },[])
 useLayoutEffect(()=>{
  if(query===(new URLSearchParams(location.search).get('q')||'')&&location.hash!=='#find')
   document.documentElement.removeAttribute('data-query-pending')
 },[query])
 function change(q:string,hash=''){
  const u=new URL(location.href)
  if(q)u.searchParams.set('q',q);else u.searchParams.delete('q')
  u.hash=hash
  if(hash||!query||!q)history.pushState(null,'',u)
  else history.replaceState(null,'',u)
  setQuery(q)
 }
 return [query,change] as const
}
const targets='.result h3 a,.match a,.server-card'
function navigate(e:KeyboardEvent){
 if(e.defaultPrevented||!['ArrowDown','ArrowUp'].includes(e.key)||e.altKey||e.metaKey||e.ctrlKey)return
 const nodes=Array.from(document.querySelectorAll<HTMLAnchorElement>(targets))
 const i=nodes.findIndex(n=>n===document.activeElement)
 if(i<0)return
 e.preventDefault()
 if(i===0&&e.key==='ArrowUp')document.getElementById('catalog-search')?.focus()
 else {
  const next=nodes[i+(e.key==='ArrowDown'?1:-1)]
  if(next){
   next.focus({preventScroll:true})
   next.scrollIntoView({block:'nearest'})
  }
 }
}
function SearchBar({q,change,server=false}:{q:string,change:(s:string)=>void,server?:boolean}){
 const input=useRef<HTMLInputElement>(null)
 const hint=server?'Filter MCP servers':'Search agents, tools, or MCP servers'
 useEffect(()=>{
  const focus=(e:KeyboardEvent)=>{if(!e.isComposing&&!document.querySelector('details.pop[open]')&&window.getSelection()?.isCollapsed&&e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName||'')){e.preventDefault();input.current?.focus()}}
  window.addEventListener('keydown',focus);window.addEventListener('keydown',navigate)
  return ()=>{window.removeEventListener('keydown',focus);window.removeEventListener('keydown',navigate)}
 },[])
 return <div className="search" role="search"><Search size={21}/><input type="text" autoComplete="off" id="catalog-search" aria-label={hint} placeholder={hint} value={q} onChange={e=>change(e.target.value)} ref={input} onKeyDown={e=>{
 if(e.nativeEvent.isComposing)return
 if(e.key==='Escape'&&q){e.preventDefault();change('')}
 if(e.key==='Enter'||e.key==='ArrowDown'){const el=document.querySelector<HTMLAnchorElement>(targets);if(el){e.preventDefault();el.focus();if(e.key==='Enter')el.click()}}
 }}/>{q?<button className="square" aria-label="Clear search" onClick={()=>{change('');input.current?.focus()}}><X size={19}/></button>:<kbd>/</kbd>}</div>
}
function NoMatches({clear}:{clear:()=>void}){return <div className="load empty"><Search size={27}/><h2>No results found</h2><p>Try a shorter phrase or a different name.</p><button className="btn" onClick={()=>{clear();document.getElementById('catalog-search')?.focus()}}>Clear search</button></div>}
export function Servers(){
 const [q,change]=useQuery()
 useEffect(()=>{
  const key=()=> 'mcp:'+location.href
  const save=()=>{try{sessionStorage.setItem(key(),JSON.stringify({scroll:scrollY,focus:document.activeElement?.id}))}catch{}}
  const nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
  if(nav?.type==='back_forward'||nav?.type==='reload')try{
   const state=JSON.parse(sessionStorage.getItem(key())||'null')
   if(state)requestAnimationFrame(()=>{document.getElementById(state.focus)?.focus({preventScroll:true});window.scrollTo(0,state.scroll)})
  }catch{}
  window.addEventListener('pagehide',save)
  return ()=>window.removeEventListener('pagehide',save)
 },[])
 const matches=servers.filter(s=>serverMatches(s,q))
 return <><div className="intro"><h1>MCP servers</h1><p>Connect Claude Code to databases, design files and developer tools.</p><SearchBar q={q} change={change} server/></div>
 <div className="label my-5" role="status">{matches.length} of {servers.length} servers</div><div className="server-grid">
 {matches.map(s=><a className="server-card" id={"server-"+s.slug} key={s.slug} href={'/mcp/'+s.slug+'/'}><div><Icon slug={s.slug} size={32}/><h2>{s.name}</h2><ArrowUpRight className="ml-auto" size={17}/></div><p>{s.description}</p></a>)}</div>
 {!matches.length&&<NoMatches clear={()=>change('')}/>}</>
}
function Strip(){
 const track=useRef<HTMLDivElement>(null)
 const [start,setStart]=useState(true),[end,setEnd]=useState(false)
 function scroll(dir:number){track.current?.scrollBy({left:dir*track.current.clientWidth*.72,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
 return <section className="strip" aria-label="MCP servers"><a className="strip-title" href="/mcp/">MCP servers</a>
 {!start&&<button className="small" onClick={()=>scroll(-1)} aria-label="Previous servers"><ChevronLeft size={16}/></button>}
 <div className="track" ref={track} onScroll={e=>{const el=e.currentTarget;setStart(el.scrollLeft<2);setEnd(el.scrollLeft+el.clientWidth>=el.scrollWidth-2)}}>
 {servers.map(s=><a key={s.slug} href={'/mcp/'+s.slug+'/'}><Icon slug={s.slug} size={17}/>{s.name}</a>)}</div>
 <button disabled={end} className="small" aria-label="Next servers" onClick={()=>scroll(1)}><ChevronRight size={17}/></button>
 <a className="viewall" href="/mcp/">View all <ArrowUpRight size={15}/></a></section>
}
export function Rail({active='',jump}:{active?:string,jump?:(s:string)=>void}){
 return <aside className="rail" aria-label="Directory">
 <a className={'rail-link all '+(!active?'on':'')} href="/agents/"><LayoutGrid size={17}/>All agents <span>{rules.length}</span></a>
 <h2 className="label">Categories</h2>
 <nav aria-label="Categories">{categories.map((c,i)=>{const Glyph=categoriesIcons[i];return <a className={'rail-link '+(active===c.slug?'on':'')} id={'jump-'+c.slug} key={c.slug} href={jump?'#'+c.slug:'/agents/'+c.slug+'/'} onClick={jump?e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();jump(c.slug)}}:undefined}><Glyph size={16}/>{c.name}<span>{c.ids.length}</span></a>})}</nav>
 <div className="browse"><h2 className="label">Browse by</h2><a className="rail-link" href="/agents/tools/"><Wrench size={16}/>Tools<span>{tools.length}</span></a><a className="rail-link" href="/agents/for/"><Boxes size={16}/>Use cases<span>10</span></a><a className="rail-link" href="/agents/compare/"><GitCompareArrows size={16}/>Compare</a></div>
 <a className="rail-link submit" href={contribute}><Plus size={16}/>Submit an agent<ArrowUpRight size={14}/></a>
 </aside>
}
type Resume={focus?:string,scroll:number,reader:number,selected:string,visible:number,closed:boolean}
export function Desk({all=false}:{all?:boolean}){
 const [q,change]=useQuery()
 const [visible,setVisible]=useState(6),[selected,setSelected]=useState(''),[closed,setClosed]=useState(false),[active,setActive]=useState(''),[desktop,setDesktop]=useState(true)
 const [restoreScroll,setRestoreScroll]=useState(0)
 const [finding,find]=useState(false)
 const [needsAI,requireAI]=useState(false)
 useLayoutEffect(()=>{
  if(finding)document.documentElement.removeAttribute('data-query-pending')
 },[finding])
 const prior=useRef('')
 function switchMode(next:boolean){
  if(next===finding)return
  if(next){
   remember();prior.current=location.href;setRestoreScroll(snapshot().reader)
   history.pushState({find:true},'','#find')
  }else history.pushState({desk:{...snapshot(),reader:restoreScroll}},'',prior.current||location.pathname+location.search)
  find(next)
  requestAnimationFrame(()=>document.querySelector<HTMLElement>(next?'.finder textarea':'#catalog-search')?.focus({preventScroll:true}))
 }
 const last=useRef<HTMLButtonElement|null>(null),sentinel=useRef<HTMLDivElement>(null)
 const matches=categories.map(c=>({...c,ids:c.ids.filter(id=>[get(id).title,get(id).description].some(s=>s.toLowerCase().includes(q.toLowerCase())))})).filter(c=>c.ids.length)
 const list=matches.flatMap(c=>c.ids),chosen=list.includes(selected)?selected:list[0]
 const showing=!!chosen&&desktop&&!closed
 const serverList=q?servers.filter(s=>serverMatches(s,q)):[],toolList=q?tools.filter(t=>t.name.toLowerCase().includes(q.toLowerCase())):[]
 const count=list.length+serverList.length+toolList.length
 function snapshot():Resume{
  return {scroll:scrollY,focus:document.activeElement?.id,reader:document.querySelector('.preview pre')?.scrollTop||0,selected:chosen,visible,closed}
 }
 function remember(){history.replaceState({desk:snapshot()},'',location.href)}
 function update(value:string){if(!q||!value)remember();change(value);setRestoreScroll(0);setActive('');setSelected('');setClosed(false);setVisible(6)}
 function jump(slug:string){
  if(finding)find(false);else remember();change('',slug);setRestoreScroll(0)
  setActive(slug);setVisible(categories.length);setSelected(categories.find(c=>c.slug===slug)!.ids[0]);setClosed(false)
  requestAnimationFrame(()=>{const el=document.getElementById(slug);el?.scrollIntoView();el?.focus({preventScroll:true})})
 }
 function select(r:Rule,button:HTMLButtonElement,keyboard:boolean){
  setRestoreScroll(0);setSelected(r.slug);last.current=button;setClosed(false)
  if(!matchMedia(wide).matches){button.focus({preventScroll:true});location.assign('/'+r.slug+'/')}
  else if(keyboard)requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.preview .primary')?.focus({preventScroll:true}))
 }
 function close(){
  setClosed(true);const btn=last.current?.isConnected&&last.current.id==='preview-'+chosen?last.current:document.getElementById('preview-'+chosen);btn?.focus({preventScroll:true});requestAnimationFrame(()=>btn?.scrollIntoView({block:"nearest"}))
 }
 useEffect(()=>{
  const media=matchMedia(wide),resize=()=>setDesktop(media.matches)
  resize();media.addEventListener('change',resize)
  let frame=0
  function sync(event?:Event){
   cancelAnimationFrame(frame)
   if(location.hash==='#find'||location.hash==='#from-match'){find(true);return}
   find(false)
   const slug=location.hash.slice(1),cat=categories.find(c=>c.slug===slug)
   const nav=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
   let saved:Resume|undefined=history.state?.desk
   if(!event&&(nav?.type==='back_forward'||nav?.type==='reload')){
    try{saved=JSON.parse(sessionStorage.getItem('desk:'+location.href)||'null')||saved}catch{}
   }
   setActive(cat?.slug||'')
   setVisible(saved?.visible??(cat?categories.length:6))
   setClosed(saved?.closed??false);setSelected(saved?.selected??cat?.ids[0]??'');setRestoreScroll(saved?.reader||0)
   frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
    if(saved){
     if(saved.focus)document.getElementById(saved.focus)?.focus({preventScroll:true})
     window.scrollTo(0,saved.scroll)
    }else if(cat)document.getElementById(slug)?.scrollIntoView()
   })})
  }
  sync();window.addEventListener('popstate',sync);window.addEventListener('hashchange',sync)
  return ()=>{cancelAnimationFrame(frame);media.removeEventListener('change',resize);window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync)}
 },[])
 useEffect(()=>{
  function save(){
   if(finding)return
   const state=snapshot()
   try{sessionStorage.setItem('desk:'+location.href,JSON.stringify(state))}catch{}
  }
  function key(e:KeyboardEvent){
   if(finding||e.isComposing||document.querySelector('dialog[open]'))return
   if(e.key==='Escape'&&!e.defaultPrevented&&showing&&document.activeElement?.tagName!=='INPUT')close()
  }
  window.addEventListener('pagehide',save);window.addEventListener('keydown',key)
  return ()=>{window.removeEventListener('pagehide',save);window.removeEventListener('keydown',key)}
 })
 useEffect(()=>{
  if(!sentinel.current||q||visible>=categories.length)return
  const io=new IntersectionObserver(entries=>{if(entries[0].isIntersecting)setVisible(categories.length)},{rootMargin:'160px'})
  io.observe(sentinel.current);return ()=>io.disconnect()
 },[q,visible,finding])
 return <div className="desk"><Rail active={active} jump={jump}/><div className="workspace">
 {all&&<nav className="crumbs all-crumb" aria-label="Breadcrumb"><a href="/">Home</a><ChevronRight size={13}/>All agents</nav>}
 <div className="hero"><div><h1>{all?'All agents':'Find the right agent for the job.'}</h1>
 <div className="mode-line"><div className="segments modes" role="group" aria-label="Discovery mode">
 <button aria-pressed={!finding} onClick={()=>switchMode(false)}>Search agents</button>
 <button aria-pressed={finding} onClick={()=>switchMode(true)}>Find my agent</button></div><Picker invalid={finding&&needsAI}/></div>
 {!finding&&<SearchBar q={q} change={update}/>}</div><Stack/></div>
 <Finder requireAI={requireAI} visible={finding} desktop={desktop} search={()=>switchMode(false)}/>
 {!finding&&<>
 {!all&&!q&&<Strip/>}
 <div className="filters"><details className="pop"><summary className="btn"><SlidersHorizontal size={16}/>Categories<ChevronDown size={14}/></summary><div className="popup">{categories.map(c=><button key={c.slug} onClick={e=>{e.currentTarget.closest('details')!.open=false;jump(c.slug)}}>{c.name} <span>{c.ids.length}</span></button>)}</div></details><a href="/agents/tools/">Tools</a><a href="/agents/for/">Use cases</a></div>
 {q&&<div className="search-summary"><span role="status">{list.length} agent{list.length===1?'':'s'} · {toolList.length} tool{toolList.length===1?'':'s'} · {serverList.length} server{serverList.length===1?'':'s'}</span><a href="/mcp/">All MCP servers <ArrowUpRight size={14}/></a></div>}
 {toolList.length>0&&<div className="match"><h2>Tools</h2>{toolList.map(t=><a id={'match-'+t.slug} key={t.slug} href={'/agents/tools/'+t.slug+'/'}>{t.name} · {t.ids.length}</a>)}</div>}
 {serverList.length>0&&<div className="match"><h2>MCP servers</h2>{serverList.map(s=><a id={"match-server-"+s.slug} key={s.slug} href={'/mcp/'+s.slug+'/'}><Icon slug={s.slug} size={17}/>{s.name}</a>)}</div>}
 {!count&&<NoMatches clear={()=>update('')}/>}
 <div className={'split '+(showing?'open':'')}><div>
 {matches.slice(0,q?undefined:visible).map(c=><section key={c.slug} id={c.slug} tabIndex={-1} className="group">
 <div className="group-head"><h2><a href={'/agents/'+c.slug+'/'}>{c.name}<ChevronRight size={16}/></a></h2><span>{c.ids.length}</span></div>
 {c.ids.map(id=><Row key={id} rule={get(id)} preview={select} selected={showing&&chosen===id} explained={all}/>)}</section>)}
 {!q&&visible<categories.length&&<div className="more"><button className="btn" onClick={()=>setVisible(categories.length)}>Load more <ChevronDown size={17}/></button><div ref={sentinel}/></div>}
 </div>{showing&&<Reader restoreScroll={restoreScroll} key={chosen} rule={get(chosen)} close={close}/>}</div>
 </>}<div className="end-links"><a href={docs}><BookOpen size={17}/>New to Claude Code?</a><a href="/agents/">All {rules.length} agents</a><a href="/agents/tools/">Browse tools</a><a href="/agents/for/">Use cases</a><a href="/agents/compare/">Compare agents</a><a href={contribute}>Submit an agent <ArrowUpRight size={15}/></a></div>
 </div></div>
}
