import { ContractError, emptyReceipt, type Capability, type CapabilityReceipt, type EngagementInput, type EvidenceItem } from './contracts';
import { NetworkBudget, asRecord } from './transport';

const ORIGIN = 'https://thrivingcommunitiesforall.com';
export const CENSUS_BASELINE_ENDPOINT = ORIGIN + '/api/community/acs-baseline';
export const CENSUS_RECEIVER_SOURCE_REVISION = '812813a7c787ef9e6a7433032c3322aa2c5f0f38';
const SCHEMA = 'thriveup-acs-baseline-v1';
const API = 'https://api.census.gov/data/2024/acs/acs5';
const ANNOTATIONS = 'https://www.census.gov/data/developers/data-sets/acs-1year/notes-on-acs-estimate-and-annotation-values.html';
const DEFINITIONS = [
  { id: 'total_population', prefix: 'B01003_001', label: 'Total population', unit: 'people', universe: 'Total population' },
  { id: 'median_household_income', prefix: 'B19013_001', label: 'Median household income in the past 12 months', unit: '2024 inflation-adjusted USD', universe: 'Households' },
  { id: 'poverty_universe', prefix: 'B17001_001', label: 'Poverty-status table total', unit: 'people', universe: 'Table B17001 total; not the total-population denominator' },
  { id: 'below_poverty', prefix: 'B17001_002', label: 'Income in the past 12 months below poverty level', unit: 'people', universe: 'Table B17001 poverty-status universe' },
] as const;
const SENTINELS = new Set(['-666666666', '-999999999', '-888888888', '-222222222', '-333333333', '-555555555']);
const LIMITS = [
  'The 2020–2024 ACS five-year estimates are pooled period estimates, not current annual counts.',
  'Census places, Census ZCTAs and postal delivery ZIP codes have distinct boundaries; no county or nearby-place substitution is admitted.',
  'Published margins use 90% confidence and do not include every nonsampling error. No causal effect or statistical significance is established.',
  'Poverty counts preserve their table universe. No poverty rate or derived margin of error has been calculated.',
  'Only the existing owning service queries Census. DIS receives public aggregate fields and no provider credential.',
];
type Request = { geography: 'place'; stateFips: string; placeFips: string; vintage: 2024 }
  | { geography: 'place'; stateFips: string; placeName: string; vintage: 2024 }
  | { geography: 'zcta'; zcta: string; vintage: 2024 };
