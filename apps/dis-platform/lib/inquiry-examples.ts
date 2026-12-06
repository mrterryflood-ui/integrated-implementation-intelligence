/**
 * Curated published-evidence examples for the existing consultation journey.
 * Source IDs, uncertainty and illustrative status travel with the brief.
 * Reviewed on 2026-12-06; this date is not a live retrieval timestamp.
 */
export type InquiryExampleSource = Readonly<{
  id: string;
  title: string;
  citation: string;
  url: string;
  doi: string;
  year: number;
  reviewedOn: string;
  reviewDepth: string;
  status: "PUBLISHED_SOURCE_REPORT";
}>;

export type InquiryExample = Readonly<{
  id: string;
  shortTitle: string;
  title: string;
  question: string;
  summary: string;
  domains: readonly string[];
  intendedOutcome: string;
  status: "ILLUSTRATIVE_PROPOSED_INVESTIGATION";
  statusLabel: string;
  reviewedOn: string;
  scenario: string;
  evidence: readonly Readonly<{
    id: string;
    sourceId: string;
    label: string;
    finding: string;
    limitations: string;
  }>[];
  sources: readonly InquiryExampleSource[];
  connection: Readonly<{
    established: string;
    plausible_but_unsettled: string;
    not_established: string;
  }>;
  nextQuestions: readonly string[];
  investigation: Readonly<{
    status: string;
    question: string;
    comparison: string;
    discriminating_observations: string;
    interpretation: string;
  }>;
  measurement: Readonly<{
    activities: readonly string[];
    outcomes: readonly string[];
    denominatorsAndTiming: string;
  }>;
  implementation: Readonly<{
    reported: string;
    localHypotheses: readonly string[];
    possibleFacilitators: readonly string[];
  }>;
  sustainment: readonly Readonly<{ role: string; action: string }>[];
  userChoices: readonly Readonly<{
    label: string;
    options: readonly string[];
    reason: string;
  }>[];
  challenge: string;
  limitations: readonly string[];
}>;

