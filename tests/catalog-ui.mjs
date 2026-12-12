import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {start} from './server.mjs'
import {expected,catIds} from './reference.mjs'

const browser=await chromium.launch({channel:'chrome'})
const {url,close}=await start()
const logs=[],errors=[]
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const {records}=read('evidence/routes.json')
const meta=read('snapshot/metadata.json')
const data=read('public/data/rules.json').data
const digest=v=>createHash('sha256').update(v).digest('hex')
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
await page.route('https://**/*',route=>route.abort())
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(5000)
const loc=s=>page.locator(s)
const field=loc('#catalog-search')
async function verify(kind,id,fn){
 const report={kind,id,pass:false}
 try{await fn(report);report.pass=true}catch(e){report.error=e.message.slice(0,240);console.log(kind,id,report.error)}
 logs.push(report)
}
try{
 await page.goto(url+'/')
 await loc('.preview pre').waitFor()
 for(const {slug} of expected){
  await verify('agent search and preview',slug,async report=>{
   const r=data.find(x=>x.slug===slug),q=r.title.toLowerCase()
   const matches=catIds.flat().filter(id=>{
    const x=data.find(y=>y.slug===id)
    return x.title.toLowerCase().includes(q)||x.description.toLowerCase().includes(q)
   })
   await field.fill(r.title)
   const button=loc('[id="preview-'+slug+'"]')
   await button.waitFor()
   const ids=await loc('.result').evaluateAll(elements=>elements.map(x=>x.dataset.agent))
   assert.deepEqual(ids,matches)
   await button.click()
   const full=loc('.preview .filename')
   await page.waitForFunction(v=>document.querySelector('.preview .filename')?.textContent===v,slug+'.md')
   assert.equal(await full.textContent(),slug+'.md')
   assert.equal(await loc('.preview [aria-label="Open full page"]').getAttribute('href'),'/'+slug+'/')
   assert.equal(await loc('.result.selected').getAttribute('data-agent'),slug)
   const p=loc('.preview pre')
   await p.waitFor()
   report.hash=digest(await p.textContent())
   assert.equal(report.hash,records.find(x=>x.slug===slug).expected)
   const lastVisible=await p.evaluate(el=>{
    el.scrollTop=el.scrollHeight
    return el.querySelector('.line:last-child').getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom+1&&el.scrollWidth<=el.clientWidth+1
   })
   assert(lastVisible,'Last prompt line unreachable')
  })
  if(logs.length%40===0)console.log('Previewed',logs.length)
 }
 for(const path of ['/','/agents/']){
  await page.goto(url+path)
  await loc('.preview pre').waitFor()
  const links=await loc('.rail nav a').evaluateAll(a=>a.map(el=>el.getAttribute('href')))
  assert.equal(links.length,10)
  for(const [i,href] of links.entries())await verify('category jump',path+href,async()=>{
   await loc('.rail nav a').nth(i).click()
   await page.waitForFunction(hash=>{
    const rect=document.getElementById(hash.slice(1))?.getBoundingClientRect()
    return location.hash===hash&&rect&&rect.top>=68&&rect.top<150
   },href)
   assert.deepEqual(await loc(href+' .result').evaluateAll(a=>a.map(el=>el.dataset.agent)),catIds[i])
   assert.equal(await loc('.selected').getAttribute('data-agent'),catIds[i][0])
  })
 }
 await page.goto(url+'/mcp/')
 await page.waitForTimeout(360)
 for(const s of meta.servers)await verify('MCP filter',s.name,async()=>{
  await field.fill(s.name)
  const q=s.name.toLowerCase()
  const matches=meta.servers.filter(x=>[x.name,x.description].some(v=>v.toLowerCase().includes(q)))
  assert.deepEqual(await loc('.server-card h2').allTextContents(),matches.map(x=>x.name))
  assert.equal(new URL(page.url()).searchParams.get('q'),s.name)
 })
 await page.goto(url+'/learn/')
 await page.waitForTimeout(340)
 for(const [i,v] of meta.tutorials.entries())await verify('tutorial embed target',v.title,async()=>{
  const card=loc('.videos article').nth(i)
  await card.locator('button.film').click()
  const frame=card.locator('iframe')
  await frame.waitFor()
  assert.equal(await frame.getAttribute('src'),v.url+'?autoplay=1')
  assert.equal(await card.locator('a').getAttribute('href'),v.url.replace('/embed/','/watch?v='))
 })
}finally{await browser.close();await close()}
const summary={checks:logs.length,pass:logs.filter(item=>item.pass).length,errors:errors.length}
console.log(summary)
fs.writeFileSync('evidence/catalog-ui.json',JSON.stringify({summary,logs,errors},null,2))
process.exit(errors.length||summary.pass!==211?1:0)

