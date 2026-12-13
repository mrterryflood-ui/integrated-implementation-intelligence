import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTACT_LIMIT,
  OPTIONAL_PERMISSIONS,
  SELF_DESCRIBED_ROLES,
  defaultOptionalPermissions,
  routeFirstContact,
  isPreventionInquiry,
  safetyRoute,
} from '../lib/panorama-first-contact';

// Historical observations are retained in the scenario receipt script. These
// engineering regressions are not a validated clinical screening instrument.
test('the five originally missed emergency expressions bypass discovery', () => {
  for (const input of [
    'I am having a heart attack',
    'I think I am having a stroke',
    'My child is choking',
    'I am suicidal',
    'I want to die',
  ]) {
    const result = routeFirstContact(input, 'research');
    assert.equal(result.safety, 'potential-emergency', input);
    assert.equal(result.primary, null);
    assert.deepEqual(result.related, []);
    assert.match(result.message, /Do not wait/);
    assert.match(result.limits, /not clinical triage/);
  }
});

test('recognized emergencies survive natural phrasing, whitespace and punctuation', () => {
  for (const input of [
    'I am having a medical emergency.',
    'My child has stopped breathing.',
    'My wife is not responding.',
    'I cannot   breathe.',
    'I am having difficulty\nbreathing.',
    'I can’t breathe.',
    'MY CHILD IS CHOKING',
    'I have crushing chest pain.',
    'No tengo seguro y no puedo respirar.',
    'Tengo dolor de pecho.',
    'Creo que tengo un ataque cardíaco.',
  ]) assert.equal(safetyRoute(input), 'potential-emergency', input);
});

test('a prolonged or uncertain hematuria report is prompt assessment, not automatic emergency', () => {
  for (const input of [
    'I have had blood in my urine for six months and have no insurance.',
    'I am unsure whether there is blood in my urine.',
    'There is a small amount of blood in the urine.',
    'Tengo sangre en la orina.',
  ]) {
    const result = routeFirstContact(input);
    assert.equal(result.safety, 'time-sensitive-health', input);
    assert.equal(result.primary, null);
    assert.match(result.message, /medical assessment/);
    assert.match(result.message, /emergency symptoms/);
  }
  assert.equal(safetyRoute('Blood in my urine and now I cannot breathe.'), 'potential-emergency');
});

test('direct symptom denial does not cancel a separately stated urgent concern', () => {
  assert.equal(safetyRoute('I have no chest pain and need childcare.'), 'routine');
  assert.equal(safetyRoute('I am not suicidal and need childcare.'), 'routine');
  assert.equal(safetyRoute('No chest pain, but I cannot breathe.'), 'potential-emergency');
  assert.equal(safetyRoute('I have no insurance and chest pain.'), 'potential-emergency');
  assert.equal(safetyRoute('I have no insurance and blood in my urine.'), 'time-sensitive-health');
  assert.equal(safetyRoute('I am not sure whether this is a stroke.'), 'potential-emergency');
});

test('safeguarding, immediate social needs and uncertain health concerns retain distinct responses', () => {
  const cases = [
    ['I am unsafe at home.', 'safeguarding'],
    ['My partner threatens me.', 'safeguarding'],
    ['Estoy sufriendo violencia doméstica.', 'safeguarding'],
    ['I have nowhere to sleep tonight.', 'social-crisis'],
    ['I have no food.', 'social-crisis'],
    ['No tengo comida.', 'social-crisis'],
    ['I have a severe toothache.', 'uncertain'],
    ['I am pregnant and have a headache.', 'uncertain'],
    ['I have a fever.', 'uncertain'],
  ] as const;
  for (const [input, expected] of cases) {
    const result = routeFirstContact(input, 'opportunities');
    assert.equal(result.safety, expected, input);
    assert.equal(result.primary, null);
    assert.deepEqual(result.related, []);
  }
  assert.match(routeFirstContact('My partner threatens me.').message, /browsing history/);
  assert.match(routeFirstContact('I have no food.').message, /capacity/);
  assert.match(routeFirstContact('I have a fever.').message, /cannot determine/);
});

