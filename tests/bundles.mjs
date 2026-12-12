// Actual browser downloads for all six targets. No model fixtures or credentials.
import fs from 'node:fs'
import {chromium} from 'playwright'
import {start} from './server.mjs'
import {brief} from './evaluation.mjs'
import assert from 'node:assert/strict'
for(const k of ['GROQ_API_KEY','OPENAI_API_KEY','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_PUBLISHABLE_KEY','ROLEFILE_READER_TOKEN'])process.env[k]=''
const {url,close}=await start()
const browser=await chromium.launch({channel:'chrome'})
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
await page.route('https://**/*',r=>r.abort())
const dir='evidence/bundles'
fs.mkdirSync(dir,{recursive:true})
const choices=['claude','gemini','chatgpt','codex','cursor','other']
const loc=s=>page.locator(s).first()
let calls=0
page.on('request',req=>{if(req.url().includes('/api/rolefile'))calls++})
page.setDefaultTimeout(9000)
try{
 await page.goto(url+'/')
 await page.waitForTimeout(400)
 await loc('.modes button:last-child').tap()
 await loc('.brief textarea').fill(brief)
 await loc('.mode-line select').selectOption('codex')
 await loc('.find-submit').tap()
 await loc('.team-buttons button').tap()
 for(const target of choices){
  await loc('.mode-line select').selectOption(target)
  await loc('.team-buttons .btn:last-child').tap()
  await loc('dialog .filechoices').waitFor()
  assert.ok(await page.evaluate(()=>{const d=document.querySelector('dialog');return d.scrollWidth<=d.clientWidth+1}))
  if(target==='chatgpt'){
   await page.screenshot({path:dir+'/chatgpt-mobile.png'})
   await loc('dialog [aria-label="Close dialog"]').tap()
   assert.equal(await loc('dialog[open]').count(),0)
   await loc('.team-buttons .btn:last-child').tap()
  }
  const [download]=await Promise.all([page.waitForEvent('download'),loc('dialog .primary').tap()])
  assert.equal(download.suggestedFilename(),'rolefile-'+target+'-team.zip')
  await download.saveAs(dir+'/'+target+'.zip')
  await page.keyboard.press('Escape')
  console.log('Downloaded',target)
 }
 assert.equal(calls,1)
}finally{await browser.close();await close()}
process.exit(0)
