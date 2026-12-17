import {
  COUNCIL_JOURNEYS,
  findCouncilJourney,
  findCouncilStakeholder,
  perspectiveDetail,
  type CouncilStakeholderId,
} from "./council-stakeholder-journeys";
import { CHANNELS } from "./panorama-channels";
import { routeFirstContact } from "./panorama-first-contact";

export function followupWarning(owner: string, due: string) {
  const missing = [
    !owner.trim() && "a proposed responsible role",
    !due.trim() && "a review date",
  ].filter(Boolean);
  return missing.length
    ? "Follow-up incomplete. Add " + missing.join(" and ") + " in Options. You can still explore this plan."
    : "";
}

export const settings = {
  austin: {
    label: "Austin · getting to work",
    goal: "Maya wants to work her shift and collect Lucy on time. In this example her shift ends at 5:00 pm. A 45-minute trip puts her there at 5:45 pm, a 15-minute gap after the 5:30 pm pickup deadline.",
    asset:
      "City Workforce Development and Childcare, Workforce Solutions Capital Area, Texas Child Care Connection and CapMetro are independent resources. Keep existing intake. No partnership is implied. The Austin Levers of Economic Mobility Index (LEMI) describes neighborhoods, not Maya’s circumstances.",
    usual: "Maya gets childcare and transit referrals. Who checks whether the times fit?",
    staff: "Using existing tools, a navigator checks both schedules with Maya, agrees on a callback and checks a backup pickup option if the trip fails.",
    added: "With the same staff and checks, compare one Panorama plan showing the owner, agreed callback and fallback. Can Maya flag a missed callback without repeating her story?",
    measure:
      "For the comparison, count each person once if they work the planned shift and make pickup on one designated day. Separately, over 30 days, count days with both a completed shift and on-time pickup out of all planned shift days. Track missing reports, repeat contacts and staff minutes separately.",
    decision:
      "Which anonymous recurring patterns should residents and the City use to decide whether to adjust service hours?",
    source: "https://www.austintexas.gov/equity-inclusion/economic-mobility",
    evidence: "City of Austin · economic mobility framework",
    tool: "/austin#austin-choices",
    link: "Explore Austin support options",
    risks: ["schedule", "capacity"],
  },
  learning: {
    label: "Community investment · applying a skill",
    goal: "Elena runs a catering business in Austin. Payroll is due Friday, five days before her largest invoice pays. Can she use her cash flow forecast without sharing balances?",
    asset: "Frost’s financial education and community relationships give Elena a starting point. Keep trusted coaches and separate business records from sponsor reporting. This fictional exercise implies no partnership.",
    usual: "A shift change costs Elena her Tuesday coaching appointment. Who knows whether she used the forecast?",
    staff: "With permission, the coach reschedules for Wednesday. Elena asks for early payment. The customer declines. She used the skill and payroll remains unresolved.",
    added: "With the same coach, test a shared reminder to review the unresolved gap. Agree on who checks back. Share approved group totals only.",
    measure: "Count each enrolled owner with one verified use of the skill by day 90. Report missed follow-up, opt-outs, staff time and unresolved payroll separately. Keep business, household and nonprofit cohorts separate.",
    decision: "Does added support improve skill use enough to justify the cost over coaching alone? Ask Frost what evidence and reporting protections it would need.",
    source: "https://www.frostbank.com/corporate-citizenship/Community-Service",
    evidence: "Frost · existing community programs",
    tool: "/planning?view=implementation",
    link: "Explore implementation planning (sign-in may be required)",
    risks: ["access", "schedule"],
  },
  care: {
    label: "Primary care · follow-up",
    goal: "Danielle’s ride arrives at 9 a.m., when her follow-up visit starts. A later visit leaves her without a ride home. Who can call back before the ride leaves?",
    asset: "Keep scheduling, clinical decisions and escalation with the practice. Her Health helps Danielle prepare questions. This fictional exercise has no chart connection or participating clinic.",
    usual: "After a pregnancy affected by hypertension, Danielle asks to reschedule. A reading or a booking alone cannot confirm follow-up.",
    staff: "With permission, a navigator checks both trips and agrees with the practice on who calls Danielle back. The treating team sets the follow-up window.",
    added: "Test whether the existing team could see a missed callback in its usual queue and act sooner. Rehearse a minimal status return without adding a second inbox.",
    measure: "Count documented follow-up within the practice-defined window for one eligible episode per person. Include every eligible person. Record unknowns, patient understanding, repeat calls and staff minutes separately.",
    decision: "Would Danielle and the practice keep this step? What would a second site need to adapt? Research use and clinical deployment require separate approvals.",
    source: "https://magnuson.dartmouth.edu/diadh",
    evidence: "Dartmouth · digital health accelerator goals",
    tool: "https://herhealthmatters2.com",
    link: "Explore Her Health education",
    risks: ["capacity", "access"],
  },
  story: {
    label: "Household · selected story",
    goal: "",
    asset:
      "Preserve the household’s choices and the existing providers’ authority.",
    usual: "Use the current providers and community supports.",
    staff: "One person checks the handoff using existing tools.",
    added:
      "Keep the goal and unresolved questions visible when responsibility changes.",
    measure:
      "Person-confirmed help over all requests due for review. Track burden separately.",
    decision: "Who can verify the next step with the household?",
    source:
      "https://www.cms.gov/priorities/innovation/data-and-reports/2026/ahc-final-report",
    evidence: "CMS · navigation and capacity evaluation",
    tool: "/#panorama-stories",
    link: "Explore household stories",
    risks: ["capacity"],
  },
  custom: {
    label: "Another problem · design your own test",
    goal: "",
    asset: "",
    usual: "",
    staff: "",
    added: "",
    measure: "",
    decision:
      "Which assumption would change this decision? Who has authority to check it?",
    source: "",
    evidence:
      "Supply the local evidence and confirm its relevance before acting.",
    tool: "/decision-lab",
    link: "Explore the decision lab",
    risks: [],
  },
} as const;
export type Setting = keyof typeof settings;
export const barriers = {
  schedule: [
    "Schedules conflict",
    "A connection is missed",
    "A shift or visit is lost",
    "Household stability may weaken",
    "Check conflicting times before the next trip",
    "Navigator checks an alternative time and confirms it with the person.",
  ],
  capacity: [
    "No capacity",
    "Wait grows",
    "Another service is delayed",
    "Backlog may increase across partners",
    "Queue exceeds the agreed review date",
    "Receiving lead reports availability. Sending owner checks alternatives and logs unmet demand.",
  ],
  access: [
    "Language or digital access",
    "Instructions are missed",
    "The person repeats intake",
    "People may stop seeking help",
    "Abandoned step or request for assistance",
    "Offer a qualified interpreter, phone or accessible print route and check understanding.",
  ],
  costs: [
    "Unexpected cost",
    "A plan becomes unaffordable",
    "Another essential expense is deferred",
    "Financial pressure may recur",
    "Person reports a fee or travel burden",
    "Confirm the full cost before commitment and offer affordable choices.",
  ],
  relocation: [
    "Move or transition",
    "Service area changes",
    "Responsibility becomes unclear",
    "Continuity may break",
    "New location or transition reported",
    "Recheck scope and permission. Original owner follows up until a new owner accepts.",
  ],
} as const;
export type Barrier = keyof typeof barriers;
export function interactions(ids: Barrier[]) {
  const has = (a: Barrier, b: Barrier) => ids.includes(a) && ids.includes(b);
  return [
    has("schedule", "capacity") &&
      "A later opening can conflict with pickup. Verify both times together before counting the option as usable.",
    has("access", "capacity") &&
      "A callback queue can exclude people who need language support. Reserve a supported contact window.",
    has("costs", "schedule") &&
      "A cheaper option may cost a shift. Compare time away and travel expense with the person.",
    has("relocation", "access") &&
      "A move can interrupt messages. Check the preferred language and channel again before transfer.",
    has("relocation", "capacity") &&
      "Confirm receiving capacity before ending the old arrangement.",
  ].filter((v): v is string => typeof v === "string");
}
export function selectSupport(id: CouncilStakeholderId) {
  const detail = perspectiveDetail(id);
  return {
    role: findCouncilStakeholder(id)!,
    detail,
    tools: CHANNELS.filter((c) => detail.channels.includes(c.id)),
  };
}
export function storyGoal(id: string) {
  return (findCouncilJourney(id) ?? COUNCIL_JOURNEYS[0]).context;
}
export function suggest(question: string) {
  const route = routeFirstContact(question);
  const risks: Barrier[] = [];
  if (route.need?.kind==="pickup"||route.need?.kind==="ride"||/shift|schedule|childcare|transport|ride|horario|turno/i.test(question))
    risks.push("schedule");
  if (route.need?.kind==="payroll"||/cost|fee|budget|money|afford|precio|dinero/i.test(question))
    risks.push("costs");
  if (/wait|capacity|backlog|queue|delay|espera/i.test(question))
    risks.push("capacity");
  if (/language|internet|accessib|translation|phone|idioma/i.test(question))
    risks.push("access");
  if (/\b(?:relocat\w*|mudanza|me mude|(?:moving|moved) (?:to|from|house|home|away|out|across)|(?:we|i) (?:just )?moved[.!?]?$)/i.test(question)) risks.push("relocation");
  return { route, risks };
}
export const rehearsal = {
  start: {
    text: "Choose a person responsible for checking back. No information has been sent.",
    next: ["request", "withdraw"],
  },
  request: {
    text: "Await acknowledgment. The sending owner still holds responsibility.",
    next: ["accept", "miss", "withdraw"],
  },
  accept: {
    text: "The receiver agrees to help. Check whether service was actually delivered.",
    next: ["deliver", "miss", "withdraw"],
  },
  miss: {
    text: "The original owner checks a fallback and a new deadline. Record unmet demand if none exists.",
    next: ["request", "withdraw"],
  },
  deliver: {
    text: "Ask the person if their original goal was met. Delivery alone cannot establish benefit.",
    next: ["benefit", "reopen", "withdraw"],
  },
  benefit: {
    text: "The fictional person reports benefit. Check durability at follow-up. There is no independent verification.",
    next: ["reopen", "withdraw"],
  },
  reopen: {
    text: "Keep the unmet goal visible. Reassess constraints and assign a new check.",
    next: ["request", "withdraw"],
  },
  withdraw: {
    text: "Stop this rehearsal. In practice the authorized operator must confirm revocation separately.",
    next: [],
  },
} as const;
export type Stage = keyof typeof rehearsal;
export const actions: Record<Stage, string> = {
  start: "Start",
  request: "Model a request",
  accept: "Receiver accepts",
  miss: "No reply or no capacity",
  deliver: "Service delivered",
  benefit: "Person reports benefit",
  reopen: "Need persists",
  withdraw: "Permission withdrawn",
};
export function advance(history: Stage[], next: Stage): Stage[] {
  const allowed: readonly Stage[] = rehearsal[history[history.length - 1]].next;
  return allowed.includes(next) ? [...history, next] : history;
}
export type Estimate = { cost: string; count: string };
export const alternatives = [
  "Current service",
  "Staff change alone",
  "Staff change plus Panorama",
  "Desired feasible state",
];
export function compare(inputs: Estimate[], eligible: string, value: string) {
  const money = (s: string) =>
    /^\d{1,10}(\.\d{1,2})?$/.test(s.trim()) ? Number(s) : NaN;
  const count = (s: string) => (/^\d{1,7}$/.test(s.trim()) ? Number(s) : NaN);
  const n = count(eligible),
    v = money(value);
  const rows = inputs.map((x) => ({
    cost: money(x.cost),
    count: count(x.count),
  }));
  if (
    rows.length !== 4 ||
    !(n > 0) ||
    rows.some((x) => !Number.isFinite(x.cost) || !(x.count <= n)) ||
    (value.trim() && !Number.isFinite(v))
  )
    return null;
  return [0, 1].map((i) => {
    const cost = rows[2].cost - rows[i].cost,
      extra = rows[2].count - rows[i].count;
    const net = Number.isFinite(v) ? extra * v - cost : null;
    return {
      against: alternatives[i],
      cost,
      extra,
      points: (extra * 100) / n,
      per: extra > 0 ? cost / extra : null,
      net,
      roi: net !== null && cost > 0 ? (100 * net) / cost : null,
    };
  });
}

