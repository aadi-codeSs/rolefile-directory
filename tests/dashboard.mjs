import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>JSON.parse(fs.readFileSync('evidence/'+name+'.json','utf8'))
const e=read('endpoints'),opt=fs.existsSync('evidence/extras.json')?read('extras'):null
const inv=read('inventory'),reg=read('regression/results'),render=read('render'),catalog=read('catalog-ui')
const origin=process.env.NEXT_PUBLIC_BASE_URL||'http://127.0.0.1:3000'
const rows=[]
for(const [name,audit] of [['Default',e],['Optional',opt]]){
 if(!audit)continue
 const group=new Map()
 for(const item of audit.results){
  if(!group.has(item.route))group.set(item.route,[name,item.group,item.route,item.expected,0,0,true,item.location||item.type||''])
  const row=group.get(item.route)
  row[item.method==='GET'?4:5]=item.status
  if(!item.pass)row[6]=false
 }
 assert.equal(group.size,audit.summary.paths)
 rows.push(...group.values())
}
const stats=e.summary
const input=JSON.stringify(rows).replaceAll('<','\\u003c')
const pictures=['home','filtered','preview','compare','mcp'].map((name,i)=>{
 const mobile=name==='preview'?'reader':name
 const img=(path,label)=>'<img loading="lazy" alt="'+label+'" src="data:image/png;base64,'+fs.readFileSync('evidence/chrome/'+path+'.png').toString('base64')+'">'
 const label=['Home','Search results','Preview and reader','Comparison','MCP details'][i]
 return '<details><summary>'+label+'</summary><div class="screens">'+img(name+'-1440',label+' at 1440px')+img(mobile+'-390',label+' at 390px')+'</div></details>'
}).join('')
const metric=(v,label)=>'<div><b>'+v+'</b>'+label+'</div>'
const markup=`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rolefile — Endpoint verification</title>
<style>
:root{--ink:#191c22;--muted:#535e6a;--blue:#244acb;--rule:#d1d6dd}
*{box-sizing:border-box}body{font:16px/1.55 system-ui,sans-serif;background:#f7f7f2;color:var(--ink);margin:auto;padding:28px clamp(16px,4vw,60px) 80px;max-width:1340px}
header,nav,.controls,.stats{display:flex;gap:14px;align-items:center;flex-wrap:wrap}header{border-bottom:1px solid var(--rule);padding-bottom:18px}header svg{width:33px;height:33px}header strong{font-size:26px;letter-spacing:-.055em}header span{margin-left:auto;color:var(--muted);font-size:14px}
h1,h2{letter-spacing:-.04em;line-height:1.15;margin:36px 0 12px}h1{font-size:clamp(32px,4vw,46px)}p{max-width:90ch;color:var(--muted)}.stats{margin:24px 0;background:white;border:1px solid var(--rule);border-radius:9px;padding:18px 24px;gap:22px}.stats>div{flex:1 0 140px;color:var(--muted);font-size:14px}
b{display:block;color:var(--ink);font-size:26px;letter-spacing:-.02em}label{font-size:14px;display:grid;gap:5px;font-weight:600}.controls label:first-child{flex:1 1 240px}
input,select,button{font:inherit;min-height:44px;border:1px solid #8993a0;padding:8px 12px;border-radius:7px;background:white;color:var(--ink);font-weight:450;max-width:100%}button{cursor:pointer;color:var(--blue)}button:disabled{opacity:.6;cursor:default}a,summary{color:var(--blue)}summary{cursor:pointer;font-weight:600;padding:14px 0}details{border-top:1px solid var(--rule)}
a:focus-visible,input:focus-visible,select:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid var(--blue);outline-offset:3px}
nav{margin:18px 0}output{margin-right:auto;color:var(--muted)}.scroll{overflow:auto;border:1px solid var(--rule);border-radius:8px}table{width:100%;border-collapse:collapse;font-size:14px;background:white;min-width:700px}th,td{text-align:left;padding:11px;border-bottom:1px solid #e4e7ea;vertical-align:top}th{background:#eeefec}td:first-child{font:13px/1.55 ui-monospace,monospace;overflow-wrap:anywhere;width:42%}small{display:block;color:#596370;font:12px/1.6 system-ui;margin-top:3px}.pass{color:#186444}.fail{color:#b32121}
.screens{display:grid;grid-template-columns:3.46fr 1fr;align-items:start;gap:12px;margin-bottom:22px}img{width:100%;border:1px solid var(--rule)}
@media(max-width:650px){.screens{display:block}.screens img:last-child{max-width:390px}nav{gap:6px}.stats{padding:14px;gap:10px}.stats>div{flex-basis:110px}label{width:100%}}
</style>
<header>${fs.readFileSync('public/mark.svg','utf8')}<strong>Rolefile</strong><span>Production review · ${inv.observation}</span></header>
<main><h1>Endpoint results</h1>
<p>Each row pairs a GET with a HEAD request. Search by route or filter by expected response. A 308 must redirect to the right destination. A 404 is expected for missing records and inactive features.</p>
<section class="stats">${metric(stats.checks-stats.failed+' / '+stats.checks,'Default HTTP checks')}${metric(stats.paths,'Path and query variants')}${metric(render.summary.views,'Browser layouts')}${metric(inv.content.exports.filter(x=>x.pass).length,'Verified exports')}</section>
<div class="controls"><label>Search paths<input id="query" type="search" placeholder="Try typescript-pro"></label>
<label>Build<select id="build"><option>Default</option>${opt?'<option>Optional</option>':''}</select></label>
<label>Group<select id="kind"><option value="">All groups</option></select></label>
<label>Response<select id="status"><option value="">All responses</option><option value="200">200 · OK</option><option value="308">308 · Redirect</option><option value="404">404 · Expected missing</option><option value="fail">Failed assertions</option></select></label>
</div>
<nav aria-label="Results"><output id="count"></output><button id="prev">Previous</button><button id="next">Next</button></nav>
<div class="scroll" role="region" aria-label="Endpoint rows" tabindex="0"><table><thead><tr><th>Path and response</th><th>Group</th><th>Expected</th><th>GET</th><th>HEAD</th><th>Check</th></tr></thead><tbody></tbody></table></div>
<p id="note"></p>
<h2>Browser evidence</h2><p>${catalog.summary.pass} catalog interactions, ${reg.summary.passed} regression scenarios and ${inv.controls.filter(x=>x.status==='pass').length} original browser scenarios passed. Expand any view to inspect the desktop and phone captures.</p>
${pictures}
<h2>Verification limits</h2><p>The optional build enables read-only JSON and Markdown aliases. Its results are separate from the public site. Third-party playback, physical devices and field performance are outside the local checks. See Rolefile-Coverage.md for original URLs, unavailable resources and sources.</p>
</main>
<script>
const rows=${input},base=${JSON.stringify(origin)},by=id=>document.getElementById(id),query=by('query'),build=by('build'),kind=by('kind'),statusFilter=by('status'),prev=by('prev'),next=by('next'),tbody=document.querySelector('tbody')
let offset=0
function groups(){
 kind.length=1
 for(const type of [...new Set(rows.filter(r=>r[0]===build.value).map(r=>r[1]))].sort())kind.add(new Option(type,type))
}
function show(){
 const s=statusFilter.value,q=query.value.trim().toLowerCase(),items=rows.filter(r=>r[0]===build.value&&(!kind.value||kind.value===r[1])&&(!s||(s==='fail'?!r[6]:r[3]===Number(s)))&&r[2].toLowerCase().includes(q))
 tbody.replaceChildren()
 for(const row of items.slice(offset,offset+30)){
  const tr=tbody.insertRow(),td=tr.insertCell()
  if(row[0]==='Default'){
   const a=document.createElement('a');a.textContent=row[2];a.href=new URL(row[2],base);a.target='_blank';a.rel='noreferrer';td.append(a)
  }else td.textContent=row[2]
  const meta=document.createElement('small');meta.textContent=row[7];td.append(meta)
  for(const i of [1,3,4,5])tr.insertCell().textContent=row[i]
  const result=tr.insertCell();result.textContent=row[6]?'Pass':'Fail';result.className=result.textContent.toLowerCase()
 }
 by('count').textContent=items.length?(offset+1)+'–'+Math.min(offset+30,items.length)+' of '+items.length+' paths':'No matching paths'
 by('note').textContent=build.value==='Default'?'Links open your running local build at '+base+'. The results here are a saved record.':'This isolated build used a test origin. Optional routes are inactive in the default build.'
 prev.disabled=!offset;next.disabled=offset+30>=items.length
}
for(const field of [query,kind,statusFilter,build])field.oninput=()=>{offset=0;if(field===build)groups();show()}
prev.onclick=()=>{offset-=30;show()};next.onclick=()=>{offset+=30;show()};groups();show()
</script></html>`
fs.writeFileSync('Rolefile-Endpoints.html',markup)
console.log('Wrote endpoint report for',rows.length,'path variants across',opt?2:1,'builds')

