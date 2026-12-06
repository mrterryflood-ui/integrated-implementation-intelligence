import {auth} from '@clerk/nextjs/server';
import {productionIdentityBlocked} from '../../../lib/release-gates';
import {sameOriginRequestFailure} from '../../../lib/request-origin';
import {readBoundedJsonRequest,jsonRequestStatus} from '../../../lib/bounded-json-request';
import {inOrganizationTransaction} from '../../../lib/organizations/database';
import {ContractError} from '../../../lib/ecosystem/contracts';
import {assessmentKeyConfigured,parseImplementationAssessment,assessImplementation} from '../../../lib/rplice-implementation-assessment';
export const runtime='nodejs';export const maxDuration=25;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export async function POST(request:Request){
 try{
  if(productionIdentityBlocked(process.env))return Response.json({error:'Private identity unavailable'},{status:503,headers});
  const {userId}=await auth();if(!userId)return Response.json({error:'Sign in required'},{status:401,headers});
  const origin=sameOriginRequestFailure(request,{allowMissingOrigin:false});if(origin)return origin;
  let raw:unknown;try{raw=await readBoundedJsonRequest(request,50000)}catch(e){return Response.json({error:'Invalid or oversized assessment'},{status:jsonRequestStatus(e),headers})}
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new ContractError('INVALID_INPUT','An assessment is required.');
  const body=raw as Record<string,unknown>;
  if(Object.keys(body).some(k=>!['assessment','externalConsent'].includes(k)))throw new ContractError('INVALID_INPUT','Unknown assessment field.');
  if(body.externalConsent!==true)return Response.json({error:'Confirm transfer of the generic checklist and review signals to RPLICE.'},{status:403,headers});
  const assessment=parseImplementationAssessment(body.assessment);
  if(!assessmentKeyConfigured(process.env))return Response.json({error:'The dedicated RPLICE methodology connection is not configured.'},{status:503,headers});
  await inOrganizationTransaction(userId,async db=>{const usage=await db.query(`INSERT INTO dis_consult_usage(subject_id,calls) VALUES($1,1) ON CONFLICT(subject_id,usage_day) DO UPDATE SET calls=dis_consult_usage.calls+1 WHERE dis_consult_usage.calls<20 RETURNING calls`,[userId]);if(!usage.rows.length)throw new ContractError('QUOTA_EXHAUSTED','Today’s protected-intelligence allowance is used.');});
  return Response.json(await assessImplementation(assessment),{headers});
 }catch(e){return Response.json({error:e instanceof ContractError?e.message:'The assessment is unavailable; no result or approval was inferred.'},{status:e instanceof ContractError?e.code==='INVALID_INPUT'?400:e.code==='QUOTA_EXHAUSTED'?429:e.code==='SCOPE_DENIED'?403:e.code==='AUTHENTICATION_REQUIRED'?502:503:503,headers});}
}
