/**
 * COF follow-up wiring edge.
 *
 * AI-authored, unreviewed by a human. Turns one operator-supplied colorectal
 * follow-up record into one Rosetta stratum, so the existing public inquiry
 * view can carry the pilot's primary outcome - completed diagnostic follow-up
 * at 180 days after an abnormal screening-indication colorectal test - without
 * changing that view's contract or any file another open pull request owns.
 *
 * Nothing here infers, adjudicates, verifies a source or estimates an effect.
 * Every number printed is copied from the operator's record, and a record that
 * does not carry the required elements is refused with the missing element
 * named, rather than shown as zero.
 */
import {rateText, type Stratum} from './rosetta-public-inquiry';

export const COF_FOLLOWUP_ELEMENTS = [
  'measure_identity',
  'population',
  'geography',
  'numerator_completed',
  'denominator_eligible',
  'exclusions',
  'period',
  'anchor',
  'window_days',
  'completion_definition',
  'evidence_source',
] as const;

export type CofFollowupElement = (typeof COF_FOLLOWUP_ELEMENTS)[number];

export type CofFollowupRecord = {
  measure_identity: string;
  population: string;
  geography: string;
  numerator_completed: string;
  denominator_eligible: string;
  exclusions: string;
  period: string;
  anchor: string;
  window_days: string;
  completion_definition: string;
  evidence_source: string;
};

export type CofFollowupRefusal = {element: CofFollowupElement; message: string} | null;

export const COF_FOLLOWUP_WINDOW_DAYS = '180';

const REQUIRED_TEXT: CofFollowupElement[] = [
  'measure_identity',
  'population',
  'geography',
  'exclusions',
  'period',
  'anchor',
  'completion_definition',
  'evidence_source',
];

// Refusal order is deliberate: a missing count is named before a missing
// definition, because a reader who is told the definition is absent will go and
// write one and still have no count. Each cause names exactly one element.
export function cofFollowupRefusal(r: CofFollowupRecord): CofFollowupRefusal {
  const a = r.numerator_completed.trim();
  const b = r.denominator_eligible.trim();
  if (!a && !b) {
    return {element: 'numerator_completed', message: 'No completed follow-up count and no eligible denominator were supplied for this record, so no share exists to print.'};
  }
  if (!a) {
    return {element: 'numerator_completed', message: 'No completed follow-up count was supplied, so no share exists to print.'};
  }
  if (!b) {
    return {element: 'denominator_eligible', message: 'No eligible denominator was supplied, so no share exists to print.'};
  }
  if (!/^\d+$/.test(a) || !/^\d+$/.test(b)) {
    return {element: 'numerator_completed', message: 'Completed follow-up and eligible denominator must be entered as whole-number counts; a decimal entry is not a count.'};
  }
  const n = Number(a);
  const d = Number(b);
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) {
    return {element: 'denominator_eligible', message: 'Counts exceed the range this view can carry exactly.'};
  }
  if (d <= 0) {
    return {element: 'denominator_eligible', message: 'The eligible denominator is not positive, so no completion share exists.'};
  }
  if (n > d) {
    return {element: 'numerator_completed', message: 'Completed follow-up exceeds its own eligible denominator.'};
  }
  if (r.window_days.trim() !== COF_FOLLOWUP_WINDOW_DAYS) {
    return {element: 'window_days', message: 'The completion window must be exactly ' + COF_FOLLOWUP_WINDOW_DAYS + ' days; ' + (r.window_days.trim() || 'none') + ' is not comparable to the pilot outcome.'};
  }
  for (const element of REQUIRED_TEXT) {
    if (!String(r[element] ?? '').trim()) {
      return {element, message: 'Missing required element: ' + element + '. A record without it cannot be read as the pilot outcome.'};
    }
  }
  return null;
}

export function cofFollowupStratum(r: CofFollowupRecord): {stratum: Stratum; refusal: CofFollowupRefusal} {
  const refusal = cofFollowupRefusal(r);
  const name = (r.measure_identity.trim() || 'Colorectal follow-up') + ' - ' + (r.geography.trim() || 'geography not supplied');
  if (refusal) {
    return {
      refusal,
      stratum: {id: 'cof-followup-unmeasured', name, observed: '', eligible: '', source: r.evidence_source.trim(), finding: 'Not measured: ' + refusal.message},
    };
  }
  const finding =
    'Population ' + r.population.trim() +
    '; period ' + r.period.trim() +
    '; anchor ' + r.anchor.trim() +
    '; window ' + r.window_days.trim() + ' days' +
    '; completion defined as ' + r.completion_definition.trim() +
    '; exclusions ' + r.exclusions.trim() + '.';
  return {
    refusal: null,
    stratum: {id: 'cof-followup-' + r.geography.trim(), name, observed: r.numerator_completed.trim(), eligible: r.denominator_eligible.trim(), source: r.evidence_source.trim(), finding},
  };
}

// Counts before percent, never a percent alone, and never a proportion for a
// record whose state denies observation.
export function cofFollowupLine(r: CofFollowupRecord): string {
  const built = cofFollowupStratum(r);
  if (built.refusal) return 'Not measured - ' + built.refusal.message + ' No share is printed.';
  return built.stratum.observed + ' of ' + built.stratum.eligible + ' (' + rateText(built.stratum) + ')';
}
