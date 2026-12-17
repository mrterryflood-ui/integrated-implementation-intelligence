import {reviewAccess,reviewActions} from '../../../../lib/organizations/access-review';
import {currentUser} from '@clerk/nextjs/server';
import {verifiedPrimaryEmail} from '../../../../lib/organizations/onboarding';
import {inOrganizationTransaction} from '../../../../lib/organizations/database';
import {actOnOrganization,uuid,OrganizationError,taskEvidenceStatus} from '../../../../lib/organizations/service';
import {organizationActor,readOrganizationAction,organizationFailure,organizationResponse} from '../../../../lib/organizations/http';
export const runtime='nodejs';export const maxDuration=30;
// Keep the independently reviewed GET and its identity and RLS checks intact.
export {GET} from '../route';
export async function POST(req:Request){try{const actor=await organizationActor(),input=await readOrganizationAction(req);return organizationResponse({result:await inOrganizationTransaction(actor,async db=>{
 if(reviewActions.includes(input.action)){
  return reviewAccess(db,actor,input,async subject=>{
   const {clerkClient}=await import('@clerk/nextjs/server');
   return (await clerkClient()).users.getUser(subject);
  });
 }
 if(input.action==='request-membership'){
  const user=await currentUser();
  if(user?.id!==actor||!verifiedPrimaryEmail(user))throw new OrganizationError('Verify your primary email before requesting membership.',403);
  const org=uuid(input.organizationId);
  const prior=(await db.query('SELECT state FROM dis_organization_requests WHERE organization_id=$1 AND subject_id=$2',[org,actor])).rows[0];
  if(prior)throw new OrganizationError(prior.state==='pending'?'Your request is already pending.':'A prior request exists. Contact your administrator for review.',409);
 }
 const record=await actOnOrganization(db,actor,input);return record?.kind==='task'?{...record,taskEvidenceStatus:await taskEvidenceStatus(db,uuid(input.organizationId),record)}:record;
 })});}catch(e){return organizationFailure(e)}}
