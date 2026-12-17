import {inOrganizationTransaction} from '../../../../lib/organizations/database';
import {organizationActor,readOrganizationAction,organizationFailure,organizationResponse} from '../../../../lib/organizations/http';
import {OrganizationError,uuid} from '../../../../lib/organizations/service';
import {saveReferralCheckIn,federationRuntime,federationSnapshot,purgeFederationPayloads,prepareCareReferral,claimTransferDispatch,dispatchTransfer,finishTransferDispatch,applyReferralReport,previewReferralReport,revokeFederationGrant,recoverDispatchLease,claimReceiptDeliveries,deliverReceipt,finishReceiptDelivery,receiptDeliverySummary} from '../../../../lib/organizations/federation';
export const runtime='nodejs';export const maxDuration=60;
export async function GET(request:Request){try{
 const actor=await organizationActor(),org=uuid(new URL(request.url).searchParams.get('organizationId'));
 let configured=true;try{federationRuntime();}catch{configured=false;}
 return organizationResponse({...await inOrganizationTransaction(actor,db=>federationSnapshot(db,org,actor)),configured});
}catch(error){return organizationFailure(error);}}
export async function POST(request:Request){try{
 const actor=await organizationActor(),input=await readOrganizationAction(request),org=uuid(input.organizationId);
 if(input.action==='check-in')return organizationResponse(await inOrganizationTransaction(actor,db=>saveReferralCheckIn(db,org,actor,input.checkIn)));
 const config=federationRuntime();
 await inOrganizationTransaction(actor,db=>purgeFederationPayloads(db,org,actor));
 if(input.action==='prepare')return organizationResponse(await inOrganizationTransaction(actor,db=>prepareCareReferral(db,org,actor,input.disclosure,config)));
 if(input.action==='dispatch'){
  const row=await inOrganizationTransaction(actor,db=>claimTransferDispatch(db,org,actor,input.id,input.version,config));
  let result;try{result=await dispatchTransfer(row,config);}catch{result=null;}
  return organizationResponse(await inOrganizationTransaction(actor,db=>finishTransferDispatch(db,org,actor,row.id,result,config,row.dispatch_lease_id)));
 }
 if(input.action==='preview-report')return organizationResponse(await inOrganizationTransaction(actor,db=>previewReferralReport(db,org,actor,input.id,input.version,config)));
 if(input.action==='accept-report')return organizationResponse(await inOrganizationTransaction(actor,db=>applyReferralReport(db,org,actor,input.id,input.version,config,input.reviewedPayloadSha256)));
 if(input.action==='recover-dispatch')return organizationResponse(await inOrganizationTransaction(actor,db=>recoverDispatchLease(db,org,actor,input.id,input.version,config)));
 if(input.action==='revoke')return organizationResponse(await inOrganizationTransaction(actor,db=>revokeFederationGrant(db,org,actor,input.id,input.version,config)));
 if(input.action==='sync-receipts'){
  const results=[];
  while(results.length<5){
   const pending=await inOrganizationTransaction(actor,db=>claimReceiptDeliveries(db,org,actor,config,5-results.length));if(!pending.length)break;
   for(const row of pending){let delivered=false;try{await deliverReceipt(row,config);delivered=true;}catch{}
    results.push(await inOrganizationTransaction(actor,db=>finishReceiptDelivery(db,org,actor,row,delivered)));
   }
  }
  return organizationResponse({results,receiptDelivery:await inOrganizationTransaction(actor,db=>receiptDeliverySummary(db,org,actor))});
 }
 throw new OrganizationError('Unsupported federation action');
}catch(error){return organizationFailure(error);}}
