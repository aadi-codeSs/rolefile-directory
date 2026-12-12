import {localBrowser} from './local-browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {start} from './server.mjs'
import {brief} from './evaluation.mjs'

// Never call a model or the hosted index as part of the audit.
for(const k of ['GROQ_API_KEY','OPENAI_API_KEY','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_PUBLISHABLE_KEY','ROLEFILE_READER_TOKEN'])process.env[k]=''
const dir='evidence/themes/'
fs.mkdirSync(dir,{recursive:true})
const {url,close}=await start()
const b=await localBrowser(process.env.CHROME_CHANNEL)
const results=[],errors=[],scans=[],metrics=[],requests=[],shots=[]
const original=fs.readFileSync('public/data/rules/typescript-pro.md','utf8')
const compare='/agents/compare/agent-installer-vs-agent-organizer/'
let page,tag
const first=s=>page.locator(s).first()
const click=s=>first(s).click()
const press=k=>page.keyboard.press(k)
const record=(name,ok)=>{results.push({tag,name,ok:!!ok});if(!ok)console.log('FAIL',tag,name)}
const settle=async()=>{await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(290)}
async function fresh(width,scheme,blocked=false){
 await page?.close()
 tag=scheme+'-'+width+(blocked?'-blocked':'')
 page=await b.newPage({viewport:{width,height:width===375?812:width===768?1024:900},colorScheme:scheme,hasTouch:width<1000,permissions:['clipboard-write','clipboard-read'],reducedMotion:blocked?'reduce':'no-preference'})
 page.setDefaultTimeout(11000)
 await page.route('https://**/*',r=>r.abort())
 page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push([tag,m.text().slice(0,160)])})
 page.on('response',r=>{if(r.url().startsWith(url)&&r.status()>=400&&!r.url().includes('/api/rolefile/personalize'))errors.push([tag,r.status(),new URL(r.url()).pathname])})
 page.on('pageerror',e=>errors.push([tag,e.message.slice(0,160)]))
 page.on('request',r=>{if(r.url().includes('/api/rolefile/'))requests.push([tag,new URL(r.url()).pathname])})
 await page.addInitScript(block=>{
  if(block)Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Disabled','SecurityError')}})
  window.shift=0
  new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.shift+=e.value}).observe({type:'layout-shift',buffered:true})
  const watcher=new MutationObserver(()=>{
   if(document.body){window.beforeBodyPaint=document.documentElement.dataset.theme;watcher.disconnect()}
  })
  watcher.observe(document,{childList:true,subtree:true})
 },blocked)
}
async function visit(path){
 await page.goto(url+path,{waitUntil:'load'})
 await page.locator('main h1').first().waitFor()
 await settle()
}
async function shot(label,axe=false){
 await settle()
 const id=tag+'-'+label
 const dimensions=await page.evaluate(()=>{
  const panel=document.querySelector('.filebar')
  const issues=[]
  if(document.documentElement.scrollWidth>innerWidth+1)issues.push('overflow')
  if(panel?.offsetWidth&&Array.from(panel.children).some(x=>x.getBoundingClientRect().bottom>panel.getBoundingClientRect().bottom+1))issues.push('file bar clipped')
  const controls=document.querySelectorAll('.theme-toggle,.primary,.quick,.picker select,.variant button,.rowcopy button,.show-preview,.modes button,.reader-actions button,.reader-actions a')
  if([...controls].some(x=>x.offsetWidth&&(x.offsetWidth<44||x.offsetHeight<44)))issues.push('small primary control')
  return issues
 })
 record(label+' layout '+dimensions.join(', '),!dimensions.length)
 await page.screenshot({path:dir+id+'.png'})
 shots.push(id)
 if(axe){
  if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
  const issues=await page.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})
   return r.violations.map(v=>({id:v.id,nodes:v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])}))})
  scans.push({id,issues})
  if(issues.length)console.log(id,JSON.stringify(issues).slice(0,450))
 }
}
const schemeOf=()=>page.evaluate(()=>document.documentElement.dataset.theme)
const focus=()=>page.evaluate(()=>document.activeElement.id)
const mode=()=>first('.theme-toggle')
async function ready(reader){
 await page.waitForFunction(([sel,text])=>document.querySelector(sel+' pre')?.textContent===text,[reader,original])
}
async function copyAndSave(reader){
 await click(reader+' .primary')
 await page.waitForFunction(expected=>navigator.clipboard.readText().then(t=>t.replaceAll('\r\n','\n')===expected),original)
 const [file]=await Promise.all([page.waitForEvent('download'),click(reader+' [title^="Download"]')])
 record('Original clipboard and file',file.suggestedFilename()==='typescript-pro.md'&&fs.readFileSync(await file.path()).equals(Buffer.from(original)))
}
async function exercise(width,scheme){
 await fresh(width,scheme)
 const prior=requests.length
 const desktop=width>=980
 const reader=desktop?'.preview':'.full'
 await visit('/')
 const opposite=scheme==='light'?'dark':'light'
 record('OS preference before paint',await page.evaluate(()=>window.beforeBodyPaint)===scheme&&await schemeOf()===scheme)
 await shot('home',true)
 await page.emulateMedia({colorScheme:opposite})
 await settle()
 record('Follow system when unpinned',await schemeOf()===opposite)
 await mode().focus()
 if(desktop)await press('Space')
 else await mode().tap()
 await settle()
 record('Toggle by keyboard or touch',await schemeOf()===scheme&&await mode().getAttribute('aria-pressed')===String(scheme==='dark')&&await mode().getAttribute('aria-label')==='Switch to '+opposite+' mode')
 await mode().focus()
 await press('Control+k')
 await first('dialog.command[open]').waitFor()
 await first('.command input').fill('react specialist')
 await shot('command',true)
 await press('Escape')
 record('Dialog restores toggle focus',await mode().evaluate(el=>el===document.activeElement))
 await visit('/?q=typescript+pro')
 await first('#preview-typescript-pro').waitFor()
 if(desktop)await ready(reader)
 await settle()
 const measurement=await page.evaluate(()=>({theme:window.beforeBodyPaint,cls:window.shift,results:document.querySelectorAll('.result').length,query:document.getElementById('catalog-search').value}))
 metrics.push({tag,...measurement})
 record('Saved override applied on filtered entry',measurement.theme===scheme&&measurement.results===1&&measurement.query==='typescript pro')
 await shot('filtered',true)
 if(width===768){await visit('/mcp/');await shot('servers',true);return}
 if(desktop){
  await click('#open-typescript-pro')
  await ready('.full')
  await first('.back').click()
  await ready(reader)
  await settle()
  record('Full page back restores preview focus',await focus()==='open-typescript-pro')
 }else{
  await first('#preview-typescript-pro').tap()
  await ready(reader)
 }
 await shot('reader',true)
 await copyAndSave(reader)
 await first(reader+' .prompt').evaluate(el=>{el.focus();el.scrollTop=el.scrollHeight})
 if(!desktop)await first('.full .line:last-child').scrollIntoViewIfNeeded()
 await settle()
 const end=await page.evaluate(r=>{
  const pre=document.querySelector(r+' .prompt'),line=pre.lastElementChild.lastElementChild
  const actions=document.querySelector(r+' .reader-actions')
  line.scrollIntoView({block:'center'})
  const y=line.getBoundingClientRect().top
  return y>=0&&y<=(getComputedStyle(actions).position==='fixed'?actions.getBoundingClientRect().top:innerHeight)
 },reader)
 record('Reach last prompt line',end)
 if(!desktop){await click('.back');await first('#preview-typescript-pro').waitFor();await settle()}
 await first('.mode-line select').selectOption('codex')
 if(!desktop){await first('#preview-typescript-pro').tap()}
 await first(reader+' .config-controls').waitFor()
 await shot('codex',true)
 await click(reader+' .variant button:first-child')
 await ready(reader)
 await page.reload()
 await ready(reader)
 await settle()
 record('Deliberate Original survives reload',await first(reader+' .variant button:first-child').getAttribute('aria-pressed')==='true'&&await first('.picker select').inputValue()==='codex')
 await visit('/?q=zzz-unmatched-123')
 await first('.empty').waitFor()
 await shot('empty')
 await click('.empty .btn')
 await first('#preview-angular-architect').waitFor()
 await first('.mode-line select').selectOption('')
 await click('.modes button:last-child')
 await click('.find-submit')
 const field=first('.finder textarea')
 record('Empty goal focus and validation',await field.evaluate(el=>el===document.activeElement&&el.getAttribute('aria-invalid')==='true'))
 await field.fill(brief)
 await click('.find-submit')
 await first('.mode-line select[aria-invalid=true]').waitFor()
 await shot('validation',true)
 record('Missing platform gets focus',await first('.mode-line select').evaluate(el=>el===document.activeElement))
 await first('.mode-line select').selectOption('codex')
 await first('#match-validation').waitFor({state:'hidden'})
 record('No requests for navigation, validation or exports',prior===requests.length)
 await field.press('Control+Enter')
 await first('.team-buttons').waitFor()
 await shot('matching',true)
 await click('.team-buttons button')
 await click('.team-buttons .btn:last-child')
 await first('dialog .filechoices').waitFor()
 await shot('team',true)
 await press('Escape')
 await visit(compare)
 await shot('compare',true)
 await visit('/mcp/figma/')
 await shot('mcp',true)
 await visit('/learn/')
 await shot('learn',true)
 await visit('/agents/tools/')
 record('Correct navigation context',await first('.desktop-nav .popup a.current').textContent()==='By tool')
 console.log('Completed',tag)
}
try{
 for(const scheme of ['dark','light'])for(const width of [1440,375,768])await exercise(width,scheme)
 await fresh(375,'dark',true)
 await visit('/')
 await mode().tap()
 await settle()
 record('Storage blocked and reduced motion',await schemeOf()==='light'&&await mode().evaluate(el=>getComputedStyle(el.firstElementChild).transitionDuration==='0s'))
 await page.emulateMedia({colorScheme:'light'})
 await page.emulateMedia({colorScheme:'dark'})
 await settle()
 record('In-memory choice survives OS changes',await schemeOf()==='light')
 await fresh(1440,'dark')
 await page.route('**/data/rules/typescript-pro.json*',r=>r.abort(),{times:1})
 await visit('/?q=typescript+pro')
 await first('.preview [role=alert]').waitFor()
 await shot('failed',true)
 await click('.preview .btn')
 await ready('.preview')
 record('Retry reloads complete prompt',true)
 for(const width of [320,375,760,761,879,880,979,980,1024,1199,1200,1366,1600]){
  await page.setViewportSize({width,height:width===879?390:768})
  await shot('width-'+width)
 }
 assert.equal(requests.length,4)
}catch(e){errors.push([tag,e.message.slice(0,400)]);console.log(e.message.slice(0,400))}
finally{
 await b.close();await close()
 const summary={checks:results.length,failed:results.filter(x=>!x.ok).length,scans:scans.length,violations:scans.flatMap(x=>x.issues).length,errors:errors.length,screenshots:shots.length}
 fs.writeFileSync(dir+'results.json',JSON.stringify({summary,results,metrics,scans,errors,requests,shots},null,2))
 console.log(summary,metrics)
 process.exit(summary.errors||summary.failed||summary.violations?1:0)
}
