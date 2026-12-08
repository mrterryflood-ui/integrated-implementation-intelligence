/** Reviewed general U.S. federal grant-process guidance, not a live opportunity search.
 * Narrow intent; do not turn a particular grant, eligibility decision or research question
 * into generic advice. No model call or new external request is performed. */
export const GRANT_GUIDANCE_SOURCES=[
 {title:"Grants.gov: Grant eligibility",url:"https://grants.gov/learn-grants/grant-eligibility",checkedOn:"2026-12-08"},
 {title:"Grants.gov: Grant lifecycle",url:"https://www.grants.gov/learn-grants/grants-101/the-grant-lifecycle",checkedOn:"2026-12-08"},
 {title:"Grants.gov: Applicant quick-start guide",url:"https://grants.gov/quick-start-guide/applicants",checkedOn:"2026-12-08"},
 {title:"Grants.gov: Search funding opportunities",url:"https://grants.gov/search-grants",checkedOn:"2026-12-08"},
] as const;
export type ReviewedGuidance={
 kind:"REVIEWED_GENERAL_GUIDANCE";scope:string;answer:string;steps:readonly {title:string;description:string;measure:string;source:number}[];limits:string;sources:typeof GRANT_GUIDANCE_SOURCES;
};
export function publicGrantGuidance(question:string):ReviewedGuidance|null{
 const q=question.trim().toLowerCase();
 // Restrict to the general organization-level grant pursuit lifecycle.
 if(!/^how\s+(?:can|could|should|does)\b/.test(q)||! /\b(?:organization|organisation|nonprofit|business|team|agency|foundation)\b/.test(q)||! /\bgrants?\b/.test(q)||! /\b(?:find|identify|compete|win|apply|deliver|pursue|manage)\b/.test(q))return null;
 if(/\b(?:today|current|latest|open now|deadline|eligib(?:le|ility)|specific|clinical|trial|research study|research grant|202[0-9]|rfa|rfp|nofo|my organization|our organization|we qualify)\b/.test(q)||/\d/.test(q)||q.includes("\n")||q.length>230)return null;
 return {kind:"REVIEWED_GENERAL_GUIDANCE",scope:"General U.S. federal grant-process guidance; reviewed December 8, 2026.",
 answer:"Build a repeatable grant pursuit and delivery process, not a grant-writing-only operation. Screen for mission fit and legal eligibility before investing effort; demonstrate a credible delivery team, realistic budget and measurable benefit; then manage reporting and sustainment. The goal is to win work the organization can actually deliver, not simply submit more applications.",
 steps:[
 {title:"Discover and qualify",description:"Identify opportunities that fit the mission. Read each official notice, eligibility rules, current status, requirements and deadline before pursuing it.",measure:"Qualified opportunities and documented go/no-go decisions.",source:0},
 {title:"Prepare to compete",description:"Confirm required registrations early. Assign proposal, finance and delivery owners. Match the proposed work and budget to the funder's instructions.",measure:"Readiness checklist and independently reviewed application package.",source:2},
 {title:"Apply and track",description:"Submit through the required route, retain the receipt, and track the decision. Do not count a submission as an award.",measure:"Compliant submissions, receipts and actual award decisions.",source:1},
 {title:"Deliver and sustain",description:"If awarded, manage the agreed work, financial and programmatic reporting, closeout and ongoing operating capacity.",measure:"Milestones, reported outcomes, cost and sustainability.",source:1},
 ],limits:"No current grant opportunities were searched or verified. Eligibility, funding amounts, deadlines, likelihood of award and organization-specific recommendations require the legal entity, mission, location, staffing, financial capacity, funding history and exact official notices. The process and suggested measures are guidance, not measured effectiveness.",sources:GRANT_GUIDANCE_SOURCES};
}
