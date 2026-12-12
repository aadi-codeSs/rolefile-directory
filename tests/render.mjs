import fs from 'node:fs'
import {localBrowser} from './local-browser.mjs'
import {start} from './server.mjs'
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const report=read('evidence/routes.json')
const out=process.env.AUDIT_DIR||'evidence'
const browser=await localBrowser()
const {url,close}=process.env.CHECK_ORIGIN?{url:process.env.CHECK_ORIGIN,close:async()=>{}}:await start()
const scheme=process.argv[2]==='dark'?'dark':'light'
const widths=[1440,768,390,375,320]
const errors=[],checks=[],pages=report.pages
const records=new Set(report.records.map(x=>'/'+x.slug+'/'))
const tasks=pages.slice()
fs.mkdirSync(out,{recursive:true})
async function worker(){
 const page=await browser.newPage({colorScheme:scheme,viewport:{width:1440,height:900}})
 await page.route('https://**/*',route=>route.abort())
 page.on('pageerror',e=>errors.push([page.url(),e.message.slice(0,200)]))
 page.on('console',msg=>{if(msg.type()==='error'&& !msg.text().includes('Failed to load resource'))errors.push([page.url(),msg.text().slice(0,200)])})
 page.on('response',r=>{if(r.url().startsWith(url)&&r.status()>=400)errors.push([r.url(),r.status()])})
 page.setDefaultTimeout(15000)
 while(tasks.length){
  const {path,h1}=tasks.shift()
  try{
   await page.setViewportSize({width:1440,height:900})
   const r=await page.goto(url+path,{waitUntil:'load'})
   const agent=records.has(path)
   if(agent) await page.locator('.full .prompt').waitFor()
   if(path==='/'||path==='/agents/')await page.locator('.preview pre').waitFor()
   await page.evaluate(()=>document.fonts.ready)
   const result={path,status:r.status(),issues:[],views:[]}
   for(const w of widths){
    if(w!==1440)await page.setViewportSize({width:w,height:({768:1024,390:844,375:812})[w]||680})
    const details=await page.evaluate(async({agent,h1,w,scheme})=>{
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
     const problems=[]
     if(document.documentElement.dataset.theme!==scheme)problems.push('wrong theme')
     const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
     if(document.documentElement.scrollWidth>innerWidth+1)problems.push('page overflow '+document.documentElement.scrollWidth)
     if(!$('main')||!$('h1')||!$('h1').offsetHeight||!$('h1').innerText.trim()||!document.title.includes('Rolefile'))problems.push('missing page content')
     if(!document.fonts.check('16px Plex'))problems.push('Plex not ready')
     if(w===1440&&$('h1')?.textContent!==h1)problems.push('heading changed')
     if(agent){
      const p=$('.prompt')
      if(p.scrollWidth>p.clientWidth+1)problems.push('long prompt overflow')
      if(p.offsetHeight<200)problems.push('prompt not visible')
      if(w===1440){
       const range=document.createRange(),s=getSelection()
       range.selectNodeContents(p);s.removeAllRanges();s.addRange(range)
       if(String(s)!==p.textContent)problems.push('manual selection changed line breaks')
       s.removeAllRanges()
      }
     }
     for(const el of all('header a,main h1,main h2,main h3,button,summary,main .btn,main .tags a,.note pre,footer a,.crumbs a,.comparison,.server-card,.reader-actions,.result .row-body,.links a,.filebar')){
      if(!el.checkVisibility({contentVisibilityAuto:true})||!el.offsetWidth||!el.getClientRects().length||el.closest('dialog:not([open])')||el.closest('.track'))continue
      const box=el.getBoundingClientRect(),name=el.className||el.tagName
      if(box.right>innerWidth+1||box.left< -1)problems.push('offscreen '+name)
      if(el.clientWidth&&el.scrollWidth>el.clientWidth+2)problems.push('element overflow '+name)
      if(getComputedStyle(el).overflowY!=='visible'&&el.clientHeight&&el.scrollHeight>el.clientHeight+2)problems.push('vertical overflow '+name)
     }
     if(w===1440){
      const broken=all('img[src^="/"]').filter(el=>el.complete&&!el.naturalWidth)
      if(broken.length)problems.push('failed images '+broken.map(i=>i.getAttribute('src')).join(','))
     }
     for(const row of all('.result')){
      const a=row.querySelector('h3 a').getBoundingClientRect(),b=row.querySelector('.row-actions').getBoundingClientRect()
      if(a.right>b.left+1&&a.bottom>b.top&&a.top<b.bottom)problems.push('title collides with actions')
     }
     return {width:w,height:document.documentElement.scrollHeight,issues:[...new Set(problems)]}
    },{agent,h1,w,scheme})
    result.views.push(details)
    result.issues.push(...details.issues.map(s=>w+' '+s))
   }
   checks.push(result)
  }catch(e){errors.push([path,String(e).slice(0,300)])}
  if(checks.length%50===0)console.log('Rendered',checks.length)
 }
}
try{await Promise.all(Array.from({length:4},worker))}finally{await browser.close();await close()}
const problems=checks.filter(p=>p.issues.length||p.status!==200)
const counts={}
for(const x of problems)for(const issue of x.issues)counts[issue]=(counts[issue]||0)+1
const summary={scheme,pages:checks.length,views:checks.reduce((n,x)=>n+x.views.length,0),bad:problems.length,errors:errors.length,counts}
console.log(summary,problems.slice(0,2),errors.slice(0,3))
fs.writeFileSync(out+(scheme==='light'?'/render.json':'/render-dark.json'),JSON.stringify({summary,checks:checks.sort((a,b)=>a.path.localeCompare(b.path)),errors},null,2))
process.exit(problems.length||errors.length||checks.length!==432?1:0)