export const INQUIRY_EXAMPLES: readonly InquiryExample[] = [
  {
    "id": "oral_health_glycemic",
    "shortTitle": "Gum health and glucose control",
    "title": "When gum health improves, what changes in glucose control?",
    "question": "For a defined population with both conditions, does a coordinated medical–dental pathway add useful benefit to an adequately described current pathway?",
    "summary": "Published trials support a modest average glycemic benefit from treating periodontitis in people who already have diabetes and gum disease. A large trial also found improved gum measures without improved HbA1c. Examine what differs, what is actually measured, and whether a coordinated care pathway improves delivery and outcomes in its own setting.",
    "domains": [
      "Periodontology",
      "Diabetes care",
      "Measurement and causal inference",
      "Care delivery",
      "Patient experience"
    ],
    "intendedOutcome": "Reliable access to appropriate periodontal care, improved oral health, and a clear understanding of whether glycemic control also changes.",
    "status": "ILLUSTRATIVE_PROPOSED_INVESTIGATION",
    "statusLabel": "Illustrative proposed investigation",
    "reviewedOn": "2026-12-06",
    "scenario": "A medical team and a dental team want to understand whether connecting their care improves outcomes for adults with type 2 diabetes and diagnosed periodontitis. The example supplies no patient records and assumes no local treatment effect.",
    "evidence": [
      {
        "id": "oral_health_glycemic-finding-1",
        "sourceId": "BIO-04",
        "label": "Evidence supporting a bounded average effect",
        "finding": "The 2022 Cochrane review included 35 trials and 3,249 randomized participants. At 3–4 months, 30 trials/2,443 analyzed participants yielded an HbA1c mean difference of −0.43 percentage points (95% CI −0.59 to −0.28). Review authors rated the evidence moderate certainty.",
        "limitations": "Mostly type 2 diabetes with established periodontitis; this does not establish diabetes prevention or long-term complication reduction."
      },
      {
        "id": "oral_health_glycemic-finding-2",
        "sourceId": "BIO-04",
        "label": "Time-matched context",
        "finding": "The same review reports a six-month pooled mean difference of −0.30 percentage points (95% CI −0.52 to −0.08), from 12 trials/1,457 participants.",
        "limitations": "This was verified on the official review page for this brief. It should accompany, rather than be omitted from, comparison with the six-month DPTT result."
      },
      {
        "id": "oral_health_glycemic-finding-3",
        "sourceId": "BIO-05",
        "label": "Important counterevidence within the evidence family",
        "finding": "DPTT randomized 514 adults with type 2 diabetes, HbA1c 7% to <9%, and periodontitis. Its reported six-month adjusted glycemic difference was −0.05 percentage points (95% CI −0.23 to 0.12), despite improvement in periodontal measures.",
        "limitations": "The trial is included in the Cochrane review. It is not an independent vote against the review; a pooled average does not imply a uniform response in every setting."
      }
    ],
    "sources": [
      {
        "id": "BIO-04",
        "title": "Treatment of periodontitis for glycaemic control in people with diabetes mellitus",
        "citation": "Simpson TC, Clarkson JE, Worthington HV, et al. Treatment of periodontitis for glycaemic control in people with diabetes mellitus. Cochrane Database Syst Rev. 2022;4:CD004714. doi:10.1002/14651858.CD004714.pub4.",
        "url": "https://www.cochrane.org/evidence/CD004714_does-treatment-gum-disease-help-people-diabetes-control-blood-sugar-levels",
        "doi": "10.1002/14651858.CD004714.pub4",
        "year": 2022,
        "reviewedOn": "2026-12-06",
        "reviewDepth": "Official Cochrane results, methods summary, certainty and limitations inspected; underlying trials not all reappraised.",
        "status": "PUBLISHED_SOURCE_REPORT"
      },
      {
        "id": "BIO-05",
        "title": "The effect of nonsurgical periodontal therapy on hemoglobin A1c levels in persons with type 2 diabetes and chronic periodontitis: a randomized clinical trial",
        "citation": "Engebretson SP, Hyman LG, Michalowicz BS, et al. The effect of nonsurgical periodontal therapy on hemoglobin A1c levels in persons with type 2 diabetes and chronic periodontitis: a randomized clinical trial. JAMA. 2013;310(23):2523–2532. doi:10.1001/jama.2013.282431.",
        "url": "https://pubmed.ncbi.nlm.nih.gov/24346989/",
        "doi": "10.1001/jama.2013.282431",
        "year": 2013,
        "reviewedOn": "2026-12-06",
        "reviewDepth": "Primary indexed abstract fully inspected; direct PMC/JAMA opening blocked.",
        "status": "PUBLISHED_SOURCE_REPORT"
      }
    ],
    "connection": {
      "established": "A periodontal intervention has been tested against a glycemic endpoint in people with both conditions.",
      "plausible_but_unsettled": "Biological response, treatment protocol, baseline disease, concurrent diabetes management, follow-up and delivery differences may contribute to heterogeneous findings. These explanations require testing.",
      "not_established": "The complete causal mechanism, universal individual benefit, prevention of diabetes, or an effect of Panorama."
    },
    "nextQuestions": [
      "At comparable follow-up, do differences remain after aligning eligibility, treatment content, baseline HbA1c, outcome methods and risk of bias?",
      "In a local pathway, was appropriate care actually received and did periodontal status improve before interpreting a glycemic result?",
      "Does the added coordination improve receipt and person-valued outcomes over the existing pathway, and at what burden and cost?"
    ],
    "investigation": {
      "status": "Proposal for discussion, not an approved protocol.",
      "question": "For a defined population with both conditions, does a coordinated medical–dental pathway add useful benefit to an adequately described current pathway?",
      "comparison": "Compare delivery approaches while preserving appropriate clinical care. Attribute any effect to the package tested; a platform-specific claim requires a separate design.",
      "discriminating_observations": "Record care offered and received, standardized periodontal measures, HbA1c at matched times, diabetes medication changes, attendance barriers, participant priorities and follow-up loss.",
      "interpretation": "Improved periodontal status without a glycemic difference is a meaningful result, not a failed dental treatment. A change in HbA1c alone does not identify the mechanism."
    },
    "measurement": {
      "activities": [
        "Records connected",
        "Appointments scheduled",
        "Procedures completed"
      ],
      "outcomes": [
        "Periodontal health",
        "HbA1c at a specified follow-up",
        "Participant-valued oral function and treatment burden"
      ],
      "denominatorsAndTiming": "Report all assigned/eligible participants and completers separately; distinguish 3–4-month, six-month and longer follow-up. Keep absolute percentage-point changes distinct from relative percentage reductions."
    },
    "implementation": {
      "reported": "Trial protocols and populations vary; DPTT improved periodontal measures without a glycemic effect. The review found harms incompletely reported.",
      "localHypotheses": [
        "Cost or travel prevents attendance",
        "Appointments and medication-management records are poorly connected",
        "The pathway adds coordination work without improving receipt"
      ],
      "possibleFacilitators": [
        "A shared, understandable plan",
        "Named clinical responsibility and reliable handoffs",
        "Affordable, accessible visits and follow-up"
      ]
    },
    "sustainment": [
      {
        "role": "Clinical and methods reviewers",
        "action": "Reconcile overlapping studies and comparable endpoints; retain the null trial and uncertainty."
      },
      {
        "role": "Participants and service teams",
        "action": "Identify the intended benefit, actual access barriers and acceptable burden."
      },
      {
        "role": "Partner operations and finance teams",
        "action": "Cost recurring treatment, coordination and measurement work separately; identify who supports each function."
      }
    ],
    "userChoices": [
      {
        "label": "Research focus",
        "options": [
          "Understand variation in the published treatment effect",
          "Evaluate a local care-delivery pathway"
        ],
        "reason": "These require different comparisons and data."
      },
      {
        "label": "Primary benefit",
        "options": [
          "Oral health and function",
          "Glycemic control",
          "A prespecified combination"
        ],
        "reason": "No outcome should become primary only because it improves."
      },
      {
        "label": "Investigation scope",
        "options": [
          "Evidence-only example",
          "Partner-designed prospective investigation"
        ],
        "reason": "Selecting an example does not enroll anyone or initiate clinical action."
      }
    ],
    "challenge": "What observation would show that the proposed connection or delivery explanation is wrong, incomplete, or clinically unimportant?",
    "limitations": [
      "Published findings are source reports, not results produced by Panorama.",
      "The local scenario and next investigation are illustrative proposals, with no participant records or invented results.",
      "This is a selected evidence set with stated review depth, not a complete updated systematic review.",
      "The complete causal mechanism, universal individual benefit, prevention of diabetes, or an effect of Panorama."
    ]
  },
  {
    "id": "whole_life_navigation",
    "shortTitle": "Referrals and useful help",
    "title": "When does a referral become useful help?",
    "question": "Among people who want help with a defined priority, does a specified support package improve actual service receipt and sustained person-valued benefit relative to a credible existing route?",
    "summary": "Navigation improved a resource-access endpoint in one randomized trial and added no detected benefit over strong written resources in another. Implementation studies show why contact, waiting, service receipt and need resolution must remain separate. Investigate which barrier actually limits useful support in a defined local journey.",
    "domains": [
      "Community services",
      "Social policy",
      "Human services",
      "Service operations",
      "Measurement",
      "Economics"
    ],
    "intendedOutcome": "People obtain support that addresses a priority they recognize, with manageable time, effort and cost.",
    "status": "ILLUSTRATIVE_PROPOSED_INVESTIGATION",
    "statusLabel": "Illustrative proposed investigation",
    "reviewedOn": "2026-12-06",
    "scenario": "A community partnership wants to help people obtain housing, food, transport or employment-related support. A completed referral is visible in its records, but whether help was received and useful is a separate question. No local failure rate or success rate is assumed.",
    "evidence": [
      {
        "id": "whole_life_navigation-finding-1",
        "sourceId": "WL-02",
        "label": "Positive randomized access result",
        "finding": "Ontario ARC navigation versus signposting: 326 randomized; reported access was 50.3% versus 35.8%, difference +14.5 percentage points (95% CI 3.9–25.2).",
        "limitations": "Access included use, appointment, intake or waitlisting. Only 237 completed follow-up; missing responses were coded no access in the all-randomized analysis."
      },
      {
        "id": "whole_life_navigation-finding-2",
        "sourceId": "WL-07",
        "label": "Active-comparator counterevidence",
        "finding": "Among 611 caregiver–child dyads, added navigation did not show significant incremental improvement over personalized written resources in the reported six-month social-risk and health/functioning outcomes; 441 completed follow-up.",
        "limitations": "Different population, comparator and endpoints from ARC; not a head-to-head ranking or proof of equivalence."
      },
      {
        "id": "whole_life_navigation-finding-3",
        "sourceId": "WL-05",
        "label": "Denominator and endpoint warning",
        "finding": "1,224 patients referred; 461 reached (37.7%); 400 with at least one need resolved OR resolution in progress (32.7% of all referred; 86.8% of reached).",
        "limitations": "Observational implementation results. The combined endpoint is not a resolved-only rate or causal effect."
      },
      {
        "id": "whole_life_navigation-finding-4",
        "sourceId": "WL-04",
        "label": "Capacity and funding context",
        "finding": "NCCARE360 reported resolution of 88% during its funded service period versus approximately 30–31% later.",
        "limitations": "An uncontrolled two-period comparison cannot isolate a funding or platform effect. Abstract and main text differ on the later percentage."
      }
    ],
    "sources": [
      {
        "id": "WL-02",
        "title": "A Randomized Controlled Trial of Social Prescribing: Comparing a Comprehensive Navigation Model With Signposting",
        "citation": "Dahrouge S, Gauthier AP, Durand F, et al. A Randomized Controlled Trial of Social Prescribing: Comparing a Comprehensive Navigation Model With Signposting. Ann Fam Med. 2026;24(4):301–310. doi:10.1370/afm.250265.",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC13405914/",
        "doi": "10.1370/afm.250265",
        "year": 2026,
        "reviewedOn": "2026-12-06",
        "reviewDepth": "Targeted primary full text: recruitment, comparator, outcome definition, missing-data strategy, Table 3.",
        "status": "PUBLISHED_SOURCE_REPORT"
      },
      {
        "id": "WL-07",
        "title": "Effects of In-Person Assistance vs Personalized Written Resources About Social Services on Household Social Risks and Child and Caregiver Health: A Randomized Clinical Trial",
        "citation": "Gottlieb LM, Adler NE, Wing H, et al. Effects of In-Person Assistance vs Personalized Written Resources About Social Services on Household Social Risks and Child and Caregiver Health: A Randomized Clinical Trial. JAMA Netw Open. 2020;3(3):e200701. doi:10.1001/jamanetworkopen.2020.0701.",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC7064877/",
        "doi": "10.1001/jamanetworkopen.2020.0701",
        "year": 2020,
        "reviewedOn": "2026-12-06",
        "reviewDepth": "Targeted primary full text: intervention, sample flow, results table, comparator discussion, limitations.",
        "status": "PUBLISHED_SOURCE_REPORT"
      },
      {
        "id": "WL-05",
        "title": "The Impact of a Bidirectional Clinic to Community Social Care Referral Program",
        "citation": "Bolen SD, Lever J, Mundorf C, et al. The Impact of a Bidirectional Clinic to Community Social Care Referral Program. Med Care. 2025;63(6):449–457. doi:10.1097/MLR.0000000000002144.",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC13505879/",
        "doi": "10.1097/MLR.0000000000002144",
        "year": 2025,
        "reviewedOn": "2026-12-06",
        "reviewDepth": "Targeted primary full text: population, intervention, reach, outcome definitions and limitations.",
        "status": "PUBLISHED_SOURCE_REPORT"
      },
      {
        "id": "WL-04",
        "title": "Implementation of NCCARE360, a Digital Statewide Closed-Loop Referral Platform to Improve Health and Social Care Coordination: Evidence from the North Carolina COVID-19 Support Services Program",
        "citation": "Drake C, McPeek Hinz E, Granger BB, et al. Implementation of NCCARE360, a Digital Statewide Closed-Loop Referral Platform to Improve Health and Social Care Coordination: Evidence from the North Carolina COVID-19 Support Services Program. N C Med J. 2024;85(2):134–142. doi:10.18043/001c.94877.",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC13368327/",
        "doi": "10.18043/001c.94877",
        "year": 2024,
        "reviewedOn": "2026-12-06",
        "reviewDepth": "Targeted primary full text and publisher version: methods, results, implementation, limitations; table image not numerically adjudicated.",
        "status": "PUBLISHED_SOURCE_REPORT"
      }
    ],
    "connection": {
      "established": "Information, human assistance and recipient service capacity are distinguishable parts of service delivery, with different measured endpoints in these studies.",
      "plausible_but_unsettled": "Navigation could help when the barrier is finding or completing a pathway; additional service capacity could matter when the barrier is unavailable help. Local evidence must discriminate between these possibilities.",
      "not_established": "Universal need resolution, improved outcomes in every life domain, platform-attributable savings, or comparative superiority across these unlike trials."
    },
    "nextQuestions": [
      "Is the main loss before contact, during eligibility/acceptance, while waiting for capacity, or after a service is received?",
      "Does the existing comparator already provide strong, personalized assistance?",
      "Would additional human support, available services, or a better technical handoff change the limiting step?"
    ],
    "investigation": {
      "status": "Proposed comparative question; not a launched study.",
      "question": "Among people who want help with a defined priority, does a specified support package improve actual service receipt and sustained person-valued benefit relative to a credible existing route?",
      "comparison": "Describe and resource the comparator accurately. A package comparison can estimate package value; separating navigation, service capacity and platform effects needs sufficient independent comparisons.",
      "discriminating_observations": "Keep dated states for need, desire for help, offer, acceptance/decline, contact, recipient acceptance, wait, service receipt, usefulness, unresolved need and sustained benefit.",
      "interpretation": "Unknown status, declined help and known failure are different. Avoid conditioning the primary benefit claim only on people successfully reached."
    },
    "measurement": {
      "activities": [
        "Referrals transmitted",
        "Messages delivered",
        "Cases opened",
        "Appointments or waitlist entries"
      ],
      "outcomes": [
        "Service actually received",
        "Need improved or resolved",
        "Person-valued functioning and participation",
        "Administrative and time burden"
      ],
      "denominatorsAndTiming": "Retain the initial eligible/assigned denominator and each transition denominator. Publish unknown status and follow-up loss; choose timing that fits the service and its urgency."
    },
    "implementation": {
      "reported": "The Cleveland study reports contact losses, staffing turnover, shortages and competing demands. NCCARE360 provides an observational funding/capacity signal.",
      "localHypotheses": [
        "Contact methods do not fit participants",
        "Eligibility information is inaccurate",
        "Providers lack available capacity",
        "The offered service does not match the person's priority"
      ],
      "possibleFacilitators": [
        "Participant choice and human fallback",
        "Maintained service information and named receiving responsibility",
        "Funded delivery capacity and manageable navigator caseloads"
      ]
    },
    "sustainment": [
      {
        "role": "Participants and frontline partners",
        "action": "Choose the priority and explain the burden and usefulness of the actual journey."
      },
      {
        "role": "Navigation and recipient organizations",
        "action": "Verify contact, acceptance and receipt; retain responsibility for unresolved handoffs."
      },
      {
        "role": "Research and finance partners",
        "action": "Compare incremental benefit with full recurring staff, service and information-maintenance costs by stakeholder."
      }
    ],
    "userChoices": [
      {
        "label": "Life domain",
        "options": [
          "Housing or daily living",
          "Employment or education",
          "Another locally selected priority"
        ],
        "reason": "Evidence from one pathway does not validate every domain."
      },
      {
        "label": "Decision to investigate",
        "options": [
          "Information and navigation",
          "Recipient capacity",
          "Complete support package"
        ],
        "reason": "The question determines the comparison."
      },
      {
        "label": "Success measure",
        "options": [
          "Verified receipt and usefulness",
          "Sustained priority-specific outcome"
        ],
        "reason": "Access alone may be a useful milestone but is not the promised end state."
      }
    ],
    "challenge": "Could the favorable percentage be produced by a smaller denominator, a mixed endpoint, selection into follow-up, or a weak comparator?",
    "limitations": [
      "Published findings are source reports, not results produced by Panorama.",
      "The local scenario and next investigation are illustrative proposals, with no participant records or invented results.",
      "This is a selected evidence set with stated review depth, not a complete updated systematic review.",
      "Universal need resolution, improved outcomes in every life domain, platform-attributable savings, or comparative superiority across these unlike trials."
    ]
  },
  {
    "id": "school_policy_learning",
    "shortTitle": "School policy and participation",
    "title": "Does a scheduled activity become an experienced benefit?",
    "question": "Does an adapted support model preserve policy delivery while improving or maintaining actual participation and acceptable burden in the local setting?",
    "summary": "A school-policy partnership used successive trials to study implementation, learner activity and delivery costs. An early trial measured student activity by accelerometer; later trials used teacher-scheduled minutes. A published correction changes the adaptation estimate and requires a qualified interpretation. Examine each outcome and what transfers to a local setting.",
    "domains": [
      "Education",
      "Public administration",
      "Implementation science",
      "Evaluation",
      "Economics",
      "Student and family experience"
    ],
    "intendedOutcome": "Learners can participate in useful, inclusive activity, and schools can sustain delivery without unreasonable burden.",
    "status": "ILLUSTRATIVE_PROPOSED_INVESTIGATION",
    "statusLabel": "Illustrative proposed investigation",
    "reviewedOn": "2026-12-06",
    "scenario": "An education–community partnership wants to know whether its policy reaches the classroom and the learner. It starts from an existing evaluated support model and asks what additional evidence is needed locally. No school or student dataset is created.",
    "evidence": [
      {
        "id": "school_policy_learning-finding-1",
        "sourceId": "WL-09",
        "label": "Policy-implementation evidence",
        "finding": "In the reported 61-school trial, support increased teacher-scheduled physical activity by 44.2 minutes/week versus waitlist (95% CI 32.8–55.7).",
        "limitations": "Teacher logbooks measured scheduling; these are not directly measured student activity or educational attainment."
      },
      {
        "id": "school_policy_learning-finding-2",
        "sourceId": "WL-11",
        "label": "Corrected adaptation estimate",
        "finding": "For the 48-school trial, the 2025 correction reports a 93.4% posterior probability of noninferiority and an adjusted difference of −7.48 scheduled minutes/week (95% credible interval −19.18 to 4.10), against a −16.4-minute margin.",
        "limitations": "Our interpretation against the corrected original paper's methods [WL-10]: the interval crosses the margin, so its stated interval-based rule does not demonstrate noninferiority. The authors retain a favorable overall conclusion. The correction and original report describe the same trial, not independent confirmations."
      },
      {
        "id": "school_policy_learning-finding-4",
        "sourceId": "WL-10",
        "label": "Setting-specific delivery cost",
        "finding": "The same 48-school trial reports delivery costs of AUD 1,057 per school for original PACE and AUD 684 for Adapted PACE.",
        "limitations": "These are health-service-provider costs in 2019 AUD, excluding research and program development. A lower delivery cost does not establish equivalent benefit or a complete local implementation budget."
      },
      {
        "id": "school_policy_learning-finding-5",
        "sourceId": "WL-12",
        "label": "Earlier measured learner activity",
        "finding": "A separate earlier 12-school trial, with 1,502 children participating, reported an accelerometer-measured increase of 3.0 minutes of moderate-to-vigorous physical activity per school day versus control (95% CI 2.2–3.8).",
        "limitations": "This is a student-activity endpoint from the earlier trial, not the 61-school scheduling endpoint or the 48-school adaptation comparison. It does not establish learner benefit in the proposed local setting. The primary indexed abstract was inspected; full text was not appraised."
      },
      {
        "id": "school_policy_learning-finding-3",
        "sourceId": "WL-09",
        "label": "Boundaries and counterweight",
        "finding": "The authors describe an established, resourced research–practice partnership and acknowledge absent parent/student engagement and further equity and routine-measurement needs.",
        "limitations": "The case does not randomly compare a learning ecosystem with no ecosystem. It is not proof of universal transfer or learner benefit in the proposed local setting."
      }
    ],
    "sources": [
      {
        "id": "WL-09",
        "title": "Learning Health System to rapidly improve the implementation of a school physical activity policy",
        "citation": "Lane, C., Nathan, N., Wiggers, J., Hall, A., Shoesmith, A., Bauman, A., Groombridge, D., Sutherland, R., & Wolfenden, L. (2024). Learning Health System to rapidly improve the implementation of a school physical activity policy. Implementation Science Communications, 5, 85. https://doi.org/10.1186/s43058-024-00619-3",
        "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC11292924/",
        "doi": "10.1186/s43058-024-00619-3",
        "year": 2024,
        "reviewedOn": "2026-12-06",
        "reviewDepth": "Primary full-text partnership account and limitations inspected. Underlying adaptation report and its 2025 correction were separately checked; the correction supersedes the account's earlier adaptation estimate.",
        "status": "PUBLISHED_SOURCE_REPORT"
      },
      {
        "id": "WL-10",
        "title": "Optimising a multi-strategy implementation intervention to improve the delivery of a school physical activity policy at scale: findings from a randomised noninferiority trial",
        "citation": "Lane, C., Wolfenden, L., Hall, A., et al. (2022). Optimising a multi-strategy implementation intervention to improve the delivery of a school physical activity policy at scale: findings from a randomised noninferiority trial. International Journal of Behavioral Nutrition and Physical Activity, 19, 106. https://doi.org/10.1186/s12966-022-01345-6",
        "url": "https://link.springer.com/article/10.1186/s12966-022-01345-6",
        "doi": "10.1186/s12966-022-01345-6",
        "year": 2022,
        "reviewedOn": "2026-12-06",
        "reviewDepth": "Corrected primary full-text methods, noninferiority margin and interval rule, updated result, cost perspective and limitations inspected alongside the 2025 correction. The correction and updated results supersede stale wording retained in the original discussion.",
        "status": "PUBLISHED_SOURCE_REPORT"
      },
      {
        "id": "WL-11",
        "title": "Correction: Optimising a multi-strategy implementation intervention to improve the delivery of a school physical activity policy at scale: findings from a randomised noninferiority trial",
        "citation": "Lane, C., Wolfenden, L., Hall, A., et al. (2025). Correction: Optimising a multi-strategy implementation intervention to improve the delivery of a school physical activity policy at scale: findings from a randomised noninferiority trial. International Journal of Behavioral Nutrition and Physical Activity, 22, 110. https://doi.org/10.1186/s12966-025-01776-x",
        "url": "https://link.springer.com/article/10.1186/s12966-025-01776-x",
        "doi": "10.1186/s12966-025-01776-x",
        "year": 2025,
        "reviewedOn": "2026-12-06",
        "reviewDepth": "Official correction inspected; revised posterior probability and interval replace the original estimate. Original methods and authors' retained conclusion were checked separately.",
        "status": "PUBLISHED_SOURCE_REPORT"
      },
      {
        "id": "WL-12",
        "title": "Implementation of a School Physical Activity Policy Improves Student Physical Activity Levels: Outcomes of a Cluster-Randomized Controlled Trial",
        "citation": "Nathan, N. K., Sutherland, R. L., Hope, K., et al. (2020). Implementation of a School Physical Activity Policy Improves Student Physical Activity Levels: Outcomes of a Cluster-Randomized Controlled Trial. Journal of Physical Activity and Health, 17(10), 1009–1018. https://doi.org/10.1123/jpah.2019-0595",
        "url": "https://pubmed.ncbi.nlm.nih.gov/32919383/",
        "doi": "10.1123/jpah.2019-0595",
        "year": 2020,
        "reviewedOn": "2026-12-06",
        "reviewDepth": "Primary PubMed-indexed abstract, trial sample, accelerometer endpoint and confidence interval inspected; full text not appraised.",
        "status": "PUBLISHED_SOURCE_REPORT"
      }
    ],
    "connection": {
      "established": "Education policy, public-health implementation, trial methods, practitioner experience and delivery economics informed successive adaptations.",
      "plausible_but_unsettled": "A similar inquiry process could improve local policy delivery, provided responsibilities, resources and appropriate measures exist.",
      "not_established": "Benefits to learners in the proposed local setting, educational attainment, broader wellbeing, or a causal effect of the learning-system structure itself."
    },
    "nextQuestions": [
      "Does scheduled activity occur, and can different learners participate meaningfully?",
      "Does a lower-cost support model preserve a prespecified worthwhile level of delivery and learner benefit?",
      "Which staff, partnership and measurement capacities are already present, and which must be sustained locally?"
    ],
    "investigation": {
      "status": "Proposed replication/extension question; not an approved school study.",
      "question": "Does an adapted support model preserve policy delivery while improving or maintaining actual participation and acceptable burden in the local setting?",
      "comparison": "Use the established support model as the comparator when the question concerns a cheaper adaptation. Define a defensible noninferiority margin with stakeholders before seeing results.",
      "discriminating_observations": "Combine scheduled minutes with a feasible, valid measure of delivery/participation, learner and parent accounts, staff workload, reach across groups, and recurring costs.",
      "interpretation": "Reduced external support cost can transfer work to teachers. Count that work before interpreting an adaptation as an efficiency gain."
    },
    "measurement": {
      "activities": [
        "Training sessions",
        "Materials distributed",
        "Policy adoption",
        "Teacher-scheduled minutes"
      ],
      "outcomes": [
        "Actual delivery and participation",
        "Learner-valued experience",
        "Accessibility and inclusion",
        "Sustained delivery with acceptable staff burden"
      ],
      "denominatorsAndTiming": "Keep schools, teachers and learners distinct. Report trial-specific samples; do not add 12, 61 and 48 schools as a deduplicated total. Define follow-up and any maintenance period explicitly."
    },
    "implementation": {
      "reported": "The partnership used dedicated expertise, stakeholder deliberation and sequential evaluation. Delivery adaptations reduced in-person external contact; parent/student voices were missing from the partnership’s decision process.",
      "localHypotheses": [
        "Scheduling competes with other requirements",
        "Equipment, space or accessibility constrain delivery",
        "Cost reduction shifts effort to teachers",
        "Research measurement cannot be maintained in routine work"
      ],
      "possibleFacilitators": [
        "Educator, learner and family participation",
        "Funded implementation and evaluation roles",
        "Practical measurement and explicit workload accounting"
      ]
    },
    "sustainment": [
      {
        "role": "Educators, learners and families",
        "action": "Define valued participation and acceptable burden; inspect differences between policy and experience."
      },
      {
        "role": "Practice and methods partners",
        "action": "Evaluate a specific adaptation and preserve the comparison, uncertainty and review record."
      },
      {
        "role": "School/service leaders and funders",
        "action": "Provide continuing coordination, training and measurement resources; distinguish trial costs from standing partnership costs."
      }
    ],
    "userChoices": [
      {
        "label": "Primary question",
        "options": [
          "Improve policy delivery",
          "Evaluate a lower-cost adaptation",
          "Measure learner participation"
        ],
        "reason": "These require different endpoints and comparisons."
      },
      {
        "label": "Whose experience is represented",
        "options": [
          "Educators plus learners and families",
          "Additional locally relevant groups"
        ],
        "reason": "The published case identifies missing voices as a limitation."
      },
      {
        "label": "Scale of claim",
        "options": [
          "This model in this setting",
          "A transferability hypothesis for another setting"
        ],
        "reason": "A useful precedent is not a universal effect."
      }
    ],
    "challenge": "Could an apparent efficiency gain be reduced measurement, transferred workload, or more scheduled activity without more meaningful participation?",
    "limitations": [
      "Published findings are source reports, not results produced by Panorama.",
      "The local scenario and next investigation are illustrative proposals, with no participant records or invented results.",
      "This is a selected evidence set with stated review depth, not a complete updated systematic review.",
      "Benefits to learners in the proposed local setting, educational attainment, broader wellbeing, or a causal effect of the learning-system structure itself."
    ]
  }
];

