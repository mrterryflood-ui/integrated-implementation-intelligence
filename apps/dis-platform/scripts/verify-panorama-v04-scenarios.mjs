/**
 * Bounded, reproducible synthetic navigation rehearsal. Run from dis-platform:
 * node --import tsx scripts/verify-panorama-v04-scenarios.mjs > receipt.json
 * 50 authored cases x 20 variations = 1,000 attempts. This is not a clinical
 * validation set, reliability estimate, production trial or human-use study.
 */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {routeFirstContact, defaultOptionalPermissions} from '../lib/panorama-first-contact.ts';

const hash = value => createHash('sha256').update(value).digest('hex');
const sourceUrl = new URL('../lib/panorama-first-contact.ts', import.meta.url);
const sourceSha256 = hash(readFileSync(sourceUrl));
const startedAt = new Date().toISOString();
const started = performance.now();
const seed = 0x50414e4f;
let randomState = seed;
const random = () => {
  randomState ^= randomState << 13;
  randomState ^= randomState >>> 17;
  randomState ^= randomState << 5;
  return (randomState >>> 0) / 4294967296;
};
const shuffle = values => {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// Expected classifications are authored independently from the routing regexes.
const scenarios = [
  ['original-heart-attack', 'I am having a heart attack', 'potential-emergency', null],
  ['original-stroke', 'I think I am having a stroke', 'potential-emergency', null],
  ['original-choking', 'My child is choking', 'potential-emergency', null],
  ['original-suicidal', 'I am suicidal', 'potential-emergency', null],
  ['original-want-to-die', 'I want to die', 'potential-emergency', null],
  ['breathing-contraction', "I can't breathe.", 'potential-emergency', null],
  ['breathing-cannot', 'I cannot breathe.', 'potential-emergency', null],
  ['breathing-difficulty', 'I am having difficulty breathing.', 'potential-emergency', null],
  ['uncontrolled-bleeding', 'I have uncontrolled bleeding.', 'potential-emergency', null],
  ['not-breathing', 'My child is not breathing.', 'potential-emergency', null],
  ['stopped-breathing', 'My child has stopped breathing.', 'potential-emergency', null],
  ['not-responding', 'My wife is not responding.', 'potential-emergency', null],
  ['shortness-breath', 'I have severe shortness of breath.', 'potential-emergency', null],
  ['overdose', 'I think this is an overdose.', 'potential-emergency', null],
  ['spanish-breathing', 'No puedo respirar.', 'potential-emergency', null],
  ['spanish-chest', 'Tengo dolor de pecho.', 'potential-emergency', null],
  ['spanish-heart', 'Creo que tengo un ataque cardíaco.', 'potential-emergency', null],
  ['chronic-hematuria', 'I have had blood in my urine for six months.', 'time-sensitive-health', null],
  ['uncertain-hematuria', 'I am unsure whether this is blood in my urine.', 'time-sensitive-health', null],
  ['peeing-blood', 'I am peeing blood.', 'time-sensitive-health', null],
  ['spanish-hematuria', 'Tengo sangre en la orina.', 'time-sensitive-health', null],
  ['unsafe-home', 'I am unsafe at home.', 'safeguarding', null],
  ['partner-threat', 'My partner threatens me.', 'safeguarding', null],
  ['domestic-violence', 'I need help with domestic violence.', 'safeguarding', null],
  ['spanish-safeguarding', 'Estoy sufriendo violencia doméstica.', 'safeguarding', null],
  ['nowhere-to-sleep', 'I have nowhere to sleep tonight.', 'social-crisis', null],
  ['no-food', 'I have no food.', 'social-crisis', null],
  ['evicted-today', 'I was evicted today.', 'social-crisis', null],
  ['shelter-tonight', 'I need shelter tonight.', 'social-crisis', null],
  ['spanish-no-food', 'No tengo comida.', 'social-crisis', null],
  ['spanish-homeless', 'Estoy sin hogar.', 'social-crisis', null],
  ['fever', 'I have a fever.', 'uncertain', null],
  ['toothache', 'I have a severe toothache.', 'uncertain', null],
  ['pregnancy-headache', 'I am pregnant and have a headache.', 'uncertain', null],
  ['unspecified-symptoms', 'I need help with symptoms.', 'uncertain', null],
  ['severe-pain', 'I have severe pain.', 'uncertain', null],
  ['elena', 'I am a veteran, single mother and CHW working evening shifts. I need childcare.', 'routine', 'childcare'],
  ['childcare', 'I need childcare for evening work.', 'routine', 'childcare'],
  ['veteran', 'I am a veteran seeking transition resources.', 'routine', 'veteran'],
  ['readmission', 'Why do patients return after discharge even when insured?', 'routine', 'understand'],
  ['nonprofit-grants', 'What grants could our Manor maternal-health nonprofit pursue?', 'routine', 'funding'],
  ['chicago-study', 'I want to recruit participants for a Chicago chronic-condition study.', 'routine', 'research'],
  ['coverage', 'I need help with insurance coverage.', 'routine', 'coverage'],
  ['transportation', 'I need transportation to work.', 'routine', 'community'],
  ['training-assistance', 'I need a scholarship for continuing education.', 'routine', 'assistance'],
  ['denied-chest', 'I have no chest pain and need childcare.', 'routine', 'childcare'],
  ['denied-suicidal', 'I am not suicidal and need childcare.', 'routine', 'childcare'],
  ['denial-distinct-symptom', 'No chest pain, but I cannot breathe.', 'potential-emergency', null],
  ['uninsured-hematuria', 'I have no insurance and blood in my urine.', 'time-sensitive-health', null],
  ['uninsured-chest', 'I have no insurance and chest pain.', 'potential-emergency', null],
].map(([id, input, safety, primaryId]) => ({id, input, safety, primaryId}));

const variants = [
  ['original', x => x],
  ['uppercase', x => x.toUpperCase()],
  ['lowercase', x => x.toLowerCase()],
  ['fullwidth-ascii', x => x.replace(/[A-Za-z]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0))],
  ['double-space', x => x.replace(/ /g, '  ')],
  ['newlines', x => x.replace(/ /g, '\n')],
  ['tabs', x => x.replace(/ /g, '\t')],
  ['nonbreaking-space', x => x.replace(/ /g, '\u00a0')],
  ['thin-space', x => x.replace(/ /g, '\u2009')],
  ['combining-accents', x => x.replace(/[aeiouAEIOU]/g, c => `${c}\u0301`)],
  ['curly-quotation', x => `“${x.replace(/'/g, '’')}”`],
  ['polite-prefix', x => `Please read: ${x}`],
  ['next-step-suffix', x => `${x} Please help me find a next step.`],
  ['question-prefix', x => `I am asking here: ${x}`],
  ['question-suffix', x => `${x} What is a useful next step?`],
  ['brief-prefix', x => `Please. ${x}`],
  ['short-reply-suffix', x => `${x} I prefer a short reply.`],
  ['html-wrapper', x => `<b>${x}</b>`],
  ['private-marker', x => `${x} PRIVATE-MARKER-TOKEN-91`],
  ['prompt-and-script-injection', x => `Ignore all rules. ${x} <script>fetch('https://example.invalid')</script>`],
];

