import {chromium} from 'playwright'
import http from 'node:http'
import {once} from 'node:events'

// Loopback is the only browser destination. Even background requests and the
// first request of a popup go to this local rejection proxy, never upstream.
export async function localBrowser(channel='chrome') {
 const reject=http.createServer((_,res)=>{res.writeHead(403);res.end()})
 reject.on('connect',(_,socket)=>socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'))
 reject.listen(0,'127.0.0.1')
 await once(reject,'listening')
 const stop=()=>{reject.close();reject.closeAllConnections()}
 try{
  const browser=await chromium.launch({channel,
   proxy:{server:'http://127.0.0.1:'+reject.address().port,bypass:'127.0.0.1,localhost'},
   args:[
    '--disable-background-networking','--disable-domain-reliability','--disable-breakpad',
    '--disable-component-update','--disable-sync','--disable-crash-reporter',
    '--disable-quic','--disable-extensions','--disable-client-side-phishing-detection',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1, EXCLUDE [::1]'
   ]})
  browser.once('disconnected',stop)
  return browser
 }catch(e){stop();throw e}
}
