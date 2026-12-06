import {sanitizeIntake} from './consultation';
import {buildPackage,type ConsultationPackage} from './consultation-package';
import type {IntelligenceBundle} from './consultation-research';
import {renderInquiryExampleBrief,type InquiryExample} from './inquiry-examples';

/** A local investigation draft, carrying published reports without claiming a new search. */
export function inquiryExampleConsultation(example:InquiryExample){
 const intake=sanitizeIntake({mission:example.question,organization:'Illustrative investigation — choose your local setting',audience:'Affected people, practitioners, implementers and evaluators; actual roles to confirm',stage:example.scenario,alternatives:example.investigation.comparison,traction:'Published source reports are supplied below. No local Panorama study results or participant data are supplied.',resources:'UNKNOWN — define staff, available services, costs, decision authority and maintenance funding.',geography:'UNKNOWN — choose the population and setting before generalizing.',desiredOutcome:example.intendedOutcome});
 const intelligence:IntelligenceBundle={
  query:example.question,retrievedAt:'Not retrieved live',
  records:example.sources.map(source=>({id:source.id,kind:'SCHOLARLY',title:source.title,url:source.url,source:`Curated source; reviewed ${source.reviewedOn}`,retrievedAt:'Not retrieved live',sourceStatus:'DISCOVERY_ONLY',summary:[source.citation,...example.evidence.filter(finding=>finding.sourceId===source.id).map(finding=>`${finding.label}: ${finding.finding}\nLimits: ${finding.limitations}`),source.reviewDepth].join('\n\n')})),
  coverage:{example:'CURATED_PUBLISHED_SOURCE_REPORTS',liveSearch:'NOT_RUN',localStudy:'NOT_RUN'},errors:[],
  researchStandard:'Published evidence was curated for this illustrative investigation. Selecting the example does not perform a live search, appraise every underlying study, verify current local applicability or establish a Panorama outcome. Original source IDs, counterevidence, evidence overlap and qualifications remain in the complete investigation brief. Review dates are not live retrieval timestamps.',
 };
 const pkg=buildPackage(intake,'general',intelligence);
 pkg.documents.push({id:'published-investigation-example',title:example.title+' — complete investigation brief',body:renderInquiryExampleBrief(example),validation:'DRAFT',note:'Published reports and an illustrative proposed investigation. No participant data, completed local study, institutional appointment or scientific novelty claim is implied.'});
 pkg.quality.knownGaps=[...new Set([...pkg.quality.knownGaps,...example.limitations,'Choose the local setting, comparison, measures, affected participants, implementation owner and sustained resources before undertaking this proposed investigation.'])];
 return {intake,intelligence,pkg};
}

/** Regeneration may change the local question; it must not erase its retained source brief. */
export function retainInquiryExampleBrief(next:ConsultationPackage,previous:ConsultationPackage|null):ConsultationPackage{
 const original=previous?.documents.find(document=>document.id==='published-investigation-example');
 if(!original||next.documents.some(document=>document.id===original.id))return next;
 return {...next,documents:[...next.documents,{...structuredClone(original),validation:'DRAFT',note:'Retained source investigation brief with its original question, source register and limitations. The current question or context may differ; applicability must be reassessed. This appendix does not verify the current draft or replace a new investigation.'}],quality:{...next.quality,knownGaps:[...new Set([...next.quality.knownGaps,'The retained example brief concerns its original question and source context. Reassess its applicability when the local question, setting or evidence changes.'])]}};
}
