import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedDatabaseUrl, DatabasePolicyError} from '../lib/database-policy';
import {postgres} from '../lib/postgres';

test('retired endpoints and libpq overrides cannot reach a runtime pool', () => {
  for (const host of ['neon.tech', 'ep-retired.neon.tech', 'EP-RETIRED.NEON.TECH.', 'auth.neon.build', 'neon.com']) {
    assert.throws(() => approvedDatabaseUrl(`postgresql://user:private-secret@${host}/db`, {}), e =>
      e instanceof DatabasePolicyError && e.code === 'RETIRED_DATABASE_PROVIDER' && !e.message.includes('private-secret'));
    assert.throws(() => postgres(`postgresql://user:private-secret@${host}/db`), DatabasePolicyError);
  }
  for (const query of ['host=ep-retired.neon.tech','hostaddr=127.0.0.1','HOST=elsewhere.test','service=retired','password=other'])
    assert.throws(() => approvedDatabaseUrl('postgresql://user:secret@approved.test/db?' + query, {}), /DESTINATION_NOT_APPROVED/);
});

test('production pins the reviewed destination and never logs its credential', () => {
  const url = 'postgresql://dis_app_safe:secret@postgres.railway.internal/dis?sslmode=require';
  assert.throws(() => approvedDatabaseUrl(url, {DIS_HOST_PRODUCTION:'true'}), /DESTINATION_NOT_APPROVED/);
  for(const env of [{DIS_HOST_PRODUCTION:'1'},{NODE_ENV:'production'},{VERCEL_ENV:'production'}])assert.throws(()=>approvedDatabaseUrl(url,env),/DESTINATION_NOT_APPROVED/);
  assert.equal(approvedDatabaseUrl(url, {DIS_HOST_PRODUCTION:'true',DIS_DATABASE_APPROVED_HOST:'postgres.railway.internal'}), url);
  assert.throws(() => approvedDatabaseUrl(url, {DIS_DATABASE_APPROVED_HOST:'different.test'}), /DESTINATION_NOT_APPROVED/);
  for (const value of ['', undefined, 'https://approved.test', 'not-a-connection']) assert.throws(() => approvedDatabaseUrl(value, {}), DatabasePolicyError);
  assert.equal(approvedDatabaseUrl('postgresql://localhost/test', {}), 'postgresql://localhost/test');
});