export function findInquiryExample(id: string): InquiryExample | undefined {
  return INQUIRY_EXAMPLES.find((example) => example.id === id);
}

/**
 * Keep the complete source-bound example in the existing draft/export path.
 * Never silently drop a missing citation or convert a proposed action to a result.
 * This performs structural checks, not independent scientific verification.
 */
export function renderInquiryExampleBrief(example: InquiryExample): string {
  const sourceIds = new Set<string>();
  for (const source of example.sources) {
    if (!source.id || sourceIds.has(source.id)) {
      throw new Error("Example source IDs must be present and unique.");
    }
    const url = new URL(source.url);
    if (url.protocol !== "https:" || !/^10\.\d{4,9}\/\S+$/.test(source.doi)) {
      throw new Error("Example sources need an HTTPS URL and DOI.");
    }
    sourceIds.add(source.id);
  }
  for (const point of example.evidence) {
    if (!sourceIds.has(point.sourceId)) {
      throw new Error("Example finding references a missing source: " + point.sourceId);
    }
  }

  return [
    "# " + example.title,
    "",
    "STATUS: " + example.statusLabel + ". Published source reports; not Panorama results.",
    "Evidence review date: " + example.reviewedOn + " (not a live retrieval timestamp).",
    "",
    "## Question and intended outcome",
    example.question,
    example.intendedOutcome,
    "Illustrative context: " + example.scenario,
    "",
    "## Evidence and counterevidence",
    ...example.evidence.map((point) =>
      "[" + point.sourceId + "] " + point.label + ": " + point.finding +
      " Limits: " + point.limitations),
    "",
    "## Connection and alternatives",
    "Supported connection: " + example.connection.established,
    "Hypothesis: " + example.connection.plausible_but_unsettled,
    "Not established: " + example.connection.not_established,
    ...example.nextQuestions.map((question) => "- " + question),
    "",
    "## Proposed investigation",
    example.investigation.status,
    "Comparison: " + example.investigation.comparison,
    "Observations: " + example.investigation.discriminating_observations,
    "Interpretation: " + example.investigation.interpretation,
    "",
    "## Measurement",
    "Activities: " + example.measurement.activities.join("; ") + ".",
    "Outcomes: " + example.measurement.outcomes.join("; ") + ".",
    example.measurement.denominatorsAndTiming,
    "",
    "## Implementation and sustainment",
    "Published implementation evidence: " + example.implementation.reported,
    "Local hypotheses to investigate: " + example.implementation.localHypotheses.join("; ") + ".",
    "Possible facilitators: " + example.implementation.possibleFacilitators.join("; ") + ".",
    ...example.sustainment.map((item) => "- Proposed role — " + item.role + ": " + item.action),
    "",
    "## Choices retained by the user",
    ...example.userChoices.map((choice) => "- " + choice.label + ": " +
      choice.options.join(" / ") + ". " + choice.reason),
    "Independent challenge: " + example.challenge,
    "",
    "## Limits",
    ...example.limitations.map((limit) => "- " + limit),
    "",
    "## Source register",
    ...example.sources.flatMap((source) => [
      "[" + source.id + "] " + source.citation,
      source.url,
      "DOI: " + source.doi + ". Review scope: " + source.reviewDepth,
      "State: " + source.status + ". Reviewed on: " + source.reviewedOn + ".",
      ""
    ])
  ].join("\n");
}
