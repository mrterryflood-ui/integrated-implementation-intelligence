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
 kind:"REVIEWED_GENERAL_GUIDANCE";scope:string;answer:string;steps:readonly {title:string;description:string;measure:string;source:number}[];limits:string;sources:readonly {title:string;url:string;checkedOn:string}[];
};
// This reviewed answer covers only a generic organization-level process. Unknown
// vocabulary stays on the ordinary inquiry path; no country or personal-context
// blacklist can safely establish that a more specific question has this intent.
const GENERAL_PROCESS_WORDS=new Set("how can could should does a an the small organization organisation nonprofit business team agency foundation find identify discover pursue apply for compete win deliver delivery manage build develop improve repeatable sustainable sustainably successful successfully competitive more better grant grants opportunity opportunities process processes application applications funding and to federal".split(" "));
function generalGrantProcessQuestion(question:string):boolean {
 const q=question.trim().toLowerCase().replace(/\bnon-profit\b/g,"nonprofit");
 if(q.length>230||/[\r\n]/.test(q)||/[^a-z ,?.-]/.test(q))return false;
 if(!/^how\s+(?:can|could|should|does)\s+(?:a|an)\s+(?:small\s+)?(?:organization|organisation|nonprofit|business|team|agency|foundation)\b/.test(q))return false;
 const words=q.match(/[a-z]+/g)||[];
 if(words.some(word=>!GENERAL_PROCESS_WORDS.has(word)))return false;
 return /\bgrants?\b/.test(q)&&/\b(?:find|identify|discover|pursue|apply|compete|win|deliver|manage|build|develop|improve)\b/.test(q);
}
function registrationProcessQuestion(question:string):boolean{
 const q=question.trim().toLowerCase().replace(/\bnon-profit\b/g,"nonprofit");
 return /^how (?:does|can|should) (?:my|our|a|an) (?:nonprofit|organization|organisation|business) register(?: to apply)? for (?:a |an |the )?(?:u\.s\. |us )?federal grants?[?.]?$/.test(q)
  ||/^how (?:do|can|should) (?:i|we) register (?:my|our|an?) (?:nonprofit|organization|organisation|business) (?:on grants\.gov|for (?:a |the )?(?:u\.s\. |us )?federal grants?)[?.]?$/.test(q);
}
export function publicGrantGuidance(question:string):ReviewedGuidance|null{
 if(registrationProcessQuestion(question))return {kind:"REVIEWED_GENERAL_GUIDANCE",scope:"U.S. federal Grants.gov registration procedure only; reviewed December 8, 2026. Your jurisdiction, applicant eligibility and registration status are not established.",
 answer:"For organizational applications through U.S. Grants.gov, register the entity in SAM.gov, obtain its Unique Entity Identifier, and create the linked Grants.gov organizational profile. Registration prepares an account; it does not establish eligibility or submit an application.",
 steps:[
 {title:"Check the opportunity first",description:"Read the official notice's applicant eligibility and submission instructions. A nonprofit designation alone does not establish eligibility.",measure:"Proposed measure: a documented review of the actual notice before application work.",source:0},
 {title:"Complete entity and account registration",description:"Use SAM.gov for the organization's registration and UEI. Set up Login.gov and Grants.gov accounts, then associate the organizational profile with that UEI.",measure:"Proposed measure: the authorized organization confirms its registration and profile status.",source:2},
 {title:"Confirm authorized roles",description:"Arrange the appropriate workspace and submission permissions. Grants.gov distinguishes workspace roles from roles permitted to submit applications.",measure:"Proposed measure: a named, authorized submitter and tested access to the relevant workspace.",source:2},
 {title:"Prepare a separate application",description:"Create the opportunity's workspace, follow its instructions, check required forms and retain the actual submission confirmation when an authorized submission occurs.",measure:"Proposed measure: instructions checked and submission receipt retained when submitted.",source:2},
 ],limits:"No account, registration, eligibility, deadline or application status was checked. No registration or submission was performed. This is U.S. federal procedure, not a determination that it applies to your organization. Proposed management measures are suggestions.",sources:GRANT_GUIDANCE_SOURCES};
 if(!generalGrantProcessQuestion(question))return null;
 return {kind:"REVIEWED_GENERAL_GUIDANCE",scope:"General U.S. federal grant-process guidance; reviewed December 8, 2026.",
 answer:"For U.S. federal grants, begin with the official opportunity's mission, eligibility and application instructions, then follow its award, reporting and closeout requirements. A proposed operating approach is to build a repeatable pursuit and delivery process with a credible team, realistic budget, measurable benefit and a plan for ongoing capacity. This guidance does not establish which jurisdiction or requirements apply to any particular organization.",
 steps:[
 {title:"Discover and qualify",description:"Read each official notice to check eligibility, mission fit, requirements, current status and deadline. Proposed practice: record a go/no-go decision before assigning application work.",measure:"Proposed measure: qualified opportunities and documented go/no-go decisions.",source:1},
 {title:"Prepare to compete",description:"Complete the registrations and forms required by the opportunity. Proposed practice: assign proposal, finance and delivery owners and review the planned work and budget against the instructions.",measure:"Proposed measure: readiness checklist and independently reviewed application package.",source:2},
 {title:"Apply and track",description:"Submit through the required route and track the application and agency decision. Proposed practice: retain submission confirmation and have another reviewer check the package before sending. A submission is not an award.",measure:"Proposed measure: compliant submissions, confirmations and actual award decisions.",source:2},
 {title:"Deliver and sustain",description:"An award brings administrative, financial and programmatic reporting and closeout obligations. Proposed practice: assign delivery oversight and plan for ongoing operating capacity.",measure:"Proposed measure: milestones, reported outcomes, cost and sustainability.",source:1},
 ],limits:"No current grant opportunities were searched or verified. Eligibility, funding amounts, deadlines, likelihood of award and organization-specific recommendations require the legal entity, mission, location, staffing, financial capacity, funding history and exact official notices. Proposed management practices and measures are suggestions, not universal federal requirements or measured evidence of effectiveness.",sources:GRANT_GUIDANCE_SOURCES};
}
