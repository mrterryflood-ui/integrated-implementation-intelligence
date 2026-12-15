import type {Queryable} from './database';
// Separate from the search page so an older blocked task cannot disappear behind a filter.
// Read only the current organization's permitted records under the caller's RLS policy.
export async function pendingFollowUps(db:Queryable,orgId:string){
 return (await db.query(`WITH work AS (
   SELECT id,title,body->>'assignee' AS assignee,body->>'dueDate' AS due,
     CASE
       WHEN body->>'status'='blocked' THEN 'Resolve the reported barrier'
       WHEN body#>>'{accountability,outcomeReview,classification}'='SUPPORTED' THEN NULL
       WHEN body#>>'{accountability,outcomeReview,classification}' IS NOT NULL THEN 'Revisit the outcome and corrective action'
       WHEN body#>>'{accountability,delivery,actor}' IS NOT NULL THEN 'Request independent outcome review'
       WHEN coalesce(body->>'assignee','')='' THEN 'Assign responsibility'
       WHEN body#>>'{accountability,acceptance,actor}' IS NULL THEN 'Confirm acceptance'
       WHEN coalesce(body->>'dueDate','')='' THEN 'Set a review date'
       WHEN body->>'dueDate' <= to_char(now() AT TIME ZONE 'America/Chicago','YYYY-MM-DD') THEN 'Check progress and delivery evidence'
     END AS reason
   FROM dis_organization_records WHERE organization_id=$1 AND kind='task'
 ) SELECT * FROM work WHERE reason IS NOT NULL
 ORDER BY (reason='Resolve the reported barrier') DESC, nullif(due,''),id LIMIT 21`,[orgId])).rows;
}
