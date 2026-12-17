import {auth,currentUser} from '@clerk/nextjs/server';
import {redirect} from 'next/navigation';
import {productionIdentityBlocked} from '../../../lib/release-gates';
import {inOrganizationTransaction} from '../../../lib/organizations/database';
import {listOrganizations} from '../../../lib/organizations/service';
import {verifiedPrimaryEmail} from '../../../lib/organizations/onboarding';
import '../planning.css';

export const metadata={title:'Workspace Access and Membership Reviews | Panorama Wraparound'};
export const dynamic='force-dynamic';
export default async function AccessConsole(){
 if(productionIdentityBlocked(process.env))redirect('/planning');
 const {userId}=await auth();
 if(!userId)redirect('/planning');
 const user=await currentUser();
 const owner=Boolean(user?.id===userId&&verifiedPrimaryEmail(user)&&user.privateMetadata.panoramaPlatformOwner===true);
 const data=await inOrganizationTransaction(userId,async db=>{
  const organizations=await listOrganizations(db);
  const history=(await db.query(`SELECT r.created_at,o.name,r.body FROM dis_organization_records r
    JOIN dis_organizations o ON o.id=r.organization_id WHERE r.owner_subject=$1 AND r.kind='evidence'
    AND r.visibility='private' AND r.body->>'event'='access-review-v1'
    ORDER BY r.created_at DESC LIMIT 50`,[userId])).rows;
  const summary=(await db.query(`SELECT m.organization_id,m.display_name,m.role,
    (SELECT count(*) FROM dis_organization_requests q WHERE q.organization_id=m.organization_id AND q.state='pending') AS pending
    FROM dis_organization_members m WHERE m.active AND m.role='admin' AND dis_organization_role(m.organization_id)='admin'`)).rows;
  return {organizations,history,summary};
 }).catch(()=>null);
 return <main className="org-access" style={{overflowWrap:'anywhere'}}>
  <h1>{owner?'Platform owner console':'My workspace access'}</h1>
  <p>Only workspaces you belong to appear here. Administrative access lets you review membership. Your organization must separately verify decision authority.</p>
  <p><a href="/planning">Open workspace</a> · <a href="/">Explore Panorama</a></p>
  {!data?<p role="alert">Workspace records are unavailable. Try again later.</p>:<>
   {owner&&<section><h2>Review your organizations</h2>
    <p>You administer {data.organizations.filter(o=>o.role==='admin').length} workspaces. Check the pending requests below against each organization’s roster before assigning access.</p>
    <ul>{data.summary.filter((m,i,rows)=>Number(m.pending)>0&&rows.findIndex(x=>x.organization_id===m.organization_id)===i).map(m=><li key={m.organization_id}><a href={'/planning?view=governance&organizationId='+m.organization_id}>{data.organizations.find(o=>o.id===m.organization_id)?.name} · {m.pending} pending</a></li>)}</ul>
    <p>Compare administrator names with current appointments. Escalate discrepancies to the verified organizational authority. Only an independent operator can change administrators or approval delegations.</p>
   </section>}
   <h2>Organizations</h2>
   {!data.organizations.length&&<p>No active memberships. Choose “Open workspace” to request access or create a workspace.</p>}
   {data.organizations.map(o=>{
    const team=data.summary.filter(m=>m.organization_id===o.id);
    return <section key={o.id}><h3>{o.name}</h3><p>Your permission · {o.role}</p>
     {team.length>0&&<p>Administrators · {team.map(m=>m.display_name).join(', ')}<br/>Pending reviews · {team[0].pending}</p>}
     <a href={'/planning?view=governance&organizationId='+o.id}>{o.role==='admin'?'Review access and delegations':'View governance'}</a>
    </section>;
   })}
   <h2>My latest access decisions</h2>
   <p>Up to 50 reviews you recorded in active workspaces. Older records remain in your private evidence.</p>
   {!data.history.length&&<p>No reviews recorded here yet.</p>}
   {data.history.map((r,i)=><p key={i}>{new Date(r.created_at).toISOString()} · {r.name} · {r.body.action} · {r.body.subject} · {r.body.role||'No access'} {r.body.reference&&' · '+r.body.reference}</p>)}
  </>}
 </main>;
}
