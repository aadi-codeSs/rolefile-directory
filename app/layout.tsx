import {RoleProvider} from '@/lib/session'
import type {Metadata} from 'next'
import {Header} from '@/lib/header'
import {Brand} from '@/lib/brand'
import {origin,docs,repo,catalogTitle,description} from '@/lib/catalog'
import './tokens.css'
import './style.css'

// This fixed script has no interpolated input. Resolve the palette before first paint.
// Static pages cannot know the URL query until the browser loads them.
const firstPaint = `(function(){
 const root=document.documentElement
 let theme
 try{theme=localStorage.getItem('rolefile.theme')}catch{}
 root.dataset.theme=theme==='light'||theme==='dark'?theme:
  matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'
 if(['/','/agents','/agents/','/mcp','/mcp/'].includes(location.pathname)&&
    (new URLSearchParams(location.search).get('q')||(location.hash==='#find'&&!location.pathname.startsWith('/mcp')))){
   root.setAttribute('data-query-pending','')
   setTimeout(function(){root.removeAttribute('data-query-pending')},4000)
 }
})()`

export const metadata:Metadata={metadataBase:new URL(origin),title:catalogTitle,description,manifest:'/manifest.json',icons:{icon:'/mark.svg',apple:'/apple-touch-icon.png'}}
export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:firstPaint}}/></head><body><a className="skip" href="#main">Skip to content</a><RoleProvider><Header/><div className="query-loading" role="status">Loading results…</div>
 <main id="main" className="wrap" tabIndex={-1}>{children}</main></RoleProvider>
 <footer className="wrap"><Brand/><div className="flex flex-wrap gap-x-5 gap-y-2">
 <a href="/about/">About</a><a href="/learn/">Learn</a><a href="/developers/">Developers</a><a href={docs}>Claude Code docs</a><a href="https://github.com/anthropics/claude-code">Claude Code on GitHub</a><a href={repo}>Rolefile on GitHub</a>
 </div></footer></body></html>
}