type ValueStatus = 'AVAILABLE' | 'MISSING' | 'ANNOTATED' | 'NOT_AVAILABLE' | 'CONTROLLED_ESTIMATE';
type Metric = { id: string; label: string; unit: string; universe: string; variables: Record<string, string>; estimate: number | null; marginOfError90: number | null; estimateStatus: ValueStatus; marginStatus: ValueStatus; rawEstimate: string | null; rawMarginOfError: string | null; estimateAnnotation: string | null; marginAnnotation: string | null };
const invalid = () => new ContractError('INVALID_CENSUS_BASELINE', 'The owning service did not return the reviewed Census geography, vintage, variable and uncertainty contract. No estimates were admitted.');
function object(value: unknown, keys: readonly string[]): Record<string, unknown> {
  const result = asRecord(value);
  if (Object.keys(result).length !== keys.length || Object.keys(result).some(k => !keys.includes(k))) throw invalid();
  return result;
}
function text(value: unknown, max = 240): value is string { return typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u001f]/.test(value); }
function raw(value: unknown): value is string | null { return value === null || typeof value === 'string' && value.length <= 240 && !/[\u0000-\u001f]/.test(value); }
function requestFor(input: EngagementInput): Request | null {
  const g = input.geography;
  if (g.kind === 'zcta' && typeof g.zcta === 'string' && /^\d{5}$/.test(g.zcta)) return { geography: 'zcta', zcta: g.zcta, vintage: 2024 };
  if (g.kind !== 'city' || !g.stateFips || !/^\d{2}$/.test(g.stateFips)) return null;
  if (g.placeFips && /^\d{5}$/.test(g.placeFips)) return { geography: 'place', stateFips: g.stateFips, placeFips: g.placeFips, vintage: 2024 };
  const name = g.label?.trim();
  return name && name.length >= 2 && name.length <= 120 && /^[\p{L}\p{M} .,'’()\-]+$/u.test(name) ? { geography: 'place', stateFips: g.stateFips, placeName: name, vintage: 2024 } : null;
}
function numerical(value: string | null, annotation: string | null, margin: boolean, income: boolean): { value: number | null; status: ValueStatus } {
  if (value === null || value === 'null' || value === '') return { value: null, status: 'MISSING' };
  if (value === '-555555555' && margin) return { value: null, status: 'CONTROLLED_ESTIMATE' };
  if (SENTINELS.has(value)) return { value: null, status: 'NOT_AVAILABLE' };
  if (annotation !== null && annotation !== '' && annotation !== 'null') return { value: null, status: 'ANNOTATED' };
  const n = Number(value);
  if (!/^-?\d+(?:\.\d+)?$/.test(value) || !Number.isSafeInteger(n) || n < 0 && (margin || !income)) throw invalid();
  return { value: n, status: 'AVAILABLE' };
}
function exactUrl(value: unknown, expected: URL): string {
  if (typeof value !== 'string' || value !== expected.href) throw invalid();
  return value;
}
function normalizedName(value: string): string { return value.normalize('NFC').toLocaleLowerCase('en-US').replace(/\s+/g, ' ').trim(); }

/** Validate every admitted numeric field against the receiver's raw ACS values.
 * This verifies contract consistency, not independent source truth or deployment identity. */
export function projectCensusBaseline(value: unknown, requested: Request) {
  const root = object(value, ['schemaVersion', 'status', 'dataset', 'requestedGeography', 'geography', 'resolution', 'retrievedAt', 'source', 'metrics', 'limitations', 'privacy', 'cache']);
  if (root.schemaVersion !== SCHEMA) throw invalid();
  const dataset = object(root.dataset, ['id', 'vintage', 'periodStart', 'periodEnd', 'kind', 'marginConfidenceLevel']);
  if (dataset.id !== 'acs/acs5' || dataset.vintage !== 2024 || dataset.periodStart !== 2020 || dataset.periodEnd !== 2024 || dataset.kind !== 'FIVE_YEAR_PERIOD_ESTIMATE' || dataset.marginConfidenceLevel !== 0.9) throw invalid();
  const request = object(root.requestedGeography, Object.keys(requested));
  if (Object.keys(requested).some(k => request[k] !== (requested as unknown as Record<string, unknown>)[k])) throw invalid();
  const geography = object(root.geography, requested.geography === 'place' ? ['type', 'stateFips', 'placeFips', 'name', 'geoId', 'summaryLevel'] : ['type', 'zcta', 'name', 'geoId', 'summaryLevel']);
  if (!text(geography.name) || !text(geography.geoId)) throw invalid();
  const query = new URL(API);
  query.searchParams.set('get', ['NAME', 'GEO_ID', ...DEFINITIONS.flatMap(d => [d.prefix + 'E', d.prefix + 'M', d.prefix + 'EA', d.prefix + 'MA'])].join(','));
  if (requested.geography === 'place') {
    if (geography.type !== 'place' || geography.stateFips !== requested.stateFips || typeof geography.placeFips !== 'string' || !/^\d{5}$/.test(geography.placeFips) || geography.summaryLevel !== '160' || !new RegExp('^160[0-9A-Z]{4}US' + requested.stateFips + geography.placeFips + '$').test(geography.geoId)) throw invalid();
    if ('placeFips' in requested && geography.placeFips !== requested.placeFips) throw invalid();
    query.searchParams.set('for', 'place:' + geography.placeFips); query.searchParams.set('in', 'state:' + requested.stateFips);
  } else {
    if (geography.type !== 'zcta' || geography.zcta !== requested.zcta || geography.summaryLevel !== '860' || !new RegExp('^860[0-9A-Z]{4}US' + requested.zcta + '$').test(geography.geoId)) throw invalid();
    query.searchParams.set('for', 'zip code tabulation area:' + requested.zcta);
  }
  const resolution = object(root.resolution, ['method', 'substituted', 'lookupSourceUrl']);
  if (resolution.substituted !== false) throw invalid();
  if (requested.geography === 'place' && 'placeName' in requested) {
    if (resolution.method !== 'UNIQUE_OFFICIAL_PLACE_NAME') throw invalid();
    const short = normalizedName(geography.name.split(',')[0]);
    if (![normalizedName(geography.name), short, short.replace(/ (?:city|town|village|borough|municipality|cdp)$/, '')].includes(normalizedName(requested.placeName))) throw invalid();
    const lookup = new URL(API); lookup.searchParams.set('get', 'NAME,GEO_ID'); lookup.searchParams.set('for', 'place:*'); lookup.searchParams.set('in', 'state:' + requested.stateFips);
    exactUrl(resolution.lookupSourceUrl, lookup);
  } else if (resolution.method !== 'EXACT_GEOGRAPHIC_CODES' || resolution.lookupSourceUrl !== null) throw invalid();
  const source = object(root.source, ['publisher', 'queryUrl', 'variablesUrl', 'geographyUrl', 'annotationsUrl', 'responseSha256']);
  if (source.publisher !== 'U.S. Census Bureau' || source.variablesUrl !== API + '/variables.html' || source.geographyUrl !== API + '/geography.html' || source.annotationsUrl !== ANNOTATIONS || typeof source.responseSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(source.responseSha256)) throw invalid();
  const queryUrl = exactUrl(source.queryUrl, query);
  if (!text(root.retrievedAt, 30) || !Number.isFinite(Date.parse(root.retrievedAt)) || new Date(root.retrievedAt).toISOString() !== root.retrievedAt || Date.parse(root.retrievedAt) > Date.now() + 300000) throw invalid();
  const privacy = object(root.privacy, ['containsPersonalData', 'callerIdentityShared']), cache = object(root.cache, ['servedFromCache']);
  if (privacy.containsPersonalData !== false || privacy.callerIdentityShared !== false || typeof cache.servedFromCache !== 'boolean' || !Array.isArray(root.limitations) || root.limitations.length > 8 || root.limitations.some(v => !text(v, 500))) throw invalid();
  if (!Array.isArray(root.metrics) || root.metrics.length !== DEFINITIONS.length) throw invalid();
  const metrics: Metric[] = root.metrics.map((entry, index) => {
    const row = object(entry, ['id', 'label', 'unit', 'universe', 'variables', 'estimate', 'marginOfError90', 'estimateStatus', 'marginStatus', 'estimateAnnotation', 'marginAnnotation', 'rawEstimate', 'rawMarginOfError']);
    const expected = DEFINITIONS[index];
    if (row.id !== expected.id || row.label !== expected.label || row.unit !== expected.unit || row.universe !== expected.universe) throw invalid();
    const variables = object(row.variables, ['estimate', 'marginOfError', 'estimateAnnotation', 'marginAnnotation']);
    if (variables.estimate !== expected.prefix + 'E' || variables.marginOfError !== expected.prefix + 'M' || variables.estimateAnnotation !== expected.prefix + 'EA' || variables.marginAnnotation !== expected.prefix + 'MA') throw invalid();
    if (!raw(row.rawEstimate) || !raw(row.rawMarginOfError) || !raw(row.estimateAnnotation) || !raw(row.marginAnnotation)) throw invalid();
    const estimate = numerical(row.rawEstimate, row.estimateAnnotation, false, expected.id === 'median_household_income'), margin = numerical(row.rawMarginOfError, row.marginAnnotation, true, false);
    if (row.estimate !== estimate.value || row.estimateStatus !== estimate.status || row.marginOfError90 !== margin.value || row.marginStatus !== margin.status) throw invalid();
    return { id: expected.id, label: expected.label, unit: expected.unit, universe: expected.universe, variables: variables as Record<string, string>, estimate: estimate.value, marginOfError90: margin.value, estimateStatus: estimate.status, marginStatus: margin.status, rawEstimate: row.rawEstimate, rawMarginOfError: row.rawMarginOfError, estimateAnnotation: row.estimateAnnotation, marginAnnotation: row.marginAnnotation };
  });
  const status = !metrics.some(m => m.estimate !== null) ? 'UNAVAILABLE' : metrics.every(m => m.estimateStatus === 'AVAILABLE' && m.marginStatus === 'AVAILABLE') ? 'AVAILABLE' : 'PARTIAL';
  if (root.status !== status) throw invalid();
  return { status, dataset, geography, resolution, retrievedAt: root.retrievedAt, queryUrl, sourceResponseSha256: source.responseSha256, metrics, servedFromCache: cache.servedFromCache };
}

export async function readCensusBaseline(cap: Capability, input: EngagementInput, budget: NetworkBudget): Promise<CapabilityReceipt> {
  if (cap.id !== 'census-community-baseline' || cap.endpoint !== CENSUS_BASELINE_ENDPOINT) throw new ContractError('ENDPOINT_DENIED', 'Census baseline has no reviewed binding to that endpoint.');
  if (!input.externalConsent) return emptyReceipt(cap, 'CONSENT_REQUIRED', 'Approve the bounded public geographic query before retrieval.');
  const requested = requestFor(input);
  if (!requested) return emptyReceipt(cap, 'NEEDS_CONTEXT', 'Choose an explicit Census ZCTA, or a city/place with state FIPS and official place FIPS or a unique public place name. Postal ZIP, point and county values are not substituted.');
  const url = new URL(CENSUS_BASELINE_ENDPOINT); for (const [key, value] of Object.entries(requested)) url.searchParams.set(key, String(value));
  const result = emptyReceipt(cap, 'UPSTREAM_ERROR', 'No Census baseline was returned.'), before = budget.requests;
  const wire = await budget.request(url.href, { method: 'GET', headers: { Accept: 'application/json' } }, ORIGIN);
  const receipt = { ...result, finishedAt: new Date().toISOString(), requestCount: budget.requests - before, httpStatus: wire.status, sourceUrl: url.href, responseSha256: wire.sha256, limitations: LIMITS };
  if (wire.status !== 200) {
    const error = wire.data && typeof wire.data === 'object' && !Array.isArray(wire.data) ? wire.data as Record<string, unknown> : null;
    const explicit = error?.schemaVersion === SCHEMA && Object.keys(error).length === 3 && Object.keys(error).every(k => ['schemaVersion', 'status', 'message'].includes(k)) && text(error.message, 500);
    if (explicit && wire.status === 503 && ['NOT_CONFIGURED', 'UPSTREAM_AUTHENTICATION_REQUIRED'].includes(String(error.status))) return { ...receipt, state: 'NOT_CONNECTED', reason: 'The owning service reports that its existing Census access is not configured or accepted. DIS did not receive a credential or attempt another provider.' };
    if (explicit && [[400, 'INVALID_REQUEST'], [404, 'GEOGRAPHY_NOT_FOUND'], [409, 'AMBIGUOUS_GEOGRAPHY']].some(([status, code]) => wire.status === status && error.status === code)) return { ...receipt, state: 'NEEDS_CONTEXT', reason: 'The exact Census geography was not accepted, found or uniquely resolved. Supply official place FIPS or a Census ZCTA; no alternate boundary or zero estimate was admitted.' };
    if (explicit && wire.status === 429 && error.status === 'RATE_LIMITED') return { ...receipt, state: 'BUDGET_EXHAUSTED', reason: 'The owning service reached its bounded Census read allowance. Retry later; no automatic retry or substitute occurred.' };
    if (wire.status === 404) return { ...receipt, state: 'NOT_CONNECTED', reason: 'The reviewed public Census receiver is not available at the owning-service endpoint. Its source merge and deployed revision require verification.' };
    return { ...receipt, state: 'UPSTREAM_ERROR', reason: 'The owning Census receiver returned HTTP ' + wire.status + '. No empty success, fallback or private response was admitted.' };
  }
  const projection = projectCensusBaseline(wire.data, requested);
  const unavailableMetrics = projection.metrics.filter(m => m.estimate === null);
  const missing = unavailableMetrics.map(m => m.id + ': ' + m.estimateStatus + ' (raw=' + JSON.stringify(m.rawEstimate) + '; annotation=' + JSON.stringify(m.estimateAnnotation) + ')');
  const items: EvidenceItem[] = projection.metrics.filter(m => m.estimate !== null).map(metric => ({
    id: 'acs-2024-' + projection.geography.geoId + '-' + metric.id,
    title: String(projection.geography.name) + ' — ' + metric.label,
    summary: String(projection.geography.name) + ': ' + metric.label + ' = ' + metric.estimate + ' ' + metric.unit + ' in the pooled 2020–2024 ACS five-year period. ' + (metric.marginOfError90 === null ? 'A numerical 90% margin of error is unavailable (' + metric.marginStatus + '); original annotations are retained.' : 'Published 90% margin of error: ±' + metric.marginOfError90 + ' ' + metric.unit + '.') + ' Boundary: Census ' + projection.geography.type + ', ' + projection.geography.geoId + '. No causal or significance inference is made.',
    url: projection.queryUrl, source: 'U.S. Census Bureau / existing ThriveUp aggregate receiver', retrievedAt: projection.retrievedAt, referencePeriod: '2020–2024', geography: String(projection.geography.name) + ' (' + projection.geography.geoId + ')', status: 'SOURCE_REPORTED_NOT_CLAIM_VERIFIED',
    data: { ...metric, dataset: projection.dataset, resolvedGeography: projection.geography, resolution: projection.resolution, requestedGeography: requested, sourceResponseSha256: projection.sourceResponseSha256, receiverResponseSha256: wire.sha256, receiverSourceRevision: CENSUS_RECEIVER_SOURCE_REVISION, servedRevisionVerified: false, servedFromCache: projection.servedFromCache, omittedEstimates: missing, unavailableMetrics, causalEffectEstablished: false, significanceEstablished: false, derivedPovertyRate: null },
  }));
  return { ...receipt, state: items.length ? 'RETURNED' : 'EMPTY_SOURCE_RESULT', items, limitations: [...LIMITS, ...(missing.length ? ['Unavailable estimates were not admitted: ' + missing.join('; ')] : [])], reason: items.length ? 'The owning service returned exact Census place/ZCTA estimates with source variables, period and published uncertainty. Independent claim verification remains required.' : 'All four source estimates are explicitly unavailable. Missing data was not converted to zero.' };
}
