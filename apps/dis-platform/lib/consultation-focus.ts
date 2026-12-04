/**
 * Public DIS use-case choices: one shared catalog for card navigation and
 * the consultation's starting guidance. No research, council call, consent,
 * submission, or private record is triggered by choosing a focus area.
 */
export const CONSULTATION_FOCUS_AREAS = [
  {
    id: "funding-contracts",
    title: "Funding & contracts",
    description: "Find requirements, test eligibility, identify missing evidence, and shape a credible proposal.",
    guidance: "Describe the funding or contracting decision. DIS can help investigate eligibility, deadlines, competitive fit and evidence gaps before proposing a course of action.",
    examples: [
      "What funding or contracting opportunities match our verified capabilities, and what gaps must we close?",
      "How should we evaluate an RFP, compare whether to bid, and plan a compliant response?"
    ]
  },
  {
    id: "research-healthcare",
    title: "Research & healthcare",
    description: "Connect published science with people, implementation barriers, and measurable outcomes.",
    guidance: "Start with the research or implementation question, affected people, setting and outcome. Keep clinical and ethical decisions under qualified human authority.",
    examples: [
      "What evidence supports this proposed intervention, and how could we evaluate adoption and outcomes?",
      "How do we investigate barriers to implementing an evidence-informed program in a local setting?"
    ]
  },
  {
    id: "clinical-health-systems",
    title: "Healthcare & clinical systems",
    description: "Investigate healthcare delivery, prevention, mental health, quality, access, and health-system implementation.",
    guidance: "Describe the care or health-system problem, setting, population, decision authority, outcomes, and authorized evidence. DIS cannot inspect patient records, screen individuals, or make clinical decisions without independently verified purpose-specific permissions and qualified human oversight.",
    examples: [
      "How could a health system improve preventive care access, behavioral health continuity, and equitable outcomes using verified evidence?",
      "What implementation barriers, workforce needs, safeguards, and measured outcomes matter when redesigning a clinical service?"
    ]
  },
  {
    id: "social-health",
    title: "Social health & whole-person care",
    description: "Explore housing, food, transportation, connection, family support, benefits, and community safety alongside health.",
    guidance: "Start with the people, place, life circumstances, resources, social needs, stakeholders, and actual outcomes. Explore options through approved aggregate evidence and human-reviewed methods; individual service histories, screenings, referrals, and client files are not automatically shared.",
    examples: [
      "How can housing, food access, transportation, and community partnerships influence preventable health burdens?",
      "How should we coordinate trusted social-care navigation with clinical teams and measure reach, referrals, uptake, and outcomes?"
    ]
  },
  {
    id: "research-universities",
    title: "Universities, research & implementation",
    description: "Investigate difficult questions, compare methods, locate research gaps, and plan evidence-to-practice evaluation.",
    guidance: "Define the scientific or societal problem, the people and settings involved, competing hypotheses, and the evidence needed. DIS can structure a convergence research and implementation plan; no institution is represented as a partner without agreement.",
    examples: [
      "How could we design a multidisciplinary research and implementation study to reduce community health disparities?",
      "What would a defensible university-community research collaboration need to measure, validate, implement and sustain?"
    ]
  },
  {
    id: "software-technology",
    title: "Software & technology",
    description: "Investigate an existing system before deciding whether to repair, integrate, redesign, or build.",
    guidance: "Describe what people need the system to accomplish, what currently happens and where the gaps are. Evaluate existing code and tools before recommending changes.",
    examples: [
      "How should we diagnose this platform's problems before deciding to repair, integrate, or rebuild?",
      "What evidence and acceptance tests would demonstrate that a proposed software change really works?"
    ]
  },
  {
    id: "enterprise-leadership",
    title: "Enterprise & leadership",
    description: "Examine organizational capability, customers, employees, market forces, branding, and execution.",
    guidance: "Describe the organization's objective, stakeholders, constraints and operating environment. Investigate alternatives and define accountable measures before acting.",
    examples: [
      "How can our organization improve service delivery while measuring adoption, cost and sustainability?",
      "What are the strategic options and implementation risks of entering a new market?"
    ]
  },
  {
    id: "policy-community",
    title: "Policy & community",
    description: "Evaluate competing interests, second-order consequences, feasibility, equity, and public value.",
    guidance: "Describe the community question, who is affected, and who holds decision authority. Evaluate evidence and dissent without presenting simulations as real stakeholder views.",
    examples: [
      "How could we assess a community policy's benefits, costs, unintended effects and equitable outcomes?",
      "What do different affected groups need us to investigate before proposing a local intervention?"
    ]
  },
  {
    id: "everyday-learning",
    title: "Learning & everyday decisions",
    description: "Explore an unfamiliar topic with the depth and perspectives that fit the question.",
    guidance: "Start with your real question. DIS will help distinguish established facts, competing explanations, uncertainties and possible next steps.",
    examples: [
      "How can I compare three possible approaches to a difficult decision using reliable evidence?",
      "What should I investigate, measure and revisit while learning a new skill?"
    ]
  }
] as const;

