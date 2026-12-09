/** Source-reviewed educational references, not participant identities or simulated testimony.
 * Checked 2026-12-08. Unreviewed entries use neutral discipline labels until evidence is added.
 * Registry expansion requires the same provenance and independent owner review. */
export type LensProfile={discipline:string;bio:string;source:string;checkedOn:string};
const rows=[
  [
    "socrates",
    "Critical inquiry",
    "Ancient Athenian philosopher; known through other authors’ accounts of his questioning and examination of people’s beliefs.",
    "https://plato.stanford.edu/entries/socrates/"
  ],
  [
    "hypatia",
    "Mathematical reasoning",
    "Mathematician and philosopher who taught mathematics and philosophy in Alexandria.",
    "https://mathshistory.st-andrews.ac.uk/Biographies/Hypatia/"
  ],
  [
    "aristotle",
    "Causal reasoning",
    "Ancient Greek philosopher whose account of causes distinguishes different kinds of explanations.",
    "https://plato.stanford.edu/entries/aristotle-causality/"
  ],
  [
    "sarah-lord",
    "Implementation science",
    "Clinical developmental psychologist and health-services and implementation researcher at Dartmouth, studying development, evaluation and implementation of digital care tools.",
    "https://geiselmed.dartmouth.edu/dcis/profile/sarah-lord-phd/"
  ],
  [
    "ford",
    "Operations and workflow",
    "Industrialist associated with the moving assembly line and repeatable manufacturing processes.",
    "https://www.thehenryford.org/collections/explore/sets/detail/henry-ford-assembly-line"
  ],
  [
    "marcelo-claure",
    "Operational scale",
    "Entrepreneur and investor who founded Brightstar and previously led Sprint.",
    "https://www.brightstarc-p.com/team/marcelo-claure/"
  ],
  [
    "mark-cuban",
    "Market viability",
    "Entrepreneur and investor, including co-founding Cost Plus Drugs.",
    "https://markcubancompanies.com/marks-bio/"
  ],
  [
    "satya-nadella",
    "Enterprise adoption",
    "Microsoft executive whose leadership experience includes enterprise, cloud and consumer technologies.",
    "https://news.microsoft.com/source/exec/satya-nadella/"
  ],
  [
    "sheryl-sandberg",
    "Organizational leadership",
    "Lean In founder and former chief operating officer at Meta, with experience in large-scale business operations.",
    "https://leanin.org/about/author-biographies/"
  ],
  [
    "meadows",
    "Systems thinking",
    "Systems thinker and environmental researcher who applied system dynamics to global problems and wrote Thinking in Systems.",
    "https://donellameadows.org/donella-meadows-legacy/donella-dana-meadows/"
  ]
] as const;
export const LENS_PROFILES:Readonly<Record<string,LensProfile>>=Object.fromEntries(rows.map(([id,discipline,bio,source])=>[id,{discipline,bio,source,checkedOn:"2026-12-08"}]));
export function lensProfile(id:string):LensProfile|undefined{return Object.prototype.hasOwnProperty.call(LENS_PROFILES,id)?LENS_PROFILES[id]:undefined;}
