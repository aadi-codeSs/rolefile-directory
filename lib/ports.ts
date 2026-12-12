export const version='1.0.0'
export const platforms={claude:'Claude Code',chatgpt:'ChatGPT',codex:'OpenAI Codex',gemini:'Gemini CLI',cursor:'Cursor',other:'Other AI models'} as const
export type Platform=keyof typeof platforms
export const targets=Object.keys(platforms) as Platform[]
export function isPlatform(v:unknown):v is Platform{return typeof v==='string'&&Object.hasOwn(platforms,v)}
export type Piece={path:string,mime:string,text:string}
export type Capability={tool:string,status:'supported'|'setup'|'manual'|'unavailable',name:string,step:string}
export type Pack={slug:string,platform:Platform,version:string,source:string,hash:string,files:Piece[],steps:string[],capabilities:Capability[],warnings:string[],personalized:boolean}
export type Amendment={context:string,steps:string,deliverable:string,checks:string}
export type Candidate={slug:string,reason:string,responsibility:string,handoff:string}
export type Finding={source:'local'|'ai',status:'match'|'clarify'|'none',message:string,items:Candidate[],team:string[],note?:string}
export type Agent={id:string,slug:string,native:string,title:string,version:string,source:string,hash:string,provenance:string,description:string,role:string,personality:string|null,expertise:string[],knowledge:string[],instructions:string,constraints:string[],required:string[],optional:string[],permissions:string[],workflow:string[],deliverables:string[],checks:string[]}
export const nativeName=(slug:string)=>slug.replaceAll('.','-dot-')
export const limited=(slug:string)=>slug==='penetration-tester'
const tools:Record<string,[string,string,string]>={
 Read:['read_file','file reading','Provide relevant files or a sanitized diff.'],
 Write:['write_file','file creation','Return complete file contents for review if writing is blocked.'],
 Edit:['replace','file editing','Return a proposed diff for manual application.'],
 Grep:['grep_search','text search','Ask for the relevant matches and surrounding text.'],
 Glob:['glob','file discovery','Request a directory listing with sensitive paths removed.'],
 Bash:['run_shell_command','terminal commands','Ask for the output of approved local checks.'],
 WebFetch:['web_fetch','URL retrieval','Ask for excerpts from the linked material.'],
 WebSearch:['google_web_search','web search','Ask for dated sources if browsing is disabled.']
}
const external:Record<string,string>={
 'airis-mcp-gateway':'gateway results','context-manager':'project context','error-coordinator':'an error summary','pied-piper':'coordination notes','subagent-catalog:search':'catalog search results','subagent-catalog:fetch':'the selected catalog entry','chrome-mcp':'browser observations','computer-use':'screenshots of the interaction','mcp__bgpt__search_papers':'paper citations','mcp__prompt-to-asset':'an approved asset'
}
export function mapTools(slug:string,labels:string[],p:Platform):Capability[]{
 return labels.map((tool):Capability=>{
  const spec=tools[tool]
  if(!spec){
   if(!external[tool])throw Error('Unclassified source capability')
   return {tool,status:'manual',name:external[tool],step:'No connection is assumed. Supply '+external[tool]+' manually or authorize an equivalent integration separately.'}
  }
  const [gemini,meaning,step]=spec
  if(limited(slug)&&tool==='Bash')return {tool,status:'unavailable',name:meaning,step:'Excluded from this defensive review. Use existing reports only.'}
  if(p==='other')return {tool,status:'manual',name:meaning,step}
  if(p==='chatgpt'){
   if(tool.startsWith('Web'))return {tool,status:'setup',name:'Web search',step:'Enable Web search if available. '+step}
   return {tool,status:tool==='Bash'?'unavailable':'manual',name:meaning,step:'No direct project access. '+step}
  }
  if(p==='claude'||p==='gemini')return {tool,status:'supported',name:p==='claude'?tool:gemini,step:'Subject to local policy. '+step}
  return {tool,status:'setup',name:meaning,step:(p==='codex'?'Check the parent session. ':'Check editor permissions. ')+step}
 })
}
export function copyLabel(p:Platform|'',index=0){
 if(!p||p==='other')return 'Copy prompt'
 if(index)return 'Copy file'
 return p==='chatgpt'?'Copy instructions':p==='cursor'?'Copy rule':'Copy config'
}
export const fileName=(path:string)=>path.split('/').at(-1)!
export function payloadPath(slug:string,p:Platform){
 return '/data/exports/'+version+'/'+slug+'/'+p+'.json'
}
export const setupHint=(p:Platform)=>({
 claude:'Review tool permissions in Claude Code.',chatgpt:'Paste instructions and configure capabilities in the GPT editor.',
 codex:'Tool access follows the parent Codex session.',gemini:'Check subagent support and local tool policies.',
 cursor:'Mention the rule manually in Cursor.',other:'Supply files and tool results manually.'
})[p]
