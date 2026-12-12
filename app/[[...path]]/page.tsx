import type {Metadata} from 'next'
import {notFound} from 'next/navigation'
import {pages} from '@/lib/routes'
import {origin,byId} from '@/lib/catalog'
import {Desk,Servers} from '@/lib/desk'
import {Content} from '@/lib/pages'
export function generateStaticParams(){return Array.from(pages.keys(),s=>({path:s?s.split('/'):[]}))}
type Params={params:Promise<{path?:string[]}>}
export async function generateMetadata({params}:Params):Promise<Metadata>{
 const route=(await params).path?.join('/')||'', page=pages.get(route)
 if(!page)return {title:'Page not found · Rolefile'}
 const title=page.title+(route?' · Rolefile':''),description=page.description,url=origin+'/'+(route?route+'/':'')
 return {title,description,alternates:{canonical:url},openGraph:{title,description,url,siteName:'Rolefile',images:[origin+'/social.png']},twitter:{card:'summary_large_image',title,description,images:[origin+'/social.png']}}
}
export default async function Page({params}:Params){
 const route=(await params).path?.join('/')||'',page=pages.get(route)
 if(!page)notFound()
 const url=origin+'/'+(route?route+'/':'')
 const schema={'@context':'https://schema.org','@type':!route?'WebSite':byId.has(route)?'Article':route==='about'?'AboutPage':'CollectionPage',name:page.title,headline:page.title,description:page.description,url,...(!route?{potentialAction:{'@type':'SearchAction',target:origin+'/?q={search_term_string}','query-input':'required name=search_term_string'}}:{})}
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>{!route||route==='agents'?<Desk all={!!route}/>:route==='mcp'?<Servers/>:<Content path={route}/>}</>
}
