from pathlib import Path
import json, hashlib, tomllib
from collections import Counter
import yaml, re
def read(p):return json.loads(Path(p).read_bytes())
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
base=read('evidence/baseline/audited.json')
def old(group):return {k:v for k,v in base['hashes'].items() if k.startswith(group)}
original=old('public/data/')
# Only the Rolefile installer, its index and the snapshot metadata changed.
# These pins came from applying the reviewed edit to the frozen input bytes.
# Every other file must still match the independent pre-edit baseline.
edition={
  "snapshot/git.json": "0072506e6db0adf260cc5e6b60441a34ca37049cc0d31ff9e5942ed502f86886",
  "snapshot/raw/09-meta-orchestration/agent-installer.md": "634bbbe3ebe91b3124c94ee2c3671a45b1c782798e53af2e6701b00fd4ed0c9c",
  "snapshot/live/agent-installer.md": "61a7487c427b9559d86502b7caac6eece669cb428b8e943802f88ea5beba2aec",
  "public/data/rules.json": "f27a073b9da8f8679a16e05a9751dc6e5cca506b8f4d99c10f880074852471c8",
  "public/data/rules/agent-installer.json": "25673d086bdf00d8fa8e3d98c396affaa6065f128c42c9fcec0c9fc43450fd56",
  "public/data/rules/agent-installer.md": "61a7487c427b9559d86502b7caac6eece669cb428b8e943802f88ea5beba2aec"
}
frozen={**original,**old('snapshot/')}
assert len(original)==333 and set(edition)<=set(frozen)
for path,digest in frozen.items():
 assert sha(path)==edition.get(path,digest),path
unchanged=sum(p not in edition for p in original)
assert unchanged==330
data=read('public/data/rules.json')['data']
defs=read('generated/definitions.json')
index=read('generated/packages.json')
assert len(data)==len(defs)==166
targets=['claude','codex','gemini','cursor','chatgpt','other']
files=set()
ids=set()
companion=0
rows=[]
types={'md':'text/markdown','mdc':'text/markdown','toml':'application/toml','txt':'text/plain'}
gem=dict(Read='read_file',Grep='grep_search',Glob='glob',Write='write_file',Bash='run_shell_command',Edit='replace',WebSearch='google_web_search',WebFetch='web_fetch')
total=Counter()
for r in data:
 slug=r['slug']
 a=defs[slug]
 name=slug.replace('.','-dot-')
 assert a['native']==name
 assert a['hash']==sha('public/data/rules/'+slug+'.md')
 assert a['required']==r['libs'] and a['description']==r['description']
 assert not a['instructions'].startswith('---\n')
 assert a['instructions']==re.sub(r'^---\s*\nname:.*?\n---\s*\n','',r['content'],count=1,flags=re.S).strip()
 for target in targets:
  filename=Path('public/data/exports',index['version'],slug,target+'.json')
  pack=read(filename)
  assert sha(filename)==index['items'][slug]['packages'][target]
  assert pack['slug']==slug and pack['platform']==target and not pack['personalized'] and pack['version']==index['version']
  assert [x['tool'] for x in pack['capabilities']]==r['libs']
  assert pack['steps'] and any('Verify' in x for x in pack['steps'])
  assert all(x['step'] and x['status'] in ('supported','manual','setup','unavailable') for x in pack['capabilities'])
  first=pack['files'][0]
  for file in pack['files']:
   key=target+'/'+file['path'].lower()
   assert key not in files and '..' not in key and not file['path'].startswith('/') and '\\' not in key
   files.add(key)
   assert file['mime']==types[file['path'].split('.')[-1]] and file['text'].strip()
  body=first['text']
  if target in ('claude','gemini','cursor'):
   _,head,body=body.split('---\n',2)
   params=yaml.safe_load(head)
   assert not body.lstrip().startswith('---\n')
   if target=='cursor':
    assert params=={'alwaysApply':False} and first['path']=='.cursor/rules/'+name+'.mdc'
   else:
    assert params['name']==name and params['description'] and first['path']=='.'+target+'/agents/'+name+'.md'
    allow=[x for x in r['libs'] if x in gem and not(slug=='penetration-tester' and x=='Bash')]
    assert params['tools']==(', '.join(allow) if target=='claude' else [gem[x] for x in allow])
  if target=='codex':
   params=tomllib.loads(body)
   assert params['name']==name and params['description'] and first['path']=='.codex/agents/'+name+'.toml'
   assert set(params)=={'name','description','developer_instructions'}
   body=params['developer_instructions']
  if target=='chatgpt':
   assert len(body)<=7600 and first['path']==name+'/Instructions.txt' and 'Conversation starters' in pack['files'][1]['text']
   if len(pack['files'])==3:
    assert 'Reference.md' in body
    companion+=1
    body+=pack['files'][2]['text']
  if target=='other':assert first['path']==name+'.txt'
  if slug not in ('agent-installer','penetration-tester'):
   lines=[x.strip() for x in a['instructions'].splitlines() if len(x.strip())>12]
   retained=sum(x in body for x in lines)/max(1,len(lines))
   assert retained>.60,(slug,target,retained)
  assert len(body)>150
  ids.add((slug,target))
  total[target]+=1
  rows.append([slug,target,sha(filename),len(pack['files'])])
assert len(ids)==996 and len(list(Path('public/data/exports',index['version']).glob('*/*.json')))==996
out=dict(baseline=unchanged,rolefile=len(original)-unchanged,total=total,chatgpt_companions=companion,files=len(files),pairs=len(ids))
print(out)
Path('evidence/exports.json').write_text(json.dumps(dict(summary=out,packages=rows),indent=1))
