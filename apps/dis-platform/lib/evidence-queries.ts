// Link construction only. Render after someone reviews a separate, public
// topic. Never prefetch these URLs or fill the topic from private case data.
// Clear review on every edit. Use ordinary anchors with rel="noreferrer".
export type EvidenceQuery = { label: string; href: string; note: string };

function publicTopic(input: string): string {
  if (typeof input !== "string" || input.length > 180) return "";
  const topic = input.normalize("NFKC").trim();
  if (!topic || topic.length > 180 || !/\p{L}/u.test(topic)) return "";
  // Conservative tripwires only. A filter cannot identify every name or
  // personal detail. The user must inspect the exact topic before opening.
  if (
    /[\p{C}@<>\\]|:\/\/|\bwww\.|\b[\w-]+\.[a-z]{2,}\b/iu.test(input.normalize("NFKC")) ||
    /\d{5}|(?:\d[\s.()+/-]*){7}/u.test(topic) ||
    /\b(?:dob|ssn|mrn|date of birth|patient id|medical record number|social security number|my name is|me llamo|fecha de nacimiento|número de seguro social|access[_ -]?token|password)\b/iu.test(topic)
  ) return "";
  return topic;
}

export function evidenceQueries(topic: string): EvidenceQuery[] {
  const term = publicTopic(topic);
  if (!term) return [];
  const pubmed = new URL("https://pubmed.ncbi.nlm.nih.gov/");
  pubmed.searchParams.set("term", term);
  pubmed.searchParams.set("sort", "pubdate");
  const trials = new URL("https://clinicaltrials.gov/search");
  trials.searchParams.set("term", term);
  const scholar = new URL("https://scholar.google.com/scholar");
  scholar.searchParams.set("q", term);
  return [
    {
      label: "PubMed · newest publications first",
      href: pubmed.href,
      note: "Search the topic by publication date. Check study design, population, corrections and applicability.",
    },
    {
      label: "ClinicalTrials.gov · registered studies",
      href: trials.href,
      note: "Search the topic in the registry. Check the last update, recruitment status and whether results are available.",
    },
    {
      label: "Google Scholar · broader research",
      href: scholar.href,
      note: "Search across fields. Check dates, publication status and the original source before citing.",
    },
    {
      label: "CDC · newsroom releases",
      href: "https://www.cdc.gov/media/releases/",
      note: "Browse public health announcements. No topic is sent. Check the release date and current guidance.",
    },
    {
      label: "FDA · press announcements",
      href: "https://www.fda.gov/news-events/fda-newsroom/press-announcements",
      note: "Browse agency news. No topic is sent. Check official labeling or safety updates before relying on a headline.",
    },
  ];
}