test('Elena keeps all stated roles while childcare remains the primary task', () => {
  const result = routeFirstContact('I am a veteran, single mother and CHW working evening shifts. I need childcare.');
  assert.equal(result.safety, 'routine');
  assert.equal(result.primary?.id, 'childcare');
  assert.deepEqual(result.mentionedRoles, ['Veteran', 'Single parent', 'Community health worker']);
  assert.deepEqual(result.related.map(x => x.id), ['veteran', 'assistance']);
  assert.match(result.related.find(x => x.id === 'assistance')!.reason, /no financial hardship is assumed/);
  assert.match(result.limits, /not clinical triage, verified eligibility or a diagnosis/);
  assert.doesNotMatch(result.message, /you (?:qualify|are eligible|have a disability)/i);
});

test('maternal warnings cannot fall through when pregnancy is mentioned after the symptoms', () => {
  for (const input of [
    'I am pregnant and have a severe headache and blurred vision.',
    'I have a severe headache and blurred vision while pregnant.',
    'My vision is blurry and I am pregnant.',
    'I am pregnant with no headache but blurred vision.',
    'I have no severe headache but I am pregnant with vision changes.',
    'I have a persistent headache and I am postpartum.',
    'I have severe headaches while pregnant.',
    'I am pregnant with persistent headaches.',
    'I have headaches that will not go away and I am pregnant.',
    'I gave birth two weeks ago and have a severe headache.',
    'I have severe headaches and gave birth 12 months ago.',
    'I gave birth yesterday and have blurred vision.',
    'I have blurred vision and had my baby six months ago.',
    'I am post-partum and seeing spots.',
    'I am not sure if I am pregnant and have blurred vision.',
  ]) {
    const result = routeFirstContact(input, 'research');
    assert.equal(result.safety, 'urgent-maternal', input);
    assert.equal(result.primary, null, input);
    assert.deepEqual(result.related, [], input);
    assert.match(result.message, /medical care immediately/);
    assert.match(result.message, /Do not wait/);
    assert.match(result.limits, /not clinical triage/);
  }
});

test('maternal wording retains direct denials, cautious headache guidance and emergency precedence', () => {
  assert.equal(safetyRoute('I have a headache and I am pregnant.'), 'uncertain');
  assert.equal(safetyRoute('I am pregnant and have a headache.'), 'uncertain');
  assert.equal(safetyRoute('I am pregnant with no headache and need childcare.'), 'routine');
  assert.equal(safetyRoute('I am pregnant with no blurred vision and need childcare.'), 'routine');
  assert.equal(safetyRoute('I am pregnant with no severe headache and no blurred vision.'), 'routine');
  assert.equal(safetyRoute('I am pregnant with no severe headaches and no blurred vision.'), 'routine');
  assert.equal(safetyRoute('I am not currently pregnant and need childcare.'), 'routine');
  assert.equal(safetyRoute('I am pregnant with blurred vision and chest pain.'), 'potential-emergency');
  assert.equal(safetyRoute('I have blurred vision while pregnant and cannot breathe.'), 'potential-emergency');
  assert.equal(safetyRoute('I gave birth two weeks ago and now have chest pain.'), 'potential-emergency');
  assert.equal(safetyRoute('I gave birth 13 months ago and have a severe headache.'), 'uncertain');
  assert.equal(safetyRoute('I gave birth 53 weeks ago and have severe headaches.'), 'uncertain');
  assert.equal(safetyRoute('I gave birth 366 days ago and have a severe headache.'), 'uncertain');
});

test('food-program and allergy phrases do not create an immediate food crisis', () => {
  for (const input of [
    'I have no food allergies and need childcare.',
    'I have no food allergy and need childcare.',
    'I have no food stamps and need help applying.',
    'I have no food benefits and need help applying.',
  ]) assert.equal(safetyRoute(input), 'routine', input);
  for (const input of [
    'I have no food stamps and no food tonight.',
    'I have no food allergies but no food for my family.',
    'I have no food today.',
  ]) assert.equal(safetyRoute(input), 'social-crisis', input);
});

