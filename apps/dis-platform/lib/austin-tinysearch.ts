import {NetworkBudget} from './ecosystem/transport';
import {AUSTIN_RESOURCE_PATHWAYS,admitAustinLeads,type AustinPriority,type AustinLead} from './austin-resource-pathways';
const origin='https://api.search.tinyfish.ai';
export type AustinSearchReceipt={state:'SOURCE_LEADS'|'NO_ADMITTED_LEADS'|'NOT_CONFIGURED'|'PROVIDER_UNAVAILABLE'|'CREDENTIAL_REJECTED'|'ALLOWANCE_UNAVAILABLE';leads:AustinLead[];retrievedAt:string|null;source:'TinySearch';limitations:string[]};
const limits=['Search leads are not independently verified services, appointments, current capacity or eligibility.','Only the selected generic Austin topic is sent; no tract, name, address, personal history or free-text question is sent.','Search retrieval time is not a provider update date.'];
function receipt(state:AustinSearchReceipt['state'],leads:AustinLead[]=[],retrievedAt:string|null=null):AustinSearchReceipt{return{state,leads,retrievedAt,source:'TinySearch',limitations:limits};}
export async function searchAustinResources(priority:AustinPriority,env:Record<string,string|undefined>=process.env,fetcher:typeof fetch=fetch):Promise<AustinSearchReceipt>{
 const key=env.TINYFISH_API_KEY;if(env.DIS_TINYSEARCH_ENABLED!=='true'||!key||key.trim()!==key||key.length>4096)return receipt('NOT_CONFIGURED');
 const topic=AUSTIN_RESOURCE_PATHWAYS[priority],url=new URL(origin);url.searchParams.set('query',topic.query);url.searchParams.set('include_domains',topic.domains.join(','));
 try{const wire=await new NetworkBudget(1,10000,262144,fetcher).request(url.href,{headers:{'X-API-Key':key,Accept:'application/json'},credentials:'omit'},origin);
  if(wire.status===401||wire.status===403)return receipt('CREDENTIAL_REJECTED');
  if(wire.status===402||wire.status===429)return receipt('ALLOWANCE_UNAVAILABLE');
  if(wire.status!==200)return receipt('PROVIDER_UNAVAILABLE');
  const leads=admitAustinLeads(wire.data,priority);return receipt(leads.length?'SOURCE_LEADS':'NO_ADMITTED_LEADS',leads,new Date().toISOString());
 }catch{return receipt('PROVIDER_UNAVAILABLE');}
}
