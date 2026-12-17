import type {Queryable} from './database';
import {actOnOrganization,digest,lockOrganization,OrganizationError,text,uuid} from './service';
import {normalizeVerifiedEmail,verifiedPrimaryEmail} from './onboarding';

export const reviewActions=['admit-member','decline-member','change-member-role','revoke-member','preapprove-email'];
type Lookup=(subject:string)=>Promise<unknown>;
const title='Workspace access review';
export async function reviewAccess(db:Queryable,actor:string,input:Record<string,any>,lookup:Lookup){
 const org=uuid(input.organizationId),action=input.action;
 if(!reviewActions.includes(action)||action==='preapprove-email')throw new OrganizationError('Use an authenticated membership request and review the applicant first.',403);
 if((await lockOrganization(db,org,actor)).role!=='admin')throw new OrganizationError('Workspace administrator required.',403);
 const target=text(input.subject,200,true);
 if(actor===target)throw new OrganizationError('You cannot review yourself.',403);
 const current=(await db.query('SELECT role, active FROM dis_organization_members WHERE organization_id=$1 AND subject_id=$2 FOR UPDATE',[org,target])).rows[0];
 if(current?.role==='admin')throw new OrganizationError('Administrator changes require independent operator review.',403);
 const pending=action==='admit-member'||action==='decline-member';
 if(pending){
  const row=(await db.query("SELECT state FROM dis_organization_requests WHERE organization_id=$1 AND subject_id=$2 AND state='pending' FOR UPDATE",[org,target])).rows[0];
  if(!row||current?.active)throw new OrganizationError('Pending request required. Refresh membership.',409);
 }else if(!current?.active)throw new OrganizationError('Active member required.',409);
 const grant=action==='admit-member'||action==='change-member-role';
 const role=grant?input.role:null;
 let method=null,reference=null;
 if(grant){
  if(!['viewer','contributor','facilitator'].includes(role))throw new OrganizationError('Choose a permitted membership role.');
  if(!pending&&current.role!==input.previousRole)throw new OrganizationError('Role changed. Refresh before reviewing.',409);
  if(!pending&&role===current.role)throw new OrganizationError('Select a different role.');
  if(input.confirmed!==true||!['directory','callback','delegation'].includes(input.method))throw new OrganizationError('Independently verify affiliation and authorized duties first.');
  method=input.method;
  reference=text(input.reference,100,true);
  if(!/^[A-Za-z0-9][A-Za-z0-9._/-]{5,99}$/.test(reference))throw new OrganizationError('Use a 6–100 character review reference without names or contact details.');
  const expected=normalizeVerifiedEmail(input.expectedEmail);
  const user=await lookup(target) as {id?:string}|null;
  if(!expected||user?.id!==target||verifiedPrimaryEmail(user)!==expected)throw new OrganizationError('The verified primary account does not match the independently confirmed address.',403);
  if(pending&&(await db.query('SELECT 1 FROM dis_organization_authority WHERE organization_id=$1 AND subject_id=$2',[org,target])).rows.length)throw new OrganizationError('Resolve existing delegations with the organization before readmission.',409);
 }
 if(action==='decline-member')await db.query("UPDATE dis_organization_requests SET state='declined' WHERE organization_id=$1 AND subject_id=$2",[org,target]);
 else if(action==='change-member-role')await db.query("UPDATE dis_organization_members SET role=$3 WHERE organization_id=$1 AND subject_id=$2 AND active AND role<>'admin'",[org,target,role]);
 else await actOnOrganization(db,actor,{action,organizationId:org,subject:target,role});
 const receipt={event:'access-review-v1',action,subject:target,previousRole:current?.active?current.role:null,role,method,reference};
 // Private, versioned receipt in the same transaction. No addresses or supporting documents.
 await db.query("INSERT INTO dis_organization_records(organization_id,owner_subject,last_editor,kind,title,body,digest,visibility) VALUES($1,$2,$2,'evidence',$3,$4::jsonb,$5,'private')",[org,actor,title,JSON.stringify(receipt),digest(receipt)]);
 return {reviewed:true,role,decisionAuthorityGranted:false};
}
