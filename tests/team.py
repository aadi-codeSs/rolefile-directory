from pathlib import Path, PurePosixPath
from zipfile import ZipFile
import json, tomllib
import sys
root=Path('evidence/universal-dark' if 'dark' in sys.argv[1:] else 'evidence/universal')
expected=['mobile-developer','auth-integration-engineer','postgres-pro','performance-engineer']
with ZipFile(root/'team.zip') as z:
 assert z.testzip() is None
 names=z.namelist()
 assert len(names)==len(set(p.casefold() for p in names))==7
 assert all('..' not in PurePosixPath(s).parts and not s.startswith('/') and '\\' not in s for s in names)
 manifest=json.loads(z.read('rolefile.json'))
 assert manifest['platform']=='codex' and manifest['version']=='1.0.0'
 assert [a['slug'] for a in manifest['agents']]==expected and manifest['finalReview']==expected[-1]
 guide=z.read('README.md').decode()
 assert len(z.read('NOTICES.txt'))>700
 for i,member in enumerate(manifest['agents']):
  slug=member['slug']
  assert member['order']==i+1 and member['output'] in guide and member['responsibility'] in guide and not member['personalized']
  f=json.loads(Path('public/data/exports/1.0.0',slug,'codex.json').read_bytes())['files'][0]
  assert member['files']==[f['path']]
  assert z.read(f['path'])==f['text'].encode()
  assert tomllib.loads(f['text'])['name']==slug
 for s in names:
  content=z.read(s)
  assert b"I'm building a React Native" not in content and b'OPENAI_API_KEY=' not in content and b'GROQ_API_KEY=' not in content
 print('Verified ZIP',names)
 (root/'team-inspected.json').write_text(json.dumps({'files':names,'manifest':manifest,'crc':True,'byteMatch':True},indent=2))