export type ConsultationFocusId = (typeof CONSULTATION_FOCUS_AREAS)[number]["id"];
export type ConsultationFocusArea = (typeof CONSULTATION_FOCUS_AREAS)[number];

export function findConsultationFocus(id: string | null): ConsultationFocusArea | null {
  return CONSULTATION_FOCUS_AREAS.find(area => area.id === id) ?? null;
}

export function consultationFocusHref(id: ConsultationFocusId): string {
  return "/?focus=" + encodeURIComponent(id) + "#consult";
}


/** Discipline-level assurance plans, distinct from industry starting points.
 * These are candidate methods and required evidence, not completed checks,
 * actual stakeholder participation, regulatory certification or tool execution.
 * Existing IRON/ISS-EBEAS and stronger domain controls remain authoritative.
 */
export type DisciplineAssuranceProfile = {
 id:string; title:string; groups:readonly string[]; stakeholders:string;
 evidence:string; methods:string; execution:string; pressure:string;
 acceptance:string; sustainment:string;
};
export const DISCIPLINE_ASSURANCE_PROFILES:readonly DisciplineAssuranceProfile[]=[
 {id:"software",title:"Software engineering & architecture",groups:["Engineering","Design","Science"],
 stakeholders:"End users, developers, operators, administrators, maintainers, accessibility and security reviewers.",
 evidence:"Canonical source, exact revision, architecture and dependency inventory, actual journeys, failure and deployment receipts.",
 methods:"IRON-ENG-001 and ISS-EBEAS including UCD, threat modeling, unit/integration/contract, accessibility, load, recovery and browser testing.",
 execution:"Assign builder, authorized owner reviewer and evidence-verification methods; reproduce, repair, regression-test, rehearse rollback, merge qualified SHA, publish and witness actual behavior.",
 pressure:"Preserve the full engineering doctrine: Playwright, HoundDog, Bugbot and validated GitHub tools; at least three batches of 100 each in live and simulated conditions; first-attempt 99.9% per required batch/environment; zero critical failures.",
 acceptance:"Existing protected engineering, owner or authorized reviewer acceptance, human experience, security, provenance and deployment gates. No certification from static checks alone.",
 sustainment:"Weekly advisory review and validated patch cycle; urgent applicable threats immediately; monitor regressions, cost, availability, recovery and real experience."},
 {id:"security",title:"Cybersecurity, privacy & resilience",groups:["Engineering","Strategy","Civic"],
 stakeholders:"Data subjects, security and privacy leads, incident responders, service owners, administrators, assurance reviewers.",
 evidence:"Asset and data-flow inventory, scoped identities, threat model, actual dependency versions, applicable advisories, authorization and recovery receipts.",
 methods:"Zero-trust and least-privilege design, defensive threat modeling, privacy impact review, validated scans and authorized denial/recovery testing.",
 execution:"For customer websites, establish verified asset-owner authorization, exact scope, allowed tests, limits and separate write approval before active assessment or remediation. Public access permits normal nonintrusive observation, not scanning. Reduce unnecessary endpoints and credentials while preserving isolation; assign remediation, test safe patches in authorized environments, stage recovery and verify deployment. Keep sensitive test details private while disclosing risk, evidence, limitations and remediation verification to the customer.",
 pressure:"Exercise unauthorized access, isolation failures, outages, stale feeds, consent revocation and supplier disruption in authorized environments.",
 acceptance:"Zero unresolved critical security/privacy failures, evidence of scoped access and recovery, owner or authorized reviewer acceptance; retain stronger software-specific controls.",
 sustainment:"Review NSA, CISA KEV, NVD, GitHub Advisories, OSV and relevant vendor notices weekly and urgent applicable findings promptly; verify remediation against actual inventory."},
 {id:"science",title:"Scientific research & publication",groups:["Science","Philosophy","Communication"],
 stakeholders:"Researchers, methods experts, editors, peer reviewers, participants, affected communities, ethics authorities and implementers.",
 evidence:"Original studies and data provenance, methods and analysis versions, journal scope and actual author/reviewer requirements, ethics permissions and limitations.",
 methods:"Fit-for-purpose study design, instrument validation, systematic evidence appraisal, competing hypotheses, reproducibility and appropriate reporting guidance.",
 execution:"Frame question and estimand, inspect evidence, register protocol as appropriate, resource analysis, reproduce findings, draft, challenge evidence, review under owner authority and correct.",
 pressure:"Blind critique where feasible, alternative explanations, sensitivity analysis, missing data, subgroup and external-validity challenges, reader comprehension and editorial rejection scenarios.",
 acceptance:"Traceable material claims, reproducible analysis, appropriate method and uncertainty, applicable reporting/ethics compliance, owner review and any externally required qualified disciplinary review. Publication is a separate external outcome.",
 sustainment:"Monitor evidence changes, corrections, replication, citations, implementation uptake and transferability; revise or retract unsupported claims."},
 {id:"contracts",title:"Funding, proposals & procurement",groups:["Business","Civic","Strategy","Science"],
 stakeholders:"Program officials, procurement or grant administrators, technical/financial evaluators, partners, implementers and beneficiaries.",
 evidence:"Current official opportunity and amendments, eligibility, actual evaluation factors, budget instructions, capability evidence and authorized commitments.",
 methods:"Compliance crosswalk, bid/no-bid, evaluator-role analysis, cost realism, evidence-to-claim review, implementation readiness and independent red team.",
 execution:"Identify fit and requirements, assign capture roles, plan resources and delivery, draft, rehearse review/meeting, correct, obtain exact-version approval before authorized submission.",
 pressure:"Disqualifying omissions, adverse reviewer interpretations, limited staff or budget, changed requirements, delivery failure, competing proposals and post-award obligations.",
 acceptance:"No unresolved mandatory eligibility/compliance/authority or integrity failure; criterion-by-criterion evidence and owner or authorized reviewer acceptance. Score is not a win probability; receipt is not award.",
 sustainment:"Track amendments, debriefs, decisions, delivery milestones and lessons without mixing clients or entities."},
 {id:"business",title:"Business, customer experience & commercialization",groups:["Business","Design","Communication","Strategy"],
 stakeholders:"Customers, purchasers, users, nonusers, employees, channel partners, competitors, investors and maintainers.",
 evidence:"Actual discovery interviews and observed behavior, market alternatives, operational capacity, costs, pricing assumptions and customer feedback.",
 methods:"Journey mapping, segmented discovery, value proposition and business-model experiments, unit economics, adoption analysis and scenario comparison.",
 execution:"Define unmet need, validate problem and demand, compare alternatives, design a pilot, resource operations, set accountable milestones and learn.",
 pressure:"Low adoption, procurement friction, price sensitivity, churn, competitor response, service interruption and cost or demand shocks.",
 acceptance:"Evidence-supported customer need and testable value, viable delivery assumptions, pre-agreed pilot metrics, transparent uncertainty and independent challenge.",
 sustainment:"Review conversion, retention, burden, delivery cost, customer outcomes, feedback and emerging substitutes."},
 {id:"health",title:"Healthcare & public health",groups:["Science","Civic","Education","Design"],
 stakeholders:"Patients, caregivers, clinicians, community workers, administrators, payers, researchers and affected populations.",
 evidence:"Applicable clinical/public-health guidance, local care pathways, validated measures, aggregate access/outcome data and authorized stakeholder evidence.",
 methods:"Evidence appraisal, implementation determinants and fidelity, workflow analysis, equity assessment, safety review and qualified human oversight.",
 execution:"Map access and care handoffs, identify local barriers, protect clinical authority and privacy, resource and rehearse an authorized intervention, evaluate outcomes.",
 pressure:"Access barriers, workforce limitations, unequal reach, missing follow-up, burden, inaccurate measures and unintended harms; use safe scenarios.",
 acceptance:"Qualified review, applicable privacy/ethics and safety controls, context-appropriate measures and evidence of implementation; no clinical benefit claim without outcome evidence.",
 sustainment:"Track reach, adoption, fidelity, equity, balancing measures, patient experience and sustained service performance."},
 {id:"manufacturing",title:"Manufacturing, workforce & logistics",groups:["Engineering","Business","Education","Strategy"],
 stakeholders:"Operators, trainees, instructors, maintenance, safety, quality, engineering, logistics, suppliers and production leadership.",
 evidence:"Actual manuals/SOP revisions, process and equipment maps, authorized operational data, competency requirements and downtime/quality records.",
 methods:"Process mapping, root-cause and failure-mode analysis, training task analysis, capacity and quality measurement, simulation with validated limits.",
 execution:"Identify bottlenecks and causes, resource people/equipment, rehearse in safe settings, coordinate handoffs, pilot corrective actions and verify at the worksite.",
 pressure:"Demand variation, equipment or supplier failure, staffing gaps, training transfer, changeover and recovery scenarios; no unsafe live fault injection.",
 acceptance:"Authorized safety and quality criteria, observed task performance, evidence of process change verified against the actual measure; no invented credential or ROI.",
 sustainment:"Track safety, downtime, defects, time-to-competency, preventive maintenance, supply continuity and lessons across sites."},
 {id:"education",title:"Education, learning & workforce development",groups:["Education","Science","Design","Civic"],
 stakeholders:"Learners, instructors, families, administrators, employers, accessibility specialists and curriculum reviewers.",
 evidence:"Learning objectives, actual curriculum and competencies, learner context, valid assessments, participation and applicable privacy requirements.",
 methods:"Task and curriculum crosswalk, learning-science-informed design, assessment validity, accessibility, formative feedback and transfer evaluation.",
 execution:"Map learner journeys and prior knowledge, prepare instructors/resources, rehearse instruction, pilot assessments, remediate and monitor transfer.",
 pressure:"Novice misunderstanding, inaccessible content, assessment bias, low participation, limited equipment, curriculum drift and failure to transfer learning.",
 acceptance:"Demonstrated alignment and valid assessment evidence, protected learners, independently assessed usability and learning; no unsupported accreditation or placement claims.",
 sustainment:"Track learning, retention, equity, instructor capacity, competency currency and feedback from actual workplaces."},
 {id:"policy",title:"Public policy, community & governance",groups:["Civic","Strategy","Science","Communication"],
 stakeholders:"Affected residents and nonusers, communities, frontline workers, agencies, oversight bodies and authorized decision-makers.",
 evidence:"Actual policies and legal authority, local demographics/resources, administrative data, budget, meeting records and consented community perspectives.",
 methods:"Institutional and systems mapping, participatory inquiry, policy comparison, distributional effects, feasibility and implementation evaluation.",
 execution:"Establish authority and public value, map actors and obligations, compare alternatives, coordinate participation, resource a reversible pilot and report outcomes.",
 pressure:"Unequal burdens, resistance, unintended incentives, resource and political change, service displacement, implementation gaps and alternative explanations.",
 acceptance:"Documented legal/decision boundary, meaningful stakeholder review, defensible evidence, equity/safety and approved implementation plan; adoption and effects verified separately.",
 sustainment:"Track service outcomes, distributional effects, complaints, transparency, budget, changes in law and accountability."},
 {id:"finance",title:"Finance, economics & resource stewardship",groups:["Business","Science","Strategy"],
 stakeholders:"Accountable budget owners, beneficiaries, finance professionals, operating teams, auditors and funding authorities.",
 evidence:"Authorized accounts and cost records, assumptions, applicable restrictions, actual cash-flow and resource obligations, alternatives and uncertainty.",
 methods:"Budget and cost modeling, sensitivity/scenario analysis, opportunity cost, affordability, controls and independent reconciliation.",
 execution:"Establish baseline and resource constraints, evaluate scenarios and tradeoffs, assign approval and monitoring, plan contingencies and verify recorded outcomes.",
 pressure:"Revenue and expense shocks, delayed funding, cost escalation, liquidity pressure, double counting, unrealistic assumptions and funding restrictions.",
 acceptance:"Reconciled arithmetic, disclosed assumptions, appropriate risk and legal boundaries, reviewed affordability and authorized decisions; no guaranteed return.",
 sustainment:"Monitor budget variance, reserves, obligations, cost-effectiveness, actual outcomes and adaptation triggers."},
 {id:"environment",title:"Environment, infrastructure & emergency resilience",groups:["Engineering","Science","Civic","Strategy"],
 stakeholders:"Residents, infrastructure operators, responders, local authorities, maintainers, vulnerable populations and environmental scientists.",
 evidence:"Authoritative observations and forecasts with times and scope, asset maps, local plans, validated sensors, service dependencies and affected communities.",
 methods:"Hazard and exposure analysis, systems dependency mapping, uncertainty/calibration review, continuity planning and safe exercises.",
 execution:"Define mission and human authority, reconcile observations and sources, resource preparedness and recovery, exercise communications and assess actual outcomes.",
 pressure:"Stale/conflicting sources, loss of connectivity, cascading service interruptions, false alarms, resource limitations and recovery delays.",
 acceptance:"Validated source scope, clear uncertainty and authority, qualified safety review, tested continuity and accessible communications; no unverified forecast or automated alert activation.",
 sustainment:"Monitor source freshness, preparedness, incident lessons, asset maintenance, exposure changes and recovery capacity."},
 {id:"strategy",title:"Strategy, futures & implementation",groups:["Strategy","Science","Business","Civic"],
 stakeholders:"Decision owners, implementing teams, partners, affected people, resource holders, experts and independent challengers.",
 evidence:"Historical and current conditions, documented goals, dependencies, competing explanations, constraints, stakeholder signals and baseline outcomes.",
 methods:"DIS and MAP–GAP, SALP, UCD, implementation science, environmental preparation, PESTLE (political, economic, social, technological, legal, environmental), SWOT (evidence-backed strengths, weaknesses, opportunities and threats), scenario planning, competing hypotheses, action-reaction-counteraction and adaptive evaluation.",
 execution:"Compare plausible courses of action, define indicators and triggers, assign owners/resources, rehearse contingencies, implement authorized steps and learn.",
 pressure:"Assumption failure, changing objectives, adverse responses, second/third-order consequences, opportunity costs, delayed effects and day-after-success burdens.",
 acceptance:"Traceable assumptions, alternative/no-action comparison, credible resources and triggers, independent challenge and explicit owner authority; forecasts remain conditional.",
 sustainment:"Review observations against forecasts, recalibrate, track handoffs and successors, preserve lessons and re-map changed conditions."},
 {id:"communications",title:"Communications, meetings & stakeholder experience",groups:["Communication","Design","Brand","Civic","Business"],
 stakeholders:"Audience, reviewers, readers, decision-makers, presenters, operators, affected groups and communication/accessibility specialists.",
 evidence:"Actual purpose, agenda and recipient requirements, verified claims, audience discovery, channel constraints, feedback and exact artifact version.",
 methods:"Stakeholder journey and teach-back, audience analysis, role-based review, message comprehension, meeting rehearsal, accessibility and source verification.",
 execution:"Understand audience and decision, tailor artifact and channel, rehearse questions/objections, review final version under owner authority, obtain approval and verify handoffs.",
 pressure:"First-impression misunderstanding, competing interpretations, inaccessible format, unanswered questions, contradictory evidence, time constraints and delivery failure.",
 acceptance:"Accurate, accessible, source-supported and owner-reviewed or authorized-reviewer-reviewed artifact; real recipient comprehension/feedback and delivery remain distinct from preparation.",
 sustainment:"Track actual feedback, decisions, commitments, follow-through, corrections and future stakeholder needs."}
] as const;

export function buildDisciplineAssurancePlan(ids:readonly string[]|null){
 const all=ids===null;
 if(!all&&(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!DISCIPLINE_ASSURANCE_PROFILES.some(p=>p.id===id))))throw new Error("Select valid discipline profiles.");
 const profiles=all?DISCIPLINE_ASSURANCE_PROFILES:DISCIPLINE_ASSURANCE_PROFILES.filter(p=>ids.includes(p.id));
 return {profiles,mode:all?"ALL_CONSIDERED":"USER_SELECTED",councilGroups:[...new Set(profiles.flatMap(p=>p.groups))].sort(),
   state:"PLANNING_NOT_EXECUTED" as const,
   mandatoryControls:["Environmental preparation and stakeholder journey","Evidence integrity, privacy, safety and human authority","MAP–GAP, SALP and competing explanations","Plan, resource, rehearse and execute","Adversarial challenge, correction and exact-version retest","Owner may be sole human reviewer; standing merge authorization is not evidence of actual review","Measure outcomes, downstream consequences and sustainment"]};
}
