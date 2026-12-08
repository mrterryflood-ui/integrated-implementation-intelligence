import {randomUUID} from 'node:crypto';
import type {Queryable} from './database';
import {OrganizationError,lockOrganization,membership,text,uuid} from './service';
import {attachContributionDocument,contributionDocumentSource,contributionDocumentStatus,requestDocumentScan,requireContributionDocument,type ContributionDocument} from './contribution-documents';
import {captureDriveSnapshot,driveReadiness,DriveIntakeError,parseDriveLink,type DriveSnapshot} from '../integrations/google-drive';

export const CONTRIBUTION_LANES=['evidence','tool','service'] as const;
export const CONTRIBUTION_USES=['organization_library','public_resource'] as const;
export type ContributionSource={url:string;status:'link_only'|'captured';snapshot?:DriveSnapshot};
export type ContributionPayload={schemaVersion:'panorama.contribution.v1';title:string;lane:typeof CONTRIBUTION_LANES[number];summary:string;content:string;purpose:string;namedUse:typeof CONTRIBUTION_USES[number];classification:'organization'|'public_candidate'|'private_client';rightsConfirmed:boolean;rightsNotes:string;limitations:string;laneNotes:string;source:ContributionSource;document?:ContributionDocument};
type Capture=(organizationId:string,link:unknown)=>Promise<DriveSnapshot>;
const json=(value:unknown)=>JSON.stringify(value);
const strictObject=(value:any)=>{if(!value||typeof value!=='object'||Array.isArray(value))throw new OrganizationError('A structured contribution is required');return value as Record<string,any>};
function choice<T extends string>(value:unknown,choices:readonly T[],name:string):T{if(typeof value!=='string'||!choices.includes(value as T))throw new OrganizationError(`Choose a valid ${name}`);return value as T;}
function expectVersion(row:any,version:unknown,key='version'){if(!Number.isInteger(version)||row[key]!==version)throw new OrganizationError('This contribution changed. Your text remains in this browser; reload the record and compare before saving.',409);}
function safeLink(value:unknown){const link=text(value||'',1000);if(!link)return '';let url:URL;try{url=new URL(link);}catch{throw new OrganizationError('Use a complete https source link');}if(url.protocol!=='https:'||url.username||url.password)throw new OrganizationError('Use a source link with https and no credentials');return url.toString();}
export function normalizeContributionPayload(input:any,existing?:ContributionPayload):ContributionPayload{
 const p=strictObject(input),allowed=['title','lane','summary','content','purpose','namedUse','classification','rightsConfirmed','rightsNotes','limitations','laneNotes','sourceUrl'];
 if(Object.keys(p).some(key=>!allowed.includes(key)))throw new OrganizationError('The draft contains unsupported fields. Source-capture evidence can only be added by the server.');
 const url=safeLink(p.sourceUrl),source:ContributionSource=existing?.source?.url===url?existing.source:{url,status:'link_only'};
 if(existing?.source?.snapshot?.originalUploadId&&url!==existing.source.url)throw new OrganizationError('Remove the attached Drive original before changing its source link. Its captured provenance must stay with the exact bytes.');
 const result:ContributionPayload={schemaVersion:'panorama.contribution.v1',title:text(p.title,180,true),lane:choice(p.lane,CONTRIBUTION_LANES,'contribution lane'),summary:text(p.summary||'',2000),content:text(p.content||'',60000),purpose:text(p.purpose||'',2000),namedUse:choice(p.namedUse,CONTRIBUTION_USES,'intended use'),classification:choice(p.classification,['organization','public_candidate','private_client'] as const,'privacy classification'),rightsConfirmed:p.rightsConfirmed===true,rightsNotes:text(p.rightsNotes||'',2000),limitations:text(p.limitations||'',4000),laneNotes:text(p.laneNotes||'',6000),source,...(existing?.document?{document:existing.document}:{})};
 if(Buffer.byteLength(json(result))>730000)throw new OrganizationError('The combined draft and source exceed the snapshot limit. Use a smaller, explicitly bounded contribution.',413);return result;
}
async function draft(db:Queryable,org:string,id:string){const row=(await db.query('SELECT * FROM dis_contribution_drafts WHERE organization_id=$1 AND id=$2',[org,uuid(id)])).rows[0];if(!row)throw new OrganizationError('Private draft unavailable to this account',404);return row;}
async function snapshot(db:Queryable,org:string,id:string){const row=(await db.query('SELECT * FROM dis_contribution_snapshots WHERE organization_id=$1 AND id=$2',[org,uuid(id)])).rows[0];if(!row)throw new OrganizationError('Contribution unavailable in this organization',404);return row;}
async function authority(db:Queryable,org:string,actor:string,s:any,permission:string){const id=(await db.query('SELECT dis_contribution_authority($1,$2,$3,$4,$5) AS id',[org,actor,s.payload.lane,s.payload.namedUse,permission])).rows[0]?.id;if(!id)throw new OrganizationError(`Terry or a current named delegate with ${permission} authority for this lane and use is required. Technical administration does not grant decision authority.`,403);return id as string;}
async function changeState(db:Queryable,row:any,actor:string,state:string,reason:string){const next=(await db.query('UPDATE dis_contribution_snapshots SET state=$1,state_version=state_version+1,reason=$2,last_actor=$3 WHERE id=$4 AND organization_id=$5 AND state_version=$6 RETURNING *',[state,text(reason,4000,true),actor,row.id,row.organization_id,row.state_version])).rows[0];if(!next)throw new OrganizationError('Workflow changed; reload before acting',409);return next;}
function readyToSubmit(payload:ContributionPayload){
 if(payload.source?.status==='captured'&&payload.source.snapshot?.base64!==undefined)throw new OrganizationError('Binary Drive bytes are retained privately and remain unscanned. They cannot enter shared review or distribution. Use the link and review-text option, or wait for the approved file-scanning path.');
 if(payload.classification==='private_client')throw new OrganizationError('Private client work cannot enter the shared contribution library. Create a sanitized version and classify that version for its intended audience.');
 if(payload.namedUse==='public_resource'&&payload.classification!=='public_candidate')throw new OrganizationError('A public-resource candidate must be explicitly classified for public review.');
 if(!payload.rightsConfirmed||payload.rightsNotes.length<5)throw new OrganizationError('Confirm permission to share this exact material and describe the rights or license.');
 if(payload.summary.length<10||payload.content.length<10||payload.purpose.length<5||payload.limitations.length<5||payload.laneNotes.length<10)throw new OrganizationError('Add a summary, review content, intended purpose, limitations, and the lane-specific review details before submitting.');
}
function date(value:unknown,label:string){const stamp=typeof value==='string'?Date.parse(value):NaN;if(!Number.isFinite(stamp)||stamp<=Date.now()||stamp>Date.now()+366*86400000)throw new OrganizationError(`${label} must be a future date within one year`);return new Date(stamp).toISOString();}

