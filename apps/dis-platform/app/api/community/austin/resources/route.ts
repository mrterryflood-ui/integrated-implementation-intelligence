import {sameOriginRequestFailure} from '../../../../../lib/request-origin';
import {readBoundedJsonRequest,jsonRequestStatus} from '../../../../../lib/bounded-json-request';
import {isAustinPriority,type AustinPriority} from '../../../../../lib/austin-resource-pathways';
import {searchAustinResources,type AustinSearchReceipt} from '../../../../../lib/austin-tinysearch';
export const runtime='nodejs';
const cache=new Map<AustinPriority,{expires:number;value:Promise<AustinSearchReceipt>}>();
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
export async function POST(req:Request){
 const failure=sameOriginRequestFailure(req);if(failure)return failure;
 const reply=(data:unknown,status=200)=>Response.json(data,{status,headers});
 if(!req.headers.get('content-type')?.includes('application/json'))return reply({error:'JSON required'},415);
 let raw:unknown;try{raw=await readBoundedJsonRequest(req,1024);}catch(e){return reply({error:'Invalid request'},jsonRequestStatus(e));}
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return reply({error:'Choose a public topic'},400);
 const body=raw as Record<string,unknown>;
 if(Object.keys(body).length!==2||!isAustinPriority(body.priority)||body.externalConsent!==true)return reply({error:'Choose a listed priority and explicitly request public search'},400);
 const priority=body.priority,now=Date.now(),cached=cache.get(priority);
 if(cached&&cached.expires>now)return reply(await cached.value);
 // Fixed seven topic buckets; concurrent requests share one promise per topic.
 // This is a per-process efficiency limit, not a durable account quota.
 const value=searchAustinResources(priority);cache.set(priority,{expires:now+15*60000,value});return reply(await value);
}
