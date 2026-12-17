import {inOrganizationTransaction} from '../../../../lib/organizations/database';
import {organizationActor,readOrganizationAction,organizationFailure,organizationResponse} from '../../../../lib/organizations/http';
import {uuid} from '../../../../lib/organizations/service';
import {createEntityWorkspace,entityWorkspaceProfile} from '../../../../lib/organizations/entity-onboarding-service';
export const runtime='nodejs';
export async function POST(req:Request){try{
 const actor=await organizationActor(),input=await readOrganizationAction(req);
 const result=await inOrganizationTransaction(actor,db=>createEntityWorkspace(db,actor,input));
 return organizationResponse({result});
}catch(error){return organizationFailure(error);}}
export async function GET(req:Request){try{
 const actor=await organizationActor(),organizationId=uuid(new URL(req.url).searchParams.get('organizationId'));
 const profile=await inOrganizationTransaction(actor,db=>entityWorkspaceProfile(db,actor,organizationId));
 return organizationResponse({profile});
}catch(error){return organizationFailure(error);}}
