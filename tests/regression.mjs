import fs from 'node:fs'
import {strict as assert} from 'node:assert'
import {chromium} from 'playwright'
import {start} from './server.mjs'
import {pairPaths} from './reference.mjs'
const browser=await chromium.launch({channel:'chrome'})
const {url,close}=await start()
const out='evidence/regression'
fs.mkdirSync(out,{recursive:true})
const results=[],errors=[],scans=[],reflow=[]
const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true})
await page.route('https://**/*',r=>r.abort())
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(5200)
const go=async path=>{await page.goto(url+path);await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(210)}
const loc=s=>page.locator(s).first()
const key=k=>page.keyboard.press(k),delay=ms=>page.waitForTimeout(ms)
const capture=name=>page.screenshot({path:out+'/'+name+'.png',animations:'disabled'})
const viewport=(width,height)=>page.setViewportSize({width,height})
const active=()=>page.evaluate(()=>document.activeElement.id)
const test=async(id,description,fn)=>{
 try{await fn();results.push({id,description,pass:true});console.log('PASS',id)}
 catch(e){results.push({id,description,error:e.message.slice(0,440),pass:false});console.log('FAIL',id,e.message.slice(0,320));await capture('issue-'+id)}
}
const checkMenu=async selector=>{
 await loc(selector).tap()
 await delay(170)
 const menu=loc('.pop[open] .popup')
 await menu.waitFor()
 const {x,y,width,height}=await menu.boundingBox()
 const size=page.viewportSize()
 assert(x>=0&&y>=0&&x+width<=size.width+1&&y+height<=size.height+1,JSON.stringify({x,y,width,height}))
 assert(await menu.evaluate(el=>{
  const b=el.getBoundingClientRect()
  return [b.top+14,b.bottom-14,...Array.from(el.children,child=>{const rect=child.getBoundingClientRect();return rect.top+rect.height/2}).filter(y=>y>b.top+2&&y<b.bottom-2)].every(y=>el.contains(document.elementFromPoint(b.left+25,y)))
 }),'Menu behind another control')
}
await test('return-jump','Search, read, jump to a late group, Back, Forward and Back again',async()=>{
 await go('/?q=typescript+pro')
 const p=loc('.preview pre')
 await p.waitFor()
 await p.evaluate(el=>el.scrollTop=560)
 await loc('#jump-data-and-ai').click()
 await loc('#data-and-ai').waitFor()
 assert.equal(new URL(page.url()).hash,'#data-and-ai')
 for(let i=0;i<2;i++){
  await page.goBack();await delay(440)
  assert.equal(await loc('#catalog-search').inputValue(),'typescript pro')
  assert.equal(await page.locator('.result').count(),1)
  assert.equal(await p.evaluate(el=>el.scrollTop),560)
  if(i===0){await page.goForward();await delay(300);assert.equal(new URL(page.url()).hash,'#data-and-ai');assert((await loc('#data-and-ai').boundingBox()).y<150)}
 }
})
await test('delayed-reader','A slow prompt restores the last reading line on reload',async()=>{
 await go('/?q=react')
 await loc('#preview-react-specialist').click()
 const p=loc('.preview pre')
 await p.waitFor()
 await p.evaluate(el=>el.scrollTop=831)
 await page.route('**/data/rules/react-specialist.json',async r=>{await delay(850);await r.continue()},{times:1})
 await page.reload();await page.locator('.preview .filename',{hasText:'react-specialist.md'}).waitFor()
 await delay(1150)
 assert.equal(await p.evaluate(el=>el.scrollTop),831)
})
await test('search-arrows','Down and Up move between results and input, Enter opens the first agent',async()=>{
 await go('/')
 await loc('#catalog-search').fill('typescript pro')
 await key('ArrowDown');assert.equal(await active(),'link-typescript-pro')
 await key('ArrowUp');assert.equal(await active(),'catalog-search')
 await key('Enter');await page.waitForURL('**/typescript-pro/')
 await loc('.full pre').waitFor()
})
await test('focus-preview','Use a result with Enter, move straight to preview actions and close with Escape',async()=>{
 await go('/?q=react')
 const button=loc('#preview-react-specialist')
 await button.focus();await key('Enter');await delay(210)
 assert(await page.evaluate(()=>document.activeElement.matches('.preview .primary')))
 await key('Escape');await delay(150)
 assert.equal(await active(),'preview-react-specialist')
})
await test('server-return','Filtered MCP visit restores link focus and scroll',async()=>{
 await go('/mcp/?q=server')
 const card=page.locator('.server-card').last()
 await card.focus()
 const id=await active(),y=await page.evaluate(()=>scrollY)
 await key('Enter');await loc('.server-name').waitFor()
 await page.goBack();await delay(420)
 assert.equal(await loc('#catalog-search').inputValue(),'server')
 assert.equal(await active(),id)
 assert(Math.abs(y-await page.evaluate(()=>scrollY))<=2)
})
await test('menu-fit','Open phone tools, category and action menus, verify stacking and Escape focus',async()=>{
 await viewport(320,690);await go('/')
 await checkMenu('.result .tool-pop summary');await capture('tools-320')
 await key('Escape')
 assert(await page.evaluate(()=>document.activeElement.matches('.tool-pop summary')))
 await checkMenu('.result .overflow-actions summary');await key('Escape')
 await checkMenu('.filters summary');await key('Escape')
 await checkMenu('.mobile-menu summary');await key('Escape')
 await go('/typescript-pro/');await checkMenu('.full .tool-pop summary');await key('Escape')
})
await test('landscape','Selecting a deep result keeps the reader visible in a short window',async()=>{
 await viewport(1024,480);await go('/')
 await loc('#preview-react-specialist').click()
 await loc('.preview pre').waitFor();await delay(260)
 const r=await loc('.preview').boundingBox()
 assert(r.y>=0&&r.y+r.height<=481,JSON.stringify(r))
 await capture('landscape')
 await viewport(1024,375);await delay(180)
 await loc('#preview-react-specialist').click()
 await page.waitForURL('**/react-specialist/')
})
await test('search-scopes','Tool and MCP matches can be opened directly and appear before agent rows',async()=>{
 await viewport(1440,900)
 for(const [q,target] of [['WebFetch','/agents/tools/webfetch/'],['Figma','/mcp/figma/']]){
  await go('/');await loc('#catalog-search').fill(q)
  await loc('.match a').waitFor()
  await key('Enter');await page.waitForURL('**'+target)
 }
})
await test('guides','Revised setup guides are primary and original catalog URLs remain available',async()=>{
 const original=JSON.parse(fs.readFileSync('snapshot/metadata.json')).servers
 for(const [slug,host] of Object.entries({github:'github.com/github/github-mcp-server',slack:'docs.slack.dev',sentry:'docs.sentry.io',postgresql:'github.com/modelcontextprotocol/servers-archived',supabase:'supabase.com/docs','obsidian-markdown-notes':'github.com/MarkusPfundstein'})){
  await go('/mcp/'+slug+'/')
  assert((await loc('main a.primary').getAttribute('href')).startsWith('https://'+host))
  assert.equal(await loc('main p a.textlink').getAttribute('href'),original.find(s=>s.name.toLowerCase().replaceAll(' ','-')===slug).url)
 }
})
const pair='/'+pairPaths[0]+'/'
await test('font-scale','Double measured text sizes on ten sample pages at 320px',async()=>{
 await viewport(320,720)
 for(const route of ['/typescript-pro/','/',pair,'/agents/for/documentation/','/agents/tools/','/mcp/figma/','/mcp/','/learn/','/developers/','/about/']){
  await go(route)
  const result=await page.evaluate(async()=>{
   const list=Array.from(document.querySelectorAll('body *:not(svg,svg *,script,style)')).filter(el=>el.offsetHeight||el.offsetWidth).map(el=>[el,parseFloat(getComputedStyle(el).fontSize)])
   for(const [el,px] of list)el.style.fontSize=px*2+'px'
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   const width=document.documentElement.scrollWidth
   const issues=Array.from(document.querySelectorAll('body *')).flatMap(el=>{
    if(!el.checkVisibility()||!el.offsetWidth||el.closest('.track')||el.closest('.pop:not([open]) .popup'))return []
    const rect=el.getBoundingClientRect()
    if(rect.right<=innerWidth+2&&rect.left>=-2)return []
    return [el.className||el.tagName]
   }).slice(0,9)
   return {width,issues}
  })
  reflow.push({route,...result})
  if(route==='/typescript-pro/'||route==='/')await capture(route==='/'?'home-large':'agent-large')
 }
 assert.deepEqual(reflow.filter(r=>r.width>320||r.issues.length),[])
})
await test('mobile-focus','Use keyboard navigation while the category toolbar is sticky',async()=>{
 await viewport(390,750);await go('/')
 await loc('#catalog-search').focus()
 await key('ArrowDown')
 for(let i=0;i<9;i++)await key('ArrowDown')
 for(let i=0;i<8;i++){
  await key('ArrowUp');await delay(60)
  assert(await page.evaluate(()=>{
   const el=document.activeElement,rect=el.getBoundingClientRect()
   return el.matches('h3 a')&&el.contains(document.elementFromPoint(rect.x+8,rect.top+rect.height/2))
  }),'Focused link hidden behind toolbar')
 }
})
await test('a11y','Scan additional templates, menus, search states and overlays with axe',async()=>{
 await viewport(1280,900)
 for(const [path,open] of [['/about/'],['/learn/'],['/developers/'],['/agents/tools/'],['/agents/for/'],['/agents/compare/'],['/agents/for/documentation/'],['/agents/language-specialists/'],['/mcp/'],['/?q=webfetch'],['/?q=zznomatchzz'],['/?q=react','.quick'],['/?q=typescript+pro','.preview .tool-pop summary'],['/about/','.desktop-nav summary']]){
  await go(path)
  if(open){await loc(open).click();await delay(130)}
  await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
  const issues=await page.evaluate(async()=>{
   const result=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})
   return result.violations.map(x=>({rule:x.id,count:x.nodes.length,target:x.nodes[0].target,why:x.nodes[0].failureSummary.slice(0,200)}))
  })
  scans.push({path,open,issues})
 }
 assert.deepEqual(scans.filter(x=>x.issues.length),[])
})
await browser.close();await close()
const summary={passed:results.filter(r=>r.pass).length,tests:results.length,errors:errors.length,scans:scans.length}
console.log(summary)
fs.writeFileSync(out+'/results.json',JSON.stringify({summary,results,errors,scans,reflow},null,2))
process.exit(summary.passed!==results.length||errors.length?1:0)

