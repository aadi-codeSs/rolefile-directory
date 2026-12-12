import { FileCode2, CodeXml, ShieldCheck, BriefcaseBusiness, Server, Terminal, Boxes, Layers, Database, Workflow, ScanSearch } from 'lucide-react'
import {RemoteIcon} from './video'
import {categories,servers} from './catalog'
export function Brand(){
 return <a className="brand" href="/" aria-label="Rolefile home"><svg aria-hidden="true" width="34" height="34" viewBox="0 0 36 36"><path fill="var(--mark)" d="M2 7a4 4 0 0 1 4-4h9l5 5h10a4 4 0 0 1 4 4v17a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z"/><path d="m10 15 5 5-5 5m9 0h7" stroke="var(--mark-ink)" strokeWidth="3.1" strokeLinejoin="round" strokeLinecap="round" fill="none"/></svg><span>Rolefile</span></a>
}
export const categoriesIcons=[CodeXml,ShieldCheck,BriefcaseBusiness,Server,Terminal,Boxes,Layers,Database,Workflow,ScanSearch]
const logos: Record<string,string>={
 'golang-pro':'go','rails-expert':'rails','cpp-pro':'cplusplus','dotnet-core-expert':'dotnet','dotnet-framework-4.8-expert':'dotnet',
 'expo-react-native-expert':'react','sql-pro':'azuresqldatabase','obsidian-markdown-notes':'obsidian','wordpress-master':'wordpress'
}
const local=new Set('upstash postgresql supabase prisma figma vercel sentry slack cloudflare obsidian github angular java rails go django cplusplus dotnet kotlin swift react nextjs spring flutter symfony powershell fastapi azuresqldatabase csharp php elixir nodejs rust javascript python laravel typescript vuejs'.split(' '))
export function Icon({slug,group,size=24}:{slug:string,group?:string,size?:number}){
 const key=logos[slug]||({'node':'nodejs','vue':'vuejs'} as Record<string,string>)[slug.split('-')[0]]||slug.split('-')[0]
 const Shape=categoriesIcons[categories.findIndex(x=>x.name===group)]||FileCode2
 if(local.has(key))return <img className={'glyph '+key} width={size} height={size} src={'/icons/'+key+'.svg'} alt=""/>
 if(!group)return <RemoteIcon src={servers.find(s=>s.slug===slug)?.logo} size={size} label={slug}>{({'settlemint':'⬡','convex':'◒','axiom':'◢','e2b':'E2B','raygun':'R','parallel-search':'//'} as Record<string,string>)[slug]||slug[0].toUpperCase()}</RemoteIcon>
 return <Shape aria-hidden size={size}/>
}
export function Stack(){
 return <svg className="stack" viewBox="0 0 340 148" fill="none" aria-hidden="true">
  <defs><pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".85" fill="var(--art-dots)"/></pattern>
   <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4L4 0" stroke="var(--art-stroke)" strokeWidth=".7"/></pattern>
  </defs>
  <path fill="url(#dots)" d="M0 15h340v122H0z"/>
  <g stroke="var(--art-stroke)" strokeLinejoin="round" strokeWidth="1.45">
   <path strokeDasharray="3 4" d="M49 90l159-78m-87 128 160-78M73 42l183 86M74 119l205-99" opacity=".5"/>
   <path d="M72 88l109-49 85 38v9l-108 51-86-40Z" fill="url(#hatch)"/>
   <path d="M72 88l109-49 85 38-108 51Z" fill="var(--art-base)"/>
   <path d="M85 73l103-47 77 35-103 49-77-35Z" fill="var(--art-sheet)"/>
   <path d="M75 57l107-48 31 14 3 7 43 20-107 50Z" fill="var(--art-face)"/>
   <path d="M75 57v5l77 43 107-50v-5l-107 50Z" fill="var(--art-fold)"/>
   <path d="M104 57l88-40m34 25-57 26m68-21-57 26m17-25-25 11" opacity=".8"/>
   <path d="M133 54l-1 10 19 1m5-21 18 1v10m-20-9-6 17" strokeWidth="3.2" strokeLinecap="round"/>
   <path d="M37 51h10m-5-5v10m223-37h10m-5-5v10m19 84h10m-5-5v10M92 119h10m-5-5v10"/>
  </g>
 </svg>
}
