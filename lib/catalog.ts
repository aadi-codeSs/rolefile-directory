import index from '@/generated/index.json'
export const {rules,categories,tools,servers}=index
export type Rule=typeof rules[number]
export type Server=typeof servers[number]
export type Group={name:string,slug:string,ids:string[]}
export const byId=new Map(rules.map(r=>[r.slug,r]))
export const get=(slug:string)=>byId.get(slug)!
export const category=(r:Rule)=>categories.find(c=>c.name===r.tags[0])!
export const docs='https://docs.anthropic.com/en/docs/claude-code/sub-agents'
export const repo='https://github.com/aadi-codeSs/rolefile-directory'
export const contribute=repo+'/issues/new'
export const upstream='https://github.com/VoltAgent/awesome-claude-code-subagents'
export const origin=(process.env.NEXT_PUBLIC_BASE_URL||'http://localhost:3000').replace(/\/+$/,'')
export const canonical=(slug:string)=>'/'+slug+'/'
export const serverMatches=(s:Server,q:string)=>[s.name,s.description].some(t=>t.toLowerCase().includes(q.toLowerCase()))
export const catalogTitle='Rolefile — Claude Code agents and MCP servers'
export const description='Search '+rules.length+' Claude Code agent prompts across '+categories.length+' categories. Compare tools, read full Markdown and explore '+servers.length+' MCP servers.'
