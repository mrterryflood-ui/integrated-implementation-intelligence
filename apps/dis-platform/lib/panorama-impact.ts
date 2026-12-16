import {
  COUNCIL_JOURNEYS,
  findCouncilJourney,
  findCouncilStakeholder,
  perspectiveDetail,
  type CouncilStakeholderId,
} from "./council-stakeholder-journeys";
import { CHANNELS } from "./panorama-channels";
import { routeFirstContact } from "./panorama-first-contact";

export const settings = {
  austin: {
    label: "Austin · getting to work",
    goal: "Maya wants to keep her shift and collect Lucy on time.",
    asset:
      "Keep the City’s mobility index, existing childcare providers and CapMetro trip planning. Tract estimates cannot establish Maya’s circumstances.",
    usual: "Use the existing childcare and travel referrals.",
    staff: "A navigator checks shift, pickup and return times together.",
    added: "Keep one plan with a named fallback if the connection fails.",
    measure:
      "Shifts reached among planned shifts over 30 days, by voluntary report. Also count repeat contacts and staff minutes.",
    decision:
      "Which schedule or service gap should the City and a resident advisor examine together?",
    source: "https://www.austintexas.gov/equity-inclusion/economic-mobility",
    evidence: "City of Austin · economic mobility framework",
    tool: "/austin#austin-choices",
    link: "Explore Austin support options",
    risks: ["schedule", "capacity"],
  },
  learning: {
    label: "Community investment · applying a skill",
    goal: "A learner wants to use a new skill after the seminar without disclosing account balances.",
    asset:
      "Retain the seminar, coaches, community organizations and existing financial education. Keep individual records separate from sponsor reporting.",
    usual: "Continue the current seminar and its existing follow-up.",
    staff: "Offer a coach check-in at a time the learner chooses.",
    added:
      "Track a chosen action and a missed check-in with permission. Share only approved aggregate results.",
    measure:
      "One verified action by day 90 per enrolled participant. Separate household, business and nonprofit cohorts. Also count opt-outs and staff hours.",
    decision:
      "Would the sponsor fund continued coaching, a different process or both? Confirm eligible activity and geography with the bank.",
    source: "https://www.frostbank.com/corporate-citizenship/Community-Service",
    evidence: "Frost · existing community programs",
    tool: "/planning?view=implementation",
    link: "Explore implementation planning (sign-in may be required)",
    risks: ["access", "schedule"],
  },
  care: {
    label: "Primary care · follow-up",
    goal: "A parent wants to complete a clinic-requested follow-up without repeating their story.",
    asset:
      "Keep clinical decisions, escalation and documentation with the treating practice. Use Her Health for preparation. Research participation requires separate approval.",
    usual: "Use the clinic’s existing outreach and scheduling process.",
    staff:
      "A navigator checks barriers and confirms who is responsible for the next contact.",
    added:
      "Test whether returning a minimal service status to the existing queue saves re-entry and identifies unresolved needs.",
    measure:
      "Follow-up documented within the clinic-defined window over all eligible episodes. Measure staff minutes and patient understanding independently.",
    decision:
      "Can a practice improve follow-through without adding another inbox? Agree on the outcome with patients and staff.",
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
  if (/shift|schedule|childcare|transport|ride|horario|turno/i.test(question))
    risks.push("schedule");
  if (/cost|fee|budget|money|afford|precio|dinero/i.test(question))
    risks.push("costs");
  if (/wait|capacity|backlog|queue|delay|espera/i.test(question))
    risks.push("capacity");
  if (/language|internet|accessib|translation|phone|idioma/i.test(question))
    risks.push("access");
  if (/moving|moved|relocat|mudanza/i.test(question)) risks.push("relocation");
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
