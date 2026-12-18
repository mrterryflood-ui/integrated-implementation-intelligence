import {readBoundedJsonRequest,jsonRequestStatus} from '../../../lib/bounded-json-request';
import {sameOriginRequestFailure} from '../../../lib/request-origin';
import {inPublicQuotaTransaction} from '../../../lib/public-inquiry-quota';
import {addToTotals,readSubmission,readTotals} from '../../../lib/progress-totals';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// One shared limit. Limiting by visitor would mean identifying visitors.
let minute=0,sent=0;
export async function POST(request:Request){
 const origin=sameOriginRequestFailure(request);if(origin)return origin;
 if(!request.headers.get('content-type')?.includes('application/json'))return Response.json({error:'JSON input required'},{status:415,headers});
 let data:unknown;
 try{data=await readBoundedJsonRequest(request,4096);}catch(error){return Response.json({error:'Malformed request'},{status:jsonRequestStatus(error),headers});}
 const submission=readSubmission(data);
 if(!submission)return Response.json({error:'Choose from the listed options.'},{status:400,headers});
 const now=Math.floor(Date.now()/60000);
 if(now!==minute){minute=now;sent=0;}
 if(++sent>60)return Response.json({error:'Busy. Please try again in a minute.'},{status:429,headers});
 try{await inPublicQuotaTransaction(db=>addToTotals(db,submission.place,submission.items));return Response.json({added:true},{headers});}
 catch{return Response.json({error:'Nothing was added.'},{status:503,headers});}
}
export async function GET(){
 try{return Response.json(await inPublicQuotaTransaction(db=>readTotals(db,'Austin')),{headers:{...headers,'Cache-Control':'public, max-age=3600'}});}
 catch{return Response.json({error:'Totals could not be read.'},{status:503,headers});}
}
