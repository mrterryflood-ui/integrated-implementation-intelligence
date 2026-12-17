import type {Queryable} from "./database";
import type {NavigationCommand,NavigationDashboard} from "../navigation-episodes";

export async function navigationDashboard(db:Queryable):Promise<NavigationDashboard>{
  return (await db.query("SELECT public.dis_navigation_dashboard() AS dashboard")).rows[0].dashboard;
}
export async function recordNavigation(db:Queryable,c:NavigationCommand):Promise<{recorded:true;replayed:boolean;episodeId:string}>{
  const p=[c.episodeId,c.operationId,c.action,c.expectedVersion,c.organizationId??null,c.domain??null,
    c.domains??[],c.status??null,c.report??null,c.confirmed??false,c.safetyConfirmed??false,c.allowMeasurement??null];
  return (await db.query("SELECT public.dis_navigation_apply($1,$2,$3,$4,$5,$6,$7::text[],$8,$9,$10,$11,$12) AS receipt",p)).rows[0].receipt;
}
export async function navigationMeasures(db:Queryable,organizationId:string){
  return (await db.query("SELECT public.dis_navigation_measures($1::uuid) AS summary",[organizationId])).rows[0].summary;
}
