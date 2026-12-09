import {inOrganizationTransaction} from '../../../lib/organizations/database';
import {getRun} from '../../../lib/ecosystem/continuation-store';
import {continuationResult} from '../../../lib/ecosystem/continuation';
import {ContractError,parseEngagement} from '../../../lib/ecosystem/contracts';
import {sourceInspectionBlockForConversation} from '../../../lib/ecosystem/source-first-gate';
import {OPERATING_CONTRACT_RECEIPT} from '../../../lib/operating-contract';
import {withCouncilEvidenceSnapshot} from '../../../lib/council-evidence-snapshot';
import {runGroundedCouncil,validateCouncilEngagement} from '../../../lib/ecosystem/council-handoff';
import {readBoundedOfficeRequest} from '../../../lib/consultation-export-artifacts';
import {productionIdentityBlocked} from '../../../lib/release-gates';
import {sanitizeConversation} from '../../../lib/conversation-context';
import {assemble} from '../../../lib/council-assembly';
import {publicInquiryConfiguration,privateCouncilConfiguration} from '../../../lib/public-inquiry-configuration';
import {postgres} from "../../../lib/postgres";
import {NextResponse} from 'next/server';
import {auth} from '@clerk/nextjs/server';
import {MEMBERS,councilBrief,DEFAULT_RED} from '../../../lib/council';
import {convene as executeCouncil,infer} from '../../../lib/council-engine';
import {integratedCouncilResearch} from '../../../lib/integrated-research';
import {sameOriginRequestFailure} from '../../../lib/request-origin';
import {publicInquiryCapacity} from '../../../lib/public-inquiry';
import {publicLensName} from '../../../lib/council-lens-profiles';
const convene=(input:Parameters<typeof executeCouncil>[0])=>executeCouncil(input,{research:integratedCouncilResearch,infer});
export const runtime='nodejs';export const maxDuration=120;
export async function GET(){return NextResponse.json({operatingContract:OPERATING_CONTRACT_RECEIPT,members:[...new Map(MEMBERS.map(m=>[m.id,{...m,name:publicLensName(m.id,m.domain)}])).values()],defaultRed:DEFAULT_RED,runtime:privateCouncilConfiguration(),publicInquiry:publicInquiryConfiguration(),notice:'Configuration only; provider availability and the shared allowance have not been checked. No identity token, provider catalog or model answer was requested. Model configuration is not published.'},{headers:{'Cache-Control':'no-store'}})}
export async function POST(req:Request){
 if(productionIdentityBlocked(process.env))return NextResponse.json({error:'Private identity not released'},{status:503});
 const originError=sameOriginRequestFailure(req,{allowMissingOrigin:true});if(originError)return originError;
 let body:any;try{body=await readBoundedOfficeRequest(req,128000)}catch{return NextResponse.json({error:'Invalid or oversized JSON'},{status:400})}
 if(!body||typeof body!=='object'||Array.isArray(body))return NextResponse.json({error:'Council request must be a JSON object.'},{status:400});
 const depth=['Quick','Standard','Deep','Research'].includes(body.depth)?body.depth:'Standard';
 const capacity=publicInquiryCapacity(depth);
 const prompt=typeof body.prompt==='string'?body.prompt.trim():'';if(prompt.length<5||prompt.length>capacity.questionCharacters)return NextResponse.json({error:'Question must be 5–'+capacity.questionCharacters+' characters for '+depth+'. Choose a deeper level or shorten it; no content was truncated.'},{status:400});
 let conversation;try{conversation=sanitizeConversation(body.conversation)}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Invalid conversation'},{status:400})}
 const inspection=sourceInspectionBlockForConversation(prompt,conversation);if(inspection)return NextResponse.json(inspection,{status:409,headers:{'Cache-Control':'no-store'}});
 let engagement;if(body.providedEvidence!==undefined||body.evidence!==undefined)return NextResponse.json({error:'Browser-supplied source text is not accepted at the council boundary.'},{status:400});
 if(['sourceReceipts','engagementAssurance','operatingContract','completion','outcome','delivery','improvements'].some(key=>body[key]!==undefined))return NextResponse.json({error:'Browser-supplied acceptance assertions are not accepted at the council boundary.'},{status:400});
 if(body.ecosystemEngagement!==undefined&&body.ecosystemEngagement!==null){try{engagement=validateCouncilEngagement(body.ecosystemEngagement,prompt,body.allowEcosystemEvidenceTransfer)}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Invalid ecosystem context'},{status:400})}}
 const isCustom=body.selectionMode==='custom',challengeEnabled=body.challengeEnabled!==false;
 const chosen=isCustom&&Array.isArray(body.selected)?body.selected.filter((x:unknown)=>typeof x==='string').slice(0,16):[];
 const redSelected=isCustom&&challengeEnabled&&Array.isArray(body.redSelected)?body.redSelected.filter((x:unknown)=>typeof x==='string').slice(0,16):[];
 const count=Math.max(2,Math.min(16,Math.floor(Number(body.count)||6))),redCount=Math.max(2,Math.min(16,Math.floor(Number(body.redCount)||4)));
 const {userId}=await auth();const primaryMode=body.primaryMode==='solo'?'solo':isCustom?'manual':'auto',redMode=body.redMode==='manual'?'manual':'auto';
 const roster=assemble({prompt,count,redCount,selected:chosen,redSelected,primaryMode,redMode,focusGroups:body.focusGroups});if(roster.errors.length)return NextResponse.json({error:roster.errors.join(' ')},{status:400});
 const {primary}=roster,red=challengeEnabled?roster.red:[],selection={primaryMode,redMode,reasons:roster.reasons,ancientPair:roster.ancientPair,focusGroups:roster.focusGroups},councilReport={...councilBrief(prompt,primary,red),selection};
 if(!userId)return NextResponse.json({...councilReport,state:'SIGN_IN_REQUIRED',notice:'Sign in to run model-based deliberation. Public preview does not consume paid inference.'});
 if(body.allowExternalResearch!==true)return NextResponse.json({...councilReport,state:'CONSENT_REQUIRED',notice:'External public-source research and AI transfer require explicit consent.'});
 if(primaryMode!=='solo'&&!challengeEnabled)return NextResponse.json({...councilReport,state:'CHALLENGE_REQUIRED',notice:'The multi-model Council includes a separately executed challenge. Choose one-on-one mode for a single perspective.'},{status:409,headers:{'Cache-Control':'private, no-store'}});
 const configuration=privateCouncilConfiguration();
 if(primaryMode!=='solo'&&!configuration.multiModelConfigured)return NextResponse.json({...councilReport,state:'COUNCIL_CONFIGURATION_REQUIRED',runtime:configuration,notice:'The multi-model Council is not configured for distinct analysis and challenge models. No external research, inference or usage reservation was made.'},{status:503,headers:{'Cache-Control':'private, no-store'}});
 if(body.savedEcosystemRun&&!engagement)return NextResponse.json({error:'A saved evidence reference requires the exact engagement and separate transfer consent.'},{status:400});
 let savedEngagement;
 if(body.savedEcosystemRun){try{
  const ref=body.savedEcosystemRun;
  if(!ref||typeof ref!=='object'||Array.isArray(ref)||Object.keys(ref).some(k=>!['id','version'].includes(k))||typeof ref.id!=='string'||!Number.isSafeInteger(ref.version)||ref.version<1)throw new ContractError('INVALID_REFERENCE','Use a saved engagement ID and version.');
  const saved=await inOrganizationTransaction(userId,db=>getRun(db,userId,ref.id));
  if(saved.version!==ref.version||saved.lease_token)throw new ContractError('RUN_CONFLICT','The saved evidence changed or is still running. Reopen its status before Council review.');
  savedEngagement=continuationResult(saved.body);
  if(JSON.stringify(parseEngagement(savedEngagement.plan.input))!==JSON.stringify(parseEngagement(engagement)))throw new ContractError('RUN_CONFLICT','The saved evidence scope no longer matches this question. Reopen the correct engagement.');
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Saved evidence unavailable'},{status:e instanceof ContractError?e.code==='RUN_NOT_FOUND'?404:e.code==='RUN_CONFLICT'?409:400:503});}}
 if(!process.env.DIS_DATABASE_URL)return NextResponse.json({error:'Council quota service unavailable'},{status:503});
 try{const sql=postgres(process.env.DIS_DATABASE_URL);const usage=await sql.transaction([sql`SELECT set_config('dis.subject_id',${userId},true)`,sql`INSERT INTO dis_council_usage(subject_id,usage_day,calls) VALUES(${userId},CURRENT_DATE,1) ON CONFLICT(subject_id,usage_day) DO UPDATE SET calls=dis_council_usage.calls+1,last_called=now() WHERE dis_council_usage.calls<20 RETURNING calls`]);if(!usage[1]?.length)return NextResponse.json({error:'Daily council beta limit reached (20 investigations)'},{status:429});}catch{return NextResponse.json({error:'Council quota authorization unavailable'},{status:503})}
 const councilInput={prompt,count,redCount,selected:chosen,redSelected,depth,challengeEnabled,primaryMembers:primary,redMembers:red,conversation};
 let report;try{report=engagement?await runGroundedCouncil(councilInput,engagement,{kind:'AUTHENTICATED_AGGREGATE',subjectId:userId},{savedEngagement},{research:integratedCouncilResearch,infer}):withCouncilEvidenceSnapshot(await convene(councilInput),prompt)}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Council integration unavailable'},{status:503})}
 return NextResponse.json({...councilReport,...report,assurance:report.limitations||report.error||'Independent execution was not completed.'},{headers:{'Cache-Control':'private, no-store'}});
}