// Involvement is conditional. A perspective never implies a referral or access.
const decisions: Record<CouncilStakeholderId, [string, string, string]> = {
  family: ["Which shift and pickup times must both work for you?", "What one practical change would you choose after class?", "How would you like the practice to reach you if the visit falls through?"],
  care: ["If a visit conflicts with pickup, which alternative can the team offer?", "If requested, can care scheduling protect time for learning?", "Who checks that the parent received and understood the next step?"],
  research: ["Could a timetable change explain higher shift attendance?", "How will we separate coaching effects from software effects?", "How will we distinguish an undocumented visit from a missed one?"],
  implementation: ["Which dispatch or pickup check can replace a repeat call?", "Who owns the check-in after the facilitator leaves?", "Which existing queue can receive status without double entry?"],
  hospital: ["Could a discharge schedule strand a caregiver after pickup closes?", "Can existing community education support a voluntary class?", "Which team owns an unanswered transfer back to primary care?"],
  community: ["Can a provider hold a place until the return ride is confirmed?", "How many learners can coaches call back in their preferred language?", "Can the partner return a minimal status before the practice deadline?"],
  payer: ["Is a proposed ride actually covered for this purpose?", "Is an education benefit relevant and confirmed before suggesting it?", "Which follow-up costs remain with the family after coverage?"],
  policy: ["Which service hours repeatedly conflict with shift work?", "Does a documentation rule prevent participation without a bank account?", "Which rule creates repeat intake between settings?"],
  funder: ["Would funding extended pickup hours solve more missed shifts?", "How many additional actions justify renewal beyond coaching alone?", "Can the practice sustain follow-up after pilot support ends?"],
  "school-employer": ["Could flexible start times make the return trip feasible?", "Can a learner attend without losing wages or coursework?", "Can the parent protect time for a visit without sharing a diagnosis?"],
  veterans: ["If requested, can an eligible veteran use a local mobility service?", "Which voluntary transition benefit fits the learner’s chosen skill?", "Who confirms a requested transfer between veteran and community care?"],
  chw: ["Can you verify both legs of the trip before Maya leaves?", "What would make the first action possible without a smartphone?", "Who will try the agreed alternate channel after a missed call?"],
  "primary-care": ["If relevant, can a visit move without disrupting work or pickup?", "Would the learner welcome an education resource outside the visit?", "Who reviews an unresolved follow-up within the clinic’s window?"],
  specialist: ["If needed, can specialty scheduling accommodate travel time?", "Is there any requested specialty role in this class at all?", "How does the referring team learn whether the consult occurred?"],
  nursing: ["If care is involved, is the return schedule understood?", "If invited, can teaching use the learner’s preferred format?", "How will the parent explain the plan back in their own words?"],
  dentist: ["If dental care is requested, is the last trip home feasible?", "Did the learner request help understanding a dental estimate?", "If a dental concern was raised, who confirms connection?"],
  vision: ["Can Maya read the route and pickup details in her chosen format?", "Can the workbook be used at high magnification?", "Can the parent access the follow-up instructions in a usable format?"],
  pharmacist: ["If requested, can collection fit around the final bus?", "Is help understanding a medicine expense actually wanted?", "Who receives an unresolved access question from the pharmacy?"],
  rehab: ["If relevant, can the full trip accommodate mobility needs?", "Does the class format support requested participation breaks?", "If therapy is indicated, who checks that the site is accessible?"],
  "home-health": ["If already arranged, does the home visit fit the work schedule?", "Is a home-based learning accommodation wanted without involving care staff?", "Can the agency accept a requested visit within the agreed window?"],
  behavioral: ["Would Maya like support with stress from repeated missed connections?", "Does the learner want a private alternative to discussing finances in class?", "If support is requested, who checks that contact was welcome?"],
  "social-worker": ["Which childcare backup is both affordable and acceptable?", "Would benefits navigation help the chosen action without sharing balances?", "Who can resolve a requested childcare barrier before the visit?"],
  transport: ["Can the return route reach pickup even with a missed transfer?", "Will the last bus run after the seminar ends?", "Who confirms the ride home if the appointment runs late?"],
  school: ["Can the authorized pickup arrangement work after a delay?", "Can a learner complete the activity without internet at home?", "How can a child’s routine continue during the parent’s visit?"],
  employer: ["Would a different shift start remove the conflict?", "Can paid learning time be offered without collecting financial details?", "Can requested leave be arranged with minimum disclosure?"],
  technology: ["How will a stale route update be detected before departure?", "Can a sponsor see aggregate results without seeing learner records?", "How will duplicate or late status messages be reconciled?"],
  "public-health": ["Do repeated travel barriers cluster without identifying households?", "Which language group is missing from the follow-up denominator?", "Whose follow-up worsened despite better overall completion?"],
  other: ["What local authority can resolve the timing conflict?", "What responsibility do you have after the seminar?", "Which part of continuity can you verify with permission?"],
};
export function decisionPrompt(setting: Setting, id: CouncilStakeholderId, house: string) {
  const role = selectSupport(id).role;
  if (setting === "story") return role.questions[(findCouncilJourney(house) ?? COUNCIL_JOURNEYS[0]).id];
  if (setting === "custom") return role.decision;
  return decisions[id][setting === "austin" ? 0 : setting === "learning" ? 1 : 2];
}
