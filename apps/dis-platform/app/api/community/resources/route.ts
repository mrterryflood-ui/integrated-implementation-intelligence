import {readBoundedJsonRequest,jsonRequestStatus} from '../../../../lib/bounded-json-request';
import {sameOriginRequestFailure} from '../../../../lib/request-origin';
import {scopeFor,serviceLookup} from '../../../../lib/tinyfish-public';
import {topics} from '../../../../lib/resource-topics';
export const runtime='nodejs';
export async function POST(req:Request){
 const failure=sameOriginRequestFailure(req);if(failure)return failure;
 const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 if(!req.headers.get('content-type')?.includes('application/json'))return reply({},415);
 let raw:unknown;
 try{raw=await readBoundedJsonRequest(req,1024)}catch(e){return reply({},jsonRequestStatus(e))}
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==4)return reply({},400);
 const {topic,region,city,externalConsent}=raw as Record<string,unknown>;
 if(externalConsent!==true||typeof topic!=='string'||!Object.hasOwn(topics,topic)||
  typeof region!=='string'||typeof city!=='string'||!scopeFor(region,city))return reply({},400);
 const result=await serviceLookup(topic,region,city);
 return reply({...result,topic,region,city,directory:topics[topic].url});
}
