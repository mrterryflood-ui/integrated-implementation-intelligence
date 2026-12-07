import {buildPackage,type ConsultationPackage} from '../consultation-package';
import type {Intake} from '../consultation';
import type {IntelligenceBundle} from '../consultation-research';
import {parseEngagement,type EngagementInput} from './contracts';
import {preserveDraftExportArtifacts} from '../consultation-export-artifacts';
import {looksLikePrivateRecord} from '../answer-release-policy';

const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
/** A partial or withheld run may keep its status, but must not seed planning. */
export function isReleasedCouncilDraft(report:any):boolean{
 return report?.release?.state==='DRAFT_REVIEW_REQUIRED'
  &&['PRELIMINARY_DELIBERATION','SINGLE_PERSPECTIVE_DRAFT','REVISED_DRAFT_REVIEW_REQUIRED'].includes(report?.state);
}
function retainedText(value:unknown,max=60000):string{
 if(value===undefined||value===null)return '';
 if(typeof value!=='string'||value.length>max)throw Error('The complete review exceeds the supported draft boundary.');
 return value;
}
/** Retain only the public execution fields, never an arbitrary provider object,
 * credentials, request payload or headers. These remain editable draft metadata.
 */
function executionDetails(report:any){
 const fields=(value:unknown,keys:string[]):Record<string,unknown>=>{
  const result:Record<string,unknown>={};
  for(const key of keys){
   const v=object(value)[key];
   if(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))result[key]=v;
   else if(typeof v==='string')result[key]=retainedText(v,1000);
  }
  return result;
 };
 const provenance=fields(report?.modelProvenance,['executionMode','verifiedModelCount','verifiedProviderCount','multiModelVerified','separatelyExecutedChallenge','independentSystemsVerified']);
 const models=object(report?.modelProvenance).models;
 if(models!==undefined){if(!Array.isArray(models)||models.length>8)throw Error('The execution model register exceeds the supported draft boundary.');provenance.models=models.map(value=>value===null?null:retainedText(value,200));}
 const calls=report?.callStatuses;
 if(calls!==undefined&&(!Array.isArray(calls)||calls.length>8))throw Error('The execution call register exceeds the supported draft boundary.');
 return {modelProvenance:provenance,callStatuses:(calls||[]).map((call:unknown)=>({
  ...fields(call,['stage','status','ok','configuredModel','model','modelVerified','fallbackUsed','responseId','error']),
  cost:fields(object(call).cost,['catalogZeroPriceVerified','providerMaximumUsd','reportedUsd','state','catalogSha256'])
 }))};
}
function councilReviewBody(report:any,intelligence:IntelligenceBundle|null){
 const sections=!isReleasedCouncilDraft(report)?['No deliberation text was released for retention. This annex records status and selected execution details only.']:[
  'Synthesis\n'+(retainedText(report?.deliberation?.synthesis)||'No council synthesis was released.'),
  'Primary analysis A\n'+(retainedText(report?.deliberation?.primaryA)||'No released analysis recorded.'),
  'Primary analysis B\n'+(retainedText(report?.deliberation?.primaryB)||'No released analysis recorded.'),
  'Challenge and remaining dissent\n'+(retainedText(report?.deliberation?.challenge)||'No separately released challenge recorded.')
 ];
 const register=(intelligence?.records||[]).map(s=>`[${s.id}] ${s.title}\n${s.summary}\nSource: ${s.url}\nRetrieved: ${s.retrievedAt}`).join('\n\n');
 const body=[...sections,
  'Run status: '+retainedText(report?.state||'UNKNOWN',200),
  'Review status: '+retainedText(report?.release?.state||report?.state||'UNKNOWN',200),
  'Evidence refresh: '+retainedText(report?.evidenceHandoff?.sourceRefresh||'Not established',200),
  'Source snapshot: '+retainedText(report?.evidenceHandoff?.inputSourceHash||'Not recorded',200),
  'Retained execution details (editable draft copy, not an authenticated execution receipt or independent verification):\n'+JSON.stringify(executionDetails(report),null,2),
  'Model agreement does not establish truth, human approval, service delivery or measured benefit.',
  'Source identifiers in this council review belong only to the following register, not earlier documents.\n\n'+register
 ].join('\n\n');
 if(looksLikePrivateRecord(body)||/\b(?:Bearer\s+[A-Za-z0-9._-]{12,}|sk-(?:or-v1-)?[A-Za-z0-9_-]{16,}|(?:api[_ -]?key|password|secret)\s*[:=]\s*[^\s]{8,})/i.test(body))throw Error('Potential private record or credential content was withheld from the retained review.');
 return body;
}
/** Reuse the editable package; a model does not replace user edits or erase the receipt audit. */
export function retainCouncilDraft(previous:ConsultationPackage|null,intake:Intake,mode:'startup'|'general',intelligence:IntelligenceBundle|null,report:any):ConsultationPackage{
 let body:string;
 try{body=councilReviewBody(report,intelligence);}catch{
  const retained=previous||buildPackage(intake,mode,null);
  return {...retained,quality:{...retained.quality,grade:'DRAFT / GATES OPEN',knownGaps:[...new Set([...retained.quality.knownGaps,'The latest Council review was not retained: its complete content is oversized, malformed, or contains possible private record/credential indicators. Earlier work is unchanged; prepare a bounded non-sensitive review.'])]}};
 }
 const released=isReleasedCouncilDraft(report)&&report?.deliberation?.synthesis;
 const generated=buildPackage(intake,mode,intelligence,released?report:undefined);
 const retained=previous||generated;
 const candidate:ConsultationPackage={...retained,intake,mode,intelligence:retained.intelligence,
  documents:[...retained.documents.filter(d=>!['ecosystem-council-review','engagement-assurance'].includes(d.id)),...generated.documents.filter(d=>d.id==='engagement-assurance'),{
   id:'ecosystem-council-review',title:'Council deliberation and its source snapshot',body,validation:'DRAFT',
   note:'Complete released analyses, dissent and selected execution metadata are retained as an editable draft. Earlier documents and user edits keep their original evidence. Saving, reopening or exporting does not verify the model report or authorize implementation.'
  }],
  quality:{...retained.quality,grade:'DRAFT / GATES OPEN',knownGaps:[...new Set([
   ...retained.quality.knownGaps.filter(g=>!g.startsWith('The latest Council review was not retained')),
   ...generated.quality.knownGaps,
   ...(previous?['Earlier slides and edited documents retain their original source snapshot. The new council annex has its own register; reconcile claims before circulation.']:[])
  ])]}
 };
 // Exercise the actual save/export contract. Never silently trim late dissent,
 // drop receipts or replace a previously retained review to fit a size limit.
 try{preserveDraftExportArtifacts(candidate,candidate.documents);return candidate;}catch{
  const original=previous||buildPackage(intake,mode,null);
  return {...original,quality:{...original.quality,grade:'DRAFT / GATES OPEN',knownGaps:[...new Set([...original.quality.knownGaps,'The latest Council review was not retained because its complete package exceeds the save/export boundary. Earlier work is unchanged. Choose a narrower review; no analysis, dissent or receipt was silently shortened.'])]}};
 }
}
export function resumeEngagement(value:unknown,mission:string):EngagementInput|null{
 if(!value)return null;
 try{const e=parseEngagement(value);return e.problem===mission?{...e,externalConsent:false}:null}catch{return null}
}
export function engagementGeography(e:EngagementInput):string{
 return [e.geography.label||e.geography.zcta||e.geography.countyFips||'Not place-based','Boundary type: '+e.geography.kind,e.geography.countyFips?'Regional context county: '+e.geography.countyFips:''].filter(Boolean).join('; ');
}
