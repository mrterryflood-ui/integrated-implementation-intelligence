/**
 * Domain-agnostic public Panorama inquiry contract.
 * No inference, scientific adjudication, private data transfer, clinical diagnosis,
 * source verification, causal estimate, or automatic action occurs here.
 * The public workbench only organizes and explains operator-supplied material.
 */
import {IMPLEMENTATION_TERMS} from './implementation-science';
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
export function validRate(s:Stratum):number|null{
 const a=s.observed.trim(),b=s.eligible.trim();
 if(!/^\d+$/.test(a)||!/^\d+$/.test(b))return null;
 const n=Number(a),d=Number(b);
 if(!Number.isSafeInteger(n)||!Number.isSafeInteger(d)||d<=0||n>d)return null;
 const pct=Math.round((n/d)*1000)/10;
 // A non-zero count that rounds to 0.0 percent falls below the resolution of
 // this one-decimal formatter (below 0.05 percent, or 50 per 100,000). Refuse
 // it rather than print "0%", which a reader takes for a measured zero.
 return n>0&&pct===0?null:pct;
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
 if(complete.length&&!sourced.length)unresolved.push("Which original sources support these reported readings?");
 if(complete.length===1)unresolved.push("What independent instrument could challenge this single reading?");
 if(!q.atmosphere.trim())unresolved.push("What active pressures or changing conditions matter right now?");
 if(invalidCounts.length)unresolved.push("Correct or re-express these numerator/denominator pairs before interpreting nested rates: this worksheet reports one decimal place in percent, so a non-zero count below 50 per 100,000 is refused rather than shown as 0%.");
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
 const active=q.observations.filter(o=>o.enabled&&o.name.trim()&&o.reading.trim());
 const intro=q.question.trim()?q.question.trim():"Question not yet supplied";
 const parts=[
  "PANORAMA — USER-SUPPLIED INQUIRY / NOT INDEPENDENTLY VERIFIED",
  "Question: "+intro,
  "For: "+audience,
  "Investigator: "+investigator+" | Context: "+field,
  "Purpose: "+(q.purpose.trim()||"Not yet stated"),
  "Explanation depth: "+q.depth,
  "",
  "WHAT THE SELECTED INSTRUMENTS REPORT (not proof of a diagnosis or mechanism)",
  ...(active.length?active.map(o=>"- "+o.name+": "+o.reading+" [Type: "+o.kind+"; Source supplied: "+(o.source.trim()||"none")+"; Measures: "+(o.detects.trim()||"unspecified")+"; Misses: "+(o.misses.trim()||"unspecified")+"]"):["No complete active readings entered."]),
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
  ...(q.strata.filter(s=>s.name.trim()).length?q.strata.filter(s=>s.name.trim()).map(s=>"- "+s.name+": "+(validRate(s)===null?"No valid comparable rate":validRate(s)+"% of the user-entered eligible denominator")+"; "+(s.finding.trim()||"no accompanying interpretation")+"; source: "+(s.source.trim()||"not provided")):["No nested data supplied."]),
  "",
  "CROSS-DOMAIN HYPOTHESIS — TRANSFER NOT PROVEN",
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
