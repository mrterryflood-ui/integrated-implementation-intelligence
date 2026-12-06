'use client';

export function retainedInquirySharingKey(record:any):string{
 const inquiry=record?.body?.panoramaInquiry,consultation=record?.body?.consultationSnapshot;
 if(!inquiry&&!consultation)return '';
 return [record.id,record.version,inquiry?.custody?.bundleSha256||'',consultation?.sourceDigest||''].join(':');
}
export function retainedInquirySharingInput(record:any){
 return {
  ...(record?.body?.panoramaInquiry?{confirmedInquirySharing:true,confirmedInquirySha256:record.body.panoramaInquiry.custody.bundleSha256}:{}),
  ...(record?.body?.consultationSnapshot?{confirmedConsultationSharing:true,confirmedConsultationSha256:record.body.consultationSnapshot.sourceDigest}:{}),
 };
}
export default function RetainedInquiry({record}:{record:any}){
 const inquiry=record?.body?.panoramaInquiry,consultation=record?.body?.consultationSnapshot;
 if(!inquiry&&!consultation)return null;
 return <section aria-label="Retained investigation source" className="org-notice">
  <h4>Evidence that travels with this plan</h4>
  <p>This fixed source copy stays attached while you edit the planning report. Later changes to the originating investigation do not update it. The report can be a summary; the source record remains complete.</p>
  {inquiry&&<><p>Reported origin: {inquiry.bundle.origin.application} · source revision {inquiry.bundle.origin.revision} · {inquiry.bundle.records.length} included records.</p><p>{inquiry.bundle.question}</p><details><summary>Inspect the original inquiry, choices and limitations</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(inquiry.bundle,null,2)}</pre></details><p className="org-digest">Content fingerprint: {inquiry.custody.bundleSha256}</p></>}
  {consultation&&<><p>Panorama consultation version {consultation.source.sessionVersion}: {consultation.source.title}.</p><details><summary>Inspect the complete saved consultation</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(consultation,null,2)}</pre></details><p className="org-digest">Content fingerprint: {consultation.sourceDigest}</p></>}
  <p>Sources, recorded judgments and reported progress retain their original limits. Neither this copy nor its fingerprint establishes scientific validity or permission to intervene.</p>
 </section>;
}
