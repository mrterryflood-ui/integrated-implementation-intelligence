/** Fictional decision prompts, never patient records, stakeholder testimony or outcomes. */
export type CouncilJourneyId = 'marcus' | 'danielle' | 'bennetts';
export type CouncilStakeholderId = 'family' | 'care' | 'research' | 'implementation' | 'hospital' | 'community' | 'payer' | 'policy' | 'funder' | 'school-employer' | 'veterans' | 'chw' | 'primary-care' | 'specialist' | 'nursing' | 'dentist' | 'vision' | 'pharmacist' | 'rehab' | 'home-health' | 'behavioral' | 'social-worker' | 'transport' | 'school' | 'employer' | 'technology' | 'public-health' | 'other';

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

/** Extended public perspective registry. The original cohort remains pinned for historical pressure-test comparability. */
export const PANORAMA_STAKEHOLDERS: readonly CouncilStakeholder[] = [
 ...COUNCIL_STAKEHOLDERS,
 ...([
  {
    "id": "chw",
    "label": "Community health worker",
    "decision": "Identify and remove practical access barriers.",
    "questions": {
      "marcus": "How could a CHW help Marcus locate affordable medical and dental assessment and confirm transport or cost barriers?",
      "danielle": "How could a CHW coordinate Danielle’s chosen practical supports without taking clinical decisions?",
      "bennetts": "How could a CHW help the Bennetts verify benefits, childcare and accessible local supports?"
    },
    "usefulOutput": "Verified resource leads, eligibility questions, referral acceptance and follow-up.",
    "contribution": "Local resource knowledge and outreach.",
    "authority": "The person chooses support; receiving services confirm capacity.",
    "collaborators": "Family, clinics, social workers and community agencies.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "primary-care",
    "label": "Primary care clinician",
    "decision": "Coordinate appropriate general medical assessment and continuity.",
    "questions": {
      "marcus": "How can primary care arrange prompt assessment of Marcus’s persistent visible urinary blood and a separate dental referral?",
      "danielle": "How can primary care coordinate general medical needs with Danielle’s obstetric team?",
      "bennetts": "How can primary care protect appropriate preventive and chronic care through the Bennetts’ transition?"
    },
    "usefulOutput": "Relevant evidence, authorized records and appropriate referral follow-up.",
    "contribution": "Clinical assessment and longitudinal care plan.",
    "authority": "Treating clinicians and patient retain clinical decisions.",
    "collaborators": "Family, specialists, dentistry and CHWs.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "specialist",
    "label": "Specialist clinician",
    "decision": "Assess indicated specialty needs and return recommendations.",
    "questions": {
      "marcus": "What would an indicated urologic assessment require from Marcus’s referring clinician?",
      "danielle": "How can Danielle’s obstetric or maternal-fetal medicine team coordinate indicated clinical follow-up?",
      "bennetts": "How can indicated developmental or other specialty care continue without assuming coverage loss?"
    },
    "usefulOutput": "Specialty evidence, referral intake requirements and return-to-care plan.",
    "contribution": "Specialty assessment and recommendations.",
    "authority": "Only qualified clinicians and the patient decide treatment.",
    "collaborators": "Referring clinician, nurse, family and care coordinator.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "nursing",
    "label": "Nurse / care coordinator",
    "decision": "Support safe care, education and transitions within scope.",
    "questions": {
      "marcus": "How can nursing support Marcus’s agreed medical and dental follow-up and understanding?",
      "danielle": "How can nursing support Danielle’s clinician-directed care education and safe transitions?",
      "bennetts": "How can nursing coordinate agreed family care needs with permission?"
    },
    "usefulOutput": "Care education, escalation pathway and follow-up tasks.",
    "contribution": "Nursing observations and care coordination.",
    "authority": "Nurses and other clinicians act within professional scope; patient chooses participation.",
    "collaborators": "Clinical teams, family and receiving services.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "dentist",
    "label": "Dentist / oral health team",
    "decision": "Assess oral conditions and coordinate appropriate dental care.",
    "questions": {
      "marcus": "How can a dental team assess Marcus’s severe tooth pain and coordinate separately indicated medical care?",
      "danielle": "What dental support is appropriate if Danielle identifies a need, and how should it connect with obstetric care?",
      "bennetts": "How can the Bennetts maintain indicated dental care and affordability during the transition?"
    },
    "usefulOutput": "Dental evidence, appointment requirements and medical-context questions.",
    "contribution": "Oral assessment, treatment and availability.",
    "authority": "Qualified dental clinicians and the patient decide dental care.",
    "collaborators": "Patient, medical clinician, CHW and coverage assister.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "vision",
    "label": "Optometrist / vision care",
    "decision": "Address identified vision needs without unnecessary referrals.",
    "questions": {
      "marcus": "What vision resources would be relevant only if Marcus identifies a vision need?",
      "danielle": "How should a relevant vision concern be coordinated with Danielle’s clinical team?",
      "bennetts": "How can identified vision needs affecting a child’s daily life be assessed and supported?"
    },
    "usefulOutput": "Vision referral criteria and access resources.",
    "contribution": "Vision assessment and appropriate recommendations.",
    "authority": "Qualified vision clinicians and patient decide care; urgent medical concerns retain clinical pathways.",
    "collaborators": "Family, clinicians and schools when authorized.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "pharmacist",
    "label": "Pharmacist",
    "decision": "Support safe and accessible medication use.",
    "questions": {
      "marcus": "If prescriptions are issued, how can affordability and medication questions be resolved for Marcus?",
      "danielle": "How can a pharmacist coordinate medication safety questions with Danielle’s treating clinicians?",
      "bennetts": "How can prescribed medication access continue during a coverage change if one occurs?"
    },
    "usefulOutput": "Medication reconciliation and formulary or affordability questions.",
    "contribution": "Medication review and dispensing information.",
    "authority": "Prescribers, pharmacists and patients retain their respective decisions.",
    "collaborators": "Family, prescribers and payer.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "rehab",
    "label": "Rehabilitation therapist",
    "decision": "Help people achieve meaningful functional goals when therapy is indicated.",
    "questions": {
      "marcus": "If Marcus has an assessed functional limitation, how could appropriate rehabilitation fit his priorities?",
      "danielle": "If indicated, how could recovery or pelvic-health therapy fit Danielle’s chosen goals?",
      "bennetts": "How can indicated physical, occupational or speech therapy support each child’s distinct goals?"
    },
    "usefulOutput": "Functional assessment, therapy access and person-valued goal measures.",
    "contribution": "Functional assessment and therapy planning.",
    "authority": "Qualified therapists and treating clinicians determine appropriate care with the person.",
    "collaborators": "Family, clinical teams and schools as relevant.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "home-health",
    "label": "Home health provider",
    "decision": "Deliver indicated, eligible home services within actual capacity.",
    "questions": {
      "marcus": "If home services are indicated, what eligibility and receiving capacity would need confirmation for Marcus?",
      "danielle": "If post-discharge home care is indicated, how can Danielle’s team confirm acceptance and first visit?",
      "bennetts": "If a family member needs home-based services, how can eligibility, staffing and scheduling be confirmed?"
    },
    "usefulOutput": "Intake criteria, home-care plan, capacity and visit follow-up.",
    "contribution": "Actual staffing, accepted referral and delivered visits.",
    "authority": "Ordering clinician, payer and provider each decide within authority; family consents.",
    "collaborators": "Discharge team, clinician, payer and family.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "behavioral",
    "label": "Behavioral health professional",
    "decision": "Address identified mental or behavioral health needs with consent.",
    "questions": {
      "marcus": "If Marcus requests help with distress, how can appropriate behavioral support be offered privately?",
      "danielle": "How can Danielle’s team offer appropriate perinatal mental-health support if desired?",
      "bennetts": "How can the family access appropriate behavioral support without presuming diagnosis or needs?"
    },
    "usefulOutput": "Private referral, evidence and agreed care pathway.",
    "contribution": "Clinical assessment and appropriate care recommendations.",
    "authority": "Qualified clinicians and the person decide care and disclosure.",
    "collaborators": "Family and authorized treatment/support teams.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "social-worker",
    "label": "Social worker",
    "decision": "Support psychosocial needs and benefits within scope.",
    "questions": {
      "marcus": "How can Marcus and a social worker identify practical or financial barriers without assuming his needs?",
      "danielle": "How can Danielle identify desired psychosocial support and practical resources?",
      "bennetts": "How can a social worker support the family’s stated stability goals during job transition?"
    },
    "usefulOutput": "Case planning, benefits resources and safety-aware referrals.",
    "contribution": "Psychosocial assessment and local system knowledge.",
    "authority": "Participant controls involvement; relevant authorities decide eligibility and care.",
    "collaborators": "Family, CHWs and service agencies.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "transport",
    "label": "Transportation provider",
    "decision": "Enable reliable access without collecting unnecessary clinical data.",
    "questions": {
      "marcus": "If needed, how can a ride to Marcus’s medical or dental appointment be confirmed?",
      "danielle": "If Danielle needs transportation, how can an agreed trip be coordinated with appointment timing?",
      "bennetts": "If needed, how can accessible travel for school, work or care be arranged?"
    },
    "usefulOutput": "Ride resource, accessibility and availability confirmation.",
    "contribution": "Capacity, accessibility and trip delivery evidence.",
    "authority": "Rider chooses; transport service confirms availability and trip.",
    "collaborators": "Family, CHW and scheduling teams.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "school",
    "label": "Educator / school support team",
    "decision": "Protect each learner’s participation and educational goals.",
    "questions": {
      "marcus": "What adult learning resources, if any, would Marcus choose?",
      "danielle": "What professional learning resources could Danielle choose as her career develops?",
      "bennetts": "How can school teams support each Bennett child’s individual goals with appropriate permission?"
    },
    "usefulOutput": "Learning supports, accessibility and transition planning.",
    "contribution": "Educational context and agreed support plans.",
    "authority": "Learners, families and authorized school teams retain decisions.",
    "collaborators": "Family, teachers and permitted support professionals.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "employer",
    "label": "Employer / workforce partner",
    "decision": "Support work participation without intruding on health privacy.",
    "questions": {
      "marcus": "If Marcus chooses workforce assistance, what scheduling or employment resources could help?",
      "danielle": "If Danielle chooses workplace involvement, what practical supports could protect care and career goals?",
      "bennetts": "How can job transition and benefit continuity be supported without exposing family records?"
    },
    "usefulOutput": "Voluntary workforce resources, scheduling and benefit information.",
    "contribution": "Actual workforce policies and resources.",
    "authority": "Employee controls participation; employer makes authorized employment decisions.",
    "collaborators": "Employee, HR, workforce and benefits teams.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "technology",
    "label": "Technology / data partner",
    "decision": "Make authorized exchange reliable and interoperable.",
    "questions": {
      "marcus": "What authorized medical, dental and resource interfaces would support Marcus’s pathway?",
      "danielle": "Which consented information exchanges could support Danielle’s care-to-home transition?",
      "bennetts": "Which minimal authorized exchanges could support family and service coordination?"
    },
    "usefulOutput": "Interface contracts, provenance, permission and verification evidence.",
    "contribution": "Verified interfaces, reliability and access controls.",
    "authority": "Source-system and data authorities approve each exchange.",
    "collaborators": "Institutional owners, privacy staff and users.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "public-health",
    "label": "Public health practitioner",
    "decision": "Investigate population access and contextual risk without individual inference.",
    "questions": {
      "marcus": "Which population evidence could clarify access barriers in Jackson without inferring Marcus’s outcomes?",
      "danielle": "Which population and local service measures could illuminate maternal access in Houston?",
      "bennetts": "Which aggregate data could clarify family support and coverage continuity in Connecticut?"
    },
    "usefulOutput": "Population evidence, GIS, capacity and implementation measures.",
    "contribution": "Permitted aggregate data and public-health expertise.",
    "authority": "Authorized public health and data stewards retain authority.",
    "collaborators": "Residents, agencies, clinicians and researchers.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  },
  {
    "id": "other",
    "label": "Other stakeholder / tell us your role",
    "decision": "Frame the specific responsibility and context before selecting tools.",
    "questions": {
      "marcus": "What responsibility, resources and authority could your role contribute to Marcus’s chosen plan?",
      "danielle": "What responsibility, resources and authority could your role contribute to Danielle’s chosen plan?",
      "bennetts": "What responsibility, resources and authority could your role contribute to the Bennetts’ chosen plan?"
    },
    "usefulOutput": "Define your role, setting, beneficiaries, resources and decision before choosing a tool.",
    "contribution": "Role-specific knowledge and verified constraints.",
    "authority": "No authority is inferred from selecting a role.",
    "collaborators": "The person and relevant authorized partners.",
    "systems": "Existing authorized systems retain responsibility. Listed tools are discovery or planning aids, not proof of live institutional exchange."
  }
] as const)
];
export type PerspectiveDetail={group:string;homeRole:"family"|"veteran"|"care"|"community"|"government"|"research"|"employer";channels:readonly string[];usual:string;proposed:string;measure:string};
export const PERSPECTIVE_DETAILS:Readonly<Record<CouncilStakeholderId,PerspectiveDetail>>={
  "family": {
    "group": "person",
    "homeRole": "family",
    "channels": [
      "ask",
      "find-help",
      "wrap-demo",
      "community"
    ],
    "usual": "Separate portals and repeated coordination can burden the family.",
    "proposed": "Keep a person-controlled plan and confirm actual support.",
    "measure": "Unresolved agreed needs among needs due for follow-up; family report and service confirmation; monthly."
  },
  "care": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "evidence",
      "find-help",
      "research",
      "ask"
    ],
    "usual": "Separate clinical or service workflows may obscure external barriers.",
    "proposed": "Clarify responsible teams and practical barriers with consent.",
    "measure": "Appropriate follow-up among indicated next steps due; authorized care record; monthly."
  },
  "research": {
    "group": "science",
    "homeRole": "research",
    "channels": [
      "evidence",
      "research",
      "place",
      "ask"
    ],
    "usual": "Evidence sources and outcome definitions can differ.",
    "proposed": "Preserve measures, comparators, and uncertainty across settings.",
    "measure": "Effect estimate with confidence intervals among defined study population; approved study data; protocol interval."
  },
  "implementation": {
    "group": "science",
    "homeRole": "research",
    "channels": [
      "implement",
      "research",
      "evidence",
      "ask"
    ],
    "usual": "Adoption and workflow conditions vary.",
    "proposed": "Test local feasibility, fidelity and adaptation with stakeholders.",
    "measure": "Adoption and reach among eligible settings and people; implementation records; agreed interval."
  },
  "hospital": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "implement",
      "evidence",
      "place",
      "ask"
    ],
    "usual": "Department success can hide downstream transition gaps.",
    "proposed": "Track accepted transitions and actual capacity across receiving teams.",
    "measure": "Safe completed transitions among eligible discharges; authorized records; monthly."
  },
  "community": {
    "group": "community",
    "homeRole": "community",
    "channels": [
      "find-help",
      "community",
      "place",
      "ask"
    ],
    "usual": "Requests can arrive without confirmed resources.",
    "proposed": "Track capacity, acceptance, delivery and participant-valued benefit.",
    "measure": "Delivered accepted services among accepted requests due; service records and recipient feedback; monthly."
  },
  "payer": {
    "group": "institution",
    "homeRole": "government",
    "channels": [
      "evidence",
      "place",
      "implement",
      "ask"
    ],
    "usual": "Coverage, authorization and network capacity can be separate.",
    "proposed": "Expose authorized benefits and network barriers to the appropriate owners.",
    "measure": "Appropriate access among eligible requests; payer operations and member report; quarterly."
  },
  "policy": {
    "group": "institution",
    "homeRole": "government",
    "channels": [
      "place",
      "evidence",
      "community",
      "research"
    ],
    "usual": "Aggregate indicators can obscure local service gaps.",
    "proposed": "Reconcile local context, permitted aggregate evidence and experience.",
    "measure": "Unmet need among defined eligible population; authorized data; quarterly."
  },
  "funder": {
    "group": "institution",
    "homeRole": "government",
    "channels": [
      "evidence",
      "implement",
      "community",
      "ask"
    ],
    "usual": "Program outputs may conceal delivery dependencies and recurring costs.",
    "proposed": "Link funded resources to delivery and measured benefit.",
    "measure": "Verified milestones and sustained benefits among funded participants; program records and independent assessment; agreed interval."
  },
  "school-employer": {
    "group": "institution",
    "homeRole": "employer",
    "channels": [
      "community",
      "find-help",
      "place",
      "ask"
    ],
    "usual": "School and workplace plans may operate separately.",
    "proposed": "Protect participant choice and minimize disclosure.",
    "measure": "Participation among consenting people with agreed supports; authorized role-specific data; quarterly."
  },
  "veterans": {
    "group": "institution",
    "homeRole": "veteran",
    "channels": [
      "veterans",
      "find-help",
      "community",
      "ask"
    ],
    "usual": "VA and civilian eligibility and operating processes differ.",
    "proposed": "Confirm appropriate pathways, authority and accepted next steps.",
    "measure": "Completed eligible transitions among accepted referrals; authorized agency records; monthly."
  },
  "chw": {
    "group": "community",
    "homeRole": "community",
    "channels": [
      "find-help",
      "community",
      "place",
      "ask"
    ],
    "usual": "Separate directories and follow-up calls can leave access unresolved.",
    "proposed": "Track accepted referrals, delivery and unresolved barriers in one permissioned plan.",
    "measure": "Resolved needs among agreed needs due for follow-up; CHW service log plus participant confirmation; monthly."
  },
  "primary-care": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "evidence",
      "research",
      "find-help",
      "ask"
    ],
    "usual": "An appropriate referral may leave receiving capacity or follow-up unclear.",
    "proposed": "Confirm the receiving team and necessary authorized context, then track completion.",
    "measure": "Appropriate follow-up completed among clinically indicated follow-ups due; clinical records and patient report; monthly."
  },
  "specialist": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "evidence",
      "research",
      "ask",
      "implement"
    ],
    "usual": "Incomplete referral context or scheduling may delay appropriate assessment.",
    "proposed": "Expose referral requirements and confirmed receiving responsibility without replacing the EHR.",
    "measure": "Time to appropriate specialty assessment among accepted indicated referrals; specialty intake records; monthly."
  },
  "nursing": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "evidence",
      "find-help",
      "implement",
      "ask"
    ],
    "usual": "Different settings may use separate follow-up and task queues.",
    "proposed": "Make responsibility, education and escalation status visible to authorized teams.",
    "measure": "Completed due follow-up tasks and participant understanding among agreed transitions; care log and participant report; monthly."
  },
  "dentist": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "evidence",
      "research",
      "find-help",
      "ask"
    ],
    "usual": "Dental and medical records, coverage and referrals may be separate.",
    "proposed": "Clarify dental intake, relevant authorized context and treatment follow-through.",
    "measure": "Completed indicated dental treatment among accepted treatment plans due; dental record and patient confirmation; monthly."
  },
  "vision": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "find-help",
      "evidence",
      "ask"
    ],
    "usual": "Vision care may be coordinated independently of other services.",
    "proposed": "Connect indicated vision referrals and relevant feedback without unnecessary disclosure.",
    "measure": "Completed appropriate vision referrals among accepted referrals due; vision service records; quarterly."
  },
  "pharmacist": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "evidence",
      "find-help",
      "ask"
    ],
    "usual": "Prescription, dispensing and coverage information may sit in separate systems.",
    "proposed": "Track authorized medication-access barriers and discrepancy resolution.",
    "measure": "Resolved actionable discrepancies among discrepancies identified; pharmacist log; monthly."
  },
  "rehab": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "evidence",
      "research",
      "find-help",
      "ask"
    ],
    "usual": "Function and participation goals may be disconnected from transitions and other supports.",
    "proposed": "Link agreed functional goals to authorized teams and follow-through.",
    "measure": "Change in appropriate validated functional or goal-attainment measure among consenting therapy participants; therapist assessment; baseline and follow-up."
  },
  "home-health": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "find-help",
      "implement",
      "evidence",
      "ask"
    ],
    "usual": "Referral approval does not establish staffing, acceptance or first visit.",
    "proposed": "Confirm eligibility, receiving ownership and visit status; escalate an unresolved capacity gap.",
    "measure": "Timely start of indicated eligible care among accepted referrals; agency visit record; monthly."
  },
  "behavioral": {
    "group": "clinical",
    "homeRole": "care",
    "channels": [
      "mind",
      "evidence",
      "find-help",
      "ask"
    ],
    "usual": "Behavioral and physical care may use separate coordination pathways.",
    "proposed": "Coordinate consented next actions while limiting sensitive information.",
    "measure": "Access and appropriate person-reported outcomes among consenting participants; clinical and participant measures; agreed follow-up."
  },
  "social-worker": {
    "group": "community",
    "homeRole": "community",
    "channels": [
      "find-help",
      "community",
      "place",
      "ask"
    ],
    "usual": "Separate agency case plans may obscure dependencies.",
    "proposed": "Track agreed social supports and who can accept each next step.",
    "measure": "Person-valued goals achieved among agreed goals due for review; case log plus participant report; quarterly."
  },
  "transport": {
    "group": "community",
    "homeRole": "community",
    "channels": [
      "find-help",
      "place",
      "community",
      "ask"
    ],
    "usual": "Transport bookings may not reflect appointment changes.",
    "proposed": "Link agreed trips and appointment timing with minimal information.",
    "measure": "On-time delivered rides among accepted rides due; trip log and rider confirmation; monthly."
  },
  "school": {
    "group": "institution",
    "homeRole": "community",
    "channels": [
      "community",
      "find-help",
      "place",
      "ask"
    ],
    "usual": "Education and other support plans can be managed separately.",
    "proposed": "Coordinate agreed supports around the learner while preserving education-record boundaries.",
    "measure": "Participation and attendance among learners with agreed supports, measured separately by learner; authorized school data; termly."
  },
  "employer": {
    "group": "institution",
    "homeRole": "employer",
    "channels": [
      "community",
      "find-help",
      "place",
      "ask"
    ],
    "usual": "Workforce and benefits programs may not reflect whole-life barriers.",
    "proposed": "Connect voluntary supports without sharing individual clinical data.",
    "measure": "Retention, participation and reported burden among consenting eligible workers; aggregate HR and participant data; quarterly."
  },
  "technology": {
    "group": "institution",
    "homeRole": "research",
    "channels": [
      "evidence",
      "implement",
      "research",
      "ask"
    ],
    "usual": "Independent systems have distinct data and access rules.",
    "proposed": "Connect verified interfaces and preserve source authority with auditable errors.",
    "measure": "Successful valid authorized exchanges among attempted authorized exchanges; integration logs; monthly."
  },
  "public-health": {
    "group": "institution",
    "homeRole": "government",
    "channels": [
      "place",
      "evidence",
      "research",
      "community"
    ],
    "usual": "Aggregate counts can obscure local variation and exclusion.",
    "proposed": "Compare appropriate population denominators, context and community experience.",
    "measure": "Access and unmet need among defined eligible population; authorized aggregate data; quarterly."
  },
  "other": {
    "group": "institution",
    "homeRole": "community",
    "channels": [
      "ask",
      "evidence",
      "community"
    ],
    "usual": "An unrepresented role or setting may conceal a dependency.",
    "proposed": "Invite a contextual role description and reviewed contribution through existing inquiry.",
    "measure": "Define a meaningful outcome, population and instrument with stakeholders; baseline not established."
  }
};
export function perspectiveDetail(id:CouncilStakeholderId):PerspectiveDetail{return PERSPECTIVE_DETAILS[id];}

