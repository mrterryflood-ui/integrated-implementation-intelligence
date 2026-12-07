import type {Queryable} from './database';

const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const sha256=/^[a-f0-9]{64}$/;
const object=(value:any)=>value&&typeof value==='object'&&!Array.isArray(value);
const reference=(value:any)=>object(value)&&typeof value.id==='string'&&uuid.test(value.id)&&Number.isSafeInteger(value.version)&&value.version>0&&typeof value.digest==='string'&&sha256.test(value.digest);

/** Read authorization for derived Council/Ask content, not provider execution or
 * evidence validation. The raw immutable audit record remains in the database.
 * All lookups use the caller's existing transaction and forced row security.
 * This module deliberately does not import service or Council orchestration.
 */
export async function councilReceiptReadable(db:Queryable,org:string,receipt:any):Promise<boolean>{
 org=org.toLowerCase();
 const checked=new Map<string,string>(),active=new Set<string>(),sourcesSeen=new Set<string>();
 async function inspect(row:any,depth:number):Promise<boolean>{
  if(!row||row.kind!=='council'||row.organization_id!==org||row.visibility!=='organization'||depth>12||active.has(row.id))return false;
  const priorDigest=checked.get(row.id);
  if(priorDigest!==undefined)return priorDigest===row.digest;
  if(checked.size+active.size>=16)return false;
  const body=row.body,result=body?.result;
  if(!object(body)||body.stale===true||!object(result))return false;
  if(body.reviewType==='knowledge-answer'){
   if(!['DRAFT_WITH_CITATIONS','ABSTAIN'].includes(result.state)||result.citationCheck!=='EXACT_QUOTE_ONLY_NOT_ENTAILMENT')return false;
  }else if(result.state!=='PRELIMINARY_DELIBERATION'||result.release?.state!=='DRAFT_REVIEW_REQUIRED'||result.modelProvenance?.multiModelVerified!==true||typeof result.deliberation?.synthesis!=='string'||!result.deliberation.synthesis.trim())return false;
  const manifest=body.sourceManifest;
  if(!Array.isArray(manifest)||!manifest.length||manifest.length>100||manifest.some(ref=>!reference(ref)))return false;
  const references=new Map<string,any>();
  for(const ref of manifest){
   const id=ref.id.toLowerCase();if(references.has(id))return false;
   references.set(id,ref);sourcesSeen.add(id);
  }
  if(sourcesSeen.size>100)return false;
  const target=typeof body.targetId==='string'?references.get(body.targetId.toLowerCase()):undefined;
  if(!target||target.version!==body.targetVersion||target.digest!==body.targetDigest)return false;
  const ids=[...references.keys()];
  // Fetch authorization metadata only, not whole source bodies or private text.
  const sources=(await db.query("SELECT id,kind,version,digest,visibility,owner_subject,body->'contributors' AS contributors,body->'sourceIds' AS source_ids,body->'report'->'implementationScience'->'evidenceRefs' AS implementation_refs FROM dis_organization_records WHERE organization_id=$1 AND id=ANY($2::uuid[])",[org,ids])).rows;
  if(sources.length!==manifest.length)return false;
  const consents=(await db.query('SELECT c.record_id,c.version,c.digest,c.subject_id FROM dis_organization_consents c JOIN dis_organization_members m ON m.organization_id=c.organization_id AND m.subject_id=c.subject_id AND m.active WHERE c.organization_id=$1 AND c.record_id=ANY($2::uuid[]) AND c.allowed',[org,ids])).rows;
  for(const source of sources){
   const ref=references.get(source.id);
   if(!ref||source.visibility!=='organization'||!['proposal','baseline','submission','evidence'].includes(source.kind)||source.version!==ref.version||source.digest!==ref.digest||ref.kind!==undefined&&ref.kind!==source.kind)return false;
   const contributors=source.contributors??[];
   if(!Array.isArray(contributors)||contributors.length>100)return false;
   const subjects=[...new Set([source.owner_subject,...contributors])];
   if(subjects.some(subject=>typeof subject!=='string'||!subject||subject.length>200||!consents.some(c=>c.record_id===source.id&&c.version===source.version&&c.digest===source.digest&&c.subject_id===subject)))return false;
   const linked=source.source_ids??[];
   if(!Array.isArray(linked)||linked.length>100||linked.some(id=>typeof id!=='string'||!references.has(id.toLowerCase())))return false;
   const implementation=source.implementation_refs;
   if(implementation!==null&&implementation!==undefined){
    if(!object(implementation))return false;
    let count=0;
    for(const values of Object.values(implementation)){
     if(!Array.isArray(values)||(count+=values.length)>100)return false;
     for(const value of values){
      const sourceRef=object(value)&&typeof value.recordId==='string'?references.get(value.recordId.toLowerCase()):undefined;
      if(!sourceRef||sourceRef.version!==value.version||sourceRef.digest!==value.digest)return false;
     }
    }
   }
  }
  const previous=body.request?.previousAdvice??[];
  if(!Array.isArray(previous)||previous.length>3||previous.some(ref=>!reference(ref)))return false;
  active.add(row.id);
  for(const ref of previous){
   const ancestor=(await db.query('SELECT * FROM dis_organization_records WHERE organization_id=$1 AND id=$2',[org,ref.id])).rows[0];
   if(!ancestor||ancestor.version!==ref.version||ancestor.digest!==ref.digest||!await inspect(ancestor,depth+1))return false;
  }
  active.delete(row.id);checked.set(row.id,row.digest);return true;
 }
 return inspect(receipt,0);
}
