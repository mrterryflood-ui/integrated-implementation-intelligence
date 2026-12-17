import {createServer} from 'node:http'
import {createHash,randomBytes} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {readApproved} from './sources.mjs'
import {city,session} from './engine.mjs'
const digest=s=>createHash('sha256').update(s).digest('hex')
export function gateway(accounts,profiles=[city],clock=Date.now){
 const sessions=new Map(),limits=new Map(),audit=[]
 const auth=new Map(accounts.map(a=>[digest(a.token),{org:a.org,user:a.user,role:a.role}]))
 if(auth.size!==accounts.length||accounts.some(a=>!a.user||!a.org||!['resident','admin'].includes(a.role)||typeof a.token!=='string'||a.token.length<32))throw Error('invalid identity')
 const tenants=new Map(profiles.map(p=>[p.id,structuredClone(p)]))
 if(tenants.size!==profiles.length||accounts.some(a=>!tenants.has(a.org)))throw Error('invalid organization')
 return createServer(async(req,res)=>{
  const send=(status,data={})=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
  try{
   const key=digest((req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1]||'')
   const actor=auth.get(key)
   if(!actor)return send(401)
   const [prefix,org,task,extra]=req.url.split('/')
   if(prefix||extra!==undefined||org!==actor.org)return send(403)
   const now=clock()
   const bucket=(limits.get(key)||[]).filter(t=>now-t<60000)
   if(bucket.length>=30)return send(429)
   limits.set(key,[...bucket,now])
   const action=req.method+' '+task
   const event={org,time:now,action:['GET sources','GET audit','GET receipt','DELETE receipt','POST plan'].includes(action)?action:'unknown',role:actor.role}
   audit.push(event);if(audit.length>500)audit.shift()
   if(actor.role==='admin')return action==='GET audit'?send(200,audit.filter(e=>e.org===org)):send(403)
   if(action==='GET sources')return send(200,await Promise.all([0,1].map(i=>readApproved(tenants.get(org),i))))
   if(!sessions.has(key))sessions.set(key,session(tenants.get(org),{clock}))
   const s=sessions.get(key)
   if(action==='GET receipt')return send(200,s.read())
   if(action==='DELETE receipt'){s.clear();return send(200,{cleared:true})}
   if(action!=='POST plan')return send(403)
   if(req.headers['content-type']!=='application/json')return send(415)
   let body=''
   for await(const chunk of req){body+=chunk;if(body.length>2048)return send(413)}
   const v=JSON.parse(body)
   if(!v||typeof v.text!=='string'||Object.keys(v).some(k=>!['text','slot','consent','down'].includes(k)))return send(400)
   return send(200,await s.run(v))
  }catch{return send(400)}
 })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const token=randomBytes(32).toString('hex')
 gateway([{token,user:'sample',role:'resident',org:city.id}]).listen(8787,'127.0.0.1',()=>console.log('Local demo only. Temporary bearer token:',token))
}
