/** Read one OpenAI-compatible completion, streamed or plain JSON, under progress deadlines.
 * A slow provider that keeps HTTP 200 open is a failure mode of its own: total time alone
 * cannot separate "still writing" from "never going to answer". No retry happens here. */
export type CompletionTiming={firstMs:number;contentMs:number;idleMs:number;totalMs:number};
export class CompletionStreamError extends Error{
 constructor(readonly reason:'STALLED'|'PROVIDER_ERROR'|'INVALID'|'TOO_LARGE'){super(reason);this.name='CompletionStreamError';}
}
type Part={id?:unknown;model?:unknown;usage?:unknown;error?:unknown;choices?:unknown};
const object=(value:unknown):value is Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value);

export async function readCompletion(response:Response,timing:CompletionTiming,startedAt:number,maxBytes=2097152,now:()=>number=Date.now):Promise<unknown>{
 const streamed=(response.headers.get('content-type')||'').includes('text/event-stream');
 if(!response.body)throw new CompletionStreamError('INVALID');
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,buffer='',progress=0,wrote=false,done=false;
 let id:unknown,model:unknown,usage:unknown,finish:unknown=null,content='';
 const deadline=()=>Math.min(startedAt+timing.totalMs,
  progress?progress+timing.idleMs:startedAt+timing.firstMs,
  wrote?Infinity:startedAt+timing.contentMs);
 const read=async()=>{
  const left=deadline()-now();
  if(left<=0)throw new CompletionStreamError('STALLED');
  let timer:ReturnType<typeof setTimeout>|undefined;
  const pending=reader.read();
  try{
   return await Promise.race([pending,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new CompletionStreamError('STALLED')),left);})]);
  }catch(error){pending.catch(()=>{});throw error;}
  finally{clearTimeout(timer);}
 };
 const accept=(raw:string)=>{
  if(raw==='[DONE]'){done=true;return;}
  let part:Part;
  try{const parsed:unknown=JSON.parse(raw);if(!object(parsed))throw Error();part=parsed;}catch{throw new CompletionStreamError('INVALID');}
  if(part.error)throw new CompletionStreamError('PROVIDER_ERROR');
  if(part.id!==undefined)id??=part.id;
  if(part.model!==undefined){if(model!==undefined&&model!==part.model)throw new CompletionStreamError('INVALID');model=part.model;}
  if(part.usage)usage=part.usage;
  const choice=Array.isArray(part.choices)?part.choices[0]:undefined;
  if(!object(choice))return;
  if(choice.finish_reason==='error')throw new CompletionStreamError('PROVIDER_ERROR');
  if(choice.finish_reason)finish=choice.finish_reason;
  const delta=object(choice.delta)?choice.delta:{};
  if(typeof delta.content==='string'&&delta.content){content+=delta.content;wrote=true;progress=now();}
  // Reasoning shows that the model is working. It is never kept, returned or shown as an answer.
  else if((typeof delta.reasoning==='string'&&delta.reasoning)||(Array.isArray(delta.reasoning_details)&&delta.reasoning_details.length))progress=now();
 };
 try{
  while(!done){
   const item=await read();
   if(item.done)break;
   size+=item.value.byteLength;
   if(size>maxBytes)throw new CompletionStreamError('TOO_LARGE');
   try{buffer+=decoder.decode(item.value,{stream:true});}catch{throw new CompletionStreamError('INVALID');}
   if(!streamed){if(buffer.trim()){wrote=true;progress=now();}continue;}
   // Keepalive comments begin with ":" and never count as progress.
   const lines=buffer.split(/\r?\n/);buffer=lines.pop()!;
   for(const line of lines)if(line.startsWith('data:')){accept(line.slice(5).trim());if(done)break;}
  }
  if(!streamed){try{return JSON.parse(buffer+decoder.decode());}catch{throw new CompletionStreamError('INVALID');}}
  if(!done&&buffer.startsWith('data:'))accept(buffer.slice(5).trim());
  return {id,model,usage,choices:[{finish_reason:finish,message:{content}}]};
 }catch(error){
  if(error instanceof CompletionStreamError)throw error;
  throw new CompletionStreamError('INVALID');
 }finally{void reader.cancel().catch(()=>{});}
}
