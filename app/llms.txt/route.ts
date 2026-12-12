import {origin,description} from '@/lib/catalog'
export const dynamic='force-static'
export function GET(){
 return new Response(['# Rolefile','',description,'',...['','agents/','agents/tools/','agents/for/','agents/compare/','mcp/','about/','learn/','developers/','sitemap.xml','robots.txt','data/rules.json','data/rules/{slug}.json','data/rules/{slug}.md'].map(s=>'- ['+(s||'Home')+']('+origin+'/'+s+')'),'','The read-only catalog is public. No API key or account is needed.'].join('\n'),{headers:{'Content-Type':'text/plain; charset=utf-8'}})
}
