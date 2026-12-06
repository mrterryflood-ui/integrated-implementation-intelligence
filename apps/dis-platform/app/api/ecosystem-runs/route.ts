import {auth} from '@clerk/nextjs/server';
import {productionIdentityBlocked} from '../../../lib/release-gates';
import {sameOriginRequestFailure} from '../../../lib/request-origin';
import {readBoundedJsonRequest,jsonRequestStatus} from '../../../lib/bounded-json-request';
import {inOrganizationTransaction,type Queryable} from '../../../lib/organizations/database';
import {ContractError} from '../../../lib/ecosystem/contracts';
import {advanceContinuation,continuationResult} from '../../../lib/ecosystem/continuation';
import {startRun,getRun,listRuns,claimRun,finishRun,recoverRun,type SavedContinuation} from '../../../lib/ecosystem/continuation-store';
import {buildEngagementPackage,evidenceBundle} from '../../../lib/ecosystem/deliverables';
export const runtime='nodejs';
export const maxDuration=35;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
async function identity(){
 if(productionIdentityBlocked(process.env))throw new ContractError('IDENTITY_UNAVAILABLE','Private identity is unavailable.');
 const {userId}=await auth();
 if(!userId)throw new ContractError('AUTHENTICATION_REQUIRED','Sign in to save and continue an engagement.');
 return userId;
}
function failure(error:unknown){
 const code=error instanceof ContractError?error.code:'STORAGE_UNAVAILABLE';
 const status=code==='AUTHENTICATION_REQUIRED'?401:code==='RUN_NOT_FOUND'?404:code==='QUOTA_EXHAUSTED'?429:/CONFLICT|BUSY|INTERRUPTED/.test(code)?409:/INVALID|CONSENT|NO_RETRY|PENDING|REMOVED|TOO_LARGE/.test(code)?400:503;
 return Response.json({error:error instanceof ContractError?error.message:'Saved engagement storage is unavailable. No progress was claimed.',code},{status,headers});
}
function payload(saved:SavedContinuation){
 const result=continuationResult(saved.body);
 return {run:{id:saved.id,version:saved.version,status:saved.body.status,pending:saved.body.pending.length,completed:saved.body.order.length-saved.body.pending.length,total:saved.body.order.length,batches:saved.body.batches.length,leaseUntil:saved.lease_until,interruptedBatches:saved.body.batches.filter(b=>b.receipts.some(r=>r.reason.startsWith('The worker stopped'))).length},result,package:buildEngagementPackage(result),intelligence:evidenceBundle(result)};
}
async function quota(db:Queryable,actor:string){
 const rows=await db.query(`INSERT INTO dis_consult_usage(subject_id,calls) VALUES($1,1)
 ON CONFLICT(subject_id,usage_day) DO UPDATE SET calls=dis_consult_usage.calls+1
 WHERE dis_consult_usage.calls<20 RETURNING calls`,[actor]);
 if(!rows.rows.length)throw new ContractError('QUOTA_EXHAUSTED','Today’s protected-intelligence request allowance is used. Your saved progress is retained.');
}
export async function GET(request:Request){try{
 const actor=await identity(),url=new URL(request.url),id=url.searchParams.get('id');
 if(!id)return Response.json({runs:await inOrganizationTransaction(actor,db=>listRuns(db,actor))},{headers});
 const saved=await inOrganizationTransaction(actor,db=>getRun(db,actor,id));
 if(url.searchParams.get('download')==='1')return Response.json({schemaVersion:'dis-ecosystem-original-v1',version:saved.version,engagement:saved.body,notice:'Saved source-reported evidence and every retained attempt. No independent claim verification, approval, referral or outcome is implied.'},{headers:{...headers,'Content-Disposition':`attachment; filename="engagement-${saved.id}.json"`}});
 return Response.json(payload(saved),{headers});
 }catch(error){return failure(error)}}
export async function POST(request:Request){try{
 const actor=await identity();
 const originError=sameOriginRequestFailure(request,{allowMissingOrigin:false});if(originError)return originError;
 let value:unknown;try{value=await readBoundedJsonRequest(request,4000)}catch(e){return Response.json({error:'Invalid or oversized request JSON'},{status:jsonRequestStatus(e),headers})}
 if(!value||typeof value!=='object'||Array.isArray(value))throw new ContractError('INVALID_INPUT','An engagement action is required.');
 const b=value as Record<string,unknown>;
 if(Object.keys(b).some(k=>!['action','requestId','engagement','id','version','externalConsent'].includes(k)))throw new ContractError('INVALID_INPUT','Unsupported engagement field.');
 if(b.externalConsent!==true)throw new ContractError('CONSENT_REQUIRED','Confirm public/aggregate source reads for this engagement.');
 if(b.action==='start'){
  if(typeof b.requestId!=='string'||b.id!==undefined||b.version!==undefined)throw new ContractError('INVALID_INPUT','A new request identifier and engagement are required.');
  const saved=await inOrganizationTransaction(actor,async db=>{
   const created=await startRun(db,actor,b.requestId as string,b.engagement);
   if(created.created)await quota(db,actor);
   return created;
  });
  return Response.json(payload(saved),{status:201,headers});
 }
 if(!['advance','retry','recover'].includes(String(b.action))||typeof b.id!=='string'||typeof b.version!=='number'||b.engagement!==undefined||b.requestId!==undefined)throw new ContractError('INVALID_INPUT','Choose a valid saved engagement action and version.');
 if(b.action==='recover')return Response.json(payload(await inOrganizationTransaction(actor,db=>recoverRun(db,actor,b.id as string,b.version as number))),{headers});
 const claim=await inOrganizationTransaction(actor,async db=>{
  const claimed=await claimRun(db,actor,b.id as string,b.version as number,b.action==='retry');
  if(claimed.lease_token)await quota(db,actor);
  return claimed;
 });
 if(!claim.lease_token)return Response.json(payload(claim),{headers});
 const completed=await advanceContinuation(claim.body,{kind:'AUTHENTICATED_AGGREGATE',subjectId:actor});
 const saved=await inOrganizationTransaction(actor,db=>finishRun(db,actor,claim,completed));
 return Response.json(payload(saved),{headers});
 }catch(error){return failure(error)}}
