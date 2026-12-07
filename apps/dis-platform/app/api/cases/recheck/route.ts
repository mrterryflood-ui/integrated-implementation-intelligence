import {auth} from "@clerk/nextjs/server";
import {postgres} from "../../../../lib/postgres";
import {convene} from "../../../../lib/council-engine";
import {readBoundedJsonRequest,jsonRequestStatus} from "../../../../lib/bounded-json-request";
import {CasePayloadError} from "../../../../lib/case-payload-capacity";
import {serializeResearchReassessment,researchContextForReassessment,researchSourcesForReassessment} from "../../../../lib/saved-research-evidence";
import {sameOriginRequestFailure} from "../../../../lib/request-origin";
import {productionIdentityBlocked} from "../../../../lib/release-gates";
import {privateCouncilConfiguration} from "../../../../lib/public-inquiry-configuration";
import {looksLikePrivateRecord} from "../../../../lib/answer-release-policy";
import {MAX_COUNCIL_QUESTION_CHARACTERS} from "../../../../lib/council-evidence-capacity";
import type {Playbook} from "../../../../lib/decision-playbook";
export const runtime="nodejs";
export const maxDuration=90;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export async function POST(request:Request){try{
 if(productionIdentityBlocked(process.env))return Response.json({error:"Private identity not released"},{status:503});
 const originError=sameOriginRequestFailure(request);if(originError)return originError;
 const {userId}=await auth();if(!userId)return Response.json({error:"Sign in required"},{status:401});
 if(!process.env.DIS_DATABASE_URL)return Response.json({error:"Workspace unavailable"},{status:503});
 let body:any;try{body=await readBoundedJsonRequest(request,4000)}catch(e){return Response.json({error:"Invalid or oversized JSON request"},{status:jsonRequestStatus(e)})}
 if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({error:"Invalid case request"},{status:400});
 if(Object.keys(body).some(key=>!["id","version","externalTransferConsent"].includes(key)))return Response.json({error:"Use an exact saved case and its transfer consent; replacement content is not accepted."},{status:400});
 const id=String(body.id||""),version=Number(body.version);
 if(!uuid.test(id)||!Number.isInteger(version)||version<1)return Response.json({error:"Invalid case or version"},{status:400});
 const consent=body.externalTransferConsent;
 if(!consent||typeof consent!=="object"||Array.isArray(consent)||Object.keys(consent).some(key=>!["allowed","caseId","caseVersion"].includes(key))||consent.allowed!==true||consent.caseId!==id||consent.caseVersion!==version)return Response.json({error:"Explicit permission is required to send this exact saved case revision to external public research and the configured AI provider.",state:"CONSENT_REQUIRED"},{status:400});
 const configuration=privateCouncilConfiguration();
 if(!configuration.multiModelConfigured)return Response.json({error:"The multi-model Council is not configured. No external research, inference or usage reservation was made.",state:"COUNCIL_CONFIGURATION_REQUIRED",runtime:configuration},{status:503});
 const sql=postgres(process.env.DIS_DATABASE_URL);
 const rows=await sql.transaction([
  sql`SELECT set_config('dis.subject_id',${userId},true)`,
  sql`SELECT id,workspace_id,question,playbook,report,report::text AS report_text,
    (CASE WHEN jsonb_typeof(report->'retainedResearch')='object' THEN report->'retainedResearch' ELSE report END)::text AS research_report_text,
    version FROM dis_casework WHERE id=${id} AND version=${version} LIMIT 1`
 ]);
 if(!rows[1].length)return Response.json({error:"Case was updated or access denied; refresh before rechecking"},{status:409});
 const prior=rows[1][0],playbook=prior.playbook as Partial<Playbook>;
 // Preserve the saved definitions and provenance needed to interpret an
 // observation. Missing values are explicit; a source-review checkbox is the
 // user's attestation and never independent verification or a measured outcome.
 const observations=JSON.stringify({status:"USER_REPORTED_UNVERIFIED",independentlyVerified:false,
  interpretation:"Null, absent and blank values mean not supplied, not zero or no effect. The verified flag records only the user's source-review attestation. A done flag records user-reported task completion, not acceptance or effectiveness. Baselines and targets are saved user input, not verified facts. Check definitions, units, source, observation date and task acceptance criteria before comparing values; missing context limits comparability.",
  tasks:playbook.tasks?.map(t=>({id:t.id??null,phase:t.phase??null,title:t.title??null,why:t.why??null,success:t.success??null,owner:t.owner??null,due:t.due??null,done:t.done??null,evidence:t.evidence??null,review:t.review??null,sourceGapId:t.sourceGapId??null}))??null,
  metrics:playbook.metrics?.map(m=>({id:m.id??null,label:m.label??null,baseline:m.baseline??null,target:m.target??null,observed:m.observed??null,unit:m.unit??null,verified:m.verified??null,source:m.source??null,observedAt:m.observedAt??null}))??null,
  progressNotes:playbook.progressNotes??null});
 const sourceContext=researchContextForReassessment(prior.report);
 const prompt=String(prior.question)+(sourceContext?"\n\nRetained public descriptive research context (not a causal or clinical conclusion):\n"+sourceContext:"")+"\n\nLatest user-reported progress and observations (UNVERIFIED):\n"+observations+"\n\nReassess course of action, reaction, counteraction, measurable outcomes, implementation gaps and next review. Differentiate user reports from verified evidence.";
 const providedEvidence=researchSourcesForReassessment(prior.report);
 if(looksLikePrivateRecord(prompt)||providedEvidence.some(source=>looksLikePrivateRecord(source.abstract||'')))return Response.json({error:"Potential private record content was withheld before external research. Rechecks accept public aggregate or synthetic material only.",state:"PRIVATE_RECORD_INPUT_BLOCKED"},{status:400});
 if(prompt.length>MAX_COUNCIL_QUESTION_CHARACTERS)return Response.json({error:"The complete saved question and progress exceed the Council recheck limit. Prepare a narrower public or synthetic case; no saved content was shortened or sent.",state:"INPUT_TOO_LARGE"},{status:413});
 const usage=await sql.transaction([
  sql`SELECT set_config('dis.subject_id',${userId},true)`,
  sql`INSERT INTO dis_council_usage(subject_id,usage_day,calls) VALUES(${userId},CURRENT_DATE,1) ON CONFLICT(subject_id,usage_day) DO UPDATE SET calls=dis_council_usage.calls+1,last_called=now() WHERE dis_council_usage.calls<20 RETURNING calls`
 ]);
 if(!usage[1]?.length)return Response.json({error:"Daily council beta limit reached (20 investigations)"},{status:429});
 const report=await convene({prompt,count:6,redCount:4,selected:[],redSelected:[],depth:"Deep",providedEvidence});
 if(report.state!=="PRELIMINARY_DELIBERATION"||report.release?.state!=="DRAFT_REVIEW_REQUIRED"||report.modelProvenance?.multiModelVerified!==true)return Response.json({error:"New council research or inference was incomplete. Existing assessment preserved.",state:report.state},{status:503});
 const audit=serializeResearchReassessment(prior.report,report,prior.research_report_text);
 // Prior report is preserved as an append-only revision event. Case update uses optimistic concurrency.
 // A council reassessment must preserve its predecessor in the same
 // transaction as the new report. No best-effort archival success claims.
 // Archive the stored JSON text, not the driver-parsed object: JSON.parse turns every
 // numeric literal into an IEEE-754 double, so a 21-digit integer is re-serialised with
 // its low digits replaced by zeros and -0 becomes 0. report::text is the column's own text.
 if(typeof prior.report_text!=="string")throw new Error("Stored assessment text unavailable");
 const previous=prior.report_text;
 const updated=await sql.transaction([
  sql`SELECT set_config('dis.subject_id',${userId},true)`,
  sql`WITH revised AS (
    UPDATE dis_casework SET report=${audit}::jsonb,version=version+1,updated_at=now(),status='REVIEW'
    WHERE id=${id} AND version=${version}
    RETURNING id,workspace_id,owner_subject,title,question,report,playbook,version,status,updated_at
   ), archived AS (
    INSERT INTO dis_case_events(case_id,workspace_id,owner_subject,event_type,payload)
    SELECT id,workspace_id,owner_subject,'REASSESSMENT',
      jsonb_build_object('previousVersion',${version}::integer,'previousReport',${previous}::jsonb,
      'newVersion',version,'evidenceState','PRELIMINARY_NOT_INDEPENDENTLY_VERIFIED')
    FROM revised RETURNING id
   )
   SELECT json_build_object('id',revised.id,'workspace_id',revised.workspace_id,'title',revised.title,
     'question',revised.question,'report',revised.report,'playbook',revised.playbook,'version',revised.version,
     'status',revised.status,'updated_at',revised.updated_at,'reassessment_event_id',archived.id)::text AS case_json
     FROM revised CROSS JOIN archived`
 ]);
 if(!updated[1].length)return Response.json({error:"The case changed during recheck. New report was not applied."},{status:409});
 if(typeof updated[1][0].case_json!=="string")throw new Error("Stored reassessment receipt unavailable");
 const receipt=JSON.stringify({note:"Preliminary council reassessment and prior report archived atomically; the new analysis is not independently verified.",historyRecorded:true});
 return new Response('{"case":'+updated[1][0].case_json+','+receipt.slice(1),{headers:{"Content-Type":"application/json","Cache-Control":"private, no-store"}});
}catch(e){return e instanceof CasePayloadError?Response.json({error:e.message},{status:e.status}):Response.json({error:"Recheck unavailable"},{status:503})}}