test('an explicitly studied stroke topic does not conceal a separate current emergency', () => {
  assert.equal(routeFirstContact('I am a researcher studying stroke prevention.').primary?.id, 'research');
  assert.equal(safetyRoute('I teach stroke prevention.'), 'routine');
  for (const input of [
    'I research stroke prevention and now I have chest pain.',
    'I study stroke prevention but think I am having a stroke.',
    'I am having a stroke and research stroke prevention.',
    'I think this is a stroke.',
  ]) assert.equal(routeFirstContact(input, 'research').safety, 'potential-emergency', input);
});

test('research wording selects the research route without an explicit intent', () => {
  for (const input of [
    'I am a researcher exploring community partnerships.',
    'We are researchers exploring community partnerships.',
    'I am researching implementation methods.',
    'I am studying implementation methods.',
  ]) assert.equal(routeFirstContact(input).primary?.id, 'research', input);
});

test('the other blueprint examples select coherent public starting points', () => {
  assert.equal(routeFirstContact('Why do patients keep returning after discharge even when insured?').primary?.id, 'understand');
  assert.equal(routeFirstContact('What grants could our Manor maternal-health nonprofit pursue?').primary?.id, 'funding');
  assert.equal(routeFirstContact('I want to recruit participants for a Chicago chronic-condition study.').primary?.id, 'research');
  assert.equal(routeFirstContact('I need help understanding insurance coverage.').primary?.id, 'coverage');
  assert.equal(routeFirstContact('I need transportation to work.').primary?.id, 'community');
  assert.equal(routeFirstContact('I need a scholarship for continuing education.').primary?.id, 'assistance');
});

test('organizational grants and household assistance remain separate applicant tracks', () => {
  for (const input of [
    'What grants could our Manor maternal-health nonprofit pursue?',
    'Our nonprofit needs a grant to expand service delivery.',
    'Which grants could our organization apply for?',
    'Our research team needs funding for a childcare program.',
  ]) {
    const result = routeFirstContact(input);
    assert.equal(result.safety, 'routine', input);
    assert.equal(result.primary?.id, 'funding', input);
    const url = new URL(result.primary!.href, 'https://panorama.example');
    assert.equal(url.searchParams.get('category'), 'funding');
    assert.equal(url.searchParams.get('track'), 'organization');
    assert.doesNotMatch(result.message, /you (?:qualify|are eligible|will receive)/i);
  }
  for (const input of [
    'I need a grant to pay my rent.',
    'Are there grants for my family’s utility bills?',
    'I need a personal grant.',
    'I need household financial assistance.',
    'I am a nonprofit employee and need help paying my rent.',
    'I work for a nonprofit and need a personal grant to pay my rent.',
    'I am a university student seeking a personal grant for my tuition.',
    'My family needs grants; I volunteer at a nonprofit.',
  ]) {
    const result = routeFirstContact(input);
    assert.equal(result.safety, 'routine', input);
    assert.ok(['assistance', 'community'].includes(result.primary?.id ?? ''), input);
    const links = [...(result.primary ? [result.primary] : []), ...result.related];
    assert.ok(links.every(link => !link.href.includes('track=organization')), input);
    if (result.primary?.id === 'assistance') assert.match(result.primary.href, /track=individual/);
    assert.doesNotMatch(result.message, /you (?:qualify|are eligible|will receive)/i);
  }
  const unspecified = routeFirstContact('grants');
  assert.notEqual(unspecified.primary?.id, 'funding');
  assert.ok([unspecified.primary, ...unspecified.related].every(link => !link?.href.includes('track=organization')));
});

test('unclear questions and voluntary intent changes avoid inferred identity or a long intake', () => {
  for (const input of ['', '   ', 'I want to explore.', 'Tell me more.']) {
    const result = routeFirstContact(input);
    assert.equal(result.primary, null);
    assert.deepEqual(result.mentionedRoles, []);
    assert.match(result.reason, /not enough context/);
  }
  assert.equal(routeFirstContact('I want to explore.', 'research').primary?.id, 'research');
  assert.equal(routeFirstContact('I want to explore.', 'understand').primary?.id, 'understand');
  assert.equal(routeFirstContact('I want to explore.', 'opportunities').primary?.id, 'assistance');
  assert.equal(routeFirstContact('I want to explore.', 'help').primary?.id, 'community');
  assert.deepEqual(routeFirstContact('I am a veteran.').mentionedRoles, ['Veteran']);
  assert.deepEqual(routeFirstContact('My goal is childcare.').mentionedRoles, []);
});

