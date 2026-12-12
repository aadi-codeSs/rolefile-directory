import {RoleProvider} from '@/lib/session'
import type {Metadata} from 'next'
import {Header} from '@/lib/header'
import {Brand} from '@/lib/brand'
import {origin,docs,repo,catalogTitle,description} from '@/lib/catalog'
import './style.css'
export const metadata:Metadata={metadataBase:new URL(origin),title:catalogTitle,description,manifest:'/manifest.json',icons:{icon:'/mark.svg',apple:'/apple-touch-icon.png'}}
export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="en"><body><a className="skip" href="#main">Skip to content</a><RoleProvider><Header/>
 <main id="main" className="wrap" tabIndex={-1}>{children}</main></RoleProvider>
 <footer className="wrap"><Brand/><div className="flex flex-wrap gap-x-5 gap-y-2">
 <a href="/about/">About</a><a href="/learn/">Learn</a><a href="/developers/">Developers</a><a href={docs}>Claude Code docs</a><a href="https://github.com/anthropics/claude-code">Claude Code on GitHub</a><a href={repo}>Rolefile on GitHub</a>
 </div></footer></body></html>
}
