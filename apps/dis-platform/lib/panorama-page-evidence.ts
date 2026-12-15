/**
 * Public design evidence for Panorama v0.4. These are reviewed references, not
 * runtime attestations, provider-capacity checks, clinical validation or outcomes.
 * No visitor input, query string or profile is stored or sent by this module.
 */
export const EVIDENCE_REVIEWED_ON = "2026-12-08";

export type PageEvidenceSource = {
  id: string;
  title: string;
  publisher: string;
  year: number | null;
  url: string;
  supports: string;
  limits: string;
  kind: "research" | "evaluation" | "standard" | "official-guidance" | "service-guidance" | "official-data";
};

export type PageEvidence = {
  pathPrefix: string;
  guideUpdatedOn?: string;
  title: string;
  summary: string;
  designRationale: string;
  drivers: string[];
  sources: PageEvidenceSource[];
  limitations: string[];
  status: "public-preview" | "pilot" | "co-build";
};

/** One record per original source; repeated use is not independent evidence. */
export const PANORAMA_EVIDENCE_SOURCES = {
  austinMobility: {
    id: "austin-lemi-framework",
    title: "Austin's Levers of Economic Mobility framework",
    publisher: "City of Austin · Equity and Inclusion",
    year: null,
    url: "https://www.austintexas.gov/equity-inclusion/economic-mobility",
    supports: "The city uses 18 levers to describe health, livelihood, and access-related structural conditions at census-tract scale. It recommends interpreting the index alongside local knowledge and community engagement.",
    limits: "The index describes relative structural conditions, not individual outcomes, an eligibility determination or a funding formula. This link does not imply an official Panorama partnership.",
    kind: "official-guidance",
  },
  austinMobilityData: {
    id: "austin-lemi-2026-release",
    title: "Levers of Economic Mobility Index — 2026 release data",
    publisher: "City of Austin Open Data · Data.gov",
    year: 2026,
    url: "https://catalog.data.gov/dataset/levers-of-economic-mobility-index-lemi-2026-release-data",
    supports: "The official underlying dataset, last updated August 3, 2026, supports descriptive tract-level comparison of the published measures. The source notes explain definitions and data vintages.",
    limits: "Published estimates are not a live measure of a household or current service capacity. Compare compatible geographies and retain uncertainty and source notes.",
    kind: "official-data",
  },
  referralReview: {
    id: "drewry-2023-referral-systems",
    title: "A Systematic Review of Electronic Community Resource Referral Systems",
    publisher: "Drewry and colleagues · American Journal of Preventive Medicine",
    year: 2023,
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10696135/",
    supports: "Workflow integration, maintained resource inventories and clinic–community partnerships were implementation facilitators. The review calls for sustainable community-organization funding.",
    limits: "The review included 41 US articles published through 2020. It does not establish Panorama's effectiveness or prove that a particular interface improves outcomes.",
    kind: "research",
  },
  ahcEvaluation: {
    id: "cms-2026-ahc-final",
    title: "Accountable Health Communities Model Evaluation: Final Report",
    publisher: "Centers for Medicare & Medicaid Services",
    year: 2026,
    url: "https://www.cms.gov/priorities/innovation/data-and-reports/2026/ahc-final-report#page=51",
    supports: "The evaluation supports studying navigation with community capacity and differences among populations. Its lessons include under-resourced services and complementary care coordination.",
    limits: "Evidence that navigation improved connection or need resolution compared with referral alone was mixed. These are external program findings, not Panorama results or a guarantee of local benefit.",
    kind: "evaluation",
  },
  hsds: {
    id: "open-referral-hsds-3",
    title: "Human Services Data Specification (HSDS): About HSDS",
    publisher: "Open Referral",
    year: null,
    url: "https://docs.openreferral.org/en/3.0/hsds/about.html",
    supports: "HSDS provides an interchange format for organizations, services and locations, complementing existing resource-directory systems.",
    limits: "Directory interoperability does not establish current capacity, data-use permission, clinical-record exchange, referral delivery or consent. Version 3.0 documentation was reviewed.",
    kind: "standard",
  },
  identity: {
    id: "nist-2025-800-63b-4",
    title: "Digital Identity Guidelines: Authentication and Authenticator Management (SP 800-63B-4)",
    publisher: "National Institute of Standards and Technology",
    year: 2025,
    url: "https://pages.nist.gov/800-63-4/sp800-63b.html",
    supports: "Authentication needs an appropriate assurance level and explicit intent. Email is prohibited as out-of-band authentication; public-telephone-network authentication is restricted.",
    limits: "Email-address validation and recovery codes have distinct treatment. A notification link alone does not verify its reader. Citing NIST does not establish compliance or approve this platform's design.",
    kind: "standard",
  },
  deidentification: {
    id: "hhs-deidentification-guidance",
    title: "Guidance Regarding Methods for De-identification of Protected Health Information",
    publisher: "HHS Office for Civil Rights",
    year: 2012,
    url: "https://www.hhs.gov/hipaa/for-professionals/special-topics/de-identification/index.html",
    supports: "Disclosure risk depends on the dataset and anticipated recipient. HHS specifies no universal small-cell value that establishes de-identification.",
    limits: "A threshold of 15 is Panorama's conservative design policy, not an HHS safe harbor. Complementary suppression, query controls and a qualified risk review remain necessary. HIPAA applicability requires separate assessment.",
    kind: "official-guidance",
  },
  accessibility: {
    id: "w3c-wcag-22",
    title: "Web Content Accessibility Guidelines (WCAG) 2.2",
    publisher: "World Wide Web Consortium",
    year: 2024,
    url: "https://www.w3.org/TR/2024/REC-WCAG22-20241212/",
    supports: "Testable accessibility criteria address keyboard use, visible focus, reflow, consistent navigation and help, and accessible authentication.",
    limits: "The cited recommendation is the December 2024 publication of WCAG 2.2. A design reference or automated check does not certify conformance or cover every person's access needs.",
    kind: "standard",
  },
  clearContent: {
    id: "w3c-2021-clear-content",
    title: "Cognitive Accessibility Objective: Use Clear and Understandable Content",
    publisher: "W3C Web Accessibility Initiative",
    year: 2021,
    url: "https://www.w3.org/WAI/WCAG2/supplemental/objectives/o3-clear-content/",
    supports: "Familiar words, short sentences, separated instructions and clear layout can make information easier to understand.",
    limits: "This is supplemental design guidance, not a normative WCAG criterion or validation of Panorama's clarity scale. Understanding must be checked with actual users.",
    kind: "official-guidance",
  },
  texasChildcare: {
    id: "texas-hhsc-childcare",
    title: "Exploring Day Care",
    publisher: "Texas Health and Human Services",
    year: null,
    url: "https://www.hhs.texas.gov/services/family-safety-resources/child-care/exploring-day-care",
    supports: "Texas's regulated childcare search provides provider information and inspection results for families reviewing care options.",
    limits: "Licensing and inspection records do not confirm a current opening, a suitable evening schedule, price or a family's eligibility. Confirm those facts with the provider.",
    kind: "official-guidance",
  },
  childcareAvailability: {
    id: "texas-childcare-availability",
    title: "Finding child care",
    publisher: "Texas Child Care Connection",
    year: null,
    url: "https://www.childcare.texas.gov/for-families/finding-child-care",
    supports: "The state availability portal offers filters including hours, distance and reported availability to help families compare practical options.",
    limits: "A directory or reported opening is not a reservation. Availability can change; the family and provider must confirm the arrangement.",
    kind: "official-guidance",
  },
  travisChildcare: {
    id: "wfsca-childcare-assistance",
    title: "Applying for child care scholarships",
    publisher: "Workforce Solutions Capital Area",
    year: null,
    url: "https://wfscapitalarea.com/childcare/for-parents/applying/",
    supports: "The local assistance pathway identifies Travis County residency, work or training and income conditions, and a waitlist application process.",
    limits: "The administering program determines eligibility and enrollment. Residence, veteran status or parenthood alone does not establish approval or immediate funded care.",
    kind: "service-guidance",
  },
  williamsonChildcare: {
    id: "wsrca-childcare-assistance",
    title: "Child Care Services: Parents",
    publisher: "Workforce Solutions Rural Capital Area",
    year: null,
    url: "https://workforcesolutionsrca.com/childcare/parents",
    supports: "The Rural Capital service area includes Williamson County. The provider describes eligibility, limited funds, a waitlist and priority categories.",
    limits: "County service area differs from a city or ZIP code. Priority status does not guarantee funding or a childcare opening; the program verifies qualification.",
    kind: "service-guidance",
  },
  texas211: {
    id: "texas-211",
    title: "About 2-1-1 Texas and our Organization",
    publisher: "2-1-1 Texas · Texas Health and Human Services Commission",
    year: null,
    url: "https://www.211texas.org/about-2-1-1/",
    supports: "An existing statewide information-and-referral service helps people find local health and human-service resources by phone and online.",
    limits: "Linking to 2-1-1 complements its service; it does not establish data-sharing rights, a warm-handoff agreement, confirmed provider capacity or a completed referral.",
    kind: "official-guidance",
  },
  texas211Stewardship: {
    id: "texas-211-listing-stewardship",
    title: "Add or Edit Your 2-1-1 Listing",
    publisher: "2-1-1 Texas",
    year: null,
    url: "https://www.211texas.org/add-or-edit-your-2-1-1-listing/",
    supports: "Organizations can submit or update agency, program and location listings through their relevant resource manager.",
    limits: "The listing process has selection criteria. A public listing is not a partnership agreement with Panorama or permission to republish a database.",
    kind: "service-guidance",
  },
  veteranFamilies: {
    id: "va-family-caregiver-benefits",
    title: "VA benefits for family and caregivers",
    publisher: "U.S. Department of Veterans Affairs",
    year: null,
    url: "https://www.va.gov/family-and-caregiver-benefits/",
    supports: "VA describes distinct benefit pathways for spouses, dependents, survivors and caregivers, with program-specific requirements.",
    limits: "A veteran or family role does not establish eligibility, disability, hardship or approval. This reference does not establish VA integration or institutional endorsement of Panorama.",
    kind: "official-guidance",
  },
  grantEligibility: {
    id: "grants-gov-eligibility",
    title: "Grant Eligibility",
    publisher: "Grants.gov",
    year: null,
    url: "https://www.grants.gov/learn-grants/grant-eligibility",
    supports: "Applicant eligibility comes from each official funding notice. Most Grants.gov opportunities are for organizations; its grants do not provide personal financial assistance.",
    limits: "Some opportunities permit individuals, so they should not be excluded categorically. A listed notice is not an award, a verified fit or permission to submit an application.",
    kind: "official-guidance",
  },
  coverageHelp: {
    id: "healthcare-gov-certified-help",
    title: "Get help applying & more",
    publisher: "HealthCare.gov",
    year: null,
    url: "https://www.healthcare.gov/find-assistance/",
    supports: "Marketplace-certified assisters and licensed agents or brokers have different roles. The official service explains those differences and routes people to local help.",
    limits: "Panorama is not the official enrollment or eligibility decision-maker. A plan estimate, application, coverage decision and actual access to care are separate events.",
    kind: "official-guidance",
  },
  hematuria: {
    id: "nhs-blood-in-urine",
    title: "Blood in urine",
    publisher: "NHS",
    year: null,
    url: "https://www.nhs.uk/symptoms/blood-in-urine/",
    supports: "Visible or suspected blood in urine warrants urgent clinical assessment, including when the amount is small or uncertain.",
    limits: "This UK patient guidance supports prompt assessment, not a diagnosis or a validated US triage algorithm. Its UK telephone and care pathways must not be copied into a Texas referral.",
    kind: "official-guidance",
  },
  maternalWarningSigns: {
    id: "cdc-2024-maternal-warning-signs",
    title: "Urgent Maternal Warning Signs and Symptoms",
    publisher: "Centers for Disease Control and Prevention · Hear Her",
    year: 2024,
    url: "https://www.cdc.gov/hearher/maternal-warning-signs/index.html",
    supports: "CDC advises immediate medical care for urgent warning signs during pregnancy and in the year after delivery, including persistent or severe headache and changes in vision.",
    limits: "The source is not an exhaustive symptom list and does not validate Panorama's keyword rules, determine a diagnosis or rule out an emergency when no phrase matches.",
    kind: "official-guidance",
  },
  emergencyGuidance: {
    id: "medlineplus-emergency-warning-signs",
    title: "Recognizing medical emergencies",
    publisher: "MedlinePlus · U.S. National Library of Medicine",
    year: null,
    url: "https://medlineplus.gov/ency/article/001927.htm",
    supports: "Warning signs such as serious breathing difficulty, uncontrolled bleeding and loss of consciousness require immediate emergency attention.",
    limits: "The list is not exhaustive. Its inclusion does not validate keyword detection, exclude emergencies when no phrase matches, or replace a qualified clinician's assessment.",
    kind: "official-guidance",
  },
  safeguarding: {
    id: "ndvh-internet-safety",
    title: "Internet Safety for Survivors",
    publisher: "The National Domestic Violence Hotline",
    year: null,
    url: "https://www.thehotline.org/plan-for-safety/internet-safety/",
    supports: "Devices and internet use may be monitored, including in private-browsing mode. Safety-sensitive support needs careful choices about communication and disclosure.",
    limits: "A quick-exit control cannot erase browsing history or guarantee safety. Follow the person's circumstances and avoid unnecessary collection or automatic external contact.",
    kind: "service-guidance",
  },
} satisfies Record<string, PageEvidenceSource>;

