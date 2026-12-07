import {readBoundedOfficeRequest} from '../consultation-export-artifacts';
import {inOrganizationTransaction,type Queryable} from './database';
import {organizationResponse} from './http';
import {OrganizationError} from './service';
import {federationRuntime,receiveFederationTransfer,receiveFederationReceipt,introspectFederationConsent,type FederationRuntime} from './federation';
import {verifyFederationSignature} from '../iss-federation-wire';
import {validateTransferEnvelope,validateTransferReceipt,validateConsentCheckRequest} from '../iss-federation-contract';
type Boundary='transfer'|'receipt'|'consent-check';
type Dependencies={runtime:()=>FederationRuntime;transaction:<T>(actor:string,work:(db:Queryable)=>Promise<T>)=>Promise<T>};
export function createFederationPeerHandler(kind:Boundary,deps:Dependencies={runtime:federationRuntime,transaction:inOrganizationTransaction}){
 return async(request:Request)=>{
  try{
   if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))throw new OrganizationError('JSON required',415);
   const input:any=await readBoundedOfficeRequest(request,288*1024),runtime=deps.runtime(),nowMs=runtime.now();
   const value=kind==='transfer'?input?.envelope:kind==='receipt'?input?.receipt:input?.request;
   const valid=kind==='transfer'?validateTransferEnvelope(value,{nowMs}):kind==='receipt'?validateTransferReceipt(value,{nowMs}):validateConsentCheckRequest(value,{nowMs});
   if(!valid.ok)throw new OrganizationError('Invalid federation message',400);
   // Reject unauthenticated traffic before opening a database connection.
   verifyFederationSignature(kind,value,input.signature,runtime.peers,{expectedAppId:kind==='transfer'?value.senderAppId:kind==='receipt'?value.issuerAppId:value.recipientAppId,expectedTenantId:kind==='transfer'?value.senderTenantId:kind==='receipt'?value.issuerTenantId:value.recipientTenantId,nowMs});
   const work=kind==='transfer'?receiveFederationTransfer:kind==='receipt'?receiveFederationReceipt:introspectFederationConsent;
   return organizationResponse(await deps.transaction<unknown>('dis:federation',db=>work(db,input,runtime)));
  }catch(error){
   // No patient, account, grant, signature, endpoint or database error details
   // are disclosed to a peer whose authority may not have been established.
   return organizationResponse({error:'Federation request was not accepted'},error instanceof OrganizationError?error.status:403);
  }
 };
}
