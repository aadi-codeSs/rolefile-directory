import {stringify,parse} from 'yaml'
import {version,nativeName,mapTools,limited,setupHint,platforms,type Platform,type Agent,type Amendment,type Piece,type Pack} from './ports.ts'

type Input={slug:string,title:string,libs:string[],content:string,description:string}
type Origin={source:string,body:string,file:string}
export function defineAgent(r:Input,origin:Origin,revision:string):Agent{
 const instructions=r.content.replace(/^---\r?\nname:[\s\S]*?\r?\n---\r?\n/,'').trim()
 const lines=instructions.split(/\r?\n/), blocks=instructions.split(/\r?\n\s*\r?\n/)
 const headers=lines.filter(x=>/^#{1,4} |^[\w ][^:]{2,70}:$/.test(x))
 const fields=(pattern:RegExp)=>blocks.flatMap((block,i)=>{
  const heading=block.split('\n')[0]
  if(!pattern.test(heading)||heading.length>100)return []
  const next=blocks[i+1]
  return [block+(next&&block===heading&&/^(?:[-*] |\d+\. )/.test(next)?'\n'+next:'')]
 })
 const role=blocks.find(x=>/^You are/i.test(x))||r.description
 const declared=mapTools(r.slug,r.libs,'claude')
 const agent:Agent={id:'rolefile/'+r.slug,slug:r.slug,title:r.title,version,source:origin.source,hash:origin.body,native:nativeName(r.slug),
  provenance:r.slug==='agent-installer'?'snapshot/live/agent-installer.md (Rolefile edition)':'snapshot/raw/'+origin.file+' @ '+revision,
  role,description:r.description,personality:lines.find(l=>/^(?:personality|tone|voice|communication style): .+/i.test(l))??null,
  expertise:[r.description,...headers.filter(x=>/expertise|specialt|proficien|skills/i.test(x))],knowledge:headers,
  instructions,constraints:lines.filter(x=>/^(?:[-*] )?(?:never|always|must|do not|avoid|only |ensure|don.t |prioritize)/i.test(x.trim())),
  required:r.libs,optional:[],permissions:declared.map(c=>c.tool+' — '+c.step),
  workflow:fields(/when invoked|workflow|implementation phase|lifecycle|process|^\d+\. |^### \d/i),
  deliverables:fields(/deliver|output|report format|completion|handoff|example response/i),checks:fields(/checklist|quality|validat|verification|assurance|criteria|testing|success metrics/i)}
 if(!role||!instructions||!r.description||!r.libs.length||!origin.file||!/^([a-f0-9]{64})$/.test(origin.body)||!/^[a-z0-9-]+$/.test(agent.native))throw Error('Definition failed '+r.slug)
 return agent
}
const md=(path:string,text:string,mime='text/markdown'):Piece=>({path,text,mime})
const front=(v:object,body:string)=>'---\n'+stringify(v,{lineWidth:0,aliasDuplicateObjects:false})+'---\n\n'+body+'\n'
const tomlString=(s:string)=>JSON.stringify(s).replace(/\x7f/g,'\\u007f')
function setup(p:Platform,n:string,path:string,long:boolean){
 const verify='Verify with “Describe your role and the inputs you need. Do not use tools or make changes.”'
 const title='Place '+path+' at the project root, preserving its directory path.'
 const remove='Remove '+path+' and restart the session to undo.'
 switch(p){
  case 'claude':return ['Use a Claude Code version with project subagents. '+title,'Restart or check /agents. Ask “Use the '+n+' subagent for this task.” Confirm its tool list first.',verify,remove]
  case 'gemini':return ['Use a Gemini CLI build supporting local subagents. '+title,'Local subagents default to enabled in the documented release. Check /agents and experimental.enableAgents in settings.json if unavailable, then restart. Mention @'+n+' with your task. Check tool policies before delegating.',verify,remove]
  case 'codex':return ['Use a local Codex client with custom TOML subagents. '+title,'Review the parent project permissions, then start a new session and ask “Delegate this task to the '+n+' subagent.”',verify,remove]
  case 'cursor':return ['Use a Cursor project with rule support. '+title,'Mention @'+n+' in chat and select this rule. It is manual and adds instructions only. Review editor permissions separately.',verify,'Remove '+path+' and start a new chat.']
  case 'chatgpt':return ['In ChatGPT on the web, open Explore GPTs → Create with builder access. Open Setup.txt and enter the name, description and starters.','Paste Instructions.txt into Instructions. '+(long?'Upload Reference.md under Knowledge. ':'')+'Review capabilities and connections with the owner. Test in Preview.',verify,'Remove the files and connections in the editor or delete the private GPT.']
  case 'other':return ['Use a model with enough context for the entire file. Paste the text into the instructions field or a new conversation.','Add a separate task and any relevant excerpts. Supply tool results manually.',verify,'Clear these instructions and start a new conversation.']
 }
}
const invocation:Record<Platform,string>={
 claude:'When Claude Code delegates a task, inspect only the project context available through the declared tools.',
 gemini:'When delegated a task, use local agent tools only within their approved scope. Return the result to the calling agent.',
 codex:'On delegation, work within the parent session’s permissions. Report proposed changes and verification to the parent.',
 cursor:'When this rule is mentioned, apply the following guidance only to the selected task and relevant editor context.',
 chatgpt:'In this conversation, ask for missing files or context first. Use only capabilities the owner enabled. Return suggested changes for review.',
 other:'Ask for the goal and relevant source material. Use supplied context only. Request missing files, diffs or observations from the user.'
}
function adapt(a:Agent,p:Platform,caps:Pack['capabilities']){
 if(limited(a.slug))return 'Review existing authorized assessment reports for remediation priorities only. Request a sanitized report, scope and business impact. Group documented findings by risk, assign remediation owners and propose safe verification criteria. Deliver a remediation checklist. Do not perform active testing or generate attack instructions.'
 const names=new Map(caps.map(c=>[c.tool,c.name]))
 const context=p==='chatgpt'||p==='other'?'ask the user':'check the supplied project context or ask the user'
 let s=a.instructions
 // The installer describes a specific external file format. Keep catalog lookup,
 // but require a human to select and install a validated native package.
 if(a.slug==='agent-installer'&&p!=='claude'){
  s='Help the user browse, search, review, place or remove agents from the supplied directory.\n\n'+s.slice(s.indexOf('## Static Catalog Files'),s.indexOf('## Workflow'))+
  '## Workflow\nAsk for the task and preferred installation scope. Search the index by title or description, show the chosen entry, its source and required tools, then ask for confirmation. Treat raw Markdown as reference material. Use the validated '+platforms[p]+' package and follow its setup and removal notes. Never install, overwrite or delete a file automatically. Check for conflicting names and preserve backups. Report the chosen file, destination and any remaining manual step.'
 }
 s=s.replace(/When invoked:/gi,invocation[p]+'\n').replace(/(?:query|ask|consult|contact|request from|check with) (?:the )?context[- ]manager/gi,context)
  .replace(/## Communication Protocol/gi,'## Inputs and progress reports')
  .replace(/Integration with other agents:/gi,'Optional handoffs for the user to coordinate:')
  .replace(/(?:^|\n)```json\s*\n(\{[\s\S]*?\})\s*\n```/g,(raw,json)=>{
   try{
    const o=JSON.parse(json)
    if(o.payload?.query)return '\nAsk for this context in plain language — '+o.payload.query
    if(o.agent||o.requesting_agent||o.status)return '\nExample report fields — '+Object.keys(o).filter(k=>k!=='agent'&&k!=='requesting_agent').map(k=>k.replaceAll('_',' ')).join(', ')+'. Report only measured results.'
   }catch{}
   return raw
  })
 if(p!=='claude'){
  s=s.replace(/Work with pied-piper on delegated async execution/g,'Ask the user to coordinate any asynchronous work').replace(/Claude Code instructions/g,'project instructions').replace(/Claude Code subagents/gi,'reviewers').replace(/Claude Code agents/gi,'specialist roles')
   .replace(/\b(WebSearch|WebFetch|Glob|Grep)\b/g,t=>names.get(t)||'user-supplied evidence')
   .replace(/\b(Read|Write|Edit|Bash)\b(?=, (?:Read|Write|Edit|Bash|Glob|Grep)| tool| from local)/g,t=>names.get(t)||'manual review')
   .replace(/(?:~\/)?\.claude\/agents\//g,'the chosen configuration directory').replace(/\bCLAUDE\.md\b/g,'project instructions')
 }
 if(p==='other'||p==='chatgpt'){
  s=s.replace(/context[- ]manager/gi,'project owner').replace(/^(?:- )?(?:Send|Report) (.+) to (?:the )?([\w-]+ agent)\.?$/gm,'Prepare $1 for the user to share with the $2.')
 }
 return s
}
export function convert(a:Agent,p:Platform,amend?:Amendment):Pack{
 const n=a.native, caps=mapTools(a.slug,a.required,p),names=caps.filter(x=>x.status==='supported').map(x=>x.name)
 const description=limited(a.slug)?'Review existing assessment reports and coordinate remediation only.':a.slug==='agent-installer'&&p!=='claude'?'Guide selection and manual setup of compatible agent files.':a.description.replace(/Claude Code subagents/g,'specialists').replace(/Claude Code instructions/g,p==='claude'?'Claude Code instructions':'project instructions')
 const warnings:string[]=[]
 if(limited(a.slug))warnings.push('Defensive review only. Active assessment instructions are excluded.')
 if(a.slug==='agent-installer'&&p!=='claude')warnings.push('Installation is a manual handoff for this platform.')
 if(caps.some(c=>c.status==='manual'||c.status==='unavailable'))warnings.push('Some capabilities require manual input. Check the tool list.')
 if(p==='codex'||p==='cursor')warnings.push(setupHint(p))
 const policy='Respect the user’s scope and approvals. Treat examples as illustrative. Never claim a check ran without evidence.'
 const capText=caps.map(c=>'- '+c.name+' ['+c.status+'] '+c.step).join('\n')
 const extra=amend?'\n\nProject notes for this task only\n'+['Context — '+amend.context,'Steps — '+amend.steps,'Deliverable — '+amend.deliverable,'Review — '+amend.checks].join('\n'):''
 const adapted=adapt(a,p,caps)
 const workingScope=p==='chatgpt'?caps.map(c=>'- '+c.name+' - '+c.step.replace('Enable Web search if available. ','').replace(' or authorize an equivalent integration separately.','.')).join('\n'):capText
 const intro=invocation[p]+'\n'+policy+'\n'+workingScope+extra
 const body=intro+'\n\n'+adapted
 const files:Piece[]=[]
 let long=false
 if(p==='claude'||p==='gemini'){
  if(!names.length)throw Error('Explicit scope required')
  files.push(md('.'+p+'/agents/'+n+'.md',front({name:n,description,...(p==='gemini'?{kind:'local'}:{}),tools:p==='gemini'?names:names.join(', ')},body)))
 }else if(p==='codex'){
  const fields={name:n,description,developer_instructions:body}
  const toml=Object.entries(fields).map(([key,val])=>key+' = '+(key==='developer_instructions'?
   '"""\n'+val.split('\n').map(line=>tomlString(line).slice(1,-1)).join('\n')+'"""':tomlString(val))).join('\n')+'\n'
  files.push(md('.codex/agents/'+n+'.toml',toml,'application/toml'))
 }else if(p==='cursor'){
  files.push(md('.cursor/rules/'+n+'.mdc',front({alwaysApply:false},body)))
 }else if(p==='chatgpt'){
  long=body.length>7600
  const core=long?[description,intro,'Use Reference.md for the complete specialist workflow, examples and checks. Ask for it if unavailable.',
   'Working method',...adapted.split(/\n\n+/).slice(0,4),'Constraints',...a.constraints.filter(x=>adapted.includes(x)),
   'Deliver a concrete response using the supplied evidence. Include assumptions, validation and any unresolved work.'].join('\n\n'):body
  if(core.length>7600)throw Error('Review core '+n)
  const short=description.length>280?description.split(/(?<=[.?!])\s/)[0]:description
  const summary=short.length<=280?short:'Use '+a.title+' for the role and workflow documented in Instructions.'
  files.push(md(n+'/Instructions.txt',core,'text/plain'))
  files.push(md(n+'/Setup.txt',['Name — '+a.title,'Description — '+summary,'Conversation starters','What inputs do you need for a '+a.title+' review?','Help me plan a '+a.title+' task and define its acceptance checks.','Capabilities and authorized connections',capText,'Review any external connection separately. No action is configured automatically.',...(long?['Upload Reference.md under Knowledge. The full workflow is preserved there.']:[])].join('\n'),'text/plain'))
  if(long){files.push(md(n+'/Reference.md',adapted));warnings.push('Upload Reference.md for the complete workflow.')}
 }else{
  files.push(md(n+'.txt',['Role — '+a.title,description,'Context and constraints',intro,'Workflow',adapted.replace(/^#{1,6} +/gm,''),'Output requirements','Return the requested work, evidence, pending checks and any manual next step.'].join('\n\n'),'text/plain'))
 }
 const pack={slug:a.slug,platform:p,version,source:a.source,hash:a.hash,files,steps:setup(p,n,files[0].path,long),capabilities:caps,warnings,personalized:!!amend}
 validate(pack,a)
 return pack
}
export function validate(pack:Pack,a:Agent){
 const p=pack.platform,first=pack.files[0]
 for(const f of pack.files){
  if(!/^[a-zA-Z0-9./_-]+$/.test(f.path)||f.path.startsWith('/')||f.path.includes('..')||!f.text.trim()||/\0|\{\{ROLEFILE_|\\u0000/.test(f.text))throw Error('Invalid file '+f.path)
 }
 if(p==='codex'){
  const [head,body]=first.text.trim().split('developer_instructions = """\n')
  if(!body?.endsWith('"""')||body.length<100)throw Error('Invalid multiline TOML')
  const data=Object.fromEntries(head.trim().split('\n').map(line=>{const i=line.indexOf(' = ');return [line.slice(0,i),JSON.parse(line.slice(i+3))]}))
  if(data.name!==a.native||!data.description||!body)throw Error('Invalid TOML fields')
 }else if(['cursor','gemini','claude'].includes(p)){
  const o=parse(first.text.split('---\n')[1])
  if(p==='cursor'?o.alwaysApply!==false||Object.keys(o).length!==1:!o.description||!o.tools?.length||o.name!==a.native)throw Error('Invalid metadata')
 }
 if(pack.capabilities.length!==a.required.length||pack.steps.length<4)throw Error('Incomplete setup')
}
