import test from 'node:test';
import assert from 'node:assert/strict';
import { CORE5_LOCAL_RESOURCES, core5Resources } from '../lib/ecosystem/core5-local-resources';

test('public source provenance never becomes a capacity, eligibility or handoff verification', () => {
  assert.equal(new Set(CORE5_LOCAL_RESOURCES.map(resource => resource.id)).size, CORE5_LOCAL_RESOURCES.length);
  for (const resource of CORE5_LOCAL_RESOURCES) {
    const url = new URL(resource.sourceUrl);
    assert.equal(url.protocol, 'https:');
    assert.equal(url.username + url.password, '');
    assert.equal(resource.referralParticipation, 'NOT_VERIFIED');
    assert.equal(resource.verification.operating, 'NOT_INDEPENDENTLY_CONFIRMED');
    assert.equal(resource.verification.capacity, 'NOT_CONFIRMED');
    assert.ok(resource.limitations.length > 0);
    assert.ok(resource.sourceName && resource.updateOwner && resource.verifiedOn);
  }
});

test('funding paths separate organizational grants, family benefits and training', () => {
  const grants = CORE5_LOCAL_RESOURCES.find(resource => resource.id === 'grants-gov-search')!;
  assert.equal(grants.applicantType, 'organization');
  assert.equal(grants.resourceKind, 'funding-search');
  assert.match(grants.limitations.join(' '), /does not provide personal financial assistance/);
  assert.equal(CORE5_LOCAL_RESOURCES.find(resource => resource.id === 'usa-benefit-finder')!.applicantType, 'individual-family');
  assert.equal(CORE5_LOCAL_RESOURCES.find(resource => resource.id === 'texas-dshs-chw-training')!.resourceKind, 'training');
});

test('county boundaries, service-zone boundaries and evening-care limitations stay visible', () => {
  const byId = (id: string) => CORE5_LOCAL_RESOURCES.find(resource => resource.id === id)!;
  assert.equal(byId('wfs-capital-childcare').areaScope, 'travis');
  assert.equal(byId('wfs-rural-childcare').areaScope, 'williamson');
  assert.match(byId('wfs-rural-childcare').limitations.join(' '), /does not mean all Pflugerville addresses qualify/);
  assert.match(byId('capmetro-pickup-manor').serviceArea, /not the whole city, postal ZIP, county/);
  assert.match(byId('child-inc-head-start').hours, /evening care is not established/);
});

test('source-reported waitlists and limited capacity cannot be silently presented as available', () => {
  const limits = CORE5_LOCAL_RESOURCES.filter(resource => resource.availabilityState !== 'UNKNOWN');
  assert.ok(limits.length > 0);
  for (const resource of limits) assert.ok(resource.supportingSources.length > 0);
  assert.match(CORE5_LOCAL_RESOURCES.find(resource => resource.id === 'manor-community-center')!.availability, /not currently accepted/);
  for (const category of ['childcare', 'veteran', 'community', 'funding'] as const) {
    const resources = core5Resources(category);
    assert.ok(resources.length > 0);
    assert.ok(resources.every(resource => resource.category === category));
  }
});
