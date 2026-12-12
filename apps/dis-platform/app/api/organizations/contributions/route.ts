import {inOrganizationTransaction} from '../../../../lib/organizations/database';
import {organizationActor,organizationFailure,organizationResponse,readOrganizationAction} from '../../../../lib/organizations/http';
import {OrganizationError,uuid} from '../../../../lib/organizations/service';
import {actOnContribution,contributionWorkspace,getContribution} from '../../../../lib/organizations/contributions';
import {DriveIntakeError} from '../../../../lib/integrations/google-drive';
import {BoundedJsonRequestError} from '../../../../lib/bounded-json-request';
import {captureContributionDrive} from '../../../../lib/organizations/contribution-drive-intake';
import {ObjectStoreError} from '../../../../lib/organizations/object-store';

export const runtime='nodejs';
export const maxDuration=180;
function failure(error:unknown){
 if(error instanceof BoundedJsonRequestError)return organizationFailure(new OrganizationError(error.message,error.status));
 if(error instanceof DriveIntakeError)return organizationFailure(new OrganizationError(error.message,error.code==='NOT_CONFIGURED'?503:422));
 if(error instanceof ObjectStoreError)return organizationFailure(new OrganizationError(error.message,error.status));
 if(!(error instanceof OrganizationError))console.error('Governed contribution request failed; transaction was not accepted.',{code:typeof(error as any)?.code==='string'?(error as any).code:'UNAVAILABLE'});
 return organizationFailure(error);
}
export async function GET(req:Request){
 try{const actor=await organizationActor(),url=new URL(req.url),org=uuid(url.searchParams.get('organizationId'));
  const result=await inOrganizationTransaction(actor,db=>url.searchParams.has('id')?getContribution(db,actor,org,uuid(url.searchParams.get('id')),url.searchParams.get('kind')==='draft'?'draft':'snapshot'):contributionWorkspace(db,actor,org));
  return organizationResponse({result});
 }catch(error){return failure(error);}
}
export async function POST(req:Request){
 try{const actor=await organizationActor(),input=await readOrganizationAction(req);
  const result=input?.action==='import-drive'?await captureContributionDrive(actor,input):await inOrganizationTransaction(actor,db=>actOnContribution(db,actor,input));return organizationResponse({result});
 }catch(error){return failure(error);}
}
