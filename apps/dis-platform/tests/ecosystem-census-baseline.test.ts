import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CENSUS_BASELINE_ENDPOINT, readCensusBaseline } from '../lib/ecosystem/census-baseline-adapter';
import { runPublicAdapter } from '../lib/ecosystem/public-adapters';
import { ECOSYSTEM_CAPABILITIES } from '../lib/ecosystem/catalog';
import { NetworkBudget } from '../lib/ecosystem/transport';
import { ContractError, type EngagementInput } from '../lib/ecosystem/contracts';

const cap = ECOSYSTEM_CAPABILITIES.find(c => c.id === 'census-community-baseline')!;
const input: EngagementInput = { problem: 'Compare community population and poverty.', audience: 'Public planning', geography: { kind: 'city', stateFips: '36', placeFips: '51000' }, domains: ['community'], externalConsent: true };
const api = 'https://api.census.gov/data/2024/acs/acs5';
const defs = [
  ['total_population', 'B01003_001', 'Total population', 'people', 'Total population', 1000, 100],
  ['median_household_income', 'B19013_001', 'Median household income in the past 12 months', '2024 inflation-adjusted USD', 'Households', 50000, 2000],
  ['poverty_universe', 'B17001_001', 'Poverty-status table total', 'people', 'Table B17001 total; not the total-population denominator', 950, 90],
  ['below_poverty', 'B17001_002', 'Income in the past 12 months below poverty level', 'people', 'Table B17001 poverty-status universe', 100, 20],
] as const;
function fixture(kind: 'place' | 'zcta' | 'name' = 'place') {
  const zcta = kind === 'zcta', name = kind === 'name';
  const query = new URL(api); query.searchParams.set('get', ['NAME', 'GEO_ID', ...defs.flatMap(d => [d[1] + 'E', d[1] + 'M', d[1] + 'EA', d[1] + 'MA'])].join(',')); query.searchParams.set('for', zcta ? 'zip code tabulation area:77494' : 'place:51000'); if (!zcta) query.searchParams.set('in', 'state:36');
  const lookup = new URL(api); lookup.searchParams.set('get', 'NAME,GEO_ID'); lookup.searchParams.set('for', 'place:*'); lookup.searchParams.set('in', 'state:36');
  return {
    schemaVersion: 'thriveup-acs-baseline-v1', status: 'AVAILABLE',
    dataset: { id: 'acs/acs5', vintage: 2024, periodStart: 2020, periodEnd: 2024, kind: 'FIVE_YEAR_PERIOD_ESTIMATE', marginConfidenceLevel: 0.9 },
    requestedGeography: zcta ? { geography: 'zcta', zcta: '77494', vintage: 2024 } : name ? { geography: 'place', stateFips: '36', placeName: 'New York', vintage: 2024 } : { geography: 'place', stateFips: '36', placeFips: '51000', vintage: 2024 },
    geography: zcta ? { type: 'zcta', zcta: '77494', name: 'ZCTA5 77494', geoId: '860Z200US77494', summaryLevel: '860' } : { type: 'place', stateFips: '36', placeFips: '51000', name: 'New York city, New York', geoId: '1600000US3651000', summaryLevel: '160' },
    resolution: { method: name ? 'UNIQUE_OFFICIAL_PLACE_NAME' : 'EXACT_GEOGRAPHIC_CODES', substituted: false, lookupSourceUrl: name ? lookup.href : null },
    retrievedAt: '2026-12-06T12:00:00.000Z',
    source: { publisher: 'U.S. Census Bureau', queryUrl: query.href, variablesUrl: api + '/variables.html', geographyUrl: api + '/geography.html', annotationsUrl: 'https://www.census.gov/data/developers/data-sets/acs-1year/notes-on-acs-estimate-and-annotation-values.html', responseSha256: 'a'.repeat(64) },
    metrics: defs.map(d => ({ id: d[0], label: d[2], unit: d[3], universe: d[4], variables: { estimate: d[1] + 'E', marginOfError: d[1] + 'M', estimateAnnotation: d[1] + 'EA', marginAnnotation: d[1] + 'MA' }, estimate: d[5] as number | null, marginOfError90: d[6] as number | null, estimateStatus: 'AVAILABLE', marginStatus: 'AVAILABLE', estimateAnnotation: null as string | null, marginAnnotation: null as string | null, rawEstimate: String(d[5]) as string | null, rawMarginOfError: String(d[6]) as string | null })),
    limitations: ['Synthetic fixture values; no real Census query was made.'], privacy: { containsPersonalData: false, callerIdentityShared: false }, cache: { servedFromCache: false },
  };
}
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
const budgetFor = (value: unknown, status = 200) => new NetworkBudget(2, 3000, 65536, async () => json(value, status));

