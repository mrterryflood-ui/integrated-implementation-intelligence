// Only an operator-supplied registry can authorize a feed. No request text leaves this process.
export async function readApproved(profile,index,{fetcher=fetch,now=Date.now}={}){
 const spec=profile.feeds?.[index]
 if(!spec)return {status:'NOT_CONFIGURED'}
 try{
  const url=new URL(spec.url)
  if(url.protocol!=='https:'||url.username||url.password||url.origin!==new URL(profile.sources[index]).origin||url.search||url.hash)throw Error()
  const r=await fetcher(url.href,{method:'GET',redirect:'error',credentials:'omit',headers:{accept:'application/json'},signal:AbortSignal.timeout(3500)})
  if(!r.ok||!r.headers.get('content-type')?.startsWith('application/json'))throw Error()
  let buf=''
  const decoder=new TextDecoder()
  for await(const bytes of r.body){
   buf+=decoder.decode(bytes,{stream:true});if(buf.length>32768)throw Error()
  }
  const data=JSON.parse(buf+decoder.decode())
  if(data.org!==profile.id||data.source!==profile.sources[index]||!Number.isSafeInteger(data.reviewed)||data.reviewed>now()||now()-data.reviewed>86400000||!Object.hasOwn(spec.approved,data.code)||typeof data.code!=='string')throw Error()
  return {status:'VERIFIED_CODE',source:data.source,reviewed:data.reviewed,guide:spec.approved[data.code]}
 }catch{return {status:'REVIEW_REQUIRED'}}
}