const s = PANORAMA_EVIDENCE_SOURCES;
const previewLimit = "This evidence explains design choices. It does not attest to a live integration, completed service, clinical validation or human benefit.";
const methodLimit = "DIS, MAP–GAP, MAGNET, Rosetta, SALP and Council names describe the relevant methods or design drivers; listing one here is not proof it ran for your inquiry.";

export const PANORAMA_PAGE_EVIDENCE: PageEvidence[] = [
  {
    pathPrefix: "/voices/review",
    title: "Review community contributions with accountability",
    summary: "Community Voices retains attributed experience separately from verified research.",
    designRationale: "Product decision: only the owner or an approved moderator may publish submitted contributions through the existing review queue.",
    drivers: ["Lived experience", "Scoped moderation", "Source and decision accountability"],
    sources: [],
    limitations: ["A submitted or approved contribution is not independently verified testimony, clinical evidence or evidence of a program outcome.", "Actual moderation and participant acceptance require separate live verification."],
    status: "pilot",
  },
  {
    pathPrefix: "/",
    title: "A useful first step, with the reasoning in view",
    summary: "Begin with what matters to you, then inspect the reasons, sources and limits behind the experience.",
    designRationale: "Product decision: public exploration starts with a question and a small set of pathways. Roles and explanation depth remain correctable. Safety guidance appears before ordinary discovery when a potential urgent concern is recognized.",
    drivers: ["MAGNET · connect the question to a pathway", "Rosetta · adjust explanation depth", "DIS and MAP–GAP · make uncertainty visible"],
    sources: [s.clearContent, s.accessibility, s.referralReview, s.hematuria, s.emergencyGuidance, s.maternalWarningSigns, s.safeguarding],
    limitations: ["No clinical safety classifier is established as validated by these references. An unrecognized phrase must not be interpreted as reassurance.", "The number and order of starting pathways are design choices awaiting user evaluation.", previewLimit, methodLimit],
    status: "public-preview",
  },
  {
    pathPrefix: "/austin",
    guideUpdatedOn: "2026-12-14",
    title: "Austin: one household, connected needs and practical steps",
    summary: "Explore the original city data, the sources behind the practical pathways, and the reasons for showing one connected plan.",
    designRationale: "Product decision: follow a fictional household, let visitors select priorities and change stakeholder perspective, then connect each selected need to local public resources and follow-through. Show neighborhood measures separately from an individual's circumstances.",
    drivers: ["Person-led narrative and accessible choices", "Community resource navigation and explicit consent", "City of Austin published census-tract measures", "DIS and MAP–GAP · distinguish intended, delivered and experienced outcomes"],
    sources: [s.austinMobility, s.austinMobilityData, s.texasChildcare, s.childcareAvailability, s.travisChildcare, s.texas211, s.referralReview, s.clearContent, s.accessibility],
    limitations: ["Maya and Lucy and their illustrations are fictional, not actual clients or outcome evidence.", "The city dataset and resource leads are public sources; eligibility, availability, partner acknowledgment and completed services require direct confirmation.", "The self-reported follow-through plan is not an accepted referral or a shared case record.", previewLimit],
    status: "public-preview",
  },
  {
    pathPrefix: "/marketplace",
    title: "Resource discovery with provenance and practical limits",
    summary: "Compare the service, its source, geographic fit and what still needs confirmation.",
    designRationale: "Product decision: distinguish provider identity, licensing where applicable, service description, operating status and capacity. Show the source and unknowns; use existing directories and program pathways. Organizational grants and household assistance remain separate.",
    drivers: ["ChildCORE · childcare discovery", "Veteran resources · role-specific options", "ThriveUp · community navigation", "GrantPath · funding and applicant fit", "MAP–GAP · coverage and capacity gaps"],
    sources: [s.hsds, s.texasChildcare, s.childcareAvailability, s.travisChildcare, s.williamsonChildcare, s.texas211, s.veteranFamilies, s.grantEligibility],
    limitations: ["A search result is a lead, not a reserved opening, verified eligibility or warm handoff.", "An empty directory or failed request is not evidence that the community has no services.", "A postal ZIP, Census area, county and provider service area are not interchangeable.", previewLimit],
    status: "public-preview",
  },
  {
    pathPrefix: "/privacy",
    title: "Your permissions and the boundaries of each connection",
    summary: "Understand what a preference allows and when a separate authorization is needed.",
    designRationale: "Product decision: optional personalization begins off, and every referral needs its own purpose, recipient and information scope. The conservative small-cell threshold is an internal safeguard, not a legal determination of de-identification.",
    drivers: ["Purpose-specific consent", "Least necessary disclosure", "Auditable authorization and revocation"],
    sources: [s.identity, s.deidentification, s.safeguarding, s.accessibility],
    limitations: ["A local preference demonstration is not a persisted account setting or authorization to share.", "Disabling optional features does not establish that hosting logs or essential processing are absent; retention and processor controls require their own notice.", "Suppression alone cannot prevent reconstruction through overlapping queries or subtraction.", previewLimit],
    status: "public-preview",
  },
  {
    pathPrefix: "/tour",
    title: "A guided introduction with honest capability labels",
    summary: "Learn the journey without having to master the tools underneath it.",
    designRationale: "Product decision: a short guided route introduces discovery, understanding, consent and follow-through. People may explore independently or change their starting point.",
    drivers: ["Progressive explanation", "Rosetta · comprehension", "MAP–GAP · intended and experienced journey"],
    sources: [s.clearContent, s.accessibility],
    limitations: ["A tour is orientation, not evidence of completed referrals, partner participation or measured benefit.", "Usability and comprehension require actual participant feedback; a synthetic walkthrough does not supply it."],
    status: "public-preview",
  },
  {
    pathPrefix: "/workspace",
    title: "One inquiry with its evidence and next steps together",
    summary: "Keep the question, sources, limitations and follow-through connected as the work becomes deeper.",
    designRationale: "Product decision: preserve the same inquiry across specialist perspectives and separate preparation, authorization, transfer, acknowledgment and outcome.",
    drivers: ["DIS · context and competing explanations", "MAGNET · capability coordination", "Council · analytical perspectives"],
    sources: [s.referralReview, s.ahcEvaluation, s.accessibility],
    limitations: ["The availability of a workspace does not establish database recovery, tenant isolation or successful exchange with a partner; those need runtime receipts.", previewLimit, methodLimit],
    status: "pilot",
  },
  {
    pathPrefix: "/workspace/case",
    title: "A retained case preserves its evidence boundaries",
    summary: "Keep reported findings, original sources and unresolved questions distinct.",
    designRationale: "Product decision: a transferred inquiry retains its origin and limitations. Saving or reopening it does not independently verify the source or authorize action.",
    drivers: ["Evidence provenance", "DIS · competing explanations", "Purpose and access controls"],
    sources: [s.identity, s.accessibility],
    limitations: ["This rationale does not verify the case's substantive findings or establish clinical, research or service-delivery approval.", previewLimit],
    status: "pilot",
  },
  {
    pathPrefix: "/council",
    title: "See the evidence and disagreements behind an analysis",
    summary: "Analytical perspectives help examine a question while preserving source limits and human authority.",
    designRationale: "Product decision: show sources, uncertainty and competing explanations alongside conclusions. Generated perspectives must remain distinguishable from actual experts and participant testimony.",
    drivers: ["Council · disciplinary perspectives", "DIS · alternative explanations", "Evidence mesh · source lineage"],
    sources: [s.clearContent, s.accessibility],
    limitations: ["No cited study validates the Council as an expert consensus or demonstrates better decisions.", "Different model responses using the same study do not become independent empirical evidence.", methodLimit],
    status: "pilot",
  },
  {
    pathPrefix: "/rosetta",
    title: "Change the explanation without changing the evidence",
    summary: "Adjust language and depth while keeping uncertainty, meaning and important conditions intact.",
    designRationale: "Product decision: offer a simpler explanation when a person says the response is unclear. Clarity feedback is a conversation aid; it is not a validated comprehension score.",
    drivers: ["Rosetta · explanation and understanding", "Source-preserving translation"],
    sources: [s.clearContent, s.accessibility],
    limitations: ["A clearer-looking response may still be misunderstood. Assess understanding with real users and preserve clinical or scientific qualifications.", "Changing wording does not improve the underlying strength of evidence."],
    status: "pilot",
  },
  {
    pathPrefix: "/planning",
    title: "Connect a proposed action to context, ownership and follow-up",
    summary: "Make assumptions and responsibilities visible before turning an idea into a commitment.",
    designRationale: "Product decision: separate a plan from approval, delivery and measured outcomes. Keep local workflow, capacity and sustainment questions with the proposed action.",
    drivers: ["Four-Reality MAP–GAP", "Implementation planning", "SALP · candidate leverage points"],
    sources: [s.referralReview, s.ahcEvaluation],
    limitations: ["Named responsibilities are proposals until the people or organizations accept them.", "The Four-Reality MAP–GAP structure is Panorama's operating method; these sources do not independently validate it.", methodLimit],
    status: "pilot",
  },
  {
    pathPrefix: "/integrations",
    title: "Connections that preserve the source and its authority",
    summary: "Understand what each connection can exchange and which conditions remain unverified.",
    designRationale: "Product decision: reuse established systems and retain their data meaning, identity and consent boundaries. Separate directory information from transactional referrals.",
    drivers: ["MAGNET · coordination", "HSDS · directory interchange", "Scoped federation · authorized transactions"],
    sources: [s.hsds, s.identity, s.referralReview],
    limitations: ["A listed interface or configured endpoint is not evidence of a live authorized exchange.", "A successful API response does not establish persistence, recipient acknowledgment or a human outcome.", previewLimit],
    status: "pilot",
  },
  {
    pathPrefix: "/coverage",
    title: "Coverage navigation anchored to official routes",
    summary: "Distinguish finding help, applying, receiving an official decision and accessing care.",
    designRationale: "Product decision: direct people to the relevant official Marketplace or program, explain helper roles, and keep estimates separate from eligibility determinations.",
    drivers: ["Coverage navigation", "Official-source routing", "Follow-through and recipient understanding"],
    sources: [s.coverageHelp, s.clearContent, s.accessibility],
    limitations: ["Plan costs and eligibility depend on current program rules and individual facts. Confirm them through the official secure service.", "User-recorded progress is not independent verification of insurance coverage or access to care."],
    status: "public-preview",
  },
  {
    pathPrefix: "/collaborate",
    title: "Contribution with clear stewardship and review",
    summary: "People and organizations can contribute knowledge and feedback within an explicit review process.",
    designRationale: "Product decision: preserve existing community workflows and distinguish a submitted contribution from approved publication, a partnership or permission to share sensitive records.",
    drivers: ["Community participation", "Resource stewardship", "Owner-authorized publication"],
    sources: [s.referralReview, s.texas211Stewardship, s.accessibility],
    limitations: ["An invitation or contribution does not establish a signed partnership or commitment.", "The collaboration process and governance choices need participant evaluation; citations do not prove acceptance."],
    status: "co-build",
  },
  {
    pathPrefix: "/research-program",
    title: "Research design remains separate from operational monitoring",
    summary: "Define the question, comparison, measures and uncertainties before interpreting a result.",
    designRationale: "Product decision: keep descriptive service activity separate from causal evaluation and test whether differences in context could explain differences in outcomes.",
    drivers: ["DIS · instrument and context fit", "Implementation science", "Research governance"],
    sources: [s.ahcEvaluation, s.referralReview, s.deidentification],
    limitations: ["A before-and-after pattern alone does not establish an intervention effect.", "Local hypotheses, study designs and synthetic personas are not observed research participants or findings.", "Research use requires an appropriate protocol, permissions and any applicable ethics review."],
    status: "pilot",
  },
  {
    pathPrefix: "/research-program/method-validation",
    title: "Test the method against the question it claims to answer",
    summary: "Inspect assumptions, denominators and alternative explanations before interpreting an estimate.",
    designRationale: "Product decision: require fit between a research question and its measurement or comparison method. A numerical output can be correct arithmetic without supporting the intended claim.",
    drivers: ["Method validation", "Independent challenge", "Reproducible evaluation"],
    sources: [],
    limitations: ["No page-specific external study validating this method workbench has been established in this review. The rationale is a product and scientific-governance decision.", "Any method-specific causal claim needs its own sources, design assumptions, data and qualified review."],
    status: "pilot",
  },
  {
    pathPrefix: "/research-program/evidence-action",
    title: "Evidence informs action; local fit determines the next step",
    summary: "Keep source findings, implementation conditions and outcome questions connected.",
    designRationale: "Product decision: move from a supported finding to a bounded local plan, with responsible roles, resources, alternative explanations and follow-up measures.",
    drivers: ["Evidence-to-action bridge", "Implementation fit", "MAP–GAP · closure and adaptation"],
    sources: [s.referralReview, s.ahcEvaluation],
    limitations: ["A published result does not automatically transfer to another community or population.", "Implementation and outcome claims require their own observed evidence.", methodLimit],
    status: "pilot",
  },
  {
    pathPrefix: "/decision-lab",
    title: "A transparent place to challenge a proposed decision",
    summary: "Separate the question, evidence, assumptions and authority before acting.",
    designRationale: "Product decision: expose uncertainty and competing explanations rather than assign an unsupported universal readiness score.",
    drivers: ["Decision assurance", "DIS · competing explanations", "Human authority"],
    sources: [],
    limitations: ["This lab's decision structure is a product and governance design. No external validation of the complete instrument is asserted.", "Synthetic examples can test behavior but cannot establish sound decisions in real settings."],
    status: "pilot",
  },
  {
    pathPrefix: "/showcase/connected-wraparound",
    title: "An illustrative journey with testable outcome questions",
    summary: "Compare the proposed connected experience with fragmentation without inventing results.",
    designRationale: "Product decision: use fictional families to explain handoffs and formulate hypotheses that a future pilot can evaluate.",
    drivers: ["Four-Reality MAP–GAP", "ChainWeb · dependencies", "Recipient-confirmed follow-through"],
    sources: [s.referralReview, s.ahcEvaluation],
    limitations: ["The families and comparisons are illustrative. They are not testimonials, experimental findings or evidence of Panorama's impact.", "Technical demonstration and recipient-confirmed human benefit require separate acceptance evidence."],
    status: "public-preview",
  },
  {
    pathPrefix: "/showcase/wichita-wraparound",
    title: "A place-based scenario whose local facts need verification",
    summary: "Explore a coordination scenario while preserving the distinction between a model and a community's experience.",
    designRationale: "Product decision: show relationships and possible implementation gaps as questions to investigate with local stakeholders.",
    drivers: ["DIS · local context", "ChainWeb · relationships", "MAP–GAP · proposed bridge"],
    sources: [s.referralReview],
    limitations: ["The cited review does not validate this local scenario, establish local resources or document stakeholder participation.", "A scenario is not a service agreement or a measured outcome."],
    status: "public-preview",
  },
  {
    pathPrefix: "/realty-atlas",
    title: "Place-based exploration with explicit source limits",
    summary: "Interpret geographic information at the scale and time its sources support.",
    designRationale: "Product decision: geographic exploration should preserve source resolution, uncertainty and the difference between a location and a service area.",
    drivers: ["Geographic context", "Source provenance", "DIS · local interpretation"],
    sources: [],
    limitations: ["No page-specific external validation was established in this review. This rationale is a product decision, not a claim of validated GIS accuracy.", "A displayed map or boundary does not establish property, program or household eligibility."],
    status: "pilot",
  },
];

