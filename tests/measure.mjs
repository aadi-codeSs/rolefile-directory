import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
const {start}=await import(pathToFileURL(process.cwd()+'/tests/server.mjs'))
const dir=process.argv[2]
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'}),{url,close}=await start()
const metrics=[]
try{
for(const [width,height] of [[1440,900],[1366,768],[768,960],[390,844],[320,720],[1024,480]]){
 const p=await b.newPage({viewport:{width,height}})
 await p.route('https://**/*',r=>r.abort())
 await p.addInitScript(()=>{window.cls=0;new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput)window.cls+=e.value})).observe({type:'layout-shift',buffered:true})})
 await p.goto(url+'/');await p.waitForTimeout(700)
 metrics.push(await p.evaluate(()=>({width:innerWidth,cls:window.cls,js:performance.getEntriesByType('resource').filter(x=>new URL(x.name).pathname.endsWith('.js')).reduce((s,x)=>s+x.decodedBodySize,0),buttons:[...document.querySelectorAll('.rowcopy button')].filter(x=>x.getBoundingClientRect().bottom<=innerHeight).length})))
 const shot=async name=>{await p.waitForTimeout(250);await p.screenshot({path:dir+'/'+name+'-'+width+'.png'})}
 await shot('home')
 await p.locator('#catalog-search').fill('typescript pro');await shot('filtered')
 if(width>=980){await p.locator('#catalog-search').fill('react');await p.locator('#preview-react-specialist').click();await shot('preview')}
 else{await p.locator('#preview-typescript-pro').click();await p.locator('.full pre').waitFor();await shot('reader')}
 await p.close()
}
console.log(metrics);fs.writeFileSync(dir+'/metrics.json',JSON.stringify(metrics,null,2))
}finally{await b.close();await close()}
process.exit(0)
