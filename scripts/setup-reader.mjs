import fs from 'node:fs'
import {randomBytes,createHash} from 'node:crypto'
import {parseEnv} from 'node:util'
import {docs} from '../server/index.ts'
import {features} from '../server/features.ts'

const path='.env.local'
const source=fs.existsSync(path)?fs.readFileSync(path,'utf8'):fs.readFileSync('.env.example','utf8')
const previous=parseEnv(source).ROLEFILE_READER_TOKEN
if(previous&&!/^[0-9a-f]{64}$/.test(previous))throw Error('Incorrect reader token format. Expected 64 lowercase hex characters.')
const token=previous||randomBytes(32).toString('hex')
if(!previous){
 const key='ROLEFILE_READER_TOKEN='+token
 const next=/^ROLEFILE_READER_TOKEN=.*$/m.test(source)?source.replace(/^ROLEFILE_READER_TOKEN=.*$/m,key):source.trimEnd()+'\n'+key+'\n'
 fs.writeFileSync(path,next,{mode:0o600})
}
const digest=createHash('sha256').update(token).digest('hex')
const policy=`begin;
grant select (slug,content_hash,embedding_model,dimensions,index_version,embedding) on public.rolefile_catalog to anon;
do $reader$ begin
 if not exists (select 1 from pg_policies where schemaname='public' and tablename='rolefile_catalog' and policyname='rolefile_read_from_server') then
  create policy rolefile_read_from_server on public.rolefile_catalog for select to anon using (false);
 end if;
end $reader$;
alter policy rolefile_read_from_server on public.rolefile_catalog to anon
using ((select encode(sha256(convert_to(coalesce(nullif(current_setting('request.headers',true),'')::jsonb ->> 'x-rolefile-reader',''),'UTF8')),'hex')) = '${digest}');
grant execute on function public.rolefile_search(extensions.vector) to anon;
notify pgrst,'reload schema';
commit;
`
if(docs.length!==166||new Set(docs.map(d=>d.slug)).size!==docs.length)throw Error('Unexpected catalog')
const columns=['slug','searchable','content_hash','embedding_model','dimensions','index_version','embedding']
const csv=[columns.join(','),...docs.map(d=>{
 const row={...d,embedding:JSON.stringify(features(d.searchable))}
 return columns.map(col=>'"'+String(row[col]).replaceAll('"','""')+'"').join(',')
})].join('\r\n')
fs.mkdirSync('work',{recursive:true})
fs.writeFileSync('work/rolefile-reader.sql',policy)
fs.writeFileSync('work/rolefile-index.csv',csv)
console.log('Generated work/rolefile-index.csv for an empty table and work/rolefile-reader.sql for the SQL Editor. No database changes were made.')
console.log('Stored the reader credential only in .env.local. Applying this SQL replaces the project’s previous reader fingerprint.')

