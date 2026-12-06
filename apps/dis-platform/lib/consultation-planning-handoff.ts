import {createHash} from 'node:crypto';
import {PLANNING_SCHEMA,PLANNING_SECTIONS,normalizeReport,type PlanningReport} from './planning-contract';

export const CONSULTATION_PLANNING_SCHEMA='dis.consultation-planning-snapshot.v1';
export const CONSULTATION_PLANNING_NOTICE='This is a fixed copy of a saved consultation, including its selected evidence, draft documents and presentation. Sources, model interpretations and author-declared review states remain distinct. The content fingerprint proves consistency, not scientific truth, independent review or authority to act. Later consultation edits do not change this copy.';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
type JsonObject=Record<string,unknown>;
export type SavedConsultationRow={id:unknown;workspace_id:unknown;version:unknown;title:unknown;intake:unknown;research:unknown;artifacts:unknown;slides:unknown;review_status:unknown};
export type ConsultationPlanningSnapshot={
 schemaVersion:typeof CONSULTATION_PLANNING_SCHEMA;
 source:{sessionId:string;sessionVersion:number;workspaceId:string;title:string};
 intake:JsonObject;research:JsonObject;artifacts:JsonObject[];slides:JsonObject[];reviewStatus:'DRAFT'|'REVIEWED'|'APPROVED';sourceDigest:string;
 confirmedPublicAggregate:true;claimState:'RECORDED_NOT_INDEPENDENTLY_VERIFIED';interventionAuthorized:false;externalCommunicationAuthorized:false;
};
export class ConsultationPlanningError extends Error{
 constructor(message:string,readonly status:400|409|413=400){super(message);this.name='ConsultationPlanningError';}
}
function object(value:unknown):value is JsonObject{return Boolean(value)&&typeof value==='object'&&!Array.isArray(value);}
function requiredText(value:unknown,max:number,label:string):string{
 if(typeof value!=='string'||!value.trim()||value.length>max)throw new ConsultationPlanningError('Invalid '+label);
 return value;
}
function canonical(value:unknown,depth=0):string{
 if(depth>48)throw new ConsultationPlanningError('The consultation structure exceeds the review boundary',413);
 if(value===null)return 'null';
 if(typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
 if(typeof value==='number'&&Number.isFinite(value))return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(item=>canonical(item,depth+1)).join(',')+']';
 if(object(value))return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key],depth+1)).join(',')+'}';
 throw new ConsultationPlanningError('Saved consultation content must contain finite JSON values');
}
/** The caller must fetch this row under current source and destination authorization. */
export function buildConsultationPlanningSnapshot(row:SavedConsultationRow):ConsultationPlanningSnapshot{
 if(typeof row.id!=='string'||!UUID.test(row.id)||typeof row.workspace_id!=='string'||!UUID.test(row.workspace_id)||typeof row.version!=='number'||!Number.isSafeInteger(row.version)||row.version<1)throw new ConsultationPlanningError('Invalid saved consultation identity');
 if(!object(row.intake)||!object(row.research)||!Array.isArray(row.artifacts)||!row.artifacts.every(object)||!Array.isArray(row.slides)||!row.slides.every(object))throw new ConsultationPlanningError('The saved consultation is incomplete or unreadable');
 const mission=requiredText(row.intake.mission,1200,'saved consultation question');
 if(mission.trim().length<8)throw new ConsultationPlanningError('The saved consultation needs a clear question');
 if(!['DRAFT','REVIEWED','APPROVED'].includes(String(row.review_status)))throw new ConsultationPlanningError('Invalid author-declared review state');
 const contents={schemaVersion:CONSULTATION_PLANNING_SCHEMA,source:{sessionId:row.id,sessionVersion:row.version,workspaceId:row.workspace_id,title:requiredText(row.title,140,'saved consultation title')},intake:row.intake,research:row.research,artifacts:row.artifacts,slides:row.slides,reviewStatus:row.review_status as ConsultationPlanningSnapshot['reviewStatus']} as const;
 const serialized=canonical(contents);
 if(Buffer.byteLength(serialized,'utf8')>600000)throw new ConsultationPlanningError('This saved consultation exceeds the complete-copy limit. Retain the original and prepare a smaller, explicitly scoped consultation; nothing was truncated.',413);
 return structuredClone({...contents,sourceDigest:createHash('sha256').update(serialized).digest('hex'),confirmedPublicAggregate:true,claimState:'RECORDED_NOT_INDEPENDENTLY_VERIFIED',interventionAuthorized:false,externalCommunicationAuthorized:false});
}
export function validateConsultationPlanningSnapshot(value:unknown):ConsultationPlanningSnapshot{
 if(!object(value)||value.schemaVersion!==CONSULTATION_PLANNING_SCHEMA||!object(value.source)||value.confirmedPublicAggregate!==true||value.claimState!=='RECORDED_NOT_INDEPENDENTLY_VERIFIED'||value.interventionAuthorized!==false||value.externalCommunicationAuthorized!==false)throw new ConsultationPlanningError('Invalid retained consultation snapshot',409);
 const expected=buildConsultationPlanningSnapshot({id:value.source.sessionId,workspace_id:value.source.workspaceId,version:value.source.sessionVersion,title:value.source.title,intake:value.intake,research:value.research,artifacts:value.artifacts,slides:value.slides,review_status:value.reviewStatus});
 if(expected.sourceDigest!==value.sourceDigest||Object.keys(value).some(key=>!Object.hasOwn(expected,key))||Object.keys(value.source).some(key=>!Object.hasOwn(expected.source,key)))throw new ConsultationPlanningError('The retained consultation fingerprint does not match its content',409);
 return expected;
}
export function consultationPlanningReport(value:ConsultationPlanningSnapshot):PlanningReport{
 const snapshot=validateConsultationPlanningSnapshot(value),intake=snapshot.intake;
 const text=(key:string)=>typeof intake[key]==='string'&&String(intake[key]).trim()?String(intake[key]):'UNKNOWN';
 const sections=Object.fromEntries(PLANNING_SECTIONS.map(([key])=>[key,'UNKNOWN'])) as PlanningReport['sections'];
 sections.question=text('mission');
 sections.scope=`Audience and decision roles: ${text('audience')}\nGeography: ${text('geography')}\nOrganization or project: ${text('organization')}`;
 sections.assets=text('stage');sections.gaps='Compare the intended, operational and experienced realities with the affected people. Review the full retained documents, source gaps and contrary findings before defining the problem.';
 sections.evidence=`Saved consultation ${snapshot.source.sessionId}, version ${snapshot.source.sessionVersion}.\nContent SHA-256: ${snapshot.sourceDigest}.\nThe complete selected evidence, draft documents, presentation and recorded limitations are retained in the consultation appendix. A recorded source or author review label does not independently verify a claim.`;
 sections.outcomes=text('desiredOutcome');sections.options=text('alternatives');sections.resources=text('resources');
 sections.measures=`Evidence already reported by the author: ${text('traction')}\n\nBefore action, define the outcome, instrument, denominator, comparison, observation period, uncertainty and who experiences benefit or burden.`;
 sections.implementation='Review the retained investigation with the affected people. Choose the responsible implementer, necessary behavior change, local barriers and facilitators, resources, sequence, fidelity measures, adaptations and stop/review rules.';
 sections.risks=CONSULTATION_PLANNING_NOTICE;
 sections.dissent='Review retained challenge, disagreement and missing perspectives in the source documents. Generated analytical lenses are not actual stakeholder participation.';
 sections.questions='Which observation would distinguish the competing explanations? Which evidence, voice or discipline remains absent?';
 sections.funding='Identify who pays for implementation, human support, evaluation and maintenance, including the day after initial funding ends. No funding commitment is inferred from this consultation.';
 return normalizeReport({schemaVersion:PLANNING_SCHEMA,title:snapshot.source.title,sections});
}
export function consultationPlanningSections(value:unknown):Array<{title:string;text:string}>{
 const snapshot=validateConsultationPlanningSnapshot(value);
 return [
  {title:'Consultation provenance and limits',text:`${CONSULTATION_PLANNING_NOTICE}\nConsultation: ${snapshot.source.sessionId}, version ${snapshot.source.sessionVersion}\nSource content SHA-256: ${snapshot.sourceDigest}\nAuthor-declared review state: ${snapshot.reviewStatus}\nComplete-copy scope: public aggregate or synthetic material, as confirmed by the author.`},
  {title:'Full retained consultation snapshot (JSON)',text:JSON.stringify(snapshot,null,2)},
 ];
}
