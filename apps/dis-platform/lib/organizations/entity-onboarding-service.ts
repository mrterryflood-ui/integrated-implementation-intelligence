import type {Queryable} from './database';
import {actOnOrganization,membership,OrganizationError} from './service';
import {entityOnboarding} from './entity-onboarding';
const PROFILE_TITLE='Organization onboarding profile';
/** Runs within the existing identity-bound RLS transaction. The existing
 * organization service performs both writes; any failure rolls back both. */
export async function createEntityWorkspace(db:Queryable,actor:string,input:Record<string,unknown>){
 const profile=entityOnboarding(input.onboarding);
 if(!profile)throw new OrganizationError('Choose an entity type and echelon, and describe its jurisdiction and purpose.');
 const org=await actOnOrganization(db,actor,{action:'create',name:input.name,displayName:input.displayName});
 await actOnOrganization(db,actor,{action:'save-capability',organizationId:org.id,title:PROFILE_TITLE,description:profile.purpose,expertise:['type:'+profile.type,'echelon:'+profile.echelon,'jurisdiction:'+profile.jurisdiction],availability:'Self-declared; verification pending',share:true,externalShareAllowed:false});
 return {...org,onboarding:profile};
}
/** Only the workspace creator's shared profile qualifies; active membership
 * and the existing record RLS must both permit this read. */
export async function entityWorkspaceProfile(db:Queryable,actor:string,orgId:string){
 await membership(db,orgId,actor);
 const row=(await db.query("SELECT r.body FROM dis_organization_records r JOIN dis_organizations o ON o.id=r.organization_id AND o.created_by=r.owner_subject WHERE r.organization_id=$1 AND r.kind='capability' AND r.title=$2 AND r.visibility='organization' ORDER BY r.created_at,r.id LIMIT 1",[orgId,PROFILE_TITLE])).rows[0];
 const expertise=row?.body?.expertise;if(!Array.isArray(expertise)||expertise.length!==3||!expertise.every(x=>typeof x==='string'))return null;
 const [type,echelon,jurisdiction]=expertise;
 if(!type.startsWith('type:')||!echelon.startsWith('echelon:')||!jurisdiction.startsWith('jurisdiction:'))return null;
 return entityOnboarding({type:type.slice(5),echelon:echelon.slice(8),jurisdiction:jurisdiction.slice(13),purpose:row.body.description});
}
