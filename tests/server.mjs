import './loopback.mjs'
import next from 'next'
import http from 'node:http'
import {once} from 'node:events'
import fs from 'node:fs'
export async function start(){
 const app=next({dev:false,hostname:'localhost',port:3000})
 await app.prepare()
 const serve=http.createServer(app.getRequestHandler())
 serve.listen(0,'127.0.0.1')
 await once(serve,'listening')
 const url='http://127.0.0.1:'+serve.address().port
 fs.mkdirSync('evidence',{recursive:true})
 return {url,close:async()=>{serve.close();serve.closeAllConnections();await app.close()}}
}
