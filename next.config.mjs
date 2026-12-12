const nextConfig = {
  poweredByHeader:false, skipTrailingSlashRedirect:true,
  outputFileTracingRoot:process.cwd(),turbopack:{root:process.cwd()},
  async rewrites(){
    if(process.env.ROLEFILE_SOURCE_EXTRAS!=='true')return []
    return {beforeFiles:[
      {source:'/api{/}?',destination:'/data/rules.json'},
      {source:'/api/download/:slug{/}?',destination:'/data/rules/:slug.md'},
      {source:'/api/:slug{/}?',destination:'/data/rules/:slug.json'}
    ]}
  },
  experimental:{cpus:4},
  async redirects(){return [
    {source:'/rules{/}?',destination:'/agents/',permanent:true},
    {source:'/rules/:slug{/}?',destination:'/:slug/',permanent:true}
  ]},
  async headers(){return [{source:'/data/rules/:slug.md',headers:[{key:'Content-Type',value:'text/markdown; charset=utf-8'},{key:'X-Content-Type-Options',value:'nosniff'}]}]}
}
export default nextConfig