test('actual public dispatch uses only the owning-service endpoint with exact public place fields', async () => {
  const sent: URL[] = [], budget = new NetworkBudget(2, 3000, 65536, async (address, init) => { const url = new URL(String(address)); sent.push(url); assert.equal(url.origin + url.pathname, CENSUS_BASELINE_ENDPOINT); assert.deepEqual(Object.fromEntries(url.searchParams), { geography: 'place', stateFips: '36', placeFips: '51000', vintage: '2024' }); assert.equal(init?.method, 'GET'); assert.equal(new Headers(init?.headers).has('authorization'), false); return json(fixture()); });
  const result = await runPublicAdapter(cap, { ...input, problem: 'A private question is never included in the public query.', audience: 'Private audience' }, budget);
  assert.equal(result.state, 'RETURNED'); assert.equal(result.items.length, 4); assert.equal(result.requestCount, 1); assert.equal(sent.length, 1); assert.equal(result.privateDataTransferred, false);
  const value = result.items[0]; assert.equal(value.retrievedAt, '2026-12-06T12:00:00.000Z'); assert.equal(value.referencePeriod, '2020–2024'); assert.equal(value.data.estimate, 1000); assert.equal(value.data.marginOfError90, 100); assert.equal(value.data.servedRevisionVerified, false); assert.equal(value.status, 'SOURCE_REPORTED_NOT_CLAIM_VERIFIED'); assert.equal(value.data.derivedPovertyRate, null); assert.match(value.summary, /90% margin of error/);
  assert.equal((value.data.dataset as any).marginConfidenceLevel, 0.9); assert.equal(result.items[1].data.unit, '2024 inflation-adjusted USD'); assert.equal(result.items[2].data.universe, defs[2][4]);
});
test('Census ZCTA has its own nationwide boundary and never becomes a postal ZIP or county', async () => {
  const zctaInput = { ...input, geography: { kind: 'zcta' as const, zcta: '77494', stateFips: '48', countyFips: '48157' } };
  const budget = new NetworkBudget(2, 3000, 65536, async address => { const url = new URL(String(address)); assert.deepEqual(Object.fromEntries(url.searchParams), { geography: 'zcta', zcta: '77494', vintage: '2024' }); return json(fixture('zcta')); });
  const result = await readCensusBaseline(cap, zctaInput, budget); assert.equal(result.state, 'RETURNED'); assert.equal((result.items[0].data.resolvedGeography as any).summaryLevel, '860'); assert.ok(!new URL(result.items[0].url).searchParams.has('in'));
});
test('unique named place preserves official resolved identity and explicit lookup provenance', async () => {
  const named = { ...input, geography: { kind: 'city' as const, stateFips: '36', label: 'New York' } };
  const result = await readCensusBaseline(cap, named, budgetFor(fixture('name'))); assert.equal(result.state, 'RETURNED'); assert.equal((result.items[0].data.resolution as any).method, 'UNIQUE_OFFICIAL_PLACE_NAME'); assert.equal((result.items[0].data.resolvedGeography as any).placeFips, '51000');
  const wrong = fixture('name'); wrong.geography.name = 'Somewhere Else city, New York'; await assert.rejects(() => readCensusBaseline(cap, named, budgetFor(wrong)), ContractError);
});
test('consent, unsupported boundaries, incomplete names and unreviewed endpoints cause zero egress', async () => {
  let calls = 0; const budget = new NetworkBudget(2, 3000, 65536, async () => { calls++; throw Error('No egress expected'); });
  assert.equal((await readCensusBaseline(cap, { ...input, externalConsent: false }, budget)).state, 'CONSENT_REQUIRED');
  for (const geography of [{ kind: 'postal-code', zcta: '77494' }, { kind: 'county', countyFips: '36061' }, { kind: 'point', latitude: 40, longitude: -74 }, { kind: 'city', label: 'New York' }, { kind: 'city', stateFips: '36', label: '123 Private Street' }]) assert.equal((await readCensusBaseline(cap, { ...input, geography: geography as EngagementInput['geography'] }, budget)).state, 'NEEDS_CONTEXT');
  await assert.rejects(() => readCensusBaseline({ ...cap, endpoint: 'https://unreviewed.example/api' }, input, budget), ContractError); assert.equal(calls, 0);
});
test('wrong geography, vintage, variable IDs, private fields, provenance URLs and contradictory numbers fail closed', async () => {
  const changes: Array<(v: any) => void> = [v => v.geography.placeFips = '00001', v => v.geography.geoId = '0500000US36061', v => v.requestedGeography.placeFips = '00001', v => v.dataset.vintage = 2025, v => v.dataset.marginConfidenceLevel = 0.95, v => v.metrics[0].variables.estimate = 'B01003_999E', v => v.metrics[0].estimate = 999, v => v.metrics[0].marginOfError90 = -1, v => v.metrics[0].unit = 'dollars', v => v.source.queryUrl += '&key=unexpected', v => v.source.queryUrl = 'https://unreviewed.example', v => v.source.responseSha256 = 'absent', v => v.privateRecord = {}, v => v.metrics[0].privateRecord = {}, v => v.privacy.containsPersonalData = true, v => v.resolution.substituted = true, v => v.retrievedAt = '2099-01-01T00:00:00.000Z', v => v.metrics.push(v.metrics[0]), v => v.status = 'PARTIAL'];
  for (const change of changes) { const value = fixture(); change(value); await assert.rejects(() => readCensusBaseline(cap, input, budgetFor(value)), ContractError); }
});
test('controlled MOE, annotations and suppressed estimates remain explicit while true numeric zero survives', async () => {
  const value = fixture(); value.status = 'PARTIAL'; value.cache.servedFromCache = true;
  Object.assign(value.metrics[0], { estimate: 0, rawEstimate: '0', marginOfError90: null, rawMarginOfError: '-555555555', marginAnnotation: '*****', marginStatus: 'CONTROLLED_ESTIMATE' });
  Object.assign(value.metrics[1], { estimate: null, rawEstimate: '250001', estimateAnnotation: '250,000+', estimateStatus: 'ANNOTATED' });
  Object.assign(value.metrics[2], { estimate: null, rawEstimate: '-666666666', estimateStatus: 'NOT_AVAILABLE' });
  const result = await readCensusBaseline(cap, input, budgetFor(value)); assert.equal(result.items.length, 2); assert.equal(result.items[0].data.estimate, 0); assert.equal(result.items[0].data.marginOfError90, null); assert.equal(result.items[0].data.marginStatus, 'CONTROLLED_ESTIMATE'); assert.equal(result.items[0].data.marginAnnotation, '*****'); assert.equal(result.items[0].data.servedFromCache, true); assert.equal(result.items[0].retrievedAt, value.retrievedAt); assert.match(result.limitations.join(' '), /median_household_income: ANNOTATED.*poverty_universe: NOT_AVAILABLE/);
  assert.equal((result.items[0].data.unavailableMetrics as any[])[0].estimateAnnotation, '250,000+'); assert.equal((result.items[0].data.unavailableMetrics as any[])[1].rawEstimate, '-666666666');
  value.metrics[0].marginOfError90 = 0; await assert.rejects(() => readCensusBaseline(cap, input, budgetFor(value)), ContractError);
});
test('all unavailable estimates produce an explicit empty source result with every omission retained', async () => {
  const value = fixture(); value.status = 'UNAVAILABLE'; for (const row of value.metrics) Object.assign(row, { estimate: null, rawEstimate: null, estimateStatus: 'MISSING' });
  const result = await readCensusBaseline(cap, input, budgetFor(value)); assert.equal(result.state, 'EMPTY_SOURCE_RESULT'); assert.equal(result.items.length, 0); for (const d of defs) assert.match(result.limitations.join(' '), new RegExp(d[0] + ': MISSING'));
});
test('receiver failure modes retain honest connection, geography and capacity states without echoing upstream text', async () => {
  for (const [status, code, expected] of [[503, 'NOT_CONFIGURED', 'NOT_CONNECTED'], [503, 'UPSTREAM_AUTHENTICATION_REQUIRED', 'NOT_CONNECTED'], [404, 'GEOGRAPHY_NOT_FOUND', 'NEEDS_CONTEXT'], [409, 'AMBIGUOUS_GEOGRAPHY', 'NEEDS_CONTEXT'], [400, 'INVALID_REQUEST', 'NEEDS_CONTEXT'], [429, 'RATE_LIMITED', 'BUDGET_EXHAUSTED'], [502, 'INVALID_SOURCE_RESPONSE', 'UPSTREAM_ERROR'], [504, 'UPSTREAM_UNAVAILABLE', 'UPSTREAM_ERROR']] as const) {
    const result = await readCensusBaseline(cap, input, budgetFor({ schemaVersion: 'thriveup-acs-baseline-v1', status: code, message: 'upstream detail is not trusted as a finding' }, status)); assert.equal(result.state, expected); assert.equal(result.items.length, 0); assert.equal(result.requestCount, 1); assert.doesNotMatch(JSON.stringify(result), /upstream detail/);
  }
  assert.equal((await readCensusBaseline(cap, input, budgetFor({ error: 'Not found' }, 404))).state, 'NOT_CONNECTED');
});
test('transport limits and invalid JSON stay failures, with no direct Census request or automatic retry', async () => {
  for (const response of [new Response('not JSON', { headers: { 'content-type': 'text/html' } }), new Response('{', { headers: { 'content-type': 'application/json' } }), new Response('x'.repeat(65537), { headers: { 'content-type': 'application/json' } })]) {
    let calls = 0; const budget = new NetworkBudget(1, 3000, 65536, async () => { calls++; return response; }); await assert.rejects(() => readCensusBaseline(cap, input, budget), ContractError); assert.equal(calls, 1);
  }
  const source = readFileSync('lib/ecosystem/census-baseline-adapter.ts', 'utf8'); assert.doesNotMatch(source, /CENSUS_API_KEY|process\.env/); assert.equal(cap.transport, 'PUBLIC_JSON'); assert.equal(cap.endpoint, CENSUS_BASELINE_ENDPOINT);
});
