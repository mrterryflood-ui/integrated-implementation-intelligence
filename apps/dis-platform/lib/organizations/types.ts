import type {PlanningReport} from '../planning-fields';
import type {InquiryTransfer,PanoramaInquirySnapshot} from '../panorama-inquiry-transfer';
import type {ConsultationPlanningSnapshot} from '../consultation-planning-handoff';

export type ImportPanoramaInquiryAction={
  action:'import-panorama-inquiry'; organizationId:string; requestId:string;
  confirmedPublicAggregate:true; bundle:InquiryTransfer;
};
export type PanoramaInquiryDraftBody={
  report:PlanningReport; panoramaInquiry:PanoramaInquirySnapshot;
  baseBaselineId:null; baseReference:null; originalUploadId:null; sourceIds:[];
};
/** Serialized response from the existing organization action endpoint. */
export type OrganizationPlanningRecord<Body=Record<string,unknown>>={
  id:string; organization_id:string; owner_subject:string; last_editor:string;
  kind:string; title:string; visibility:'private'|'organization'; version:number;
  body:Body; digest:string; created_at:string; updated_at:string;
};
export type ImportPanoramaInquiryResponse={result:OrganizationPlanningRecord<PanoramaInquiryDraftBody>};
export type ImportConsultationSessionAction={
  action:'import-consultation-session'; organizationId:string; sessionId:string;
  sessionVersion:number; confirmedPublicAggregate:true;
};
export type ConsultationPlanningDraftBody={
  report:PlanningReport; consultationSnapshot:ConsultationPlanningSnapshot;
  baseBaselineId:null; baseReference:null; originalUploadId:null; sourceIds:[];
};
export type ImportConsultationSessionResponse={result:OrganizationPlanningRecord<ConsultationPlanningDraftBody>};
