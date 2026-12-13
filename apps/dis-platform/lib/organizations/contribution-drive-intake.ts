import {captureDriveSnapshot,parseDriveLink,type DriveSnapshot} from '../integrations/google-drive';
import {inOrganizationTransaction,type Queryable} from './database';
import {actOnContribution,getContribution} from './contributions';
import {reserveOriginal} from './storage';
import {organizationObjectUpload} from './object-upload';
import {attachContributionDocument,requestDocumentScan,contributionDocumentStatus} from './contribution-documents';
import {lockOrganization,OrganizationError,uuid} from './service';

type Transaction=<T>(actor:string,work:(db:Queryable)=>Promise<T>)=>Promise<T>;
/** Capture occurs outside a DB transaction. Complete binary originals use the
 * existing reservation/hash/custody path, then a separate exact-version attach.
 * A raced draft leaves the verified original private and recoverable. */
export function createContributionDriveIntake(deps:{transaction?:Transaction;capture?:typeof captureDriveSnapshot;upload?:typeof organizationObjectUpload.upload}={}){
 const transaction=deps.transaction||inOrganizationTransaction,capture=deps.capture||captureDriveSnapshot,upload=deps.upload||organizationObjectUpload.upload;
 return async(actor:string,input:any)=>{
  const org=uuid(input.organizationId),id=uuid(input.id);
  if(Object.keys(input).some(k=>!['action','organizationId','id','version'].includes(k))||input.action!=='import-drive')throw new OrganizationError('Unsupported Drive intake fields.');
  const initial=await transaction(actor,async db=>{await lockOrganization(db,org,actor);const draft=await getContribution(db,actor,org,id,'draft');if(draft.version!==input.version)throw new OrganizationError('This draft changed. Reload it before capturing a source.',409);return draft;});
  const captured=await capture(org,initial.payload.source.url);
  if(captured.base64===undefined)return transaction(actor,db=>actOnContribution(db,actor,input,{capture:async()=>captured}));
  const bytes=Buffer.from(captured.base64,'base64');
  const extensions:Record<string,string>={'application/pdf':'pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document':'docx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'xlsx','application/vnd.openxmlformats-officedocument.presentationml.presentation':'pptx'};
  const extension=extensions[captured.representationMime];if(!extension)throw new OrganizationError('The captured binary document type is unsupported.');
  const sourceUrl=parseDriveLink(initial.payload.source.url).url;
  const reservation=await transaction(actor,async db=>{
   const row=await reserveOriginal(db,actor,org,`drive-${captured.fileId.slice(0,80)}-v${captured.version.slice(0,30)}.${extension}`,bytes.length,'railway');
   const snapshot:DriveSnapshot={...captured,originalUploadId:row.id};delete snapshot.base64;
   await db.query('INSERT INTO dis_document_drive_sources(upload_id,organization_id,owner_subject,source_url,snapshot) VALUES($1,$2,$3,$4,$5::jsonb)',[row.id,org,actor,sourceUrl,JSON.stringify(snapshot)]);
   return row;
  });
  const archived=await upload(actor,org,reservation.id,new ReadableStream<Uint8Array>({start(controller){controller.enqueue(bytes);controller.close();}}),reservation.media_type,String(bytes.length));
  return transaction(actor,async db=>{
   await lockOrganization(db,org,actor);const draft=await getContribution(db,actor,org,id,'draft');
   if(draft.version!==input.version||draft.payload.source.url!==initial.payload.source.url)throw new OrganizationError('The draft changed while capture completed. The complete original remains in Original documents; reopen the draft and attach the intended version.',409);
   const document=await attachContributionDocument(db,org,actor,archived.original.id);
   if(document.sha256!==captured.sha256||document.bytes!==captured.bytes)throw new OrganizationError('Drive capture and private storage fingerprints differ. Nothing was attached.',409);
   const stored:DriveSnapshot={...captured,originalUploadId:document.uploadId};delete stored.base64;
   const payload={...draft.payload,document,source:{url:sourceUrl,status:'captured',snapshot:stored}};
   await requestDocumentScan(db,org,actor,document);
   const row=(await db.query('UPDATE dis_contribution_drafts SET payload=$1::jsonb,version=version+1 WHERE id=$2 AND organization_id=$3 AND version=$4 RETURNING *',[JSON.stringify(payload),id,org,draft.version])).rows[0];
   return {...row,documentStatus:await contributionDocumentStatus(db,org,actor,document)};
  });
 };
}
export const captureContributionDrive=createContributionDriveIntake();
