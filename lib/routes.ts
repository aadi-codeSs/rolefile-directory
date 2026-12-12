import {categories,rules,servers,tools,catalogTitle,description} from './catalog'
import links from '@/generated/links.json'
export const {pairs,cases,config,tutorials}=links
const staticPages=[
 ['',catalogTitle,description],['agents','All agents',description],['agents/tools','Browse by tool','Find Claude Code agents by the tools they use.'],
 ['agents/for','Use cases','Find agents for a specific development task.'],['agents/compare','Compare agents','Inspect shared and exclusive tools for '+pairs.length+' pairs of agents.'],
 ['mcp','MCP servers','Installation guides and examples for '+servers.length+' Model Context Protocol integrations.'],['about','About Rolefile','How Rolefile works, where its prompts come from and how to contribute.'],
 ['learn','Learn Claude Code','Watch '+tutorials.length+' tutorials about installing, using and customizing Claude Code.'],
 ['developers','Developer resources','Download the public Rolefile catalog as JSON and Markdown.']
]
export const pages=new Map([...staticPages,...rules.map(r=>[r.slug,r.title,r.description]),...categories.map(c=>['agents/'+c.slug,c.name,c.description]),...tools.map(t=>['agents/tools/'+t.slug,t.name+' agents',t.ids.length+' agents that use '+t.name+'.']),...cases.map(c=>['agents/for/'+c.slug,c.name,c.description]),...pairs.map(p=>['agents/compare/'+p.slug,rules.find(r=>r.slug===p.left)!.title+' vs '+rules.find(r=>r.slug===p.right)!.title,'Compare '+p.category+' agents, their shared tools and their specialties.']),...servers.map(s=>['mcp/'+s.slug,s.name+' MCP server',s.description])].map(([route,title,description])=>[route,{title,description}]))
