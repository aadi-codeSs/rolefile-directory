import {readFileSync} from 'node:fs'
import {notFound} from 'next/navigation'
import {ArrowUpRight,ArrowRight,ChevronRight,GitCompareArrows,Equal,Plus,BookOpen,Download} from 'lucide-react'
import {byId,get,category,tools,rules,categories,servers,docs,upstream,repo,contribute,type Group,type Rule,type Server} from './catalog'
import {cases,pairs,config,tutorials,pages} from './routes'
import {Reader,Row} from './actions'
import {Back,Rail} from './desk'
import {Icon} from './brand'
import {Video,RemoteIcon} from './video'

type ListItem={name:string,slug:string}
function Crumbs({path}:{path:string}){
 const segments=path.split('/'),r=byId.get(path)
 const links=r?['agents','agents/'+category(r).slug,path]:segments.map((_,i)=>segments.slice(0,i+1).join('/'))
 return <nav className="crumbs" aria-label="Breadcrumb"><a href="/">Home</a>{links.map((v,i)=><span key={v}><ChevronRight size={13}/>{i===links.length-1?pages.get(v)?.title:<a href={'/'+v+'/'}>{pages.get(v)?.title}</a>}</span>)}</nav>
}
function Links({items,base='',title}:{items:ListItem[],base?:string,title:string}){
 if(!items.length)return null
 return <section className="links"><h2>{title}</h2><div>{items.map(x=><a key={x.slug} href={'/'+base+x.slug+'/'}>{x.name}<ChevronRight size={14}/></a>)}</div></section>
}
function FAQs({items}:{items:[string,string][]}){
 const json={'@context':'https://schema.org','@type':'FAQPage',mainEntity:items.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
 return <section className="faq"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(json).replace(/</g,'\\u003c')}}/><h2>Frequently asked questions</h2>{items.map(([q,a])=><details key={q}><summary>{q}<Plus size={18}/></summary><p>{a}</p></details>)}</section>
}
function relatedPairs(slug:string,omit=''){
 return pairs.filter(p=>p.slug!==omit&&[p.left,p.right].includes(slug)).map(p=>({slug:p.slug,name:get(p.left).title+' vs '+get(p.right).title}))
}
function Agent({r}:{r:Rule}){
 const cat=category(r)
 const related=rules.filter(a=>a!==r).map(a=>({name:a.title,slug:a.slug,score:(a.tags[0]===r.tags[0]?10:0)+2*a.libs.filter(t=>r.libs.includes(t)).length})).sort((a,b)=>b.score-a.score).slice(0,4)
 const use=cases.map(c=>({...c,score:5*Number(c.relatedCategories.includes(cat.slug.replace('-and-','-')))+2*r.libs.filter(t=>c.keywords.some(w=>w.toLowerCase().includes(t.toLowerCase()))).length})).filter(c=>c.score).sort((a,b)=>b.score-a.score).slice(0,3)
 const content=readFileSync('public/data/rules/'+r.slug+'.md','utf8')
 return <div className="desk"><Rail active={cat.slug}/><div className="single">
 <Crumbs path={r.slug}/><Back/><Reader rule={r} initial={content}/>
 <div className="note"><h2>Using this prompt</h2><p>{r.description}</p><p>Review the text before adding it to CLAUDE.md or your .claude/ directory. <a href={docs}>Read the sub-agent guide <ArrowUpRight size={14}/></a></p></div>
 <Links title="Related agents" items={related}/><Links title="Compare agents" base="agents/compare/" items={relatedPairs(r.slug).slice(0,4)}/>
 <Links title="Explore categories" base="agents/" items={categories.filter(x=>x!==cat).slice(0,4)}/>
 <Links title="Tools" base="agents/tools/" items={tools.filter(t=>r.libs.includes(t.name))}/>
 <Links title="Use cases" base="agents/for/" items={use}/>
 </div></div>
}
function Tags({values}:{values:string[]}){return <div className="tags">{values.length?values.map(v=>tools.some(t=>t.name===v)?<a href={'/agents/tools/'+v.toLowerCase()+'/'} key={v}>{v}</a>:<span key={v}>{v}</span>):<em>None</em>}</div>}
function Guide({group,kind}:{group:Group&{description?:string,keywords?:string[],relatedCategories?:string[]},kind:'tool'|'category'|'case'}){
 const {name,ids,keywords}=group, rows=ids.map(get),n=ids.length
 const top=[...new Set(rows.flatMap(r=>r.libs))].filter(t=>tools.some(x=>x.name===t)&&t!==name).sort((a,b)=>rows.filter(r=>r.libs.includes(b)).length-rows.filter(r=>r.libs.includes(a)).length).slice(0,kind==='tool'?6:5)
 const related=kind==='case'?categories.filter(c=>group.relatedCategories?.includes(c.slug.replace('-and-','-'))):kind==='tool'?[...new Set(rows.map(r=>category(r)))]:categories.filter(c=>c.slug!==group.slug)
 const setup='Choose an agent, review its tools, then copy its prompt into your project’s CLAUDE.md or use it as a system prompt.'
 const faq:[string,string][]=kind==='tool'?[
 ['What are '+name+' agents?','These prompts use '+name+' alongside other tools to complete a specific task.'],
 ['How many agents use '+name+'?',n+' agents list '+name+' in their tool configuration.'],['Can I customize these agents?','Yes. Edit the instructions, adjust how '+name+' is used or combine prompts for different parts of the job.']
 ]:kind==='case'?[
 ['Which agents are best for '+name+'?',rows.slice(0,3).map(r=>r.title).join(', ')+' lead the '+n+' recommendations. Check the descriptions for a match to your project.'],
 ['How do I set up Claude Code for '+name+'?',setup],['Can Claude Code help with these tasks?',group.description||setup]
 ]:[
 ['What are '+name+' agents?','These prompts give Claude Code instructions, practices and tool choices specific to '+name+'.'],
 ['How many agents are available?',n+' prompts cover this category.'],['How do I use one?',setup],['Which tools do they use most often?',top.join(', ')+'. Expand the tools on any agent to check the exact list.']]
 const groups=kind==='tool'?Array.from(new Set(rows.map(x=>x.tags[0])),tag=>({tag,rows:rows.filter(x=>x.tags[0]===tag)})):[{tag:kind==='case'?'Recommended agents':'Agents',rows}]
 return <><div className="label">{kind==='case'?'Use case':kind} · {n} agents</div><h1>{name}</h1><p className="lead">{group.description||'These agents use '+name+'. Open a prompt to see the instructions and all companion tools.'}</p>
 <Tags values={keywords||top}/>
 {groups.map(g=><section className="row-section" key={g.tag}><h2>{g.tag}</h2><div className="row-grid">{g.rows.map(r=><Row key={r.slug} rule={r} explained/>)}</div></section>)}
 <FAQs items={faq}/><Links title="Explore categories" base="agents/" items={related.slice(0,kind==='category'?6:4)}/>
 {kind==='case'?<Links title="Related use cases" base="agents/for/" items={cases.filter(c=>c.slug!==group.slug&&c.relatedCategories.some(v=>group.relatedCategories?.includes(v))).slice(0,4)}/>:<Links title="Related tools" base="agents/tools/" items={top.map(t=>({name:t,slug:t.toLowerCase()}))}/>}
 <div className="end-links"><a href="/agents/">All agents</a><a href="/agents/for/">All use cases</a><a href="/agents/tools/">All tools</a><a href={contribute}>Submit an agent <ArrowUpRight size={14}/></a></div></>
}
function Compare({pair:p}:{pair:typeof pairs[number]}){
 const a=get(p.left),b=get(p.right),both=[a,b],shared=a.libs.filter(t=>b.libs.includes(t))
 const more=[...relatedPairs(a.slug,p.slug),...relatedPairs(b.slug,p.slug)]
 return <><a className="label" href={'/agents/'+category(a).slug+'/'}>{p.category}</a>
 <h1 className="compare-title">{a.title} <span>vs</span> {b.title}</h1>
 <section className="comparison"><div className="shared"><h2><Equal size={19}/> Shared tools ({shared.length})</h2><Tags values={shared}/></div>
 <div className="criteria">{both.map(r=>{const only=r.libs.filter(x=>!shared.includes(x));return <div key={r.slug} data-only={r.slug}><h2><Plus size={18}/> Only in {r.title} ({only.length})</h2><Tags values={only}/></div>})}</div>
 <div className="criteria summaries">{both.map(r=><div key={r.slug}><h2><Icon slug={r.slug} group={r.tags[0]}/>{r.title}</h2><p>{r.description}</p><a className="btn" href={'/'+r.slug+'/'}>View full prompt <ArrowRight size={16}/></a></div>)}</div>
 <div className="criteria">{both.map((r,i)=><div key={r.slug}><h3>Choose {r.title} when</h3><p>{r.libs.some(t=>!shared.includes(t))?'Your '+p.category.toLowerCase()+' task needs '+r.libs.filter(t=>!shared.includes(t)).join(', ')+'. '+both[1-i].title+' does not list '+(r.libs.length-shared.length===1?'this tool.':'these tools.') :both[1-i].libs.length>r.libs.length?'The shared tools cover the task and you want a shorter tool list.':'Both agents list the same tools. Use the specialty described above to choose.'}</p></div>)}</div>
 </section>
 <FAQs items={[[`How do ${a.title} and ${b.title} differ?`,a.description+' '+b.description],['Which one should I use?','Start with the task in each summary, then check whether you need any of the exclusive tools listed above.'],['Can I use both together?','Yes. Include the relevant instructions in CLAUDE.md and assign each agent a distinct part of the workflow.']]}/>
 <Links title="Related comparisons" base="agents/compare/" items={more.slice(0,5)}/><div className="end-links"><a href="/agents/compare/">All comparisons</a><a href="/agents/">All agents</a></div></>
}
// Keep the snapshot URL available even where the original package moved.
const guides:Record<string,[string,string]>={
 github:['https://github.com/github/github-mcp-server','Installation guide'],
 sentry:['https://docs.sentry.io/product/sentry-mcp/','Installation guide'],
 slack:['https://docs.slack.dev/ai/slack-mcp-server/','Installation guide'],
 supabase:['https://supabase.com/docs/guides/ai-tools/mcp','Supabase MCP guide'],
 postgresql:['https://github.com/modelcontextprotocol/servers-archived/tree/main/src/postgres','Archived installation guide'],
 'obsidian-markdown-notes':['https://github.com/MarkusPfundstein/mcp-obsidian','Alternative Obsidian server']
}
function ServerDetail({server:s}:{server:Server}){
 const [guide,label]=guides[s.slug]||[s.url,'Installation guide']
 return <><Back fallback="/mcp/" label="All MCP servers"/><div className="server-name"><Icon slug={s.slug} size={46}/><h1>{s.name}</h1></div>
 <p className="lead">{s.description}</p><a className="primary" href={guide} target="_blank" rel="noreferrer">{label} <ArrowUpRight size={17}/></a>
 {guide!==s.url&&<p className="mt-3">{s.slug==='obsidian-markdown-notes'?'This alternative is a different implementation. ':s.slug==='postgresql'?'This example is archived and no longer maintained. ':''}The <a className="textlink" href={s.url}>original catalog link</a> may be unavailable.
 {s.slug==='supabase'&&<> <a className="textlink" href="https://supabase.com/docs/guides/getting-started/mcp">Getting started</a></>}
 {['sentry','slack','github'].includes(s.slug)&&<> <a className="textlink" href={s.url.replace('/servers/','/servers-archived/')}>Archived example</a></>}</p>}
 <section className="note"><h2>Configure an MCP server</h2><p>Model Context Protocol connects Claude Code to external tools and services. Check the installation guide above for the arguments, credentials and transport required by {s.name}.</p>
 <pre>claude mcp add &lt;server-name&gt;</pre>
 <p>For a desktop client, edit <code>~/.claude/claude_desktop_config.json</code> and include the server, arguments and any required environment variables. The example below uses stdio and grants a filesystem server access to one directory.</p>
 <h3>Filesystem example</h3><pre>{config}</pre><a href="https://code.claude.com/docs/en/mcp">Claude Code MCP documentation <ArrowUpRight size={14}/></a></section>
 <FAQs items={[[`What is the ${s.name} MCP server?`,'It connects Claude Code to '+s.name+' through Model Context Protocol.'],['How do I install it?','Use the provider’s installation guide. Some servers are installed with npm and others connect through client settings.'],['What can I do with it?',s.description]]}/>
 <Links title="Other MCP servers" items={servers.filter(x=>x!==s).slice(0,4)} base="mcp/"/><a href="/mcp/" className="back">All MCP servers <ArrowRight size={16}/></a></>
}
function Hub({path}:{path:string}){
 const comparison=path==='agents/compare',isTools=path==='agents/tools'
 const items:(typeof tools[number]|typeof cases[number])[]=isTools?tools:cases
 return <><h1>{pages.get(path)?.title}</h1><p className="lead">{comparison?pages.get(path)?.description:isTools?tools.length+' tools across '+rules.length+' agents. Pick one to see which prompts use it.':'Choose a task to see relevant prompts and technologies.'}</p>
 {comparison?<div className="pair-list">{pairs.map(p=><a key={p.slug} data-pair={p.slug} href={'/agents/compare/'+p.slug+'/'}><GitCompareArrows size={19}/><span>{get(p.left).title} <em>vs</em> {get(p.right).title}</span><ChevronRight size={16}/></a>)}</div>:
 <div className="hubs">{items.map(c=><a key={c.slug} href={'/'+path+'/'+c.slug+'/'}><h2>{c.name}<ArrowUpRight size={18}/></h2>{'keywords' in c&&<><p>{c.description}</p><div className="tags">{c.keywords.map(x=><span key={x}>{x}</span>)}</div></>}<strong>{c.ids.length} agents</strong></a>)}</div>}
 <a className="back" href="/agents/">All agents <ArrowRight size={16}/></a></>
}
function Extras({path}:{path:string}){
 if(path==='learn')return <><h1>Learn Claude Code</h1><p className="lead">{tutorials.length} video tutorials, from your first session to multi-agent workflows.</p><div className="videos">{tutorials.map(v=><article key={v.url}><Video url={v.url} title={v.title}/><div className="author"><RemoteIcon size={26} label="creator" src={v.author.image}>{v.author.name[0]}</RemoteIcon>{v.author.name}</div><h2><a href={'https://www.youtube.com/watch?v='+v.url.split('/').pop()} target="_blank" rel="noreferrer">{v.title} <ArrowUpRight size={16}/></a></h2><p>{v.description}</p></article>)}</div></>
 if(path==='developers')return <div className="prose"><h1>Public catalog files</h1><p className="lead">The full catalog is available as static JSON and Markdown. No sign-in or API key is required.</p><a className="primary" download href="/data/rules.json"><Download size={17}/> Download the catalog</a><div className="note"><h2>Read a single file</h2><p>Replace the example slug with any slug from the index. JSON includes the title, slug, description, category tags, ordered tools and prompt content. Markdown contains the exact text used by Copy prompt.</p>{['/data/rules.json','/data/rules/typescript-pro.json','/data/rules/typescript-pro.md','/llms.txt','/sitemap.xml','/robots.txt'].map(h=><div key={h}><a href={h}><code>{h}</code></a></div>)}</div></div>
 return <div className="prose"><h1>About Rolefile</h1><p className="lead">A specialist’s role fits in a Markdown file. Rolefile helps you read that file before you bring it into your project.</p><div className="note">
 <h2>Find a starting point</h2><p>Explore {rules.length} prompts in {categories.length} categories, from Next.js and React to Python, TypeScript, Go and Rust. Compare tools, copy a full prompt and adapt the instructions to your project’s conventions.</p><p>For work that needs a database, an API or another service, browse the <a href="/mcp/">MCP servers</a> and check each provider’s setup guide.</p>
 <h2>Contribute to Rolefile</h2><p>Suggest an agent or report a problem with an export. Include the agent name, the platform and a short example without private data. See the <a href={repo+'#contributing'}>contribution guide</a>.</p><p><a href={contribute}>Open an issue <ArrowUpRight size={14}/></a> · <a href={repo}>Rolefile on GitHub <ArrowUpRight size={14}/></a></p>
 <h2>Catalog</h2><p>Prompts include work from <a href={upstream}>VoltAgent’s Awesome Claude Code Subagents</a>. See the <a href={repo+'/tree/main/notices'}>third-party notices</a> for credits and licenses.</p><a href={docs}><BookOpen size={16}/> Claude Code documentation</a></div></div>
}
export function Content({path}:{path:string}){
 const r=byId.get(path)
 if(r)return <Agent r={r}/>
 const [base,kind,id]=path.split('/'),isCat=base==='agents'&&!id&&!['compare','for','tools'].includes(kind)
 const group=isCat?categories.find(x=>x.slug===kind):kind==='tools'?tools.find(x=>x.slug===id):kind==='for'?cases.find(x=>x.slug===id):undefined
 const p=kind==='compare'&&pairs.find(x=>x.slug===id),s=base==='mcp'&&servers.find(x=>x.slug===kind)
 if(!pages.has(path))notFound()
 if(isCat&&group)return <div className="desk"><Rail active={group.slug}/><div className="inside">
 <Crumbs path={path}/><details className="pop category-nav"><summary className="btn">Change category <ChevronRight size={14}/></summary>
 <nav className="popup">{categories.map(c=><a key={c.slug} href={'/agents/'+c.slug+'/'}>{c.name} <span>{c.ids.length}</span></a>)}</nav></details>
 <Guide group={group} kind="category"/></div></div>
 return <div className={'inside '+(s?'narrow':'')}><Crumbs path={path}/>{s?<ServerDetail server={s}/>:p?<Compare pair={p}/>:group?<Guide group={group} kind={isCat?'category':kind==='tools'?'tool':'case'}/>:base==='agents'?<Hub path={path}/>:<Extras path={path}/>}</div>
}
