/** Match one explicitly identified work, including DOI suffixes with balanced parentheses. */
export function singleResearchDoi(question: string): string | null {
  const matches = question.match(/\b10\.\d{4,9}\/[a-z\d._;()/:\-]+/gi) || [];
  const identifiers = new Set(matches.map(raw => {
    let value = raw.toLowerCase().replace(/[.;:]+$/, "");
    while (value.endsWith(")") && value.split(")").length > value.split("(").length) {
      value = value.slice(0, -1);
    }
    return value;
  }));
  if (identifiers.size !== 1) return null;
  const [doi] = identifiers;
  return doi.length <= 190 ? doi : null;
}
