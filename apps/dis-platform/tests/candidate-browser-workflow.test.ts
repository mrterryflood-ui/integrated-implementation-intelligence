import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync(new URL('../../../.github/workflows/dis-platform-checks.yml', import.meta.url), 'utf8');
const browserJob = workflow.split('\n  candidate-browser:')[1];
assert.ok(browserJob, 'The actual candidate browser job must exist.');

function step(name: string): string {
  const matches = browserJob.split(/^      - /m).filter(value => value.startsWith(`name: ${name}\n`));
  assert.equal(matches.length, 1, `Expected one real workflow step: ${name}`);
  return matches[0];
}

function requireCancellationAndBuildGuard(source: string): void {
  const condition = source.match(/^        if: (.+)$/m)?.[1];
  // This intentionally checks the GitHub Actions contract, not a JavaScript
  // imitation of its expression engine or a claim of live cancellation evidence.
  assert.match(condition ?? '', /^\$\{\{\s*!cancelled\(\)\s*&&\s*steps\.candidate-build\.conclusion\s*==\s*'success'\s*\}\}$/);
}

const browserStep = step('Run real candidate Chromium and iPhone WebKit journeys');

test('candidate browser launch requires a non-cancelled run and a successful build', () => {
  requireCancellationAndBuildGuard(browserStep);
  assert.match(step('Build exact candidate with private identity intentionally unavailable'), /^        id: candidate-build$/m);
});

test('the cancellation regression rejects the original always() defect and a missing build guard', () => {
  assert.throws(() => requireCancellationAndBuildGuard(browserStep.replace('!cancelled()', 'always()')));
  assert.throws(() => requireCancellationAndBuildGuard(browserStep.replace(" && steps.candidate-build.conclusion == 'success'", '')));
});

test('native fixture failure remains blocking while browser evidence and cleanup remain observable', () => {
  assert.doesNotMatch(browserJob, /^\s*continue-on-error:/m);
  assert.match(step('Verify native decision cycle with synthetic identity and real RLS'), /^        run: node --import tsx tests\/e2e\/organization-native\.mjs$/m);
  assert.match(browserStep, /trap 'kill "\$SERVER_PID" 2>\/dev\/null \|\| true' EXIT/);
  assert.match(step('Retain candidate-browser receipts'), /^        if: always\(\)$/m);
});
