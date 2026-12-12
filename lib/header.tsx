'use client'
import {useEffect,useRef,useState} from 'react'
import {usePathname} from 'next/navigation'
import {Search,Menu,ChevronDown,Github,ArrowUpRight,CornerDownLeft, X} from 'lucide-react'
import {Brand,Icon} from './brand'
import {rules,repo,docs} from './catalog'
import {commandScore} from './command-score'
const main=[['Agents','/agents/'],['MCP servers','/mcp/'],['Compare','/agents/compare/']]
const extra=[['By tool','/agents/tools/'],['Use cases','/agents/for/'],['Learn','/learn/'],['About','/about/'],['Developers','/developers/'],['Claude Code docs',docs],['Rolefile on GitHub',repo]]
export function Header(){
 const path=usePathname()
 const dialog=useRef<HTMLDialogElement>(null)
 const [activeDialog,setDialog]=useState(false)
 const [q,setQ]=useState(''), [active,setActive]=useState(0)
 const filtered=!q?rules:rules.map(r=>({r,score:commandScore(r.title,q,[])})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.r)
 function open(){
  const d=dialog.current!
  if(d.open){d.close();return}
  setQ('');setActive(0);setDialog(true);d.showModal();d.querySelector('input')?.focus()
 }
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open()}
   else if(e.key==='Escape'&&!dialog.current?.open){
    const menu=document.querySelector<HTMLDetailsElement>('details.pop[open]')
    if(menu){e.preventDefault();e.stopImmediatePropagation();menu.open=false;menu.querySelector('summary')?.focus()}
   }
  }
  function close(e:Event){
   document.querySelectorAll<HTMLDetailsElement>('details.pop[open]').forEach(el=>{if(!el.contains(e.target as Node))el.open=false})
  }
  document.addEventListener('keydown',key,true);document.addEventListener('pointerdown',close);document.addEventListener('focusin',close)
  return ()=>{document.removeEventListener('keydown',key,true);document.removeEventListener('pointerdown',close);document.removeEventListener('focusin',close)}
 },[])
 useEffect(()=>{document.getElementById('cmd-'+active)?.scrollIntoView({block:'nearest'})},[active,q])
 const nav=(items:string[][])=>items.map(([name,url])=><a href={url} key={name} className={(path.startsWith('/mcp')?url==='/mcp/':path.includes('/compare')?url===main[2][1]:path==='/'||path.startsWith('/agents')?url==='/agents/':path===url)?'current':''}>{name}{url.startsWith('https')&&<ArrowUpRight size={14}/>}</a>)
 return <>
 <header className="top"><div className="wrap top-inner">
 <Brand/><nav className="desktop-nav" aria-label="Main">{nav(main)}
 <details className="pop"><summary>More <ChevronDown size={15}/></summary><div className="popup">{nav(extra)}</div></details></nav>
 <div className="utilities"><a href={repo} aria-label="Rolefile on GitHub" title="Rolefile on GitHub" className="github"><Github size={19}/></a>
 <button className="quick" onClick={open} aria-label="Quick search" aria-keyshortcuts="Control+K Meta+K"><Search size={17}/><span>Quick search</span><kbd>Ctrl K</kbd></button>
 <details className="pop mobile-menu"><summary aria-label="Navigation"><Menu size={23}/></summary><nav className="popup">{nav(main.concat(extra))}</nav></details></div>
 </div></header>
 <dialog ref={dialog} onClose={()=>setDialog(false)} className="command" aria-label="Search agents by name" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
 <div><div className="bar"><Search size={20}/><input role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="matches" aria-activedescendant={filtered.length?'cmd-'+active:undefined} aria-label="Search agents by name" placeholder="Search agents by name" value={q} onChange={e=>{setQ(e.target.value);setActive(0)}} onKeyDown={e=>{
 if(e.key==='Enter'&&filtered[active]){dialog.current?.close();location.assign('/'+filtered[active].slug+'/')}
 if(['ArrowDown','ArrowUp'].includes(e.key)&&filtered.length){e.preventDefault();setActive(i=>(i+(e.key==='ArrowDown'?1:-1)+filtered.length)%filtered.length)}
 }}/><button onClick={()=>dialog.current?.close()} aria-label="Close search"><X size={19}/></button></div>
 <div id="matches" role="listbox" aria-label="Agents">{activeDialog&&filtered.map((r,i)=><a role="option" key={r.slug} id={'cmd-'+i} aria-selected={i===active} tabIndex={-1} onMouseMove={()=>setActive(i)} href={'/'+r.slug+'/'}><Icon slug={r.slug} group={r.tags[0]} size={19}/>{r.title}{active===i&&<CornerDownLeft size={16} className="ml-auto"/>}</a>)}</div>
 {!filtered.length&&<p className="p-6" role="status">No matching agents. <button className="textlink" onClick={()=>{setQ('');dialog.current?.querySelector('input')?.focus()}}>Clear search</button></p>}
 <div className="hint"><kbd>↑ ↓</kbd> Move <kbd>Enter</kbd> Open <kbd>Esc</kbd> Close</div></div>
 </dialog></>
}
