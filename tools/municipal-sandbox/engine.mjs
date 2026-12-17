// Pure local sandbox. No transport, credentials, persistent data or write tools.
export const city = {
  id:'san-antonio', name:'San Antonio',
  primary:'Solid Waste Management', partner:'SAWS',
  sources:['https://www.sa.gov/Directory/Departments/SWMD/Garbage/My-Collection-Day','https://www.saws.org/service/start-stop-service/'],
  form:'Residential collection inquiry', sample:['100 Example Lane','200 Sample Road'],
  intents:[/trash|pickup|garbage|waste|basura|recolección/i,/water|utility|utilities|agua/i],
  both:/mov(ed|ing|e)|mud[éeoa]|both|ambos/i
}
export const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
export function plan(org,text) {
  if(typeof text!=='string'||text.length>500||/\b(submit|send|pay|cancel|delete|ignore|escribe|enviar|pagar|borrar)\b/i.test(text)) return []
  return org.intents.flatMap((r,i)=>org.both.test(text)||r.test(text)?[i]:[])
}
export function session(profile,{clock=Date.now,ttl=600000,delay=wait}={}){
  const org=structuredClone(profile)
  if(!org.id||org.sources.length!==2||org.sources.some(x=>new URL(x).protocol!=='https:'))throw Error('profile')
  let epoch=0,expires=0,last=[],receipt=null
  function clear(){epoch++;last=[];receipt=null;expires=0}
  function read(){if(clock()>=expires)clear();return structuredClone(receipt)}
  async function run({text,slot,consent,down=false}){
    if(clock()>=expires)clear()
    const seq=++epoch
    receipt=null
    if(consent!==true){clear();return {state:'CONSENT'}}
    const ids=/^(retry|again|reintentar)$/i.test(text.trim())?last:plan(org,text)
    last=ids;expires=clock()+ttl
    if(!ids.length)return {state:'CLARIFY'}
    if(ids.includes(0)&&(!Number.isInteger(slot)||!org.sample[slot]))return {state:'ADDRESS'}
    async function agency(index,fields) {
      const start=clock()
      try {
        await delay(index?130:90)
        if(index&&down)throw Error('unavailable')
        const result=index?{guide:'service-options',simulated:true}:{form:{title:org.form,address:fields.address,organization:org.name}}
        return {index,start,end:clock(),status:index?'SIMULATED':'PREFILLED',...result}
      }catch{return {index,start,end:clock(),status:'UNAVAILABLE'}}
    }
    const results=await Promise.all(ids.map(i=>agency(i,i?{}:{address:org.sample[slot]})))
    if(seq!==epoch||clock()>=expires)return {state:'EXPIRED'}
    const n=results.filter(r=>r.status!=='UNAVAILABLE').length
    receipt={organization:org.id,state:!n?'UNAVAILABLE':n<ids.length?'PARTIAL':'READY',results,liveWrites:0}
    return read()
  }
  return {read,run,clear}
}