export const FALLBACK_PAGE_EVIDENCE: PageEvidence = {
  pathPrefix: "*",
  title: "How to interpret this page",
  summary: "Design choices, source evidence and demonstrated capability are different kinds of information.",
  designRationale: "Product decision: keep navigation understandable and make sources, assumptions and consequential actions inspectable. This page has no separately reviewed evidence mapping yet.",
  drivers: ["Human-centered navigation", "Transparent evidence and limitations"],
  sources: [],
  limitations: ["No page-specific citable evidence is asserted. Evidence for particular content must appear with that content.", "An unmapped page is an evidence-coverage gap, not proof that its content or functionality has been validated."],
  status: "public-preview",
};

/** Longest complete route prefix wins; queries and fragments never enter output. */
export function getPageEvidence(pathname: string | null | undefined): PageEvidence {
  if (typeof pathname !== "string" || !pathname.startsWith("/") || pathname.startsWith("//")) {
    return FALLBACK_PAGE_EVIDENCE;
  }
  const path = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  let match: PageEvidence | undefined;
  for (const entry of PANORAMA_PAGE_EVIDENCE) {
    if (path === entry.pathPrefix || (entry.pathPrefix !== "/" && path.startsWith(`${entry.pathPrefix}/`))) {
      if (!match || entry.pathPrefix.length > match.pathPrefix.length) match = entry;
    }
  }
  return match ?? FALLBACK_PAGE_EVIDENCE;
}
