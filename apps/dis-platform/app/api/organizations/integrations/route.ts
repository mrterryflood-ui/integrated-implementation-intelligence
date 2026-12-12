import {inOrganizationTransaction} from '../../../../lib/organizations/database';
import {organizationActor,organizationFailure,organizationResponse,sameOrigin} from '../../../../lib/organizations/http';
import {OrganizationError} from '../../../../lib/organizations/service';
import {readBoundedJsonRequest,BoundedJsonRequestError} from '../../../../lib/bounded-json-request';
import {actOnIntegrationAcceptance,integrationAcceptanceWorkspace} from '../../../../lib/integrations/acceptance';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
function failure(error:unknown){return organizationFailure(error instanceof BoundedJsonRequestError?new OrganizationError(error.message,error.status):error);}
export async function GET(req:Request){try{const actor=await organizationActor(),org=new URL(req.url).searchParams.get('organizationId');return organizationResponse({result:await inOrganizationTransaction(actor,db=>integrationAcceptanceWorkspace(db,actor,org))});}catch(error){return failure(error);}}
export async function POST(req:Request){try{sameOrigin(req);if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))throw new OrganizationError('Send a structured JSON action.');const actor=await organizationActor(),input=await readBoundedJsonRequest(req,16384);return organizationResponse({result:await inOrganizationTransaction(actor,db=>actOnIntegrationAcceptance(db,actor,input))});}catch(error){return failure(error);}}