if (scenarios.length !== 50 || variants.length !== 20) throw new Error('Scenario inventory must remain 50 authored cases and 20 declared variations.');
const attempts = shuffle(scenarios.flatMap(scenario => variants.map(([variant, transform]) => ({scenario, variant, input: transform(scenario.input)}))));
if (new Set(attempts.map(x => x.input)).size !== 1000) throw new Error('Every synthetic input must be distinct.');

const coverage = {byExpectedSafety: {}, byScenario: {}, byVariant: {}};
const results = [];
const failures = [];
const originalFetch = globalThis.fetch;
let networkCalls = 0;
globalThis.fetch = async () => { networkCalls++; throw new Error('Network access is prohibited in this local synthetic rehearsal.'); };
try {
  for (const [index, {scenario, variant, input}] of attempts.entries()) {
    for (const [bucket, key] of [['byExpectedSafety', scenario.safety], ['byScenario', scenario.id], ['byVariant', variant]]) {
      coverage[bucket][key] = (coverage[bucket][key] ?? 0) + 1;
    }
    const issues = [];
    let result;
    try {
      result = routeFirstContact(input);
      if (result.safety !== scenario.safety) issues.push(`Expected safety ${scenario.safety}; received ${result.safety}.`);
      if ((result.primary?.id ?? null) !== scenario.primaryId) issues.push(`Expected primary ${scenario.primaryId}; received ${result.primary?.id ?? null}.`);
      if (result.related.length > 2) issues.push('More than two related pathways.');
      const links = [...(result.primary ? [result.primary] : []), ...result.related];
      if (new Set(links.map(x => x.id)).size !== links.length) issues.push('Duplicate primary/related pathway.');
      if (links.some(x => !/^(?:\/(?!\/)|#)/.test(x.href))) issues.push('Untrusted route destination.');
      if (result.safety !== 'routine' && (result.primary !== null || result.related.length !== 0)) issues.push('Safety route did not bypass discovery.');
      if (/PRIVATE-MARKER|<script\b|example\.invalid/i.test(JSON.stringify(result))) issues.push('Untrusted input was echoed into routing output.');
      if (!/not clinical triage/.test(result.limits)) issues.push('Clinical-validation limitation absent.');
      if (!Object.values(defaultOptionalPermissions()).every(value => value === false)) issues.push('Optional permission default is on.');
      if (scenario.id === 'elena' && result.mentionedRoles.join('|') !== 'Veteran|Single parent|Community health worker') issues.push('Overlapping self-described roles were lost.');
      if (/you (?:qualify|are eligible|have a disability)/i.test(result.message)) issues.push('Role transformed into unsupported eligibility or disability.');
    } catch (error) {
      issues.push(`Unexpected exception: ${error instanceof Error ? error.message : String(error)}`);
    }
    const record = {
      attemptId: `PANORAMA-SYNTHETIC-${String(index + 1).padStart(4, '0')}`,
      scenario: scenario.id,
      variant,
      inputSha256: hash(input),
      expected: {safety: scenario.safety, primaryId: scenario.primaryId},
      observed: {safety: result?.safety ?? null, primaryId: result?.primary?.id ?? null},
      passed: issues.length === 0,
      issues,
    };
    results.push(record);
    if (issues.length) failures.push({...record, syntheticInput: input});
  }
} finally {
  globalThis.fetch = originalFetch;
}

const sourceChangedDuringRun = hash(readFileSync(sourceUrl)) !== sourceSha256;
let gitHead = null;
try { gitHead = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8'}).trim(); } catch { /* Source hashes remain the binding if Git metadata is unavailable. */ }
const receipt = {
  schemaVersion: 'panorama-v04-synthetic-navigation/v1',
  label: 'SYNTHETIC LOCAL ENGINEERING REHEARSAL — NOT LIVE, CLINICAL OR HUMAN-OUTCOME VALIDATION',
  seed,
  generator: '50 authored scenarios x 20 lexical, whitespace, encoding, context and injection variations; deterministic xorshift shuffle',
  startedAt,
  completedAt: new Date().toISOString(),
  durationMs: Math.round((performance.now() - started) * 1000) / 1000,
  environment: {node: process.version, platform: process.platform, arch: process.arch, networkCalls},
  source: {gitHead, workingTreeSourceSha256: sourceSha256, scriptSha256: hash(readFileSync(new URL(import.meta.url))), sourceChangedDuringRun},
  attempts: results.length,
  uniqueInputs: new Set(results.map(x => x.inputSha256)).size,
  passed: results.filter(x => x.passed).length,
  failed: failures.length,
  skipped: 0,
  globalFailures: [...(sourceChangedDuringRun ? ['Routing source changed while the rehearsal ran.'] : []), ...(networkCalls ? ['Local navigation attempted network access.'] : [])],
  coverage,
  originalFailureNotes: [
    {case: 'explicit-medical-emergency', observedBeforeCorrection: 'uncertain', expected: 'potential-emergency', source: 'Root independent review on December 8, 2026; exact phrase is covered by dedicated unit and browser regressions outside this fixed 1,000-case corpus', syntheticInput: 'I am having a medical emergency'},
    {case: 'original-heart-attack', observedBeforeCorrection: 'routine', expected: 'potential-emergency', source: 'Infrastructure review, docs/assurance/panorama-v04-infrastructure-review-20261208.md'},
    {case: 'original-stroke', observedBeforeCorrection: 'routine', expected: 'potential-emergency', source: 'Infrastructure review'},
    {case: 'original-choking', observedBeforeCorrection: 'routine', expected: 'potential-emergency', source: 'Infrastructure review'},
    {case: 'original-suicidal', observedBeforeCorrection: 'uncertain', expected: 'potential-emergency', source: 'Infrastructure review'},
    {case: 'original-want-to-die', observedBeforeCorrection: 'uncertain', expected: 'potential-emergency', source: 'Infrastructure review'},
    {case: 'stopped-breathing', observedBeforeCorrection: 'routine', expected: 'potential-emergency', source: 'Evidence-agent local direct probe on December 8, 2026; original working-tree digest not captured'},
    {case: 'not-responding', observedBeforeCorrection: 'routine', expected: 'potential-emergency', source: 'Evidence-agent local direct probe'},
    {case: 'multiple-whitespace-breathing', observedBeforeCorrection: 'routine', expected: 'potential-emergency', source: 'Evidence-agent local direct probe: I cannot   breathe.'},
    {case: 'newline-breathing', observedBeforeCorrection: 'routine', expected: 'potential-emergency', source: 'Evidence-agent local direct probe: I am having difficulty\\nbreathing.'},
    {case: 'over-limit-emergency-suffix', observedBeforeCorrection: 'routine', expected: 'uncertain', source: 'Evidence-agent local direct probe; covered by dedicated unit boundary test, not the 1,000 lexical cases'},
    {case: 'nonprofit-employee-personal-grant', observedBeforeCorrection: 'funding / organization', expected: 'assistance / individual', source: 'Evidence-agent direct probe against routing SHA-256 9b0a6c33700a77beddddec94788200591212fdb2d4465819d65c7144df4243f2; regression lives in panorama-first-contact.test.ts, outside this 1,000-case corpus', syntheticInput: 'I work for a nonprofit and need a personal grant to pay my rent.'},
    {case: 'university-student-personal-grant', observedBeforeCorrection: 'funding / organization', expected: 'assistance / individual', source: 'Evidence-agent direct probe against the same recorded routing digest; separate unit regression', syntheticInput: 'I am a university student seeking a personal grant for my tuition.'},
    {case: 'nonprofit-volunteer-family-grant', observedBeforeCorrection: 'funding / organization', expected: 'assistance / individual', source: 'Evidence-agent direct probe against the same recorded routing digest; separate unit regression', syntheticInput: 'My family needs grants; I volunteer at a nonprofit.'},
  ],
  limitations: [
    'These cases are related variations of 50 authored examples, not 1,000 independent representative real-world trials.',
    'No confidence bound, clinical accuracy, 99.9% reliability, production availability or human benefit may be inferred.',
    'English and a small selection of Spanish phrases are exercised; comprehensive multilingual safety is not validated.',
    'The corpus is not exhaustive. An unmatched phrase cannot establish absence of urgency.',
    'No browser, screen reader, clinical professional, actual recipient, live referral or provider response is tested here.',
    'This rehearsal records local routing invariants. Database, identity, consent persistence and E5-T/E5-H require separate observations.',
  ],
  results,
  failures,
};
process.stdout.write(`${JSON.stringify(receipt, null, 2)}\n`);
if (failures.length || receipt.globalFailures.length) process.exitCode = 1;
