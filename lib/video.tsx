'use client'
import {useState} from 'react'
import {Play} from 'lucide-react'
export function Video({url,title}:{url:string,title:string}){
 const [play,setPlay]=useState(false),[failed,setFailed]=useState(false)
 return play?<iframe className="film" title={title} src={url+'?autoplay=1'} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>:<button className="film" onClick={()=>setPlay(true)} aria-label={'Play '+title}>
 {!failed&&<img alt="" loading="lazy" width="480" height="360" src={'https://i.ytimg.com/vi/'+url.split('/').pop()+'/hqdefault.jpg'} onError={()=>setFailed(true)}/>}{failed&&<strong aria-hidden="true" className="video-fallback">YouTube</strong>}<span><Play fill="currentColor" size={22}/></span></button>
}
export function RemoteIcon({src,size,label,children}:{src?:string,size:number,label:string,children?:React.ReactNode}){
 const [ready,setReady]=useState(false)
 return <span aria-hidden="true" className={'remote '+label} style={{width:size,height:size}}>
 {src&&<img referrerPolicy="no-referrer" alt="" onLoad={()=>setReady(true)} onError={()=>setReady(false)} loading="lazy" width={size} height={size} src={src} style={{opacity:ready?1:0}}/>}
 {!ready&&<span className={'micro-logo '+label}>{children}</span>}</span>
}
