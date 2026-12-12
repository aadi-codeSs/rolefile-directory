import {chromium} from 'playwright'
import {brief} from './evaluation.mjs'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
// Explicit live test against the loopback production server. Uses real provider quota.
mkdirSync('work',{recursive:true})
const app='http://127.0.0.1:4812'
const b=await chromium.launch({channel:'chrome'})
const page=await b.newPage({viewport:{width:1440,height:900}})
page.setDefaultTimeout(10000)
const click=async txt=>page.getByText(txt,{exact:true}).first().click()
const loc=s=>page.locator(s).first()
let stage='Open', total=0,leaks=0
page.on('request',r=>{const u=new URL(r.url()); if(u.pathname.startsWith('/api/rolefile/'))total++;if(/groq\.com|supabase\.co/.test(u.hostname)||u.search.includes('React'))leaks++})
const send=async(route,action)=>{
 const [res]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/rolefile/'+route),{timeout:32000}),action()])
 assert.ok(res.headers()['cache-control']?.includes('no-store'))
 console.log(route,res.status())
 assert.ok(res.ok())
 return res.json()
}
try {
 await page.goto(app,{waitUntil:'networkidle'})
 await click('Find my agent')
 await loc('.mode-line select').selectOption('codex')
 await loc('.brief textarea').fill(brief)
 assert.equal(total,0)
 stage='match'
 const result=await send('match',()=>loc('.brief textarea').press('Control+Enter'))
 const ids=result.items.map(i=>i.slug)
 console.log(JSON.stringify({source:result.source,hosted:!result.note,slugs:ids,team:result.team,note:result.note}))
 assert.equal(result.source,'ai')
 await page.getByText('AI-ranked',{exact:true}).first().waitFor()
 assert.equal(result.status,'match')
 assert.equal(total,1)
 assert.ok(!ids.some(id=>id.startsWith('expo-')))
 assert.ok(result.team.length>1,'Expected a team for the multi-part synthetic brief')
 if(result.team.length>1){
  stage='team'
  await loc('.team-buttons button').click()
  await loc('.team-buttons .btn:last-child').click()
  await loc('dialog .primary').waitFor()
  const [file]=await Promise.all([page.waitForEvent('download'),loc('dialog .primary').click()])
  assert.equal(file.suggestedFilename(),'rolefile-codex-team.zip')
  await file.saveAs('work/verified-live-team.zip')
  console.log('Live team export',result.team.length)
  await page.keyboard.press('Escape')
 }
 stage='personalize'
 await click('Personalize for this task')
 const pack=await send('personalize',()=>click('Preview changes'))
 assert.ok(pack.personalized && pack.slug===ids[0]&&pack.platform==='codex')
 await click('Use personalized files')
 await page.getByText('Personalized',{exact:true}).first().waitFor()
 const [download]=await Promise.all([page.waitForEvent('download'),loc('.preview [title^=Download]').click()])
 assert.ok(readFileSync(await download.path()).equals(Buffer.from(pack.files[0].text)))
 assert.equal(total,2)
 assert.equal(leaks,0)
 await click('Reset to standard')
 await click('Clear task')
 assert.ok(!(await loc('.brief textarea').inputValue()))
 console.log('PASS UI, model and private export, bytes match, clear task')
} catch(e){
 console.log('Live UI stopped at',stage,e.name,e.code||'')
 process.exitCode=1
}finally{await b.close()}
