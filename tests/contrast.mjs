import fs from 'node:fs'
import assert from 'node:assert/strict'
const palettes=fs.readFileSync('app/tokens.css','utf8').split(':root').slice(1)
const luminance=hex=>{
 const [r,g,b]=hex.replace('#','').replace(/^(.)(.)(.)$/,'$1$1$2$2$3$3').match(/../g).map(h=>{
  const f=parseInt(h,16)/255
  return f<=.04045?f/12.92:((f+.055)/1.055)**2.4
 })
 return .2126*r+.7152*g+.0722*b
}
const results=[]
for(const [i,palette] of palettes.entries()){
 const colors=Object.fromEntries([...palette.matchAll(/--([a-z-]+):\s*(#[a-f0-9]+);/gi)].map(m=>[m[1],m[2]]))
 function test(fg,bg,threshold){
  const [dark,light]=[colors[fg],colors[bg]].map(luminance).sort((x,y)=>x-y)
  const ratio=(light+.05)/(dark+.05)
  results.push({scheme:i?'dark':'light',fg,bg,ratio:+ratio.toFixed(2),threshold,pass:ratio>=threshold})
 }
 for(const bg of ['bg','surface','surface-raised','surface-overlay','surface-bar','selection','soft']){
  for(const fg of ['text','text-secondary','text-muted','primary','accent-emphasis'])test(fg,bg,4.5)
  test('ring',bg,3)
 }
 for(const bg of ['solid','solid-top','solid-hover'])test('on-solid',bg,4.5)
 for(const fg of ['code','placeholder','danger'])test(fg,'surface',4.5)
 for(const bg of ['surface','bg','surface-raised','surface-bar','soft'])test('control',bg,3)
 test('mark-ink','mark',3)
 test('on-toast','toast',4.5)
}
fs.mkdirSync('evidence',{recursive:true})
fs.writeFileSync('evidence/contrast.json',JSON.stringify(results,null,2))
assert.equal(palettes.length,2)
console.log(results.length,'token contrasts')
assert.deepEqual(results.filter(x=>!x.pass),[])

