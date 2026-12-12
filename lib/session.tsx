'use client'
import {createContext,useId,useContext,useEffect,useRef,useState,type ReactNode} from 'react'
import {isPlatform,platforms,targets,type Platform,type Pack} from './ports'
import {ChevronDown} from 'lucide-react'
export type Choice=Platform|''
type Variants=Record<string,Pack>
function usePreferences(){
 const [platform,setPlatform]=useState<Choice>(''),[adapted,setAdapted]=useState(false)
 const [task,setText]=useState(''),[privateFiles,setPrivate]=useState<Variants>({}),[indices,index]=useState<Record<string,number>>({})
 const revision=useRef(0)
 const epoch=useRef(0)
 const [draftId,advance]=useState(0)
 function choose(p:Choice){
  epoch.current++;setPlatform(p);setAdapted(!!p);index({})
  try{sessionStorage.removeItem('rolefile.originalFor')}catch{}
  try{if(p)localStorage.setItem('rolefile.platform',p);else localStorage.removeItem('rolefile.platform')}catch{}
 }
 useEffect(()=>{
  try{const saved=localStorage.getItem('rolefile.platform')
   if(isPlatform(saved)){
    setPlatform(saved)
    let original=false
    try{original=sessionStorage.getItem('rolefile.originalFor')===saved}catch{}
    setAdapted(!original)
   }
  }catch{}
 },[])
 function edit(value:string){
  epoch.current++;revision.current++;advance(revision.current);setText(value);setPrivate({});index({})
 }
 function variant(use:boolean){
  epoch.current++;setAdapted(use);index({})
  try{
   if(use||!platform)sessionStorage.removeItem('rolefile.originalFor')
   else sessionStorage.setItem('rolefile.originalFor',platform)
  }catch{}
 }
 function save(slug:string,p:Choice,pack?:Pack){
  epoch.current++
  setPrivate(last=>{const v={...last};if(pack)v[slug+p]=pack;else delete v[slug+p];return v})
  index(last=>({...last,[slug]:0}))
 }
 function file(slug:string,i:number){epoch.current++;index(last=>({...last,[slug]:i}))}
 const active:Choice=adapted?platform:''
 return {platform,active,adapted,choose,variant,task,edit,privateFiles,save,file,indices,epoch,draftId,revision}
}
type State=ReturnType<typeof usePreferences>
const Context=createContext<State|null>(null)
export function RoleProvider({children}:{children:ReactNode}){
 const state=usePreferences()
 return <Context.Provider value={state}>{children}</Context.Provider>
}
export function useRole(){const ctx=useContext(Context);if(!ctx)throw Error('Missing provider');return ctx}
export function Picker({short=false,invalid=false}:{short?:boolean,invalid?:boolean}){
 const {platform,choose}=useRole()
 return <label className={'picker'+(short?' compact-picker':'')}><span className={short?'sr-only':''}>AI platform</span><span><select aria-invalid={invalid||undefined} aria-describedby={invalid?'match-validation':undefined} aria-label="AI platform"  value={platform} onChange={e=>choose(e.target.value as Choice)}>
 <option value="">Choose AI</option>{targets.map(p=><option value={p} key={p}>{platforms[p]}</option>)}</select><ChevronDown size={15}/></span></label>
}
export function Variant(){
 const {platform,active,variant}=useRole()
 const hint=useId()
 return <div className="segments variant" role="group" aria-label="Export format">
 <button aria-pressed={!active} onClick={()=>variant(false)}>Original</button><button aria-pressed={!!active} onClick={()=>{if(platform)variant(true);else document.querySelector<HTMLSelectElement>('.picker select')?.focus()}} aria-describedby={hint}>Adapted</button><span id={hint} hidden>{platform?'Adapt for '+platforms[platform]:'Choose an AI platform first'}</span></div>
}
export function useSelection(slug:string){
 const {active,privateFiles,indices,draftId,epoch}=useRole()
 const pack=active?privateFiles[slug+active]:undefined,i=active?indices[slug]||0:0
 return {active,i,pack,key:[slug,active,i,pack?draftId:'standard'].join(':'),epoch}
}
