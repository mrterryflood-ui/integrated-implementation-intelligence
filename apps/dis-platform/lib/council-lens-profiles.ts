/** Source-reviewed educational references, not participant identities or simulated testimony.
 * Checked 2026-12-08. Unreviewed entries use neutral discipline labels until evidence is added.
 * Registry expansion requires the same provenance and independent owner review. */
export type LensProfile={name:string;discipline:string;bio:string;source:string;method:string;methodSource:string;methodSourceLabel:string;methodLimit:string;checkedOn:string};
const rows=[
  [
    "socrates",
    "Socrates",
    "Critical inquiry",
    "Ancient Athenian philosopher; known through other authors’ accounts of his questioning and examination of people’s beliefs.",
    "https://plato.stanford.edu/entries/socrates/",
    "Ask for a clear definition, test its implications against examples, and examine contradictions before accepting an explanation.",
    "https://classics.mit.edu/Plato/euthyfro.html",
    "Plato, Euthyphro — primary dialogue in translation",
    "This is an educational reading of Plato's literary dialogue, not a transcript of Socrates or a substitute for empirical evidence."
  ],
  [
    "hypatia",
    "Hypatia",
    "Mathematical reasoning",
    "Mathematician and philosopher who taught mathematics and philosophy in Alexandria.",
    "https://mathshistory.st-andrews.ac.uk/Biographies/Hypatia/",
    "State model assumptions, compare alternatives against explicit criteria, and examine whether uncertainty could change their ranking.",
    "https://www.nasa.gov/reference/6-8-decision-analysis/",
    "NASA Systems Engineering Handbook — Decision Analysis",
    "This modern disciplinary method comes from NASA, not a reconstructed Hypatia procedure. Calculations still require suitable data and local validation."
  ],
  [
    "aristotle",
    "Aristotle",
    "Causal reasoning",
    "Ancient Greek philosopher whose account of causes distinguishes different kinds of explanations.",
    "https://plato.stanford.edu/entries/aristotle-causality/",
    "Distinguish material, form, the source of change, and purpose when examining different explanations for an outcome.",
    "https://classics.mit.edu/Aristotle/physics.2.ii.html",
    "Aristotle, Physics, Book II — primary text in translation",
    "This historical classification helps organize questions. It does not establish modern causal identification or prove that an intervention works."
  ],
  [
    "sarah-lord",
    "Sarah Lord",
    "Implementation science",
    "Clinical developmental psychologist and health-services and implementation researcher at Dartmouth, studying development, evaluation and implementation of digital care tools.",
    "https://geiselmed.dartmouth.edu/dcis/profile/sarah-lord-phd/",
    "Separate implementation outcomes such as adoption, fidelity and sustainability from service and patient outcomes; specify what to measure and when.",
    "https://pmc.ncbi.nlm.nih.gov/articles/PMC3068522/",
    "Proctor et al. (2011) — Outcomes for Implementation Research",
    "This disciplinary framework is by Proctor and colleagues, not a personal assessment by Lord. Measures and causal conclusions need validation in the actual setting."
  ],
  [
    "ford",
    "Henry Ford",
    "Operations and workflow",
    "Industrialist associated with the moving assembly line and repeatable manufacturing processes.",
    "https://www.thehenryford.org/collections/explore/sets/detail/henry-ford-assembly-line",
    "Map the sequence of tasks, handoffs and material flow before testing a workflow change.",
    "https://www.thehenryford.org/collections/explore/sets/detail/henry-ford-assembly-line",
    "The Henry Ford — assembly-line collection and artifacts",
    "A manufacturing example does not establish how to organize human services. Check quality, variation, worker burden and local effects before adapting it."
  ],
  [
    "marcelo-claure",
    "Marcelo Claure",
    "Operational scale",
    "Entrepreneur and investor who founded Brightstar and previously led Sprint.",
    "https://www.brightstarc-p.com/team/marcelo-claure/",
    "Align responsible teams and stakeholders, prioritize a focused set of initiatives, and examine the operational capacity needed to execute them.",
    "https://www.brightstarc-p.com/about-us/",
    "Brightstar Capital Partners — described operating approach",
    "This is an organization's stated approach, not Claure's personal advice or independent proof of sustainable growth in another setting."
  ],
  [
    "mark-cuban",
    "Mark Cuban",
    "Market viability",
    "Entrepreneur and investor, including co-founding Cost Plus Drugs.",
    "https://markcubancompanies.com/marks-bio/",
    "Make cost components and markups visible when comparing customer cost with the economics of delivering a product or service.",
    "https://www.markcubancostplusdrugcompany.com/",
    "Mark Cuban Cost Plus Drug Company — company pricing approach",
    "A company's described pricing approach does not prove demand or affordability elsewhere. This educational reference is not investment or medical advice."
  ],
  [
    "satya-nadella",
    "Satya Nadella",
    "Enterprise adoption",
    "Microsoft executive whose leadership experience includes enterprise, cloud and consumer technologies.",
    "https://news.microsoft.com/source/exec/satya-nadella/",
    "Examine adoption from the perspectives of end users, developers and IT teams, connecting technical changes with customer and organizational needs.",
    "https://news.microsoft.com/speeches/satya-nadella-ignite-2015/",
    "Microsoft — Nadella's Ignite 2015 keynote transcript",
    "This historical executive perspective does not verify current interoperability, readiness or adoption outcomes in the user's environment."
  ],
  [
    "sheryl-sandberg",
    "Sheryl Sandberg",
    "Organizational leadership",
    "Lean In founder and former chief operating officer at Meta, with experience in large-scale business operations.",
    "https://leanin.org/about/author-biographies/",
    "Use structured peer discussion to define goals, identify practical actions, and agree on follow-through.",
    "https://leanin.org/circles/",
    "Lean In — Circles program design and discussion guides",
    "This is a program-design reference, not Sandberg participating. Peer discussion does not independently verify sources or demonstrate causal effects."
  ],
  [
    "meadows",
    "Donella Meadows",
    "Systems thinking",
    "Systems thinker and environmental researcher who applied system dynamics to global problems and wrote Thinking in Systems.",
    "https://donellameadows.org/donella-meadows-legacy/donella-dana-meadows/",
    "Map feedback, delays, rules and system goals before choosing possible intervention points.",
    "https://donellameadows.org/archives/leverage-points-places-to-intervene-in-a-system/",
    "Donella Meadows — Leverage Points: Places to Intervene in a System",
    "The proposed ordering of intervention points is tentative and context dependent. A systems map alone does not establish an intervention's causal effect."
  ]
] as const;
export const LENS_PROFILES:Readonly<Record<string,LensProfile>>=Object.fromEntries(rows.map(([id,name,discipline,bio,source,method,methodSource,methodSourceLabel,methodLimit])=>[id,{name,discipline,bio,source,method,methodSource,methodSourceLabel,methodLimit,checkedOn:"2026-12-08"}]));
export function lensProfile(id:string):LensProfile|undefined{return Object.prototype.hasOwnProperty.call(LENS_PROFILES,id)?LENS_PROFILES[id]:undefined;}
/** The discipline fallback must come from the trusted registry, never a response's name. */
export function publicLensName(id:string,discipline:string):string{return lensProfile(id)?.name||`${discipline} lens`;}
