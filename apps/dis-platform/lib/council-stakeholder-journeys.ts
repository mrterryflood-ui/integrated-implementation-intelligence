/** Fictional decision prompts, never patient records, stakeholder testimony or outcomes. */
export type CouncilJourneyId = 'marcus' | 'danielle' | 'bennetts';
export type CouncilStakeholderId = 'family' | 'care' | 'research' | 'implementation' | 'hospital' | 'community' | 'payer' | 'policy' | 'funder' | 'school-employer' | 'veterans';

export type CouncilJourney = Readonly<{
  id: CouncilJourneyId;
  title: string;
  context: string;
  questionContext: string;
  questionLimits: string;
  unknowns: string;
  risk: string;
  ideal: string;
  feasible: string;
  nextObservation: string;
}>;

export const COUNCIL_JOURNEYS: readonly CouncilJourney[] = [
  {
    id: 'marcus', title: 'Marcus · Jackson, Mississippi',
    context: 'Marcus is a fictional 45-year-old Black man with low income and no insurance. He has had visible blood in his urine for six months and a severe toothache.',
    questionContext: 'Fictional: Marcus, 45, a low-income uninsured Black man in Jackson, has had blood in his urine for six months and severe toothache.',
    questionLimits: 'Causes, access and outcomes unknown; no shared cause assumed.',
    unknowns: 'Causes, clinical findings, care access, personal priorities and outcomes are unknown. The two symptoms do not establish a shared cause.',
    risk: 'If each service sees only its own referral, the person may still have to connect medical care, dental care and daily life.',
    ideal: 'Marcus understands the options, chooses what matters to him, and knows who owns each next step.',
    feasible: 'Ask Marcus and the care teams what is needed; identify available services, costs and a person responsible for following up.',
    nextObservation: 'Did the receiving team accept the next step, did care occur, and did Marcus find the help useful? Record these separately.',
  },
  {
    id: 'danielle', title: 'Danielle · Houston, Texas',
    context: 'Danielle is a fictional 26-year-old Black woman, pregnant and married, who recently finished law school and plans to buy her first home. She has a family history of hypertension; testing in this scenario confirms preeclampsia.',
    questionContext: 'Fictional: Danielle, 26, Black, married, pregnant in Houston; new law graduate, first-home plans, family hypertension history, preeclampsia confirmed.',
    questionLimits: 'Severity, gestation, care, insurance and outcomes unknown.',
    unknowns: 'Gestation, severity, blood pressure, laboratory findings, fetal status, treatment, insurance and birth outcome are unknown. Clinical decisions stay with Danielle and qualified clinicians.',
    risk: 'A clinical plan may leave unanswered questions about home, work, costs and who follows up after discharge.',
    ideal: 'Danielle can understand her clinical choices and shape a connected plan for pregnancy, recovery, family and future goals.',
    feasible: 'Have her clinical team define the care plan; ask Danielle which practical supports she wants and who will coordinate them.',
    nextObservation: 'Check that Danielle understands the plan, the receiving team accepts responsibility and follow-up happens; measure clinical and life outcomes separately.',
  },
  {
    id: 'bennetts', title: 'The Bennetts · Connecticut',
    context: 'The Bennetts are a fictional White middle-class family in Connecticut. The father is between jobs and the family is relying on savings. They have three children: one in cheerleading, one with ADHD and one with autism.',
    questionContext: 'Fictional: the White middle-class Bennetts in Connecticut rely on savings while the father is between jobs. Three children: cheerleading, ADHD and autism.',
    questionLimits: 'Each child’s priorities, support needs and coverage unknown.',
    unknowns: 'Town, ages, income, savings, insurance and each child’s priorities and support needs are unknown. Diagnoses do not tell us a child’s strengths, wishes or required support.',
    risk: 'Separate school, care, employment and household plans may demand more coordination than the family can sustain.',
    ideal: 'Each child keeps a voice and valued activities while the family plans a workable transition with the people serving them.',
    feasible: 'Ask each family member what should be protected, confirm current supports and coverage, and agree a manageable sequence of next steps.',
    nextObservation: 'Were agreed supports received, did the family’s workload change, and were each child’s goals respected as circumstances changed?',
  },
];

export type CouncilStakeholder = Readonly<{
  id: CouncilStakeholderId;
  label: string;
  decision: string;
  questions: Readonly<Record<CouncilJourneyId, string>>;
  usefulOutput: string;
  contribution: string;
  authority: string;
  collaborators: string;
  systems: string;
}>;

