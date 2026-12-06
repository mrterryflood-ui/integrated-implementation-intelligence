'use client';
import SavedSourcePlanningHandoff from '../../planning/saved-source-handoff';

/** Existing case journey uses the same private handoff as general consultations. */
export default function ResearchPlanningHandoff({caseId,caseVersion,caseTitle,disabled=false}:{caseId:string;caseVersion:number;caseTitle?:string;disabled?:boolean}){
 return <SavedSourcePlanningHandoff kind="research-case" sourceId={caseId} sourceVersion={caseVersion} sourceTitle={caseTitle} disabled={disabled}/>;
}
