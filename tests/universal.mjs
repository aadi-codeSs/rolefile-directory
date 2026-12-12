import {localBrowser} from './local-browser.mjs'
import {start} from './server.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {brief,expected} from './evaluation.mjs'
import {convert} from '../lib/convert.ts'
import {agents} from '../server/index.ts'
for(const k of ['GROQ_API_KEY','OPENAI_API_KEY','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_PUBLISHABLE_KEY','ROLEFILE_READER_TOKEN'])process.env[k]=''
const dark=process.argv[2]==='dark'
const colorScheme=dark?'dark':'light'
const dir=dark?'evidence/universal-dark/':'evidence/universal/'
fs.mkdirSync(dir,{recursive:true})
const {url,close}=await start(),b=await localBrowser(process.env.CHROME_CHANNEL)
const log=[],issues=[],requests=[],errors=[],scans=[]
const check=(name,ok)=>{assert.ok(ok,name);log.push(name);console.log('ok',name)}
const std=(p,id='typescript-pro')=>JSON.parse(fs.readFileSync('public/data/exports/1.0.0/'+id+'/'+p+'.json'))
const config=async page=>{
 page.setDefaultTimeout(9000)
 await page.route('https://**/*',r=>r.abort())
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(r.url().includes('/api/rolefile/')||/api.groq|api.openai|supabase\.co/.test(r.url()))requests.push(r.url().split('/').at(-1))})
}
let page
const loc=s=>page.locator(s).first(),by=t=>page.getByText(t,{exact:true}).first(),click=s=>loc(s).click(),select=p=>loc('.mode-line select').selectOption(p)
const shot=async name=>{
 await page.waitForTimeout(220)
 await page.screenshot({path:dir+name+'.png'})
 const bad=await page.evaluate(()=>{
  const xs=[...document.querySelectorAll('button,select,textarea, .filebar, .cfg-inline,.reader,.team-block,.match-source, dialog[open]')]
  const wide=xs.filter(x=>x.getBoundingClientRect().width>0&&x.getBoundingClientRect().right>innerWidth+2&&!x.closest('.strip')).map(x=>x.className)
  return document.documentElement.scrollWidth>innerWidth+1||wide.length?[innerWidth,document.documentElement.scrollWidth,wide.slice(0,5)]:null
 })
 if(bad){issues.push([name,bad]);console.log('layout',name,bad)}
}
const scan=async name=>{
 if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
 const v=await page.evaluate(async()=>{
  const report=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})
  return report.violations.map(x=>[x.id,x.nodes[0].target,x.nodes[0].failureSummary.slice(0,140)])
 })
 scans.push({name,violations:v});if(v.length){issues.push([name,v]);console.log('axe',name,v)}
}
const ready=(text,reader='.preview')=>page.waitForFunction(([t,r])=>document.querySelector(r+' pre')?.textContent===t,[text,reader])
const clipboard=text=>page.waitForFunction(t=>navigator.clipboard.readText().then(v=>v.replaceAll('\r\n','\n')===t),text)
const downloads=async selector=>{
 const [file]=await Promise.all([page.waitForEvent('download'),click(selector)])
 return [file.suggestedFilename(),fs.readFileSync(await file.path())]
}
const choose=(name)=>page.getByRole('button',{name,exact:true}).first().click()
const esc=async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(100)}
const doubled=()=>page.evaluate(()=>{
 const list=Array.from(document.querySelectorAll('body *:not(svg,svg *,script,style)')).filter(x=>x.offsetHeight||x.offsetWidth).map(x=>[x,parseFloat(getComputedStyle(x).fontSize)])
 for(const [el,px] of list)el.style.fontSize=px*2+'px'
})
try{
page=await b.newPage({colorScheme,viewport:{width:1440,height:900},permissions:['clipboard-read','clipboard-write'],reducedMotion:'reduce'})
await config(page)
await page.goto(url+'/?q=typescript+pro')
await loc('#preview-typescript-pro').waitFor()
const original=fs.readFileSync('public/data/rules/typescript-pro.md','utf8')
await ready(original)
await click('.rowcopy button');await clipboard(original)
check('Immediate original row copy',true)
await page.route('**/exports/**/gemini.json*',async r=>{await new Promise(res=>setTimeout(res,480));await r.continue().catch(()=>{})},{times:1})
await select('gemini');await page.waitForTimeout(55);await select('cursor')
await ready(std('cursor').files[0].text)
await page.waitForTimeout(550)
check('Late result does not replace active config',await loc('.preview pre').textContent()===std('cursor').files[0].text)
for(const p of ['claude','gemini','codex','chatgpt','cursor','other','']){
 await select(p)
 const files=p?std(p).files:[{path:'typescript-pro.md',text:original}]
 for(const [i,file] of files.entries()){
  if(i)await loc('.cfg-inline select').selectOption(String(i))
  await ready(file.text)
  await click('.preview .primary');await clipboard(file.text)
  const [name,bytes]=await downloads('.preview [title^=Download]')
  check('Reader, clipboard and download '+(p||'original')+' '+i,bytes.equals(Buffer.from(file.text))&&name===file.path.split('/').at(-1))
  if(p==='chatgpt'&&i===1){await click('.rowcopy button');await clipboard(file.text);await shot('chatgpt-companion')}
 }
}
check('Standard browsing without inference',!requests.length)
await select('codex')
const initial=std('codex').files[0].text
await ready(initial)
await loc('.preview pre').evaluate(el=>{el.scrollTop=240})
await click('.modes button:last-child')
await loc('.brief textarea').fill(brief)
await page.keyboard.press('End');await page.keyboard.press('Enter')
check('Enter inserts a line', (await loc('.brief textarea').inputValue()).includes('\n'))
await loc('.brief textarea').fill(brief)
await choose('Search agents');await ready(initial)
check('Search state and reader scroll',await loc('#catalog-search').inputValue()==='typescript pro'&&await loc('.preview pre').evaluate(x=>x.scrollTop)===240)
await choose('Find my agent')
check('In-memory draft, no calls while typing',await loc('.brief textarea').inputValue()===brief&&!requests.length)
await shot('draft');await scan('draft')
await page.route('**/api/rolefile/match',async r=>{await new Promise(res=>setTimeout(res,700));await r.continue().catch(()=>{})},{times:1})
await loc('.brief textarea').press('Control+Enter')
await loc('.find-submit:disabled').waitFor();await loc('.brief textarea').press('Control+Enter')
await shot('loading')
await loc('.team-buttons').waitFor()
check('Local fallback and single submission',requests.length===1&&await by('Local keyword matches').isVisible())
await shot('matches');await scan('matches')
await click('.team-buttons button');await click('.team-toggle')
check('Remove one member',await page.locator('.team-toggle[aria-pressed=true]').count()===3)
await click('.team-buttons button')
await select('gemini');await select('codex')
check('Platform switch retains team with no charge',requests.length===1&&await page.locator('.team-toggle[aria-pressed=true]').count()===4)
await click('#member-postgres-pro');await ready(std('codex','postgres-pro').files[0].text)
await shot('team')
await choose('Setup & access');await shot('setup');await scan('setup');await esc()
await click('.team-buttons .btn:last-child')
await loc('.filechoices').waitFor()
await by('rolefile.json').click()
const manifest=JSON.parse(await loc('dialog pre').textContent())
assert.deepEqual(manifest.agents.map(a=>a.slug),expected)
await shot('bundle');await scan('bundle')
const [name,zip]=await downloads('dialog .primary')
check('Codex team archive',name==='rolefile-codex-team.zip'&&zip.length>1000)
fs.writeFileSync(dir+'team.zip',zip)
await esc()
await choose('Personalize for this task');await choose('Preview changes')
await loc('dialog [role=alert]').waitFor();await shot('personalization-error')
check('No credentials leaves standard package available',await by('Retry').isVisible())
const personal=convert(agents['postgres-pro'],'codex',{context:'Mobile client schema',steps:'Review keys and references.',deliverable:'Review notes',checks:'Verify constraints.'})
await page.route('**/api/rolefile/personalize',r=>r.fulfill({json:personal}),{times:2})
await choose('Retry');await loc('dialog pre').waitFor()
check('Personalization requires review',await loc('dialog pre').textContent()===personal.files[0].text)
await choose('Use personalized files');await ready(personal.files[0].text)
await click('.preview .primary');await clipboard(personal.files[0].text)
await click('.preview [title="Share link"]')
await page.waitForFunction(()=>navigator.clipboard.readText().then(x=>x.endsWith('/postgres-pro/')&&!x.includes('?')&&!x.includes('#')))
await click('.team-buttons .btn:last-child')
await loc('.filechoices').waitFor();await by('.codex/agents/postgres-pro.toml').click()
check('Team personal text excluded by default',!(await loc('dialog pre').textContent()).includes('Mobile client schema'))
await loc('dialog input[type=checkbox]').check()
await by('.codex/agents/postgres-pro.toml').click()
check('Only approved personal changes included',await loc('dialog pre').textContent()===personal.files[0].text)
await esc();await choose('Reset to standard');await ready(std('codex','postgres-pro').files[0].text)
await choose('Personalize for this task');await choose('Preview changes');await choose('Use personalized files')
await loc('.brief textarea').fill('Help me')
await click('.find-submit');await loc('.notice h2').waitFor()
await shot('clarify')
await loc('.brief textarea').fill('Wash and fold my laundry')
await click('.find-submit');await loc('.notice h2').waitFor();await shot('no-match')
await page.route('**/api/rolefile/match',r=>r.abort(),{times:1})
await loc('.brief textarea').fill(brief);await click('.find-submit');await loc('.team-buttons').waitFor()
await shot('disconnected')
await choose('Retry');await loc('.team-buttons').waitFor()
await click('#member-postgres-pro');await ready(std('codex','postgres-pro').files[0].text)
check('New brief invalidates previous personalization',await by('Personalize for this task').isVisible())
check('No raw brief in history, URL or either storage',await page.evaluate(t=>!JSON.stringify([location.href,history.state,{...localStorage},{...sessionStorage}]).includes(t),brief))
await choose('Clear task')
check('Clear task removes derived results',!await loc('.team-block').count()&&!await loc('.brief textarea').inputValue())
await page.close()

page=await b.newPage({colorScheme,viewport:{width:390,height:844},hasTouch:true,isMobile:true})
await config(page)
await page.addInitScript(()=>{
 Object.defineProperty(Storage.prototype,'setItem',{value:()=>{throw Error('Storage blocked')}})
 Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('blocked'))}})
})
await page.goto(url+'/');await loc('#catalog-search').waitFor();await page.waitForTimeout(500)
await loc('.modes button:last-child').tap()
await loc('.brief textarea').fill(brief);await select('chatgpt')
await shot('touch-input')
await loc('.find-submit').tap();await loc('.team-buttons').waitFor();await loc('.team-buttons button').tap()
await loc('#preview-mobile-developer').scrollIntoViewIfNeeded();await shot('touch-results')
const y=await page.evaluate(()=>scrollY)
await loc('#preview-mobile-developer').tap()
const prompt=std('chatgpt','mobile-developer').files[0].text
await ready(prompt,'.full');await shot('touch-reader');await scan('touch-reader')
await loc('.full .primary').tap();await loc('dialog.manual').waitFor()
check('Blocked clipboard manual selection',await loc('dialog.manual textarea').inputValue()===prompt)
await choose('Done')
await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await shot('touch-final')
check('Last line above action bar',await page.evaluate(()=>document.querySelector('.full pre .line:last-child').getBoundingClientRect().bottom<=document.querySelector('.full .primary').getBoundingClientRect().top))
await loc('#find-back').tap();await page.waitForTimeout(350)
check('Touch return position, focus and team',Math.abs(y-await page.evaluate(()=>scrollY))<4&&await page.evaluate(()=>document.activeElement.id==='preview-mobile-developer')&&await page.locator('.team-toggle[aria-pressed=true]').count()===4)
await page.goForward();await ready(prompt,'.full')
await page.goBack();await loc('.team-buttons').waitFor()
for(const [width,height] of [[320,720],[768,960],[979,840],[980,840],[1024,480],[1366,768],[1440,900],[390,844]]){
 await page.setViewportSize({width,height})
 await page.evaluate(()=>scrollTo(0,0));await shot('find-'+width)
 await loc('.match-source').evaluate(x=>x.scrollIntoView());await shot('results-'+width)
 if(width===320||width===1366)await scan('matches-'+width)
}
await page.setViewportSize({width:320,height:720})
await page.evaluate(()=>scrollTo(0,0));await doubled();await shot('double-text')
await page.reload();await loc('.finder .notice').waitFor()
check('Hard reload recovery and no persisted brief',!(await loc('.brief textarea').inputValue()))
await shot('recovery')
await page.close()
for(const file of fs.readdirSync('.next/static/chunks',{recursive:true}).filter(x=>x.endsWith('.js'))){
 const js=fs.readFileSync('.next/static/chunks/'+file,'utf8')
 assert.ok(!js.includes(brief)&&!js.includes('SUPABASE_SERVICE_ROLE_KEY')&&!js.includes('ROLEFILE_READER_TOKEN')&&!js.includes('x-rolefile-reader')&&!js.includes('GROQ_API_KEY')&&!js.includes('api.groq.com')&&!js.includes('OPENAI_API_KEY')&&!js.includes('api.openai.com/v1/'))
}
check('No private test markers or server keys in browser chunks',true)
check('Page errors '+JSON.stringify(errors),!errors.length)
check('Layout and accessibility findings '+issues.length,!issues.length)
} catch(e){
 console.error(e.message.slice(0,850))
 if(!page.isClosed())await page.screenshot({path:dir+'failure.png'}).catch(()=>{})
 process.exitCode=1
}finally{
 fs.writeFileSync(dir+'results.json',JSON.stringify({browser:b.version(),colorScheme,log,issues,errors,requests,scans},null,2))
 await b.close();await close()
}
process.exit(process.exitCode||0)
