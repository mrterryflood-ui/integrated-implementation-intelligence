import test from 'node:test';
import assert from 'node:assert/strict';
import { createCore5DiscoveryHandler } from '../lib/ecosystem/core5-discovery';
import { ContractError } from '../lib/ecosystem/contracts';
import { CHILDCORE_DIRECTORY_SERVICE } from '../lib/ecosystem/childcore-public-directory-adapter';
import { VETERAN_RESOURCE_SERVICE } from '../lib/ecosystem/public-resource-adapters';

const origin = 'https://www.dynamicintel.io';
const env = { DIS_PUBLIC_ORIGIN: origin, DIS_HOST_PRODUCTION: '1' };
const request = (body: unknown, extra: Record<string, string> = {}) => new Request(origin + '/api/marketplace/discovery', {
  method: 'POST', headers: { origin, host: 'www.dynamicintel.io', 'content-type': 'application/json', ...extra }, body: JSON.stringify(body),
});
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
const child = { category: 'childcare', externalConsent: true };
const veteran = { category: 'veteran', externalConsent: true };

test('public discovery returns a truthful empty ChildCORE receipt without private identity or database configuration', async () => {
  let calls = 0;
  const post = createCore5DiscoveryHandler({ env, fetcher: async (url, init) => {
    calls++;
    assert.equal(String(url), CHILDCORE_DIRECTORY_SERVICE.endpoint);
    assert.deepEqual(JSON.parse(String(init?.body)), { path: 'public:browseProviders', args: { limit: 100 }, format: 'json' });
    assert.equal(init?.credentials, 'omit');
    assert.equal(new Headers(init?.headers).has('authorization'), false);
    assert.equal(new Headers(init?.headers).has('cookie'), false);
    return json({ status: 'success', value: [] });
  } });
  const response = await post(request(child));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.schemaVersion, 'panorama-public-discovery-v1');
  assert.equal(body.receipt.state, 'EMPTY_SOURCE_RESULT');
  assert.equal(body.receipt.privateDataTransferred, false);
  assert.equal(body.receipt.claimVerification, 'NOT_PERFORMED');
  assert.equal(body.receipt.requestCount, 1);
  assert.match(body.receipt.reason, /local service availability.*unknown/);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(calls, 1);
});

test('the veteran response preserves source links and unknown local service coverage', async () => {
  const post = createCore5DiscoveryHandler({ env, fetcher: async (url, init) => {
    assert.equal(String(url), VETERAN_RESOURCE_SERVICE.endpoint);
    assert.equal(init?.method, 'GET');
    assert.equal(init?.body, undefined);
    return json([{ id: 1, title: 'Synthetic source lead', description: 'Synthetic public service description', category: 'Family', url: 'https://example.org/resource', isFeatured: false }]);
  } });
  const response = await post(request(veteran));
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.receipt.state, 'RETURNED');
  assert.equal(body.receipt.items[0].data.resourceUrl, 'https://example.org/resource');
  assert.equal(body.receipt.items[0].data.sourceVerifiedAt, null);
  assert.match(body.receipt.items[0].geography, /service area and local availability are not supplied/);
  assert.equal(body.receipt.items[0].data.eligibilityVerified, false);
});

test('consent denial, unknown fields and unsupported categories cause zero external calls', async () => {
  let calls = 0;
  const post = createCore5DiscoveryHandler({ env, fetcher: async () => { calls++; return json([]); } });
  for (const [body, status] of [
    [{ category: 'veteran', externalConsent: false }, 403], [{ category: 'childcare' }, 403],
    [{ category: 'childcare', externalConsent: 'true' }, 403],
    [{ ...child, question: 'PRIVATE-MARKER' }, 400], [{ ...child, geography: '78653' }, 400],
    [{ ...child, roles: ['veteran'] }, 400], [{ category: 'funding', externalConsent: true }, 400], [null, 400], [[], 400],
  ] as const) {
    const response = await post(request(body));
    assert.equal(response.status, status);
    assert.ok(!(await response.text()).includes('PRIVATE-MARKER'));
  }
  assert.equal(calls, 0);
});