export const COUNCIL_STAKEHOLDERS: readonly CouncilStakeholder[] = [
  {
    id: 'family', label: 'Individual or family', decision: 'What matters now, and who can help with the next step?',
    questions: {
      marcus: 'How can Marcus prepare a manageable medical, dental and daily-life plan with the people helping him, without assuming the cause of either symptom?',
      danielle: 'What questions can Danielle take to her clinical team, and how can her chosen supports fit her care, recovery, marriage, career and home plans?',
      bennetts: 'How can the Bennetts protect each child’s priorities and needed support while planning their job and savings transition?',
    },
    usefulOutput: 'Plain-language options, questions to ask and proposed next steps with owners, costs and unresolved facts.',
    contribution: 'Your goals, what is difficult, what has helped, consent preferences and corrections to the story.',
    authority: 'You choose your priorities and what to share. Qualified professionals retain clinical, legal and financial responsibilities.',
    collaborators: 'Your chosen supporters, care teams and community organizations; involve children in ways appropriate to them.',
    systems: 'Panorama frames the question; Rosetta adapts the explanation. YourRecords and Thrive can support separately authorized record and service journeys.',
  },
  {
    id: 'care', label: 'Clinician, dentist or care coordinator', decision: 'Which handoff needs a named receiving team and follow-up?',
    questions: {
      marcus: 'How should the medical and dental teams coordinate separate assessments and follow-up around Marcus’s priorities and access constraints?',
      danielle: 'How can the obstetric team and Danielle coordinate a clinician-directed care and follow-up plan with the practical support she chooses?',
      bennetts: 'How can care teams preserve each child’s distinct care needs during the family’s employment transition without assuming loss of coverage?',
    },
    usefulOutput: 'A draft handoff map: clinical responsibility, practical dependencies, missing information and what confirms receipt and follow-through.',
    contribution: 'Clinical judgment, current care plans, available capacity and permissioned evidence of what happened.',
    authority: 'The treating professionals and the person receiving care make clinical decisions. Council output is a review aid, not a treatment order.',
    collaborators: 'The person or family, referring and receiving clinicians, dental services and practical-support coordinators.',
    systems: 'Healthcare services retain clinical responsibility. YourRecords includes Epic sandbox connections; live institutional access and exchange need their own authorization and verification.',
  },
  {
    id: 'research', label: 'Researcher or evaluator', decision: 'What evidence would distinguish the plausible explanations?',
    questions: {
      marcus: 'Which evidence and comparison would test whether added coordination improves care received and person-valued benefit beyond existing services for people facing similar barriers?',
      danielle: 'How could we evaluate coordination around pregnancy and recovery while separating clinical treatment effects, support received and the platform’s added contribution?',
      bennetts: 'What study could evaluate family coordination during employment transitions without treating the three children’s different needs as one outcome?',
    },
    usefulOutput: 'A draft question, competing explanations, source register, comparator and measurement plan with missingness and uncertainty exposed.',
    contribution: 'Original studies, reproducible methods, construct definitions, counterevidence and independent appraisal.',
    authority: 'Researchers and relevant ethics/data authorities approve a study; model agreement does not validate a claim.',
    collaborators: 'People with lived experience, service teams, methods specialists, data stewards and implementation scientists.',
    systems: 'RPLICE / BetterScience supplies research and method workflows. Panorama carries selected evidence into review and planning while retaining source limits.',
  },
  {
    id: 'implementation', label: 'Implementation scientist', decision: 'What must change locally for useful support to endure?',
    questions: {
      marcus: 'Which local barriers and facilitators should be investigated before changing Marcus’s medical–dental pathway, and who would sustain a workable change?',
      danielle: 'What workflow, staffing, trust and resource conditions would support Danielle’s chosen care-to-home plan, and what should trigger adaptation?',
      bennetts: 'How should the family, schools and services co-design feasible coordination, protect what works and adapt as employment and resources change?',
    },
    usefulOutput: 'A testable barrier map, protected core and adaptable elements, proposed owners, rollout and sustainment measures.',
    contribution: 'Contextual inquiry, co-design, implementation methods, workload observations and evidence of adaptation over time.',
    authority: 'Local partners accept roles and changes; research and operational owners approve their respective activities.',
    collaborators: 'Beneficiaries, frontline staff, managers, finance teams and independent evaluators, including people not reached.',
    systems: 'Panorama connects the decision and plan; RPLICE supports methods and evidence. Specialist systems keep their own responsibilities and records.',
  },
  {
    id: 'hospital', label: 'Hospital or health-system leader', decision: 'Which change fits the existing workflow, workforce and budget?',
    questions: {
      marcus: 'Which bounded change could improve the medical–dental handoff for people like Marcus, and what capacity, staff workload and follow-up evidence are required?',
      danielle: 'What coordination around Danielle’s care and return home could fit current obstetric workflows, and what responsibility and capacity must be confirmed?',
      bennetts: 'How can a health system coordinate with schools and community services during a family’s employment transition without adding duplicate work or disclosing private records?',
    },
    usefulOutput: 'Options with dependencies, integration boundaries, proposed staffing and cost assumptions, failure paths and an evaluation plan.',
    contribution: 'Workflow access, operational constraints, accountable owners, baseline measures and verified service capacity.',
    authority: 'Authorized leaders approve operations and spending; clinicians retain clinical authority and people retain data-sharing choices.',
    collaborators: 'Care teams, patients and families, IT/security, community providers, payers and evaluators.',
    systems: 'Use existing EHRs, including Epic where authorized. Panorama coordinates evidence and responsibility; it does not replace the clinical record or imply a live integration.',
  },
  {
    id: 'community', label: 'Community organization or service provider', decision: 'Can we accept the request and deliver useful help?',
    questions: {
      marcus: 'What practical help does Marcus actually want, which services can accept him now, and what should happen if cost, capacity or eligibility blocks the referral?',
      danielle: 'Which practical supports does Danielle choose, can a provider deliver them, and who follows up if circumstances or capacity change?',
      bennetts: 'Which supports would the Bennetts find useful, what can local providers deliver, and how can requests avoid overwhelming the family or services?',
    },
    usefulOutput: 'A proposed service match with capacity and eligibility questions, an accountable follow-up route and a fallback to discuss.',
    contribution: 'Local knowledge, current capacity, honest acceptance or decline, delivery evidence and participant feedback.',
    authority: 'Providers confirm acceptance and eligibility; the person decides what support to seek and what information may be shared.',
    collaborators: 'Families, navigators, care teams, schools and the organizations that resource delivery.',
    systems: 'Thrive supports community-service workflows; Panorama connects questions and scoped evidence. Referral sent, accepted, help received and benefit remain distinct.',
  },
  {
    id: 'payer', label: 'Insurer or purchaser', decision: 'What service is worth supporting, for whom and at what cost?',
    questions: {
      marcus: 'How could a purchaser evaluate a funded coordination service for uninsured people facing medical and dental needs without assuming coverage or savings?',
      danielle: 'What evidence would justify supporting coordination around pregnancy and recovery, including benefit, burden, equity and incremental cost?',
      bennetts: 'What coverage and service-continuity questions need verification during the Bennetts’ job transition, and how should useful support be evaluated?',
    },
    usefulOutput: 'A bounded value proposition, eligible-population questions, cost assumptions and a comparison with the current pathway.',
    contribution: 'Verified coverage rules, payment constraints, permitted outcome data and a clearly scoped purchasing question.',
    authority: 'Authorized purchasers decide payment under applicable rules; the Council cannot determine coverage, deny benefits or promise savings.',
    collaborators: 'Beneficiaries, providers, purchaser operations, community services and independent evaluators.',
    systems: 'Panorama supports evidence review and planning alongside existing payer and provider systems; no automated coverage decision or insurer integration is implied.',
  },
  {
    id: 'policy', label: 'Policy analyst or public agency', decision: 'Which local rule or resource gap warrants investigation?',
    questions: {
      marcus: 'Which policies, service-capacity gaps or access barriers should be investigated in Jackson, including people who never enter a referral pathway?',
      danielle: 'Which system conditions could shape coordination in Houston, and what local evidence is needed before proposing a policy change?',
      bennetts: 'Which Connecticut policy and service rules affect families between jobs, and how can their effects be examined without assuming eligibility or a uniform family experience?',
    },
    usefulOutput: 'A local policy question, competing mechanisms, affected groups, evidence gaps and a feasible evaluation approach.',
    contribution: 'Authoritative policy texts, context, permissible aggregate data and channels for affected people to contest interpretations.',
    authority: 'Authorized public bodies make policy; affected communities contribute experience and retain rights and privacy.',
    collaborators: 'Residents and nonusers, service organizations, researchers, implementers and budget authorities.',
    systems: 'Panorama can organize a community mirror and pulse from permitted evidence. A fictional story or source inventory is not a population measurement.',
  },
  {
    id: 'funder', label: 'Funder, investor or alliance partner', decision: 'What bounded commitment has a credible path to evidence and sustainment?',
    questions: {
      marcus: 'What bounded pilot could test coordination around Marcus’s two care needs, who would commit delivery capacity, and what evidence would justify continued funding?',
      danielle: 'What would a credible care-to-home pilot require in partners, clinical authority, evaluation, recurring cost and sustainment before a funding commitment?',
      bennetts: 'What family-coordination pilot could be responsibly funded, with distinct child outcomes, delivery capacity and a plan beyond the initial grant?',
    },
    usefulOutput: 'A staged decision brief: proposed workshare, evidence milestones, recurring cost assumptions, risks and continuation or stop criteria.',
    contribution: 'Actual evaluation criteria, diligence questions, possible resources and explicit conditions for a commitment.',
    authority: 'Funders and authorized entity representatives decide commitments. ISS and TCAF retain separate budgets, rights and obligations.',
    collaborators: 'Beneficiaries, delivery partners, researchers, implementation scientists and the eventual operating budget owner.',
    systems: 'Panorama connects the evidence and proposed alliance; funding workflows qualify actual opportunities separately. Interest is not an award or investment.',
  },
  {
    id: 'school-employer', label: 'School, employer or workforce partner', decision: 'How can participation continue without unnecessary disclosure or burden?',
    questions: {
      marcus: 'If Marcus chooses to involve a workplace or workforce partner, what practical coordination would support care access without unnecessary health disclosure?',
      danielle: 'If Danielle chooses to involve a future workplace, which scheduling and support questions could help align her career and clinician-directed care?',
      bennetts: 'How can schools, activity leaders and workforce partners coordinate around each child’s own goals and the family’s job transition with appropriate consent?',
    },
    usefulOutput: 'Questions for a consented coordination conversation, role boundaries and a proposed schedule that protects valued participation.',
    contribution: 'Current schedules, available supports, practical constraints and the participant’s own feedback.',
    authority: 'Families and participants choose involvement; authorized school and employer personnel decide within applicable rules and accommodations processes.',
    collaborators: 'The individual or family, teachers, counselors, activity leaders, workforce services and care teams where authorized.',
    systems: 'Panorama can frame the coordination question; education and workforce systems remain responsible for their records and decisions.',
  },
  {
    id: 'veterans', label: 'Veteran or veteran-serving partner', decision: 'What changes when this pathway involves military-to-civilian services?',
    questions: {
      marcus: 'If a similar care-access pathway involved a veteran, what eligibility, record-sharing and civilian-service handoffs would need confirmation? Marcus’s veteran status is not supplied.',
      danielle: 'If a similar pregnancy and career pathway involved a veteran household, what additional service and record boundaries would need local review? No veteran status is supplied here.',
      bennetts: 'If a similar job-transition pathway involved a veteran family, what benefits and service handoffs would need confirmation? The Bennetts’ veteran status is not supplied.',
    },
    usefulOutput: 'An adaptation checklist for the actual veteran’s circumstances, existing services, eligibility questions and accountable handoffs.',
    contribution: 'The veteran’s goals, verified service context, locally available resources and consented experience.',
    authority: 'The person controls participation; authorized agencies determine eligibility and qualified professionals make domain decisions.',
    collaborators: 'Veterans and families, authorized veteran-service staff, civilian providers and community organizations.',
    systems: 'Existing veteran and civilian systems retain their authority. YourRecords production VA access requires separate verification; no operational VA connection is implied.',
  },
];

export function findCouncilJourney(id: string): CouncilJourney | undefined {
  return COUNCIL_JOURNEYS.find(item => item.id === id);
}

export function findCouncilStakeholder(id: string): CouncilStakeholder | undefined {
  return COUNCIL_STAKEHOLDERS.find(item => item.id === id);
}

/** Keep the fictional context and limits attached when a question enters either existing journey. */
export function councilJourneyQuestion(journeyId: string, stakeholderId: string): string {
  const journey = findCouncilJourney(journeyId);
  const stakeholder = findCouncilStakeholder(stakeholderId);
  if (!journey || !stakeholder) throw new Error('Choose an available story and stakeholder perspective.');
  return `${journey.questionContext}\n${journey.questionLimits}\n${stakeholder.questions[journey.id]}\nCompare current, ideal and feasible. Keep consent and human authority; name owners and evidence needed.`;
}
