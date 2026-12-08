import {inOrganizationTransaction,type Queryable} from './database';
import {getContribution} from './contributions';
import {requireContributionDocument,contributionDocumentSource} from './contribution-documents';
import {railwayObjectStore} from './object-store';
import {boundedOriginalBytes} from './storage';
import {OrganizationError,uuid} from './service';
import {captureDriveSnapshot} from '../integrations/google-drive';
type Transaction=<T>(actor:string,work:(db:Queryable)=>Promise<T>)=>Promise<T>;
export function createContributionDocumentDownload(deps:{transaction?:Transaction;store?:Pick<typeof railwayObjectStore,'get'>;capture?:typeof captureDriveSnapshot}={}){
 const transaction=deps.transaction||inOrganizationTransaction,store=deps.store||railwayObjectStore,capture=deps.capture||captureDriveSnapshot;
 return async(actor:string,orgValue:unknown,idValue:unknown,kind:'draft'|'snapshot')=>{
  const org=uuid(orgValue),id=uuid(idValue);
  const inspect=()=>transaction(actor,async db=>{
   const contribution=await getContribution(db,actor,org,id,kind);
   if(kind==='snapshot'&&['withdrawn','suspended','declined'].includes(contribution.state))throw new OrganizationError('This contribution is withdrawn, suspended or declined; its shared document is on hold.',409);
   if(kind==='snapshot'&&contribution.state==='released'&&!contribution.release?.availability.available)throw new OrganizationError('This historical distribution is on hold. Resolve its current authority, source or maintenance requirements.',409);
   const document=contribution.payload.document;if(!document)throw new OrganizationError('This version has no retained original document.',404);
   await requireContributionDocument(db,org,contribution.author_subject,document);
   const row=(await db.query('SELECT pathname,media_type,actual_bytes,sha256,filename FROM dis_organization_uploads WHERE id=$1 AND organization_id=$2',[document.uploadId,org])).rows[0];
   if(!row||row.sha256!==document.sha256||Number(row.actual_bytes)!==document.bytes)throw new OrganizationError('The exact original is unavailable.',409);
   return{contribution,row,retainedSource:await contributionDocumentSource(db,org,document)};
  });
  const initial=await inspect();
  const source=initial.retainedSource||initial.contribution.payload.source;
  if(source?.snapshot?.originalUploadId){
   // The private intake service's current permission and exact Drive version are
   // reconfirmed for binary download; this does not assert each human's own ACL.
   const observed=await capture(org,source.url);
   if(observed.sha256!==source.snapshot.sha256||observed.version!==source.snapshot.version||observed.representation!==source.snapshot.representation)throw new OrganizationError('The Drive source changed. Capture and review a new complete version.',409);
  }
  const row=initial.row,stored=await store.get(row.pathname,{size:Number(row.actual_bytes),contentType:row.media_type,sha256:row.sha256});
  const original=await boundedOriginalBytes(stored.stream,Number(row.actual_bytes));
  if(original.sha256!==row.sha256)throw new OrganizationError('The retained original failed its complete fingerprint check.',409);
  const final=await inspect();
  if(final.contribution.digest!==initial.contribution.digest||final.row.sha256!==row.sha256)throw new OrganizationError('The contribution changed during verification. Reopen the current version.',409);
  return {bytes:original.bytes,filename:row.filename,sha256:row.sha256};
 };
}
export const downloadContributionDocument=createContributionDocumentDownload();
