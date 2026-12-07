import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedDatabaseUrl, DatabasePolicyError} from '../lib/database-policy';
import {postgres} from '../lib/postgres';
import {parse as parsePostgresConnection} from 'pg-connection-string';
import pg from 'pg';

test('nested connection strings are refused before any consumer can parse a second target', () => {
  const nested = 'postgresql://alternate:synthetic-inner@retired.neon.tech/alternate';
  const outer = 'postgresql://dis_app_safe:synthetic-outer@approved.test/records?connectionString=' + encodeURIComponent(nested);
  // A direct single parse stays on the outer host. A parsed-object composition
  // performs a second parse; this is the indirection the shared policy refuses.
  assert.equal(new pg.Client({connectionString:outer}).host, 'approved.test');
  assert.equal(new pg.Client(parsePostgresConnection(outer) as unknown as pg.ClientConfig).host, 'retired.neon.tech');
  for (const key of ['connectionString','CONNECTIONSTRING','%63onnectionString']) {
    const value = outer.replace('connectionString=', key + '=');
    assert.throws(() => approvedDatabaseUrl(value, {NODE_ENV:'production',DIS_DATABASE_APPROVED_HOST:'approved.test'}), error =>
      error instanceof DatabasePolicyError && error.code === 'DATABASE_DESTINATION_NOT_APPROVED' && !error.message.includes('synthetic-inner'));
    assert.throws(() => postgres(value), DatabasePolicyError);
  }
});

test('the validated target and actual driver receive the same trimmed connection string', () => {
  const target = 'postgresql://dis_app_safe:synthetic-secret@approved.test/records?sslmode=verify-full';
  const checked = approvedDatabaseUrl(` \t${target}\r\n `, {NODE_ENV:'production',DIS_DATABASE_APPROVED_HOST:'approved.test'});
  const client = new pg.Client({connectionString:checked}); // constructor only; no connection
  assert.equal(checked, target);
  assert.equal(client.host, 'approved.test');
  assert.equal(client.database, 'records');
  assert.equal(client.user, 'dis_app_safe');
  assert.equal(client.password, 'synthetic-secret');
  assert.notEqual(client.ssl, false);
});

test('retired endpoints and libpq overrides cannot reach a runtime pool', () => {
  for (const host of ['neon.tech', 'ep-retired.neon.tech', 'EP-RETIRED.NEON.TECH.', 'auth.neon.build', 'neon.com']) {
    assert.throws(() => approvedDatabaseUrl(`postgresql://user:private-secret@${host}/db`, {}), e =>
      e instanceof DatabasePolicyError && e.code === 'RETIRED_DATABASE_PROVIDER' && !e.message.includes('private-secret'));
    assert.throws(() => postgres(`postgresql://user:private-secret@${host}/db`), DatabasePolicyError);
  }
  for (const query of ['host=ep-retired.neon.tech','hostaddr=127.0.0.1','HOST=elsewhere.test','service=retired','password=other','database=another_tenant'])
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

test('provider refusal follows the actual PostgreSQL driver authority decoding',()=>{
 const encoded='postgresql://user:private-secret@retired%2eneon%2etech/records';
 assert.equal(parsePostgresConnection(encoded).host,'retired.neon.tech');
 for(const url of [encoded,'postgresql://user@retired.%6Eeon.tech/records','postgresql://user@retired.ｎｅｏｎ.tech/records','postgresql://user@retired.neon.tech../records']){
  assert.throws(()=>approvedDatabaseUrl(url,{}),e=>e instanceof DatabasePolicyError&&e.code==='RETIRED_DATABASE_PROVIDER');
  assert.throws(()=>postgres(url),DatabasePolicyError);
 }
 const approved='postgresql://user@postgres%2erailway%2einternal/records';
 assert.equal(approvedDatabaseUrl(approved,{NODE_ENV:'production',DIS_DATABASE_APPROVED_HOST:'postgres.railway.internal'}),approved);
});
