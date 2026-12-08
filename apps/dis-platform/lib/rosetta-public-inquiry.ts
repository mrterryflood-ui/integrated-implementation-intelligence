/**
 * Domain-agnostic public Panorama inquiry contract.
 * No inference, scientific adjudication, private data transfer, clinical diagnosis,
 * source verification, causal estimate, or automatic action occurs here.
 * The public workbench only organizes and explains operator-supplied material.
 */
import {IMPLEMENTATION_TERMS} from './implementation-science';
import {INQUIRY_TRANSFER_VERSION,inquiryDigest,validatePanoramaInquiryTransfer,type InquiryTransfer} from './panorama-inquiry-transfer';
export const FRASI=["Feasible","Reasonable","Acceptable","Sustainable","Implementable"] as const;
export type FrasiGate=typeof FRASI[number];
export type GateState="unassessed"|"concern"|"user-supported";
export type Depth="Simple"|"Moderate"|"Deep"|"Research";
export type Observation={
 id:string;name:string;reading:string;source:string;detects:string;misses:string;
 scope:string;kind:"Designed"|"Operational"|"Experienced"|"Other";enabled:boolean;
};
export type Stratum={id:string;name:string;observed:string;eligible:string;source:string;finding:string};
export type Inquiry={
 speaker:string;audience:string;discipline:string;question:string;purpose:string;depth:Depth;
 terrain:string;atmosphere:string;activeIngredient:string;withoutIngredient:string;
 route:string;detour:string;recipientWords:string;delivererWords:string;
 mechanism:string;transferReason:string;transferLimit:string;
 observations:Observation[];strata:Stratum[];gates:Record<FrasiGate,GateState>;
};
export type Audit={
 activeCount:number;completeCount:number;withSource:number;inactiveNames:string[];
 invalidCounts:string[];missingDenominators:string[];unresolved:string[];
 gateConcerns:FrasiGate[];gateUnassessed:FrasiGate[];
 status:"insufficient"|"inquiry-ready";
};
export type RateRefusal="non-integer entry"|"denominator not positive"|"numerator exceeds denominator"|"below display resolution"|null;
// The single refusal path has four distinct causes. Naming the cause that was
// actually applied is part of the result: a reader told the wrong reason
// corrects the wrong thing. A decimal entry such as 46.4 of 100,000 is refused
// because it is not a whole-number count, not because its rate is small.
export function rateRefusal(s:Stratum):RateRefusal{
 const a=s.observed.trim(),b=s.eligible.trim();
 if(!/^\d+$/.test(a)||!/^\d+$/.test(b))return "non-integer entry";
 const n=Number(a),d=Number(b);
 if(!Number.isSafeInteger(n)||!Number.isSafeInteger(d))return "non-integer entry";
 if(d<=0)return "denominator not positive";
 if(n>d)return "numerator exceeds denominator";
 const pct=Math.round((n/d)*1000)/10;
 // A non-zero count that rounds to 0.0 percent falls below the resolution of
 // this one-decimal formatter (below 0.05 percent, or 50 per 100,000). Refuse
 // it rather than print "0%", which a reader takes for a measured zero.
 return n>0&&pct===0?"below display resolution":null;
}
export function validRate(s:Stratum):number|null{
 if(rateRefusal(s)!==null)return null;
 return Math.round((Number(s.observed.trim())/Number(s.eligible.trim()))*1000)/10;
}
// A printed one-decimal rate is a band, not a point estimate: 0.1 percent covers
// 50 to 150 per 100,000, so a rate at the bottom of the band is overstated twofold
// by the printed figure. The band is computed in integer per-100,000 units so its
// edges are exact. Below 1 percent the band is shown beside the rate; at and above
// 1 percent the half-width is under 5 percent of the value and the band is omitted.
export type RateBand={percent:number;per100k:number;per100kLow:number;per100kHigh:number;low:number;high:number;material:boolean};
export function rateBand(pct:number):RateBand{
 const per100k=Math.round(pct*1000),per100kLow=Math.max(0,per100k-50),per100kHigh=per100k+50;
 return {percent:pct,per100k,per100kLow,per100kHigh,low:per100kLow/1000,high:per100kHigh/1000,material:pct>0&&pct<1};
}
export function rateText(s:Stratum):string{
 const pct=validRate(s);
 if(pct===null)return "No valid comparable rate";
 const band=rateBand(pct);
 return band.material?pct+"% ("+band.per100kLow+" to "+band.per100kHigh+" per 100,000)":pct+"%";
}
export function auditInquiry(q:Inquiry):Audit{
 const active=q.observations.filter(o=>o.enabled);
 const complete=active.filter(o=>o.name.trim()&&o.reading.trim());
 const sourced=complete.filter(o=>o.source.trim());
 const invalidCounts=q.strata.filter(s=>s.observed.trim()&&s.eligible.trim()&&validRate(s)===null).map(s=>s.name.trim()||"Unnamed layer");
 const missingDenominators=q.strata.filter(s=>s.name.trim()&&(!s.eligible.trim()||!s.observed.trim())).map(s=>s.name.trim());
 const unresolved:string[]=[];
 if(!q.question.trim())unresolved.push("What specific question are we examining?");
 if(!q.purpose.trim())unresolved.push("What would a useful outcome look like?");
 if(!q.speaker.trim()||!q.audience.trim())unresolved.push("Who is investigating, and who needs to understand the result?");
 if(!active.length)unresolved.push("Which measurements, perspectives, or documents should be examined?");
 if(active.length&&complete.length<active.length)unresolved.push("What do the selected but incomplete instruments actually report?");
 if(complete.some(o=>!o.source.trim()))unresolved.push("Which original sources support the readings that still have no source?");
 if(complete.length===1)unresolved.push("What independent instrument could challenge this single reading?");
 if(!q.atmosphere.trim())unresolved.push("What active pressures or changing conditions matter right now?");
 const refusalMessages:Record<NonNullable<RateRefusal>,string>={
  "non-integer entry":"Enter these numerator/denominator pairs as whole-number counts before interpreting nested rates: this worksheet reports counts over an eligible denominator and does not convert a rate written as a decimal.",
  "denominator not positive":"These eligible denominators are not positive whole numbers, so no rate can be computed from them.",
  "numerator exceeds denominator":"These numerators exceed their own eligible denominators, so no rate can be computed from them.",
  "below display resolution":"These non-zero counts round to 0.0 percent at this worksheet's one decimal place (below 0.05 percent, or 50 per 100,000), so they are refused rather than shown as 0%. A rate at or just above that boundary is printed as 0.1 percent, which covers 50 to 150 per 100,000: the printed figure is the middle of that band, so it doubles a rate sitting on the boundary.",
 };
 const refusalNames:Partial<Record<NonNullable<RateRefusal>,string[]>>={};
 for(const s of q.strata){
  if(!(s.observed.trim()&&s.eligible.trim()))continue;
  const cause=rateRefusal(s);
  if(cause===null)continue;
  const named=s.name.trim()||"Unnamed layer";
  refusalNames[cause]=[...(refusalNames[cause]||[]),named];
 }
 for(const cause of Object.keys(refusalMessages) as NonNullable<RateRefusal>[]){
  const named=refusalNames[cause];
  if(named&&named.length)unresolved.push(refusalMessages[cause]+" Affected: "+named.join(", ")+".");
 }
 if(missingDenominators.length)unresolved.push("Which eligible populations or observations are missing from nested comparisons?");
 if(q.mechanism.trim()&&!q.transferLimit.trim())unresolved.push("Why might this mechanism fail to transfer across disciplines?");
 if(q.delivererWords.trim()&&!q.recipientWords.trim())unresolved.push("What did the recipient actually understand, in their own words?");
 const gateConcerns=FRASI.filter(g=>q.gates[g]==="concern");
 const gateUnassessed=FRASI.filter(g=>q.gates[g]==="unassessed");
 return {activeCount:active.length,completeCount:complete.length,withSource:sourced.length,
  inactiveNames:q.observations.filter(o=>!o.enabled).map(o=>o.name.trim()||"Unnamed instrument"),
  invalidCounts,missingDenominators,unresolved,gateConcerns,gateUnassessed,
  status:q.question.trim()&&q.purpose.trim()&&complete.length>=2?"inquiry-ready":"insufficient"};
}
export function createBrief(q:Inquiry):string{
 const a=auditInquiry(q),audience=q.audience.trim()||"the intended audience";
 const investigator=q.speaker.trim()||"the person investigating";
 const field=q.discipline.trim()||"the selected setting";
 const intro=q.question.trim()?q.question.trim():"Question not yet supplied";
 const parts=[
  "PANORAMA â USER-SUPPLIED INQUIRY / NOT INDEPENDENTLY VERIFIED",
  "Question: "+intro,
  "For: "+audience,
  "Investigator: "+investigator+" | Context: "+field,
  "Purpose: "+(q.purpose.trim()||"Not yet stated"),
  "Explanation depth: "+q.depth,
  "",
  "ALL ENTERED INSTRUMENTS (not proof of a diagnosis or mechanism)",
  "Selection is an analytical choice. Excluded and incomplete readings remain in this record so a later reviewer can inspect what was left out.",
  ...(q.observations.length?q.observations.map(o=>"- "+(o.name.trim()||"Unnamed instrument")+": "+(o.reading.trim()||"Reading not supplied")+" [Type: "+o.kind+"; Source supplied: "+(o.source.trim()||"none")+"; Measures: "+(o.detects.trim()||"unspecified")+"; Misses: "+(o.misses.trim()||"unspecified")+"; Scope: "+(o.scope.trim()||"unspecified")+"; Selection: "+(o.enabled?"Included":"Excluded")+"; Reading completeness: "+(o.name.trim()&&o.reading.trim()?"name and reading supplied":"incomplete")+"]"):["No instruments entered."]),
  "",
  "CONTEXT AND MOVING CONDITIONS",
  "Standing terrain: "+(q.terrain.trim()||"Not supplied"),
  "Changing atmosphere: "+(q.atmosphere.trim()||"Not supplied"),
  "Condition under examination: "+(q.activeIngredient.trim()||"Not specified"),
  "Alternative strategy or condition (hypothesis): "+(q.withoutIngredient.trim()||"Not specified"),
  "Counterfactual meaning: "+IMPLEMENTATION_TERMS[0].definition,
  "Comparison boundary: "+IMPLEMENTATION_TERMS[0].boundary,
  "",
  "NESTED GROUPS AND DENOMINATORS",
  ...(q.strata.length?q.strata.map(s=>"- "+(s.name.trim()||"Unnamed layer")+": observed="+(s.observed.trim()||"not supplied")+"; eligible="+(s.eligible.trim()||"not supplied")+"; "+(validRate(s)===null?"No valid comparable rate":rateText(s)+" of the user-entered eligible denominator")+"; "+(s.finding.trim()||"no accompanying interpretation")+"; source: "+(s.source.trim()||"not provided")):["No nested data supplied."]),
  "",
  "CROSS-DOMAIN HYPOTHESIS â TRANSFER NOT PROVEN",
  "Candidate mechanism: "+(q.mechanism.trim()||"Not proposed"),
  "Why it might apply here: "+(q.transferReason.trim()||"Not supplied"),
  "Limits and falsification: "+(q.transferLimit.trim()||"Not supplied"),
  "",
  "COMMUNICATION AND TEACH-BACK",
  "What the deliverer said: "+(q.delivererWords.trim()||"Not recorded"),
  "What the recipient actually said: "+(q.recipientWords.trim()||"Not recorded; comprehension unverified"),
  "",
  "HUMAN-GOVERNED NAVIGATION",
  "Candidate route: "+(q.route.trim()||"No route provided"),
  "Alternative/detour: "+(q.detour.trim()||"No alternative provided"),
  "User-assessed FRASI checks: "+FRASI.map(g=>g+"="+q.gates[g]).join("; "),
  "No route is authorized or scientifically validated by this worksheet.",
  "",
  "WHAT TO CHECK NEXT",
  ...(a.unresolved.length?a.unresolved.map((v,i)=>(i+1)+". "+v):["Seek independent corroboration, test alternative explanations, and obtain the appropriate domain review."]),
  ...(a.gateConcerns.length?["Address these user-marked concerns: "+a.gateConcerns.join(", ")]:[]),
  ...(a.gateUnassessed.length?["Assess these gates before action: "+a.gateUnassessed.join(", ")]:[]),
  "",
  "LIMITS: All sources, percentages and statements were entered by the user and have not been retrieved, verified, diagnosed or causally evaluated here. This public workbench makes no network or AI calls and does not save to a private workspace. A comparison with a factor present versus absent is a hypothetical contrast, not automatically an econometric difference-in-differences estimate."
 ];
 if(q.depth==="Simple")parts.push("PLAIN-LANGUAGE SUMMARY: We have "+a.completeCount+" usable readings so far. Different readings can illuminate different parts of the situation. Check the missing information before choosing what to do.");
 if(q.depth==="Moderate")parts.push("INTERPRETATION: Compare what each instrument detects and misses before deciding whether a discrepancy is measurement-related, contextual or mechanistic.");
 if(q.depth==="Deep")parts.push("DEEPER INQUIRY: Examine construct comparability, selection bias, alternative mechanisms, temporal order, interacting pressures, balancing measures, and transfer limits.");
 if(q.depth==="Research")parts.push("RESEARCH CHECK: Define constructs, denominators, inclusion/exclusion, provenance, measurement error, causal identification assumptions, uncertainty intervals, falsification rules and independent replication before publication.");
 return parts.join("\n");
}

