import {readBoundedJsonRequest,jsonRequestStatus} from "../../../../lib/bounded-json-request";
import {organizationActor,organizationResponse,organizationFailure,sameOrigin} from "../../../../lib/organizations/http";
import {inOrganizationTransaction} from "../../../../lib/organizations/database";
import {navigationDashboard,recordNavigation,navigationMeasures,measurementOrganizations} from "../../../../lib/organizations/navigation-episodes";
import {parseNavigationCommand,parseNavigationCursor} from "../../../../lib/navigation-episodes";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
function reply(data:unknown,status=200,actor?:string):Response{
  const response=organizationResponse(data,status);
  response.headers.set("Cache-Control","private, no-store, max-age=0");
  response.headers.set("Referrer-Policy","no-referrer");
  response.headers.set("X-Content-Type-Options","nosniff");
  if(actor)response.headers.set("X-Panorama-Viewer",actor);
  return response;
}
function failure(error:unknown):Response{
  const code=error&&typeof error==="object"&&"code" in error?String(error.code):"";
  if(code==="42501")return reply({error:"This episode or responsibility is unavailable to this account."},403);
  if(code==="40001")return reply({error:"The request changed. Refresh before trying again."},409);
  if(code==="22023")return reply({error:"The selected action or consent is unavailable."},400);
  const result=organizationFailure(error);
  result.headers.set("Cache-Control","private, no-store, max-age=0");
  return result;
}
export async function GET(request:Request){
  try{
    const actor=await organizationActor(), search=new URL(request.url).searchParams;
    const expected=request.headers.get("X-Panorama-Viewer");
    if(expected && expected!==actor)return reply({error:"The current account changed."},403);
    if(search.get("view")==="measurement-organizations")return reply({organizations:await inOrganizationTransaction(actor,measurementOrganizations)},200,actor);
    if(search.get("view")==="measures"){
      const id=search.get("organizationId");
      if(!id||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))return reply({error:"Choose a participating organization."},400);
      return reply(await inOrganizationTransaction(actor,db=>navigationMeasures(db,id)),200,actor);
    }
    let cursor;
    try { cursor=parseNavigationCursor(search.get("cursor")); }
    catch { return reply({error:"Invalid page cursor."},400); }
    return reply(await inOrganizationTransaction(actor,db=>navigationDashboard(db,cursor)),200,actor);
  }
  catch(error){return failure(error);}
}
export async function POST(request:Request){
  try{
    const actor=await organizationActor();sameOrigin(request);
    const expected=request.headers.get("X-Panorama-Viewer");
    if(expected && expected!==actor)return reply({error:"The current account changed."},403);
    let raw:unknown;try{raw=await readBoundedJsonRequest(request,4096);}catch(error){return reply({error:"Invalid or oversized navigation request."},jsonRequestStatus(error));}
    let command;try{command=parseNavigationCommand(raw);}catch(error){return reply({error:error instanceof Error?error.message:"Invalid selection."},400);}
    return reply(await inOrganizationTransaction(actor,db=>recordNavigation(db,command)),200,actor);
  }catch(error){return failure(error);}
}
