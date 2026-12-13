import test from 'node:test';
import assert from 'node:assert/strict';
import { createCore5DiscoveryHandler, type DiscoveryCategory } from '../lib/ecosystem/core5-discovery';
import { readPublicDiscoveryResponse } from '../lib/ecosystem/core5-discovery-response';

const origin = 'https://www.dynamicintel.io';
const sourceLead = { id: 1, title: 'Synthetic source lead', description: 'Synthetic public service description', category: 'Family', url: 'https://example.org/resource', isFeatured: false };
const childLead = { _id: 'synthetic1', name: 'Synthetic provider', providerType: 'Training fixture', city: 'Manor', state: 'TX', zipCode: '78653', agesServed: 'Unknown', fundingSources: [] };
async function response(category: DiscoveryCategory, payload: unknown, status = 200) {
  const post = createCore5DiscoveryHandler({ env: { DIS_PUBLIC_ORIGIN: origin, DIS_HOST_PRODUCTION: '1' }, fetcher: async () => Response.json(payload, { status }) });
  return (await post(new Request(origin + '/api/marketplace/discovery', { method: 'POST', headers: { origin, host: 'www.dynamicintel.io', 'content-type': 'application/json' }, body: JSON.stringify({ category, externalConsent: true }) }))).json();
}

test('client boundary admits complete populated, empty and failed receipts from both reviewed server adapters', async () => {
  for (const category of ['childcare', 'veteran'] as const) {
    for (const state of ['populated', 'empty', 'failure'] as const) {
      const data = state === 'failure' ? { error: 'Upstream private diagnostics' } : category === 'childcare' ? { status: 'success', value: state === 'populated' ? [childLead] : [] } : state === 'populated' ? [sourceLead] : [];
      const value = await response(category, data, state === 'failure' ? 503 : 200);
      assert.equal(readPublicDiscoveryResponse(value, category), value, `${category} ${state}`);
      assert.equal(readPublicDiscoveryResponse(value, category === 'childcare' ? 'veteran' : 'childcare'), null);
    }
  }
});

test('malformed envelopes, receipt fields and impossible source claims fail closed without partial admission', async () => {
  const valid = await response('veteran', [sourceLead]);
  const mutations: Array<(value: any) => void> = [
    v => { v.schemaVersion = 'unknown'; }, v => { v.privateProfile = {}; },
    v => { v.receipt = null; }, v => { v.receipt.items = null; },
    v => { v.receipt.limitations = {}; }, v => { v.receipt.limitations = [null]; },
    v => { v.receipt.reason = ''; }, v => { v.receipt.state = 'UNKNOWN'; },
    v => { v.receipt.state = { toString: () => 'RETURNED' }; },
    v => { v.receipt.privateDataTransferred = true; }, v => { v.receipt.claimVerification = 'VERIFIED'; },
    v => { v.receipt.sourceUrl = 'https://wrong.example/'; }, v => { v.receipt.capabilityId = 'another-directory'; },
    v => { v.receipt.platformId = 'health'; }, v => { v.receipt.responseSha256 = 'invalid'; },
    v => { v.receipt.requestCount = 2; }, v => { v.receipt.httpStatus = 503; },
    v => { v.receipt.finishedAt = 'not-a-date'; }, v => { v.receipt.startedAt = '9999-01-01T00:00:00.000Z'; },
    v => { v.receipt.finishedAt = '2026-02-30T12:00:00.000Z'; },
    v => { v.receipt.items[0].retrievedAt = '2001-01-01T00:00:00.000Z'; },
    v => { v.receipt.state = 'EMPTY_SOURCE_RESULT'; }, v => { v.receipt.state = 'UPSTREAM_ERROR'; },
    v => { v.receipt.items = []; }, v => { v.receipt.items.push(v.receipt.items[0]); },
    v => { v.receipt.items[0].data = null; }, v => { v.receipt.items[0].title = { label: 'bad' }; },
    v => { v.receipt.items[0].source = 'Unreviewed source'; }, v => { v.receipt.items[0].status = 'VERIFIED'; },
    v => { v.receipt.items[0].data.eligibilityVerified = true; },
    v => { v.receipt.items[0].data.sourceVerifiedAt = v.receipt.finishedAt; },
    v => { v.receipt.items[0].unexpectedField = 'not part of the receipt'; },
    v => { v.code = 'UNEXPECTED_SUCCESS_CODE'; },
  ];
  for (const mutate of mutations) {
    const value = structuredClone(valid); mutate(value);
    assert.equal(readPublicDiscoveryResponse(value, 'veteran'), null, mutate.toString());
  }
});

test('links with credentials, secrets, unsafe schemes and ambiguous parsing are not rendered', async () => {
  const valid = await response('veteran', [sourceLead]);
  for (const url of ['javascript:alert(1)', 'http://example.org', 'https://name:secret@example.org/', 'https://example.org/?token=secret', 'https://example.org/#access_token=secret', 'https://example.org/?api_key=secret', 'https://example.org:8443/', 'https:example.org', 'https://example.org/with space', 'https:\\example.org', '//example.org', '', null]) {
    const value = structuredClone(valid); value.receipt.items[0].data.resourceUrl = url;
    assert.equal(readPublicDiscoveryResponse(value, 'veteran'), null, String(url));
  }
  const credentialData = structuredClone(valid); credentialData.receipt.items[0].data.apiKey = 'secret';
  assert.equal(readPublicDiscoveryResponse(credentialData, 'veteran'), null);
});

test('bounded values, malformed data graphs and hostile inputs return null without throwing', async () => {
  const valid = await response('veteran', [sourceLead]);
  for (const [key, length] of [['title', 301], ['summary', 32001], ['geography', 2001]] as const) {
    const value = structuredClone(valid); value.receipt.items[0][key] = 'x'.repeat(length);
    assert.equal(readPublicDiscoveryResponse(value, 'veteran'), null, key);
  }
  for (const mutate of [
    (v: any) => { v.receipt.items = Array(1001).fill(v.receipt.items[0]); },
    (v: any) => { v.receipt.limitations = Array(33).fill('limitation'); },
    (v: any) => { v.receipt.items[0].data.nested = { a: { b: { c: { d: { e: {} } } } } }; },
    (v: any) => { v.receipt.items[0].data.self = v.receipt.items[0].data; },
    (v: any) => { v.receipt.items[0].data.value = Infinity; },
    (v: any) => { v.receipt.items[0].data.value = BigInt(1); },
    (v: any) => { v.receipt.items[0].summary = '\u0000'; },
    (v: any) => { v.receipt.items[0].data.values = Array(81).fill('x'); },
  ]) {
    const value = structuredClone(valid); mutate(value);
    assert.equal(readPublicDiscoveryResponse(value, 'veteran'), null, mutate.toString());
  }
  const hostile = new Proxy({}, { getPrototypeOf() { throw Error('hostile'); } });
  for (const value of [undefined, null, [], {}, true, BigInt(1), hostile, { get schemaVersion() { throw Error('hostile'); } }]) {
    assert.doesNotThrow(() => assert.equal(readPublicDiscoveryResponse(value, 'veteran'), null));
  }
});