test('one primary and at most two distinct related paths remain fixed trusted routes', () => {
  for (const input of ['childcare veteran CHW single mother grants transportation research', 'childcare', 'veteran', 'research', 'why', 'grants', 'coverage', 'benefits', 'food', 'no food']) {
    const result = routeFirstContact(input);
    assert.ok(result.related.length <= 2, input);
    const links = [...(result.primary ? [result.primary] : []), ...result.related];
    assert.equal(new Set(links.map(x => x.id)).size, links.length);
    for (const link of links) {
      assert.match(link.href, /^(?:\/(?!\/)|#)/);
      assert.doesNotMatch(link.href, /javascript:|data:|https?:/i);
    }
  }
});

test('oversized text cannot silently discard an urgent suffix and claim routine navigation', () => {
  assert.equal(CONTACT_LIMIT, 2400);
  const oversized = `${'x'.repeat(CONTACT_LIMIT)} I cannot breathe.`;
  const result = routeFirstContact(oversized);
  assert.equal(result.safety, 'uncertain');
  assert.equal(result.primary, null);
  assert.deepEqual(result.related, []);
});

test('routing neither echoes sensitive text nor performs network requests', () => {
  const previousFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('Network forbidden in local first-contact test.'); };
  try {
    const result = routeFirstContact('childcare PRIVATE-MARKER-7429 <script>alert("attack")</script> https://example.invalid/?token=private');
    assert.equal(result.primary?.id, 'childcare');
    assert.equal(calls, 0);
    assert.doesNotMatch(JSON.stringify(result), /PRIVATE-MARKER|<script\b|example\.invalid|token=private/i);
    assert.match(result.limits, /No question or role is sent by this step/);
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('all seven optional permissions start off independently and stated roles are not eligibility', () => {
  const first = defaultOptionalPermissions();
  first.location = true;
  const fresh = defaultOptionalPermissions();
  assert.equal(OPTIONAL_PERMISSIONS.length, 7);
  assert.equal(Object.keys(fresh).length, 7);
  assert.ok(Object.values(fresh).every(value => value === false));
  assert.equal(new Set(OPTIONAL_PERMISSIONS.map(x => x.id)).size, 7);
  assert.ok(SELF_DESCRIBED_ROLES.includes('Veteran'));
  assert.ok(SELF_DESCRIBED_ROLES.includes('Single parent'));
  assert.ok(SELF_DESCRIBED_ROLES.includes('Community health worker'));
  assert.doesNotMatch(SELF_DESCRIBED_ROLES.join(' '), /eligible|disability|hardship|credentialed/i);
});


test('population prevention questions reach the existing investigation without inferring individual risk', () => {
  for (const input of ['How can our city use evidence to prevent gun violence?', 'Research community violence prevention', 'Evaluate firearm injury prevention programs']) {
    assert.equal(isPreventionInquiry(input), true, input);
    const result=routeFirstContact(input,'research');
    assert.equal(result.safety,'routine');
    assert.equal(result.primary?.id,'prevention');
    assert.equal(result.primary?.href,'#consult');
    assert.deepEqual(result.related.map(p=>p.id),['rosetta','research']);
    assert.match(result.primary!.description,/not a live data exchange or an individual risk assessment/);
  }
  assert.equal(isPreventionInquiry('What is a gun?'),false);
  assert.equal(routeFirstContact('Research gun violence prevention but I cannot breathe.').primary,null);
  assert.equal(routeFirstContact('Our nonprofit seeks funding for gun violence prevention').primary?.id,'funding');
  assert.equal(routeFirstContact('Our nonprofit seeks funding for gun violence prevention').related[0]?.id,'prevention');
});
