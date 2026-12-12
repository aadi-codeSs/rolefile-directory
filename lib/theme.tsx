'use client'
import {Moon,Sun} from 'lucide-react'
import {useEffect,useState} from 'react'

const key='rolefile.theme'
const media='(prefers-color-scheme: dark)'
type Theme='light'|'dark'

function preferred():Theme {
 try{
  const saved=localStorage.getItem(key)
  if(saved==='dark'||saved==='light')return saved
 }catch{}
 return matchMedia(media).matches?'dark':'light'
}

export function ThemeToggle(){
 const [dark,setDark]=useState(false)
 const [manual,setManual]=useState<Theme>()
 useEffect(()=>{
  const os=matchMedia(media)
  function sync(){
   const theme=manual||preferred()
   document.documentElement.dataset.theme=theme
   setDark(theme==='dark')
  }
  function storage(event:StorageEvent){
   if(event.key===key||event.key===null){
    setManual(undefined)
    if(!manual)sync()
   }
  }
  sync()
  os.addEventListener('change',sync)
  window.addEventListener('storage',storage)
  return ()=>{os.removeEventListener('change',sync);window.removeEventListener('storage',storage)}
 },[manual])
 function toggle(){
  const root=document.documentElement
  const theme=root.dataset.theme==='dark'?'light':'dark'
  root.classList.add('theme-changing')
  window.setTimeout(()=>root.classList.remove('theme-changing'),250)
  root.dataset.theme=theme
  setManual(theme)
  setDark(theme==='dark')
  try{localStorage.setItem(key,theme)}catch{}
 }
 const label=dark?'Switch to light mode':'Switch to dark mode'
 return <button className="theme-toggle" type="button" aria-label={label} title={label} aria-pressed={dark} onClick={toggle}>
  <Moon size={20} aria-hidden="true"/><Sun size={21} aria-hidden="true"/>
 </button>
}
