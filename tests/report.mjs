import {manifest,evidenceFor} from './inventory.mjs'
import fs from 'node:fs'
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const channel=process.env.BROWSER_CHANNEL||'chrome'
const crawl=read('evidence/routes.json'), UI=read('evidence/'+channel+'/tests.json')
const external=read('evidence/external.json')
const meta=read('generated/manifest.json')
const cases=UI.results, controls=[]
const refs={
 'mobile-jump':['/agents/#research-and-analysis','Return to a late result by touch with focus and scroll restored'],
 'pane-actions':['/?q=typescript+pro','Download the displayed prompt, share its URL and open it'],
 'row-share':['/?q=typescript+pro','Share a compact result and locate the raw Markdown'],
 'command-empty':['/','Recover from an empty keyboard search and open Typescript Pro'],
 'mcp-empty':['/mcp/?q=figma','Reset an empty server filter and retain the next query on refresh'],
 home:['/','Browse the server carousel, grouped agents and six initial groups'],
 search:['/?q=typescript+pro','Find only Typescript Pro, preserve the search after refresh'],
 preview:['/?q=react','Read the selected prompt without navigation and copy the full body'],
 detail:['/typescript-pro/','Reveal six tools, copy the prompt, save typescript-pro.md, share and return'],
 keyboard:['/','Open quick search, choose React Specialist and follow its canonical link'],
 clear:['/?q=No-match-zzz-9977','Clear an empty query, navigate history and search all groups'],
 resume:['/?q=expert','Return to the same list, focus and scroll position'],
 hash:['/agents/#research-and-analysis','Reveal the last category before scrolling'],
 facets:['/agents/','Find agent prompts by category, tool or use case'],
 compare:['/agents/compare/agent-installer-vs-agent-organizer/','Compare both tool sets and open the FAQ'],
 servers:['/mcp/figma/','Find Figma, read its configuration and follow the install guide link'],
 tutorial:['/learn/','Load the first YouTube embed and expose its watch link'],
 denial:['/typescript-pro/','Select all prompt text when clipboard permission fails'],
 offline:['/','Retry a failed preview, select quickly and copy the correct prompt'],
 long:['/mobile-developer/','Read the final line of a long prompt'],
 phone:['/?q=typescript+pro','Use touch to read, copy and return to results'],
 reflow:['/','Read the catalog at narrow widths and enlarged text'],
 exports:['/agents/','Check the clipboard, filename and Markdown bytes of every prompt'],
 notfound:['/not-a-rolefile/','Recover from a missing page with a home link'],
 menu:['/about/','Use the More menu, documentation and contribution links'],
 loadbutton:['/agents/','Load all remaining groups explicitly']
}
const improvements=new Set(['preview','reflow','resume','denial','offline','pane-actions','mobile-jump'])
for(const {id,description,pass,error} of cases){
 const [destination,outcome]=refs[id]||['/',description]
 controls.push({id,destination,outcome,evidence:improvements.has(id)?'Rolefile design brief':evidenceFor(id),acceptance:description,test:'tests/browser.mjs#'+id,scope:improvements.has(id)?'design':'functional',status:pass?'pass':'fail',error})
}
const summaries={}
for(const scope of ['functional','design']){
 const set=controls.filter(x=>x.scope===scope)
 summaries[scope]={passed:set.filter(x=>x.status==='pass').length,total:set.length}
}
const sourceOnly=['/api','/api/typescript-pro','/api/download/typescript-pro','/api/install/typescript-pro','/openapi.json','/generate','/login','/auth/callback','/api/generate','/g/test','/members','/advertise','/checkout','/checkout/success'].map(path=>({path,live:404,rolefile:crawl.requests[path],enabled:false}))
const scope='Journey-level results. A failure stops later assertions within the same journey. The page crawl, content hashes, UX checks and external probes are separate.'
const routes=crawl.pages.map(p=>({id:'route:'+p.path,destination:p.path,expected:p.h1,evidence:'snapshot/live.json, snapshot/metadata.json, pinned source',test:'tests/check.mjs',status:p.status===200&&p.ok?'pass':'fail',targets:p.links}))
const checks=crawl.groups.map(g=>({...g,id:'group:'+g.path+g.what,test:'tests/check.mjs',evidence:'snapshot/live.json and snapshot/metadata.json'}))
const mapping=manifest(crawl,UI,controls)
const inventory={...mapping,scope,summaries,controls,routes,checks,requests:crawl.requests,sourceOnly,external,content:{counts:meta.counts,warnings:meta.warnings,records:crawl.records,exports:UI.exportsTested},failures:crawl.failures,accessibility:UI.accessibility,observations:UI.observations}
fs.writeFileSync('evidence/inventory.json',JSON.stringify(inventory,null,2))
const passed=UI.exportsTested.filter(x=>x.pass).length
const ops=mapping.operations,signals=UI.observations.filter(x=>x.view),access=UI.accessibility
const fullPass=ops.filter(x=>x.status==='pass').length
const report=[

 '# Rolefile verification results','',
 'Catalog observed on '+mapping.observation+'. [Pinned snapshot](snapshot/git.json) at revision `'+mapping.revision+'`.','',
 '## Production checks','',scope,'',
 '| Suite | Passed | Expected |','| --- | ---: | ---: |',
 '| Public browser scenarios | '+summaries.functional.passed+' | '+summaries.functional.total+' |',
 '| Public actions within those scenarios | '+fullPass+' | '+ops.length+' |',
 '| Additional UX scenarios | '+summaries.design.passed+' | '+summaries.design.total+' |',
 '| Rendered pages | '+crawl.summary.routes+' | 432 |',
 '| HTTP checks including files, missing paths and redirects | '+mapping.requested.filter(x=>x.status==='pass').length+' | '+mapping.requested.length+' |',
 '| Prompt bodies, JSON, Markdown and readers | '+crawl.summary.records+' | 166 |',
 '| Ordered related-agent lists | '+crawl.summary.relations+' | 166 |',
 '| Membership and detail checks | '+crawl.summary.groups+' | 266 |',
 '| Native browser copies and file downloads | '+passed+' | 166 |',
 '| Automated accessibility scans with zero reported violations | '+access.filter(x=>!x.issues.length).length+' | '+access.length+' |','',
 'The page crawl found '+crawl.summary.broken.length+' broken internal targets among '+crawl.summary.targets+' distinct paths. It recorded '+crawl.failures.length+' exceptions. The browser reported '+UI.errors.length+' uncaught errors. Counts describe enumerated tests. They do not establish exhaustive equivalence for every query, device or remote service.','',
 '## Catalog and deployment','',
 'The published index held 166 agents across 10 categories. The home page advertised 200+. Rolefile uses the verified count. It indexes 8 tools, 10 use cases, 212 oriented comparisons, 17 MCP servers and 8 videos. The reference sitemap exposed 100 of the 212 pairs. Rolefile includes them all.','',
 'The 266 checks cover 10 category lists, 8 tool lists, 10 use-case rankings, the ordered comparison index, 212 tool differences, 17 server details and 8 tutorial records. Independent source parsing verifies the related-agent order, raw tool lists and category memberships. A separate token index recreates the comparison paths. The source snapshot fixes the ordering. Rolefile pins separate fingerprints for the installer revision.','',
 'All raw files have pinned Git blob IDs. SHA-256 entries for source, expected prompt, served text, native clipboard input and readback, and downloaded bytes are in evidence/inventory.json. Windows uses CRLF for clipboard readback. The requested string and the saved files retain the deployed line endings. Eight malformed headers are included in exports. Agent Installer uses Rolefile data paths.','',
 'The live More menu showed Learn and About. Developers was reachable directly. Static JSON and Markdown were served. The discovery file still referred to unavailable API routes. The 14 excluded paths below returned 404 on the reference. Rolefile defaults to the same status. The experimental read-only API rewrites are disabled and have no parity credit. Legacy authentication, project generation, stored projects, installer commands, assistant handoffs, advertising and checkout were unconfirmed. Rolefile matching and personalization have separate opt-in services and a separate test report. No payments, account actions or prompt execution were attempted.','',
 sourceOnly.map(x=>'\`'+x.path+'\`').join(', '),'',
 '## Design and interaction review','',
 'At 1440 × 900 the reference grid showed eight full cards. Rolefile showed three complete rows and the selected prompt, with its name, tools and copy action together. At 1366 × 768 three copy controls fit above the fold. On a single-result query, reviewing the entire prompt and copying takes one copy action in Rolefile. The reference requires opening the agent and then copying. Both allow direct copying without a full read.','',
 'The React preview stayed at the same scroll position through a pointer copy. The comparison page aligns shared and exclusive tools and stacks the same criteria on phones. The deep desktop and mobile return tests required the same focused result and a scroll difference under four CSS pixels. The phone reader retains a bottom action bar.','',
 'Chrome was tested at 19 widths from 320 to 1920 CSS pixels, including both sides of the layout boundaries. Reflow checks include a reader with enlarged text. Screenshots include 390 × 844 and 1440 × 900, plus empty, failed, retry, keyboard, focus and long-content states. Automated axe checks do not establish full WCAG conformance. Edge closed during two headless launch attempts. No Safari, Firefox, physical-phone or screen-reader result is claimed.','',
 ...signals.map(x=>'- Local '+x.view+' Chrome sample — LCP '+Math.round(x.lcp)+' ms, CLS '+x.cls.toFixed(4)+'.'),'',
 'These are individual local samples with third-party requests blocked. Field LCP, CLS and INP percentiles remain unavailable.','',
 '## External destinations','',
 'Read-only checks retrieved '+external.filter(x=>x.outcome==='retrieved').length+' of '+external.length+' external destinations or their repository documentation. Four historical server READMEs and the original Obsidian project returned 404 on repository checks. Six server pages now lead with a current guide, an archive or a clearly identified alternative. Each original destination is still marked and available. Four YouTube watch pages and the old Supabase package route could not be confirmed. Embedded playback and remote image availability are unverified.','',
 ...external.filter(x=>x.outcome!=='retrieved').map(x=>'- '+x.outcome+' — '+x.url),'',
 '## Browser scenarios','',...cases.map(x=>'- '+(x.pass?'PASS':'FAIL')+' — '+x.description+(x.error?' — '+x.error:'')),'',
 '## Reproduction','',
 'Run npm ci, npm run build, npm run typecheck, npm run lint and npm test from the root. See README.md for requirements and attribution. Initial failures are retained under evidence/history/. The first run mixed up Windows clipboard line endings and raw prompt bytes. A later test triggered automatic scrolling in the driver. The corrected test sends the pointer directly to the visible button and asserts the same scroll offset before and after copying.','',
 ...crawl.failures.map(x=>JSON.stringify(x))
]
fs.writeFileSync('Rolefile-Coverage.md',report.join('\n')+'\n')
console.log(summaries,crawl.summary,'verified exports',passed)
if(mapping.requested.some(x=>x.status==='fail')||crawl.failures.length||UI.errors.length||cases.some(x=>!x.pass)||passed!==166||UI.accessibility.some(x=>x.issues.length))process.exitCode=1
