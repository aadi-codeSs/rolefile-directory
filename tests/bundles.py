import json, zipfile, hashlib
from pathlib import Path
d=Path('evidence/bundles')
report={}
ids=['mobile-developer','auth-integration-engineer','postgres-pro','performance-engineer']
for platform in ['codex','claude','cursor','gemini','chatgpt','other']:
 p=d/(platform+'.zip')
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None
  names=z.namelist()
  assert len(set(n.casefold() for n in names))==len(names)
  manifest=json.loads(z.read('rolefile.json'))
  assert manifest['platform']==platform and manifest['finalReview']==ids[-1]
  assert [m['slug'] for m in manifest['agents']]==ids
  artifacts=['rolefile.json','NOTICES.txt','README.md']
  for rec in manifest['agents']:
   package=json.loads(Path('public/data/exports/1.0.0',rec['slug'],platform+'.json').read_bytes())
   assert rec['files']==[f['path'] for f in package['files']]
   assert not rec['personalized']
   for file in package['files']:
    artifacts.append(file['path'])
    assert file['text'].encode()==z.read(file['path'])
  assert sorted(names)==sorted(artifacts)
  assert all(b"I'm building a React Native" not in z.read(name) for name in names)
  report[platform]={'files':names,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'members':ids}
print('Verified',len(report),'mobile archives with',sum(len(r['files']) for r in report.values()),'files')
(d/'verification.json').write_text(json.dumps(report,indent=2))
