import {inOrganizationTransaction} from '../../../../lib/organizations/database';
import {membership,uuid} from '../../../../lib/organizations/service';
import {organizationActor,organizationFailure,organizationResponse} from '../../../../lib/organizations/http';
import {pendingFollowUps} from '../../../../lib/organizations/follow-ups';

export async function GET(req:Request){
 try{
  const actor=await organizationActor();
  const org=uuid(new URL(req.url).searchParams.get('organizationId'));
  return organizationResponse(await inOrganizationTransaction(actor,async db=>{
   await membership(db,org,actor);
   return {followUps:await pendingFollowUps(db,org)};
  }));
 }catch(error){return organizationFailure(error);}
}