test('cross-origin and spoofed Host requests never reach providers', async () => {
  let calls = 0;
  const post = createCore5DiscoveryHandler({ env, fetcher: async () => { calls++; return json([]); } });
  const origins: Record<string, string>[] = [{ origin: 'https://evil.example' }, { host: 'evil.example', 'x-forwarded-host': 'www.dynamicintel.io' }, { origin: '' }];
  for (const headers of origins) {
    assert.equal((await post(request(child, headers))).status, 403);
  }
  assert.equal(calls, 0);
});

test('request content type and actual bytes are bounded even when Content-Length understates the body', async () => {
  let calls = 0;
  const post = createCore5DiscoveryHandler({ env, fetcher: async () => { calls++; return json([]); } });
  assert.equal((await post(request(child, { 'content-type': 'text/plain' }))).status, 415);
  assert.equal((await post(request({ ...child, detail: 'x'.repeat(1000) }, { 'content-length': '2' }))).status, 413);
  const malformed = new Request(origin + '/api/marketplace/discovery', { method: 'POST', headers: { origin, host: 'www.dynamicintel.io', 'content-type': 'application/json' }, body: '{broken' });
  assert.equal((await post(malformed)).status, 400);
  assert.equal(calls, 0);
});

test('source failure, invalid response and timeout never become an empty successful catalog', async () => {
  for (const [fetcher, state, status] of [
    [async () => json({ error: 'PRIVATE-ERROR-MARKER' }, 503), 'UPSTREAM_ERROR', 502],
    [async () => json({ error: 'PRIVATE-ERROR-MARKER' }, 401), 'AUTHENTICATION_REQUIRED', 502],
    [async () => json({ error: 'PRIVATE-ERROR-MARKER' }, 403), 'SCOPE_DENIED', 502],
    [async () => json({ status: 'success', value: [{ privateFamily: 'PRIVATE-ERROR-MARKER' }] }), 'INVALID_RESPONSE', 502],
    [async () => { throw new ContractError('TIMEOUT', 'The source did not respond within its bounded time.'); }, 'UPSTREAM_ERROR', 504],
    [async () => { throw Error('PRIVATE-ERROR-MARKER'); }, 'UPSTREAM_ERROR', 502],
  ] as const) {
    const post = createCore5DiscoveryHandler({ env, fetcher });
    const response = await post(request(child));
    const body = await response.json();
    assert.equal(response.status, status);
    assert.equal(body.receipt.state, state);
    assert.equal(body.receipt.items.length, 0);
    assert.equal(body.receipt.privateDataTransferred, false);
    assert.ok(!JSON.stringify(body).includes('PRIVATE-ERROR-MARKER'));
    assert.match(body.receipt.limitations[0], /Source failure is different from an empty catalog/);
  }
});

test('redirects and oversized upstream data are rejected without admitting a partial catalog', async () => {
  const redirect = json({ status: 'success', value: [] });
  Object.defineProperty(redirect, 'redirected', { value: true });
  for (const fetcher of [async () => redirect, async () => json({ status: 'success', value: [], extra: 'x'.repeat(270000) })]) {
    const response = await createCore5DiscoveryHandler({ env, fetcher })(request(child));
    assert.equal(response.status, 502);
    assert.equal((await response.json()).receipt.items.length, 0);
  }
});

test('the process capacity cap rejects excess reads and recovers after its window', async () => {
  let clock = 1000, calls = 0;
  const post = createCore5DiscoveryHandler({ env, now: () => clock, fetcher: async () => { calls++; return json({ status: 'success', value: [] }); } });
  for (let i = 0; i < 40; i++) assert.equal((await post(request(child))).status, 200);
  const denied = await post(request(child));
  assert.equal(denied.status, 429);
  assert.equal(denied.headers.get('retry-after'), '60');
  assert.equal(calls, 40);
  clock += 60000;
  assert.equal((await post(request(child))).status, 200);
  assert.equal(calls, 41);
});

test('only four simultaneous upstream reads are admitted and completed reads release capacity', async () => {
  const releases: Array<() => void> = [];
  const post = createCore5DiscoveryHandler({ env, fetcher: async () => new Promise<Response>(resolve => releases.push(() => resolve(json({ status: 'success', value: [] })))) });
  const pending = Array.from({ length: 4 }, () => post(request(child)));
  while (releases.length < 4) await new Promise(resolve => setImmediate(resolve));
  assert.equal((await post(request(child))).status, 429);
  releases.forEach(release => release());
  assert.deepEqual((await Promise.all(pending)).map(response => response.status), [200, 200, 200, 200]);
});