export function findCouncilJourney(id: string): CouncilJourney | undefined {
  return COUNCIL_JOURNEYS.find(item => item.id === id);
}

export function findCouncilStakeholder(id: string): CouncilStakeholder | undefined {
  return PANORAMA_STAKEHOLDERS.find(item => item.id === id);
}

/** Keep the fictional context and limits attached when a question enters either existing journey. */
export function councilJourneyQuestion(journeyId: string, stakeholderId: string): string {
  const journey = findCouncilJourney(journeyId);
  const stakeholder = findCouncilStakeholder(stakeholderId);
  if (!journey || !stakeholder) throw new Error('Choose an available story and stakeholder perspective.');
  return `${journey.questionContext}\n${journey.questionLimits}\n${stakeholder.questions[journey.id]}\nCompare current, ideal and feasible. Keep consent and human authority; name owners and evidence needed.`;
}

/** Public exploration context is a visitor's declared perspective, not a change
 * to the fictional household, a verified local fact or an authorization grant. */
export type PanoramaJourneyContext = {setting:string;place:string;audience:string;purpose:string};
export function panoramaJourneyQuestion(journeyId:string,stakeholderId:string,additionalIds:readonly string[],context:PanoramaJourneyContext):string {
  if(additionalIds.length>2||new Set([stakeholderId,...additionalIds]).size!==additionalIds.length+1)
    throw new Error('Choose one primary perspective and at most two different additional perspectives.');
  const journey=findCouncilJourney(journeyId);
  const primary=findCouncilStakeholder(stakeholderId);
  if(!journey||!primary)throw new Error('Choose an available story and stakeholder perspective.');
  const additions=additionalIds.map(id=>{const role=findCouncilStakeholder(id);if(!role)throw new Error('Choose an available additional perspective.');return role;});
  const labels:Record<keyof PanoramaJourneyContext,string>={setting:'Setting',place:'Place to explore',audience:'Intended audience',purpose:'Purpose or unlisted role'};
  const lines=(Object.keys(labels) as (keyof PanoramaJourneyContext)[]).flatMap(key=>{
    const value=context[key];
    if(typeof value!=='string'||value.length>80||/[\r\n]/.test(value))throw new Error('Use up to 80 characters on one line for each public context field.');
    return value.trim()?[`${labels[key]}: ${value.trim()}`]:[];
  });
  return [councilJourneyQuestion(journeyId,stakeholderId),`Primary perspective: ${primary.label}.`,
    ...additions.map(role=>`Additional perspective — ${role.label}: ${role.questions[journeyId as CouncilJourneyId]}`),
    ...(lines.length?['Visitor-declared exploration context; it does not alter the fictional household facts:',...lines]:[]),
  ].join('\n');
}
