// Loaded only by the local test server. Live service checks use their own
// explicit entry points. Reject outgoing TCP connections before DNS lookup.
import net from 'node:net'
const original=net.Socket.prototype.connect
net.Socket.prototype.connect=function(...args){
 const options=Array.isArray(args[0])?args[0][0]:args[0]
 const host=typeof options==='object'?options?.host:typeof args[1]==='string'?args[1]:undefined
 if(host&&!['127.0.0.1','localhost','::1','[::1]'].includes(host)){
  const err=new Error('Local QA permits loopback only')
  queueMicrotask(()=>this.destroy(err))
  return this
 }
 return original.apply(this,args)
}
process.env.NEXT_TELEMETRY_DISABLED='1'
