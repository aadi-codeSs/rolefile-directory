from pathlib import Path
import zipfile,tomllib,json
with zipfile.ZipFile('work/verified-live-team.zip') as z:
 assert z.testzip() is None
 manifest=json.loads(z.read('rolefile.json'))
 names=z.namelist()
 assert len(names)==len(set(x.lower() for x in names))==len(manifest['agents'])+3
 for a in manifest['agents']:
  config=json.loads(Path('public','data','exports','1.0.0',a['slug'],'codex.json').read_bytes())['files'][0]
  assert z.read(config['path'])==config['text'].encode()
  assert tomllib.loads(config['text'])['name']==a['slug']
  assert not a['personalized']
 assert all(b"I'm building a React Native" not in z.read(name) and b'gsk_' not in z.read(name) and b'sb_secret_' not in z.read(name) for name in names)
 print('Passed',len(manifest['agents']),'live team members,',len(names),'files. TOML, byte checks and archive integrity passed.')
