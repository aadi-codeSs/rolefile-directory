import {localBrowser} from './local-browser.mjs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {start} from './server.mjs'
import fs from 'node:fs'
const channel=process.env.BROWSER_CHANNEL||'chrome'
const browser=await localBrowser(channel)
const {url,close}=await start()
const results=[],screens=[],exportsTested=[],observations=[],accessibility=[],errors=[]
const hash=s=>createHash('sha256').update(s).digest('hex')
const records=JSON.parse(fs.readFileSync('evidence/routes.json','utf8')).records
const out='evidence/'+channel
fs.mkdirSync(out,{recursive:true})
const base=(process.env.NEXT_PUBLIC_BASE_URL||url).replace(/\/+$/,'')
const waits=ms=>new Promise(res=>setTimeout(res,ms))
async function test(id,description,fn){
 try{await fn();results.push({id,description,pass:true});console.log('PASS',id)}
 catch(e){const error=e.message.slice(0,550);results.push({id,description,pass:false,error});console.log('FAIL',id,error)}
}
async function make(w,h,mobile=false){
 const context=await browser.newContext({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,acceptDownloads:true,permissions:['clipboard-read','clipboard-write']})
 await context.route(/^https?:\/\/(?!127\.0\.0\.1:|localhost:)/,r=>r.abort())
 const page=await context.newPage()
 await page.route('https://**/*',request=>request.abort())
 page.setDefaultTimeout(4800)
 page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
 await page.addInitScript(()=>{
  if(!navigator.clipboard||window.top!==window)return
  const copy=navigator.clipboard.writeText.bind(navigator.clipboard)
  Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async value=>{
   await copy(value)
   window.lastCopy=value
  }})
  window.lab={cls:0,lcp:0,maxEvent:0}
  for(const type of ['layout-shift','largest-contentful-paint','event'])new PerformanceObserver(list=>{
   for(const e of list.getEntries()){
    if(type==='layout-shift'&&!e.hadRecentInput)window.lab.cls+=e.value
    if(type==='largest-contentful-paint')window.lab.lcp=e.startTime
    if(type==='event')window.lab.maxEvent=Math.max(e.duration,window.lab.maxEvent)
   }
  }).observe({type,buffered:true,durationThreshold:16})
 })
 return page
}
const desk=await make(1440,900)
let page=desk
const at=path=>page.goto(url+path,{waitUntil:'load'})
const loc=s=>page.locator(s)
const hit=s=>loc(s).first().click()
const key=k=>page.keyboard.press(k)
const search=()=>loc('#catalog-search')
const reader=()=>loc('.preview pre')
const clip=()=>page.evaluate(()=>navigator.clipboard.readText())
async function shot(name){
 await page.evaluate(()=>document.fonts.ready);await waits(240)
 await page.screenshot({path:out+'/'+name+'.png',animations:'disabled'})
 screens.push(name)
}
async function scan(name){
 await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
 const issues=await page.evaluate(async()=>{
  const a=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})
  return a.violations.map(v=>({id:v.id,count:v.nodes.length,example:v.nodes[0].target,reason:v.nodes[0].failureSummary?.slice(0,200)}))
 })
 accessibility.push({name,issues});if(issues.length)console.log(name,issues)
}
async function download(selector,expected){
 const [d]=await Promise.all([page.waitForEvent('download'),hit(selector)])
 assert.equal(d.suggestedFilename(),expected.filename)
 const bytes=fs.readFileSync(await d.path())
 assert.equal(hash(bytes),expected.expected)
 await d.delete()
 return hash(bytes)
}
async function checkCopy(selector,expected,viaPointer=false){
 if(viaPointer){
  // Playwright's scrollIntoView can reposition the outer document before a sticky control receives the click.
  const pos=await loc(selector).boundingBox()
  assert(pos&&pos.y>=0&&pos.y+pos.height<=page.viewportSize().height)
  await page.mouse.click(pos.x+pos.width/2,pos.y+pos.height/2)
 }else await hit(selector)
 const title=await loc(selector).first().getAttribute('aria-label')
 await loc('.toast').filter({hasText:title.split(' · ').at(-1)+' prompt copied'}).first().waitFor()
 const {requested,v}=await page.evaluate(async()=>({requested:window.lastCopy,v:await navigator.clipboard.readText()}))
 const target=process.platform==='win32'?requested.replace(/\r?\n/g,'\r\n'):requested
 assert.equal(hash(requested),expected.expected,expected.slug+' clipboard input SHA')
 if(v!==target){
  let i=0
  while(i<Math.min(v.length,target.length)&&v[i]===target[i])i++
  assert.fail(expected.slug+' clipboard offset '+i+' expected '+target.charCodeAt(i)+' received '+v.charCodeAt(i))
 }
 assert.equal(hash(v),expected.clipboard,expected.slug+' platform clipboard SHA')
 return hash(v)
}
const ts=records.find(r=>r.slug==='typescript-pro')
await test('home','Open a fully loaded home and browse the complete strip',async()=>{
 await at('/');await reader().waitFor();await shot('home-1440')
 assert.equal(await loc('.track a').count(),17);assert.equal(await loc('.group').count(),6)
 await hit('[aria-label="Next servers"]');await waits(450);assert(await loc('.track').evaluate(e=>e.scrollLeft)>0)
 await hit('[aria-label="Previous servers"]');await waits(450)
 await scan('desktop home')
 observations.push({view:'desktop',...await page.evaluate(()=>window.lab)})
})
await test('search','Shareable agent search, retained on refresh',async()=>{
 await search().fill('typescript pro')
 await loc('[data-agent="typescript-pro"]').waitFor()
 assert.equal(await loc('.result').count(),1)
 assert.equal(new URL(page.url()).searchParams.get('q'),'typescript pro')
 await page.reload();await loc('[data-agent="typescript-pro"]').waitFor()
 await shot('filtered-1440')
})
await test('preview','Read, copy and switch from real search results without navigation',async()=>{
 await search().fill('react')
 await loc('#preview-react-specialist').click()
 assert.deepEqual(await loc('.result').evaluateAll(els=>els.map(e=>e.dataset.agent)),[107,116,118,123,135,61,62].map(i=>JSON.parse(fs.readFileSync('snapshot/live.json')).order[i]))
 await reader().waitFor()
 const prev=page.url(),y=await page.evaluate(()=>scrollY)
 await page.evaluate(()=>Promise.all(document.querySelector('.preview').getAnimations().map(a=>a.finished)))
 await checkCopy('.preview .primary',records.find(r=>r.slug==='react-specialist'),true)
 assert.equal(page.url(),prev);assert.equal(await page.evaluate(()=>scrollY),y)
 await shot('preview-1440')
 assert(await reader().evaluate(el=>{el.scrollTop=el.scrollHeight;return el.lastElementChild.lastElementChild.getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom}))
 assert.equal(await page.evaluate(()=>scrollY),y)
 await hit('.preview [aria-label="Close preview"]')
 assert.equal(await page.evaluate(()=>document.activeElement.id),'preview-react-specialist')
 await loc('#preview-react-specialist').click()
 await hit('.preview .tool-pop summary');await key('Escape')
 assert.equal(await loc('.preview').count(),1)
 await key('Escape');assert.equal(await loc('.preview').count(),0)
})
await test('detail','Open Typescript Pro, expand tools, copy, download, share and reopen',async()=>{
 await search().fill('typescript pro');await hit('#link-typescript-pro')
 await loc('.full').waitFor()
 await hit('.full .tool-pop summary')
 assert.equal(await loc('.full .tool-pop a').count(),6);await key('Escape')
 await checkCopy('.full .primary',ts)
 await download('.full [title="Download"]',ts)
 await hit('.full [title="Share link"]')
 await loc('.toast').filter({hasText:'Link copied'}).waitFor()
 const link=await clip();assert.equal(link,base+'/typescript-pro/')
 const reopened=await page.context().newPage();await reopened.goto(url+new URL(link).pathname)
 assert.equal(hash(await reopened.locator('.prompt').textContent()),ts.expected)
 await reopened.close();await page.bringToFront();await shot('reader-1440')
 await scan('agent')
 await page.goBack();await loc('#link-typescript-pro').waitFor();assert.equal(await search().inputValue(),'typescript pro')
 await page.goForward();await loc('.full').waitFor();await page.goBack()
})
await test('keyboard','Ctrl+K, arrows, Escape, outside click, restore focus, Meta+K and Enter',async()=>{
 await at('/');await reader().waitFor()
 await loc('button.quick').focus();await key('Control+k')
 await loc('dialog[open]').waitFor()
 await key('ArrowDown');assert.equal(await loc('[aria-selected="true"]').getAttribute('id'),'cmd-1')
 await key('ArrowUp');await key('Escape');assert(await loc('.quick').evaluate(e=>e===document.activeElement))
 await key('Control+k');await page.mouse.click(8,8);assert.equal(await loc('dialog[open]').count(),0)
 await key('Meta+k');await loc('dialog input').fill('React Specialist');await shot('keyboard')
 await key('Enter');await page.waitForURL('**/react-specialist/');await loc('.full').waitFor()
})
await test('clear','No match, clear, back, forward, tool and server matches, unloaded group',async()=>{
 await at('/');await reader().waitFor();await search().fill('No-match-zzz-9977')
 await loc('.empty').waitFor();await shot('empty')
 await hit('.empty button');await reader().waitFor()
 assert.equal(await search().inputValue(),'');await page.goBack();await loc('.empty').waitFor();await page.goForward();await reader().waitFor()
 await search().fill('WebFetch');await loc('.match a[href="/agents/tools/webfetch/"]').waitFor()
 await search().fill('Upstash');await loc('.match a[href="/mcp/upstash/"]').waitFor()
 await search().fill('Research Analyst');await loc('#link-research-analyst').waitFor()
})
await test('resume','Restore nonzero scroll, query and keyboard focus after a full-page visit',async()=>{
 await at('/?q=expert');await reader().waitFor()
 const item=loc('.result h3 a').nth(14);await item.focus()
 const id=await item.getAttribute('id'),y=await page.evaluate(()=>scrollY)
 assert(y>100);await key('Enter');await loc('.full').waitFor();await page.goBack();await waits(650)
 assert.equal(await search().inputValue(),'expert');assert.equal(await page.evaluate(()=>document.activeElement.id),id)
 assert(Math.abs(await page.evaluate(()=>scrollY)-y)<4,'Expected scroll '+y+', got '+await page.evaluate(()=>scrollY))
})
await test('hash','Load more, progressive scrolling and direct late-category hash',async()=>{
 await at('/agents/');await reader().waitFor();await loc('.more button').focus();await waits(400)
 assert.equal(await loc('.group').count(),10)
 await at('/agents/#research-and-analysis')
 await loc('#research-and-analysis').waitFor();await waits(400)
 const top=await loc('#research-and-analysis').evaluate(e=>e.getBoundingClientRect().top)
 assert(top>60&&top<160,'hash top '+top)
 await hit('.rail a[href="#data-and-ai"]')
 await loc('#data-and-ai').waitFor();assert(page.url().endsWith('#data-and-ai'))
})
await test('facets','Open a tool, use case and category and follow full prompt links',async()=>{
 for(const [p,t,n] of [['/agents/tools/','read',166],['/agents/for/','api-development',12],['/agents/','language-specialists',30]]){
 await at(p);await hit('a[href="'+p+t+'/"]');await loc('.row-section').first().waitFor();assert.equal(await loc('.result').count(),n)
 await hit('.result h3 a');await loc('.full').waitFor()
 }
})
const pair='/agents/compare/agent-installer-vs-agent-organizer/'
await test('compare','Shared and exclusive tools are visible on one comparison page',async()=>{
 await at('/agents/compare/');await hit('a[href="'+pair+'"]')
 await loc('.comparison').waitFor()
 assert.deepEqual(await loc('.shared .tags a').allTextContents(),['Read','Write','Glob'])
 assert.deepEqual(await loc('[data-only="agent-installer"] .tags a').allTextContents(),['Bash','WebFetch'])
 assert.deepEqual(await loc('[data-only="agent-organizer"] .tags a').allTextContents(),['Edit','Grep'])
 await shot('compare-1440');await scan('comparison')
 await hit('.faq summary');assert(await loc('.faq details').first().evaluate(el=>el.open))
})
await test('servers','Filter MCP servers and verify the documentation target and configuration',async()=>{
 await at('/mcp/');await search().fill('figma');await hit('.server-card[href="/mcp/figma/"]')
 await loc('.server-name').waitFor();await shot('mcp-1440');await scan('server')
 assert.equal(await loc('.note pre').last().textContent(),JSON.parse(fs.readFileSync('snapshot/metadata.json')).config)
 assert.equal(await loc('.inside a.primary').getAttribute('href'),JSON.parse(fs.readFileSync('snapshot/metadata.json')).servers[5].url)
 await hit('.back');await waits(450);assert.equal(await search().inputValue(),'figma')
})
await test('tutorial','Activate a tutorial and inspect its YouTube destination without submitting data',async()=>{
 await page.route('https://**/*',r=>r.abort());await at('/learn/')
 assert.equal(await loc('.film').count(),8);await hit('.film')
 assert.match(await loc('iframe').getAttribute('src'),/^https:\/\/www.youtube.com\/embed\/AJpK3YTTKZ4/)
 assert.equal(await loc('.videos h2 a').first().getAttribute('href'),'https://www.youtube.com/watch?v=AJpK3YTTKZ4')
})
await test('denial','Clipboard denial presents the complete selectable text',async()=>{
 await at('/typescript-pro/');await loc('.full').waitFor()
 await page.evaluate(()=>Object.defineProperty(navigator.clipboard,'writeText',{value:()=>Promise.reject(new DOMException('Denied','NotAllowedError')),configurable:true}))
 await hit('.full .primary');assert.equal(hash(await loc('.manual textarea').inputValue()),ts.expected)
 await shot('denied');await key('Escape')
})
await test('offline','Failed prompt request, retry and rapid selection during a slow response',async()=>{
 let attempts=0
 await page.route('**/data/rules/angular-architect.json',r=>++attempts===1?r.abort():r.continue())
 await at('/');await loc('.preview [role="alert"]').waitFor();await shot('failed');await hit('.preview .load button');await reader().waitFor()
 await page.route('**/data/rules/java-architect.json',async r=>{await waits(1550);await r.continue().catch(()=>{})})
 await hit('#preview-java-architect');await loc('.preview .load').waitFor();await shot('loading')
 await hit('#preview-rails-expert');await reader().waitFor();await waits(1650)
 await checkCopy('.preview .primary',records.find(r=>r.slug==='rails-expert'))
 await loc('#link-rails-expert').hover();await loc('#link-rails-expert').focus();await shot('hover-focus')
})
await test('long','Longest body remains readable through its final line',async()=>{
 await at('/mobile-developer/');await loc('.full').waitFor()
 assert.equal(hash(await loc('.prompt').textContent()),records.find(r=>r.slug==='mobile-developer').expected)
 await loc('.line').last().scrollIntoViewIfNeeded();await shot('long')
})
await test('pane-actions','Download and share the selected preview and open its canonical page',async()=>{
 await at('/?q=typescript+pro');await page.waitForFunction(()=>document.querySelectorAll('.result').length===1)
 await loc('.preview pre').waitFor()
 await download('.preview [title="Download"]',ts)
 await hit('.preview [title="Share link"]')
 await loc('.toast').filter({hasText:'Link copied'}).waitFor()
 assert.equal(await clip(),base+'/typescript-pro/')
 await hit('.preview [title="Open full page"]')
 await page.waitForURL('**/typescript-pro/')
 await page.goBack();await page.waitForFunction(()=>document.querySelectorAll('.result').length===1)
 assert.equal(await search().inputValue(),'typescript pro')
})
await test('row-share','Share from a compact result and check the Markdown route',async()=>{
 await at('/');await reader().waitFor()
 await search().fill('typescript pro');const row='[data-agent="typescript-pro"] '
 await hit(row+'.overflow-actions summary');await hit(row+'.overflow-actions button:nth-child(2)')
 await loc('.toast').filter({hasText:'Link copied'}).waitFor()
 assert.equal(await clip(),base+'/typescript-pro/')
 await hit(row+'.overflow-actions summary')
 assert.equal(await loc(row+'.overflow-actions a').getAttribute('href'),'/data/rules/typescript-pro.md')
 await key('Escape');assert.equal(await loc(row+'details[open]').count(),0)
})
await test('command-empty','Open quick search, recover from no results and navigate by pointer',async()=>{
 await at('/');await reader().waitFor();await hit('.quick')
 await loc('.command input').fill('zzzzxxxxyyyy9999')
 await hit('.command .textlink');assert.equal(await loc('.command input').inputValue(),'')
 await loc('.command input').fill('Typescript Pro')
 await hit('#cmd-0');await page.waitForURL('**/typescript-pro/')
})
await test('mcp-empty','Reach all servers from the home strip and recover from no results',async()=>{
 await at('/');await reader().waitFor();await hit('.viewall')
 await page.waitForURL('**/mcp/');await loc('.server-card').first().waitFor()
 await page.waitForFunction(()=>document.fonts.status==='loaded');await waits(200)
 await search().fill('no-server-992152');await hit('.empty button')
 assert.equal(await loc('.server-card').count(),17)
 await search().fill('figma');await page.reload()
 await page.waitForFunction(()=>document.querySelectorAll('.server-card').length===1)
 assert.equal(await loc('.server-card').getAttribute('href'),'/mcp/figma/')
})
await test('exports','Copy and download all 166 records using native browser APIs',async()=>{
 await at('/agents/#research-and-analysis')
 await loc('#research-and-analysis').waitFor()
 assert.equal(await loc('article.result').count(),166)
 for(const r of records){
  const selector='[data-agent="'+r.slug+'"] '
  const row={slug:r.slug,filename:r.filename,pass:false}
  try{
   row.clipboard=await checkCopy(selector+'.rowcopy button',r)
   row.requested=hash(await page.evaluate(()=>window.lastCopy))
   await hit(selector+'.overflow-actions summary')
   row.download=await download(selector+'.overflow-actions button:first-child',r)
   row.pass=true
  }catch(e){row.error=e.message.slice(0,300);console.log(r.slug,row.error);await key('Escape')}
  exportsTested.push(row);if(exportsTested.length%40===0)console.log('Exported',exportsTested.length)
 }
 assert.deepEqual(exportsTested.filter(r=>!r.pass).map(r=>r.slug),[])
})
await test('notfound','Invalid URL returns a branded 404 with recovery links',async()=>{
 const r=await at('/not-a-rolefile/')
 assert.equal(r.status(),404)
 assert.match(await loc('h1').innerText(),/find that file/i)
 await hit('main a[href="/"]')
 await reader().waitFor()
})
await test('menu','Desktop overflow, both documentation destinations and the contribution link',async()=>{
 await at('/');await hit('.desktop-nav summary')
 for(const p of ['/about/','/learn/','/developers/'])assert(await loc('.desktop-nav a[href="'+p+'"]').isVisible())
 const docs=await loc('.desktop-nav a[href^="https://docs."]').getAttribute('href')
 assert.match(docs,/sub-agents/)
 await hit('.desktop-nav a[href="/about/"]')
 await loc('a[href*="#contributing"]').waitFor()
 await hit('.brand');await reader().waitFor()
})
await test('loadbutton','Explicit Load more without automatic loading',async()=>{
 await page.addInitScript(()=>{const Real=window.IntersectionObserver;window.IntersectionObserver=class extends Real{observe(el){if(!el.parentElement?.matches('.more'))super.observe(el)}}})
 await at('/agents/');await reader().waitFor()
 await hit('.more button');await loc('#research-and-analysis').waitFor()
 assert.equal(await loc('.result').count(),166)
})
const mobile=await make(390,844,true)
page=mobile
await test('phone','Touch search and reading view, copy and return',async()=>{
 await at('/');await loc('.filters').waitFor();await shot('home-390');await scan('mobile home')
 observations.push({view:'mobile',...await page.evaluate(()=>window.lab)})
 await search().fill('typescript pro');await loc('#link-typescript-pro').waitFor();await shot('filtered-390')
 await loc('#preview-typescript-pro').tap();await loc('.full').waitFor();await shot('reader-390');await scan('mobile agent')
 await checkCopy('.full .primary',ts);await loc('.back').tap();await waits(550)
 assert.equal(await search().inputValue(),'typescript pro')
 await loc('.mobile-menu summary').tap();await loc('.mobile-menu a[href="/agents/compare/"]').tap()
 await loc('.pair-list').waitFor()
 await at(pair);await shot('compare-390');await at('/mcp/figma/');await shot('mcp-390')
})
await test('mobile-jump','Touch the last category and return from a phone reader to the same row',async()=>{
 await at('/agents/');await page.waitForTimeout(250)
 await loc('.filters summary').tap();await loc('.filters .popup button').last().tap()
 await loc('#research-and-analysis').waitFor();await waits(320)
 const top=await loc('#research-and-analysis').evaluate(e=>e.getBoundingClientRect().top)
 assert(top>=95&&top<180,'Expected unobscured category, got '+top)
 const preview=loc('#research-and-analysis .show-preview').first()
 await preview.focus();const focus=await preview.getAttribute('id'),y=await page.evaluate(()=>scrollY)
 await preview.tap();await loc('.full').waitFor();await loc('.back').tap()
 // A history load starts with 117 static rows. Wait for the actual late category
 // and its two-frame scroll restoration, then assert both focus and position.
 await preview.waitFor()
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))))
 assert.equal(await page.evaluate(()=>document.activeElement.id),focus)
 assert(Math.abs(await page.evaluate(()=>scrollY)-y)<4)
})
await test('reflow','Phone, tablet and desktop widths, breakpoint boundaries and text zoom',async()=>{
 const issues=[]
 for(const w of [320,369,370,371,390,759,760,761,768,979,980,981,1024,1199,1200,1201,1366,1440,1920]){
  await page.setViewportSize({width:w,height:768});await at('/');await waits(200);if([320,768,1024,1366,1920].includes(w))await shot('width-'+w)
  const details=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,visible:[...document.querySelectorAll('.result .rowcopy button')].filter(b=>b.getBoundingClientRect().bottom<=innerHeight).length}))
  observations.push(details)
  if(details.scroll>w||details.width!==w||(w===1366&&details.visible<3))issues.push(details)
 }
 for(const path of ['/',pair,'/typescript-pro/','/mcp/figma/','/agents/for/documentation/','/mcp/','/learn/','/developers/']){
 await page.setViewportSize({width:320,height:720});await at(path)
 await waits(140);const width=await page.evaluate(()=>document.documentElement.scrollWidth)
 if(width>320)issues.push([path,width])
 }
 await at('/typescript-pro/');await page.addStyleTag({content:'body, body *:not(svg, path) {font-size: 200%} body *:not(svg, path){font-size: 1em}'})
 const z=await page.evaluate(()=>document.documentElement.scrollWidth)
 if(z>320)issues.push(['large type',z])
 assert.deepEqual(issues,[])
})
await browser.close();await close()
fs.writeFileSync(out+'/tests.json',JSON.stringify({results,observations,screens,accessibility,errors,exportsTested},null,2))
console.log(results.length,'tests,',results.filter(r=>!r.pass).length,'failed',errors.slice(0,2))
process.exit(results.some(r=>!r.pass)||errors.length?1:0)
