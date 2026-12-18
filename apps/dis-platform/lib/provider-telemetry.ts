/** One operator log line per provider attempt. Never accept questions, queries, URLs, answers, keys or
 * raw provider text: the fixed shape is the control. Search production logs for "PanoramaProvider". */
export type ProviderEvent={
 provider:'OpenRouter'|'TinySearch'|'TinyFetch';outcome:string;ms:number;
 model?:string;attempt?:number;status?:number;requested?:number;returned?:number;finish?:string;costMicroUsd?:number;reason?:string;
};
const word=(value:string)=>value.replace(/[^A-Za-z0-9_./:-]/g,'').slice(0,120);
const count=(value:number|undefined)=>value===undefined||!Number.isFinite(value)?undefined:Math.max(0,Math.round(value));
export function providerEvent(event:ProviderEvent,log:(label:string,line:string)=>void=console.info){
 try{
  log('PanoramaProvider',JSON.stringify({provider:event.provider,outcome:word(event.outcome),ms:count(event.ms),
   model:event.model===undefined?undefined:word(event.model),attempt:count(event.attempt),status:count(event.status),
   requested:count(event.requested),returned:count(event.returned),costMicroUsd:count(event.costMicroUsd),reason:event.reason===undefined?undefined:word(event.reason).slice(0,30),finish:event.finish===undefined?undefined:word(event.finish).slice(0,20)}));
 }catch{/* Logging can never fail a visitor's request. */}
}
