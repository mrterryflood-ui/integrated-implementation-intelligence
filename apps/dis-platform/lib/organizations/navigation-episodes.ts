import type {Queryable} from "./database";
import type {NavigationCommand,NavigationDashboard} from "../navigation-episodes";

export async function navigationDashboard(db:Queryable,cursor:[string,string]|null=null):Promise<NavigationDashboard>{
  return (await db.query("SELECT public.dis_navigation_dashboard($1::timestamptz,$2::uuid) AS dashboard",cursor ?? [null,null])).rows[0].dashboard;
}
export async function measurementOrganizations(db:Queryable):Promise<{id:string;name:string}[]> {
  return (await db.query("SELECT public.dis_navigation_measurement_organizations() AS organizations")).rows[0].organizations;
}
export async function recordNavigation(db:Queryable,c:NavigationCommand):Promise<{recorded:true;replayed:boolean;episodeId:string}>{
  const p=[c.episodeId,c.operationId,c.action,c.expectedVersion,c.organizationId??null,c.domain??null,
    c.domains??[],c.status??null,c.report??null,c.confirmed??false,c.safetyConfirmed??false,c.allowMeasurement??null];
  return (await db.query("SELECT public.dis_navigation_apply($1,$2,$3,$4,$5,$6,$7::text[],$8,$9,$10,$11,$12) AS receipt",p)).rows[0].receipt;
}
export async function navigationMeasures(db:Queryable,organizationId:string){
  return (await db.query("SELECT public.dis_navigation_measures($1::uuid) AS summary",[organizationId])).rows[0].summary;
}