/** The same organization lock serializes drafts, membership/authority and decisions.
 * The database also rejects direct state/content/authority forgeries. */
export async function actOnContribution(db:Queryable,actor:string,input:any,options:{capture?:Capture}={}){
 const p=strictObject(input),org=uuid(p.organizationId).toLowerCase(),action=text(p.action,60,true);
 const fields:Record<string,string[]>={
  'save-draft':['id','version','payload','requestId'],'import-drive':['id','version'],'remove-drive-capture':['id','version'],'attach-original':['id','version','uploadId'],'remove-original':['id','version'],'request-document-scan':['id','version'],'submit':['id','version','shareConfirmed'],
  'delegate':['subject','lane','namedUse','permissions','authorityReference','expiresAt'],'revoke-delegation':['id','reason'],
  'review':['id','stateVersion','digest','outcome','notes','conflictDisclosure'],'approve':['id','stateVersion','digest','reviewedExactSnapshot','conditions','maintainerSubject','reviewDue','expiresAt'],
  'release':['id','stateVersion','digest','confirmInternalDistribution'],'withdraw':['id','stateVersion','digest','reason'],'suspend':['id','stateVersion','digest','reason'],'decline':['id','stateVersion','digest','reason'],
  'feedback':['id','stateVersion','digest','kind','message','resolvesId'],'recheck-drive':['id','stateVersion','digest']
 };
 if(!fields[action]||Object.keys(p).some(key=>!['action','organizationId',...fields[action]].includes(key)))throw new OrganizationError('Unsupported contribution action or fields. Identity and decision authority come from the authenticated session.');
 await lockOrganization(db,org,actor,action!=='feedback');
 const capture=options.capture||captureDriveSnapshot;
 if(action==='save-draft'){
  const previous=p.id?await draft(db,org,p.id):null;if(previous)expectVersion(previous,p.version);
  const payload=normalizeContributionPayload(p.payload,previous?.payload);
  if(previous)return(await db.query('UPDATE dis_contribution_drafts SET payload=$1::jsonb,version=version+1 WHERE id=$2 AND organization_id=$3 AND version=$4 RETURNING *',[json(payload),previous.id,org,previous.version])).rows[0];
  const creationId=p.requestId?uuid(p.requestId):randomUUID();
  const prior=(await db.query('SELECT *,payload=$1::jsonb AS same_payload FROM dis_contribution_drafts WHERE id=$2 AND organization_id=$3',[json(payload),creationId,org])).rows[0];
  if(prior){if(!prior.same_payload)throw new OrganizationError('This create request already saved different content. Reopen the saved contribution before changing it.',409);delete prior.same_payload;return prior;}
  return(await db.query('INSERT INTO dis_contribution_drafts(id,organization_id,author_subject,payload) VALUES($1,$2,$3,$4::jsonb) RETURNING *',[creationId,org,actor,json(payload)])).rows[0];
 }
 if(['attach-original','remove-original','request-document-scan'].includes(action)){
  const row=await draft(db,org,p.id);expectVersion(row,p.version);
  if(action==='request-document-scan'){
   if(!row.payload.document)throw new OrganizationError('Attach a private original before requesting its scan.');
   await requestDocumentScan(db,org,actor,row.payload.document);return {...row,documentStatus:await contributionDocumentStatus(db,org,actor,row.payload.document)};
  }
  const payload={...row.payload};
  if(action==='attach-original'){
   payload.document=await attachContributionDocument(db,org,actor,p.uploadId);
   if(payload.source?.snapshot?.originalUploadId&&payload.source.snapshot.originalUploadId!==payload.document.uploadId)payload.source={url:payload.source.url,status:'link_only'};
   const retainedSource=await contributionDocumentSource(db,org,payload.document);if(retainedSource)payload.source=retainedSource;
   await requestDocumentScan(db,org,actor,payload.document);
  }else{delete payload.document;if(payload.source?.snapshot?.originalUploadId)payload.source={url:payload.source.url,status:'link_only'};}
  const updated=(await db.query('UPDATE dis_contribution_drafts SET payload=$1::jsonb,version=version+1 WHERE id=$2 AND organization_id=$3 AND version=$4 RETURNING *',[json(payload),row.id,org,row.version])).rows[0];
  return {...updated,documentStatus:await contributionDocumentStatus(db,org,actor,payload.document)};
 }
 if(action==='remove-drive-capture'){
  const row=await draft(db,org,p.id);expectVersion(row,p.version);
  const payload={...row.payload,source:{url:row.payload.source.url,status:'link_only'}};if(row.payload.source?.snapshot?.originalUploadId)delete payload.document;
  return(await db.query('UPDATE dis_contribution_drafts SET payload=$1::jsonb,version=version+1 WHERE id=$2 AND organization_id=$3 AND version=$4 RETURNING *',[json(payload),row.id,org,row.version])).rows[0];
 }
 if(action==='import-drive'){
  const row=await draft(db,org,p.id);expectVersion(row,p.version);const link=parseDriveLink(row.payload.source.url);
  let captured:DriveSnapshot;try{captured=await capture(org,link.url);}catch(error){if(error instanceof DriveIntakeError)throw new OrganizationError(error.message,error.code==='NOT_CONFIGURED'?503:422);throw error;}
  const payload={...row.payload,source:{url:link.url,status:'captured',snapshot:captured}};
  if(Buffer.byteLength(json(payload))>730000)throw new OrganizationError('The combined draft and complete source exceed the snapshot limit. No partial source was saved.',413);
  return(await db.query('UPDATE dis_contribution_drafts SET payload=$1::jsonb,version=version+1 WHERE id=$2 AND organization_id=$3 AND version=$4 RETURNING *',[json(payload),row.id,org,row.version])).rows[0];
 }
 if(action==='submit'){
  const row=await draft(db,org,p.id);expectVersion(row,p.version);readyToSubmit(row.payload);await requireContributionDocument(db,org,row.author_subject,row.payload.document);
  if(p.shareConfirmed!==true)throw new OrganizationError('Confirm that this exact version will be visible to organization members.');
  const prior=(await db.query('SELECT * FROM dis_contribution_snapshots WHERE draft_id=$1 AND organization_id=$2 AND draft_version=$3',[row.id,org,row.version])).rows[0];if(prior)return prior;
  return(await db.query('INSERT INTO dis_contribution_snapshots(id,draft_id,organization_id,author_subject,draft_version,payload,digest,last_actor,reason) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$4,$8) RETURNING *',[randomUUID(),row.id,org,actor,row.version,json(row.payload),row.digest,'Author confirmed sharing this exact snapshot with organization members.'])).rows[0];
 }
 if(action==='delegate'){
  const root=(await db.query('SELECT dis_contribution_root($1,$2) AS id',[org,actor])).rows[0]?.id;if(!root)throw new OrganizationError('Only the separately verified owner root may name delegates; delegates cannot pass their authority onward.',403);
  const subject=text(p.subject,200,true);await membership(db,org,subject,true);
  const lane=choice(p.lane,CONTRIBUTION_LANES,'lane'),use=choice(p.namedUse,CONTRIBUTION_USES,'named use');
  if(!Array.isArray(p.permissions)||!p.permissions.length||p.permissions.length>3)throw new OrganizationError('Choose one or more bounded decision permissions');
  const permissions=[...new Set(p.permissions.map((v:unknown)=>choice(v,['approve','release','suspend'] as const,'permission')))];
  return(await db.query('INSERT INTO dis_contribution_delegations(id,organization_id,root_id,subject_id,issued_by,lane,named_use,permissions,authority_reference,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',[randomUUID(),org,root,subject,actor,lane,use,permissions,text(p.authorityReference,2000,true),date(p.expiresAt,'Delegation expiry')])).rows[0];
 }
 if(action==='revoke-delegation'){
  const result=(await db.query('UPDATE dis_contribution_delegations SET revoked_at=now(),revoked_by=$1,revocation_reason=$2 WHERE organization_id=$3 AND id=$4 AND revoked_at IS NULL RETURNING *',[actor,text(p.reason,2000,true),org,uuid(p.id)])).rows[0];if(!result)throw new OrganizationError('Delegation is unavailable, already revoked, or outside your authority',403);return result;
 }
 const row=await snapshot(db,org,p.id);
 if(action==='feedback'){
  const kind=choice(p.kind,['concern','appeal','maintenance','resolution'] as const,'feedback type');
  if(kind==='resolution'){
   const owner=(await db.query('SELECT dis_contribution_root($1,$2) AS id',[org,actor])).rows[0]?.id;
   const maintainer=(await db.query('SELECT id FROM dis_contribution_approvals WHERE snapshot_id=$1 AND organization_id=$2 AND maintainer_subject=$3',[row.id,org,actor])).rows.length;
   if(!owner&&!maintainer)throw new OrganizationError('The owner or recorded maintainer must resolve feedback. Other members may add concerns or appeals.',403);
  }
  return(await db.query('INSERT INTO dis_contribution_feedback(id,organization_id,snapshot_id,author_subject,kind,message,resolves_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',[randomUUID(),org,row.id,actor,kind,text(p.message,8000,true),kind==='resolution'?uuid(p.resolvesId):null])).rows[0];
 }
 // Replays are acknowledged only for the exact stored decision, after current authority.
 if(action==='release'){
  await authority(db,org,actor,row,'release');
  const existing=(await db.query('SELECT * FROM dis_contribution_releases WHERE snapshot_id=$1 AND organization_id=$2',[row.id,org])).rows[0];
  if(existing){const availability=await releaseAvailability(db,org,existing,row);if(!availability.available)throw new OrganizationError(`This immutable release is on hold: ${availability.reasons.join('; ')}`,409);if(p.digest!==row.digest)throw new OrganizationError('Snapshot fingerprint does not match',409);return{release:existing,alreadyRecorded:true,externalPublication:false};}
 }
 expectVersion(row,p.stateVersion,'state_version');
 if(['review','approve','release','decline'].includes(action)&&p.digest!==row.digest)throw new OrganizationError('Snapshot fingerprint changed or is missing; reopen the exact version before deciding',409);
 if(action==='review'){
  if(!['submitted','in_review','changes_requested'].includes(row.state))throw new OrganizationError('This version is no longer open for review; feedback remains available',409);
  const outcome=choice(p.outcome,['recommend','changes_requested'] as const,'review recommendation'),notes=text(p.notes,8000,true),conflict=text(p.conflictDisclosure,2000,true);
  if(notes.length<10||conflict.length<4)throw new OrganizationError('Explain the review and declare any conflict, or write “None declared”.');
  await db.query('INSERT INTO dis_contribution_reviews(id,snapshot_id,organization_id,reviewer_subject,outcome,notes,conflict_disclosure) VALUES($1,$2,$3,$4,$5,$6,$7)',[randomUUID(),row.id,org,actor,outcome,notes,conflict]);
  const state=outcome==='recommend'?'in_review':'changes_requested';
  return state===row.state?row:changeState(db,row,actor,state,notes);
 }
 if(action==='withdraw'){
  if(row.author_subject!==actor)throw new OrganizationError('Only the author can withdraw this contribution',403);
  return changeState(db,row,actor,'withdrawn',text(p.reason,4000,true));
 }
 if(action==='suspend'){
  const maintainer=(await db.query('SELECT id FROM dis_contribution_approvals WHERE snapshot_id=$1 AND organization_id=$2 AND maintainer_subject=$3',[row.id,org,actor])).rows.length;
  if(row.author_subject!==actor&&!maintainer)await authority(db,org,actor,row,'suspend');
  if(!['approved','released'].includes(row.state))throw new OrganizationError('Only an approved or released version can be suspended',409);
  return changeState(db,row,actor,'suspended',text(p.reason,4000,true));
 }
 if(action==='decline'){
  await authority(db,org,actor,row,'approve');if(!['submitted','in_review','changes_requested'].includes(row.state))throw new OrganizationError('This version is no longer open for a decline decision',409);return changeState(db,row,actor,'declined',text(p.reason,4000,true));
 }
 if(action==='recheck-drive')return checkSource(db,actor,row,capture);
 if(action==='approve'){
  const grant=await authority(db,org,actor,row,'approve');if(row.state!=='in_review')throw new OrganizationError('Record a review recommendation before making a decision on this version',409);
  readyToSubmit(row.payload);await requireContributionDocument(db,org,row.author_subject,row.payload.document);if(p.reviewedExactSnapshot!==true)throw new OrganizationError('Confirm that you inspected this complete stored representation and its limitations.');
  const source=await checkSource(db,actor,row,capture);if(source.blocked)return source;
  const maintainer=text(p.maintainerSubject,200,true);await membership(db,org,maintainer,true);
  const expires=date(p.expiresAt,'Approval expiry'),review=date(p.reviewDue,'Maintenance review');if(Date.parse(review)>Date.parse(expires))throw new OrganizationError('Maintenance review must occur by approval expiry');
  const approval=(await db.query('INSERT INTO dis_contribution_approvals(id,snapshot_id,organization_id,digest,approver_subject,authority_id,named_use,purpose,conditions,maintainer_subject,review_due,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *',[randomUUID(),row.id,org,row.digest,actor,grant,row.payload.namedUse,row.payload.purpose,text(p.conditions,4000,true),maintainer,review,expires])).rows[0];
  const updated=await changeState(db,row,actor,'approved','Approved only for the recorded purpose and exact representation; release remains a separate decision.');return{snapshot:updated,approval,externalPublication:false};
 }
 if(action==='release'){
  const grant=await authority(db,org,actor,row,'release');if(row.state!=='approved')throw new OrganizationError('This exact version needs a current approval before distribution can be recorded',409);
  await requireContributionDocument(db,org,row.author_subject,row.payload.document);
  if(p.confirmInternalDistribution!==true)throw new OrganizationError('Confirm the internal approved-library destination. This does not publish externally or install a tool.');
  const approval=(await db.query('SELECT * FROM dis_contribution_approvals WHERE snapshot_id=$1 AND organization_id=$2',[row.id,org])).rows[0];
  if(!approval)throw new OrganizationError('Exact approval is unavailable',409);
  const current=await authority(db,org,approval.approver_subject,row,'approve');if(current!==approval.authority_id)throw new OrganizationError('The original approval authority was revoked, replaced or expired; prepare a new version for review',409);
  const source=await checkSource(db,actor,row,capture);if(source.blocked)return source;
  const release=(await db.query('INSERT INTO dis_contribution_releases(id,approval_id,snapshot_id,organization_id,digest,payload,released_by,authority_id,destination,source_check) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10::jsonb) RETURNING *',[randomUUID(),approval.id,row.id,org,row.digest,json(row.payload),actor,grant,'organization_approved_library',json(source)])).rows[0];
  const updated=await changeState(db,row,actor,'released','Internal distribution recorded. No external publication, installation, or service delivery was performed.');return{snapshot:updated,release,externalPublication:false};
 }
 throw new OrganizationError('Unknown contribution action');
}
async function checkSource(db:Queryable,actor:string,row:any,capture:Capture){
 const stored=row.payload.source?.snapshot as DriveSnapshot|undefined;
 if(row.payload.source?.status!=='captured'||!stored)return{blocked:false,state:'contributor_supplied',detail:'Only the stored contributor-supplied text and source link are reviewed; linked original content was not verified.'};
 let state:'current'|'changed'|'access_denied'|'unavailable'='unavailable',detail='Drive is unavailable',version:string|null=null,sha:string|null=null;
 try{const latest=await capture(row.organization_id,row.payload.source.url);version=latest.version;sha=latest.sha256;state=version===stored.version&&sha===stored.sha256&&latest.representation===stored.representation?'current':'changed';detail=state==='current'?'The currently accessible source matches this frozen representation.':'Drive source differs from this immutable snapshot. Capture and submit a new draft version.';}
 catch(error){if(!(error instanceof DriveIntakeError))throw error;state=['ACCESS_DENIED','OUTSIDE_INTAKE'].includes(error.code)?'access_denied':'unavailable';detail=error.message;}
 await db.query('INSERT INTO dis_contribution_source_checks(id,organization_id,snapshot_id,checked_by,state,source_version,sha256,detail) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[randomUUID(),row.organization_id,row.id,actor,state,version,sha,detail]);
 return {blocked:state!=='current',state,detail,version,sha256:sha};
}
export async function releaseAvailability(db:Queryable,org:string,release:any,row?:any){
 const s=row||await snapshot(db,org,release.snapshot_id),a=(await db.query('SELECT * FROM dis_contribution_approvals WHERE id=$1 AND organization_id=$2',[release.approval_id,org])).rows[0];
 const reasons:string[]=[];if(s.payload.document&&!(await contributionDocumentStatus(db,org,s.author_subject,s.payload.document))?.available)reasons.push('document scan is missing, failed, changed or expired');if(s.state!=='released')reasons.push(`version is ${s.state}`);
 if(!a)reasons.push('approval unavailable');else{
  const authorityRows=(await db.query('SELECT dis_contribution_authority($1,$2,$4,$5,$6) AS approval, dis_contribution_authority($1,$3,$4,$5,$7) AS release',[org,a.approver_subject,release.released_by,s.payload.lane,s.payload.namedUse,'approve','release'])).rows[0];
  if(authorityRows.approval!==a.authority_id)reasons.push('original approval authority is no longer current');if(authorityRows.release!==release.authority_id)reasons.push('release authority is no longer current');
  const clock=(await db.query('SELECT now() AS at')).rows[0].at;const now=new Date(clock).getTime();if(new Date(a.expires_at).getTime()<=now)reasons.push('approval expired');if(new Date(a.review_due).getTime()<=now)reasons.push('maintenance review is due');
  const active=(await db.query("SELECT subject_id FROM dis_organization_members WHERE organization_id=$1 AND subject_id=$2 AND active AND role<>'viewer'",[org,a.maintainer_subject])).rows.length;if(!active)reasons.push('maintainer is no longer active');
  if(s.payload.source?.status==='captured'){
   const latest=(await db.query('SELECT * FROM dis_contribution_source_checks WHERE organization_id=$1 AND snapshot_id=$2 ORDER BY created_at DESC,id DESC LIMIT 1',[org,s.id])).rows[0];
   if(!latest||latest.state!=='current')reasons.push('Drive source is changed, inaccessible or unchecked');else if(new Date(latest.created_at).getTime()<now-86400000)reasons.push('Drive source check is older than 24 hours');
  }
 }
 return{available:reasons.length===0,reasons,externalPublication:false};
}
const previewColumns="id,organization_id,author_subject,payload - 'content' - 'source' AS payload,digest";
export async function contributionWorkspace(db:Queryable,actor:string,organizationId:string){
 const org=uuid(organizationId).toLowerCase(),me=await membership(db,org,actor);
 const drafts=(await db.query(`SELECT ${previewColumns},version,updated_at FROM dis_contribution_drafts WHERE organization_id=$1 ORDER BY updated_at DESC,id DESC LIMIT 51`,[org])).rows;
 const snapshots=(await db.query(`SELECT ${previewColumns},draft_id,draft_version,state,state_version,submitted_at,updated_at,reason FROM dis_contribution_snapshots WHERE organization_id=$1 ORDER BY submitted_at DESC,id DESC LIMIT 101`,[org])).rows;
 const roots=(await db.query('SELECT id,subject_id,authority_reference,verified_by,verified_at,expires_at,revoked_at,dis_contribution_root(organization_id,subject_id) IS NOT NULL AS active FROM dis_contribution_roots WHERE organization_id=$1',[org])).rows;
 const root=(await db.query('SELECT dis_contribution_root($1,$2) AS id',[org,actor])).rows[0]?.id;
 const delegations=(await db.query('SELECT * FROM dis_contribution_delegations WHERE organization_id=$1 ORDER BY created_at DESC LIMIT 101',[org])).rows;
 const permissions:Record<string,string[]>={};for(const lane of CONTRIBUTION_LANES)for(const use of CONTRIBUTION_USES){const granted:string[]=[];for(const action of ['approve','release','suspend'])if((await db.query('SELECT dis_contribution_authority($1,$2,$3,$4,$5) AS id',[org,actor,lane,use,action])).rows[0]?.id)granted.push(action);permissions[`${lane}:${use}`]=granted;}
 const documents=(await db.query("SELECT id,filename,actual_bytes,media_type,status FROM dis_organization_uploads WHERE organization_id=$1 AND owner_subject=$2 AND status='ARCHIVED' AND actual_bytes BETWEEN 1 AND 20971520 ORDER BY created_at DESC LIMIT 51",[org,actor])).rows;
 return {me,documents:documents.slice(0,50),documentsTruncated:documents.length>50,drafts:drafts.slice(0,50),snapshots:snapshots.slice(0,100),truncated:drafts.length>50||snapshots.length>100||delegations.length>100,roots,delegations:delegations.slice(0,100),permissions,canDelegate:Boolean(root),authorityState:roots.some(r=>r.active)?'ROOT_RECORDED':'OWNER_SETUP_REQUIRED',drive:driveReadiness(process.env,org),notice:'Private drafts are visible only to their author. Submitted snapshots are organization-visible. Approval and internal distribution are distinct; nothing here publishes externally, executes code, or enrolls a person in a service.'};
}
export async function getContribution(db:Queryable,actor:string,organizationId:string,id:string,kind:'draft'|'snapshot'){
 const org=uuid(organizationId).toLowerCase();await membership(db,org,actor);
 if(kind==='draft'){const row=await draft(db,org,id);const history=(await db.query('SELECT version,digest,created_at FROM dis_contribution_draft_versions WHERE organization_id=$1 AND draft_id=$2 ORDER BY version DESC LIMIT 100',[org,row.id])).rows;return{...row,history,documentStatus:await contributionDocumentStatus(db,org,row.author_subject,row.payload.document)};}
 const row=await snapshot(db,org,id);
 const reviews=(await db.query('SELECT * FROM dis_contribution_reviews WHERE organization_id=$1 AND snapshot_id=$2 ORDER BY created_at,id',[org,row.id])).rows;
 const approval=(await db.query('SELECT * FROM dis_contribution_approvals WHERE organization_id=$1 AND snapshot_id=$2',[org,row.id])).rows[0]||null;
 const release=(await db.query('SELECT * FROM dis_contribution_releases WHERE organization_id=$1 AND snapshot_id=$2',[org,row.id])).rows[0]||null;
 const feedback=(await db.query('SELECT * FROM dis_contribution_feedback WHERE organization_id=$1 AND snapshot_id=$2 ORDER BY created_at,id LIMIT 200',[org,row.id])).rows;
 const events=(await db.query('SELECT * FROM dis_contribution_events WHERE organization_id=$1 AND snapshot_id=$2 ORDER BY state_version',[org,row.id])).rows;
 const sourceChecks=(await db.query('SELECT * FROM dis_contribution_source_checks WHERE organization_id=$1 AND snapshot_id=$2 ORDER BY created_at DESC,id DESC LIMIT 20',[org,row.id])).rows;
 return{...row,documentStatus:await contributionDocumentStatus(db,org,row.author_subject,row.payload.document),reviews,approval,release:release?{id:release.id,digest:release.digest,released_by:release.released_by,destination:release.destination,created_at:release.created_at,availability:await releaseAvailability(db,org,release,row)}:null,feedback,events,sourceChecks};
}