/** A user-chosen local file for the existing reviewed private-import boundary.
 * The full entered inquiry remains one indivisible context record. Linked
 * summaries make selected inputs reviewable without transferring original JSON;
 * excluded readings stay in the originals but are omitted from those summaries.
 * No data is placed in a URL, stored in the browser or sent by this adapter.
 */
export async function buildRosettaInquiryTransfer(q:Inquiry,options:{bundleId?:string;createdAt?:string;selectedFactor?:'with'|'without'}={}):Promise<InquiryTransfer>{
 const snapshot=structuredClone(q);
 const bundleId=options.bundleId??globalThis.crypto.randomUUID();
 const createdAt=options.createdAt??new Date().toISOString();
 const selectedFactor=options.selectedFactor??'with',actorReported=snapshot.speaker.trim()||'User-reported author not supplied';
 const supplied=(value:string)=>value.trim()||'Not supplied';
 const limits='User-entered observations and source names are not independently verified. User-assessed support, reported statements and proposed routes grant no approval or action authority. Private import, organizational sharing and external model transfer require separate review and consent; inspect the exact model-transfer preview before authorizing it.';
 const record=async(id:string,kind:InquiryTransfer['records'][number]['kind'],title:string,summary:string,payload:unknown,inputIds:string[]=[],limitations=limits)=>{
  const payloadJson=JSON.stringify(payload);
  return{id,revision:1,at:createdAt,actorReported,kind,title,summary,limitations,sourceIds:[],inputIds,payloadJson,payloadSha256:await inquiryDigest(payloadJson)};
 };
 const supporting=await Promise.all([
  ...snapshot.observations.map((o,index)=>record('rosetta-instrument-'+(index+1),'source','Instrument '+(index+1)+' â '+supplied(o.name),
   o.enabled?[
    'USER-ENTERED INSTRUMENT; INCLUDED IN CURRENT ANALYSIS. Source and reading are unverified.',
    'Name: '+supplied(o.name),'Reality: '+o.kind,'Reading: '+supplied(o.reading),'Source supplied: '+supplied(o.source),
    'Measures: '+supplied(o.detects),'Could miss: '+supplied(o.misses),'Scope: '+supplied(o.scope),
   ].join('\n'):
   'EXCLUDED FROM CURRENT ANALYSIS: '+supplied(o.name)+'. Its reading, source notes and limits remain in the retained original and are omitted from this external-review summary. Do not infer the missing reading or treat this as supporting evidence.',
   o,[],o.enabled?limits:'This instrument was deselected by the user. The retained original preserves its complete content; the review summary does not transfer its reading. '+limits)),
  ...snapshot.strata.map((s,index)=>record('rosetta-layer-'+(index+1),'context','Nested group '+(index+1)+' â '+supplied(s.name),[
   'USER-ENTERED COUNTS; NOT INDEPENDENTLY VERIFIED.','Group: '+supplied(s.name),'Observed numerator: '+supplied(s.observed),
   'Eligible denominator: '+supplied(s.eligible),'Displayed rate: '+rateText(s),
   'Source supplied: '+supplied(s.source),'Reported interpretation: '+supplied(s.finding),'Missing counts are not zero. These counts alone do not establish causation.',
  ].join('\n'),s)),
  record('rosetta-hypotheses','connection','Hypotheses, alternative conditions and transfer limits',[
   'UNTESTED HYPOTHESES; NO CAUSAL RESULT.','Selected view: '+selectedFactor,'Condition present: '+supplied(snapshot.activeIngredient),
   'Condition absent or changed: '+supplied(snapshot.withoutIngredient),'Candidate mechanism: '+supplied(snapshot.mechanism),
   'Why transfer might fit: '+supplied(snapshot.transferReason),'Transfer limits: '+supplied(snapshot.transferLimit),
  ].join('\n'),{selectedFactor,activeIngredient:snapshot.activeIngredient,withoutIngredient:snapshot.withoutIngredient,mechanism:snapshot.mechanism,transferReason:snapshot.transferReason,transferLimit:snapshot.transferLimit}),
  record('rosetta-navigation','intervention','Proposed routes and user-assessed feasibility',[
   'PROPOSALS ONLY; NO ROUTE IS AUTHORIZED.','Candidate route: '+supplied(snapshot.route),'Alternative route: '+supplied(snapshot.detour),
   'User-assessed FRASI: '+FRASI.map(g=>g+'='+snapshot.gates[g]).join('; '),'Supported means user-reported, not independently verified or approved.',
  ].join('\n'),{route:snapshot.route,detour:snapshot.detour,gates:snapshot.gates}),
  record('rosetta-teachback','perspective','Reported communication and teach-back',[
   'USER-REPORTED STATEMENTS; PARTICIPATION AND COMPREHENSION ARE UNVERIFIED.',
   'Deliverer statement: '+supplied(snapshot.delivererWords),'Recipient statement: '+supplied(snapshot.recipientWords),
   'Absence of a recipient statement means understanding has not been observed here.',
  ].join('\n'),{delivererWords:snapshot.delivererWords,recipientWords:snapshot.recipientWords}),
 ]);
 const context=await record('rosetta-context','context','Rosetta inquiry â complete entered evidence and context',[
  'USER-ENTERED CONTEXT; NOT INDEPENDENTLY VERIFIED.','Question: '+supplied(snapshot.question),'Investigator role: '+supplied(snapshot.speaker),
  'Intended audience: '+supplied(snapshot.audience),'Discipline or setting: '+supplied(snapshot.discipline),'Purpose: '+supplied(snapshot.purpose),
  'Explanation depth: '+snapshot.depth,'Standing terrain: '+supplied(snapshot.terrain),'Changing atmosphere: '+supplied(snapshot.atmosphere),
  `Retained instruments: ${snapshot.observations.length}; included: ${snapshot.observations.filter(o=>o.enabled).length}; excluded: ${snapshot.observations.filter(o=>!o.enabled).length}; nested groups: ${snapshot.strata.length}.`,
  'Linked summaries preserve selected readings, supplied source names, counts and explicit unknowns. Excluded readings and the complete original JSON are not part of the summary projection. Any external transfer requires its own exact-preview consent.',
 ].join('\n'),{schema:'dis.rosetta-inquiry.v1',inquiry:snapshot,view:{selectedFactor},evidenceState:'USER_ENTERED_NOT_INDEPENDENTLY_VERIFIED',providerConsent:false,actionAuthorized:false},supporting.map(item=>item.id));
 return validatePanoramaInquiryTransfer({
  schema:INQUIRY_TRANSFER_VERSION,bundleId,createdAt,
  origin:{application:'dis',caseId:'rosetta/'+bundleId,revision:1},
  question:snapshot.question,purpose:snapshot.purpose.trim()||'Retain the complete user-entered Rosetta inquiry for a private planning review.',
  records:[context,...supporting],
 });
}
