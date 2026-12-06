/** The actual adapter and organization transaction boundary with an instrumented
 * pg Pool. SQL/RLS/restart checks use PGlite; TCP/TLS and production are separate. */
import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createRequire} from "node:module";
import {build} from "esbuild";
import {PGlite} from "@electric-sql/pglite";
import {types} from "pg";
import type {PostgresSql} from "../lib/postgres";
import type {Queryable} from "../lib/organizations/database";

type Event = {operation: string; client?: number; text?: string; values?: unknown[]; destroy?: boolean};
type Fixture = {
  configs: Record<string, unknown>[];
  events: Event[];
  query: (text: string, values: unknown[], client: number) => Promise<{rows: any[]}>;
  connect?: () => Promise<void>;
  end?: () => Promise<void>;
};
const globals = globalThis as typeof globalThis & {__disPgTransportFixture?: Fixture};
const fixture = (query: Fixture["query"] = async () => ({rows: []})): Fixture => ({configs: [], events: [], query});

test("PostgreSQL transport preserves parameterization, transaction custody and failure semantics", async t => {
  const directory = mkdtempSync(join(tmpdir(), "dis-postgres-transport-"));
  const outfile = join(directory, "transport.cjs");
  const previousUrl = process.env.DIS_DATABASE_URL;
  try {
    await build({
      stdin: {
        contents: "export {postgres} from './lib/postgres'; export {inOrganizationTransaction} from './lib/organizations/database';",
        resolveDir: process.cwd(), loader: "ts",
      }, outfile, bundle: true, platform: "node", format: "cjs", packages: "external", logLevel: "silent",
      plugins: [{name: "explicit-pg-pool-boundary", setup(builder) {
        builder.onResolve({filter: /^pg$/}, () => ({path: "pool", namespace: "pg-fixture"}));
        builder.onLoad({filter: /.*/, namespace: "pg-fixture"}, () => ({loader: "js", contents: `
          export class Pool {
            constructor(config) {
              this.fixture = globalThis.__disPgTransportFixture;
              this.id = this.fixture.configs.push(config);
            }
            async connect() {
              const fixture = this.fixture, id = this.id;
              fixture.events.push({operation: 'connect', client: id});
              if (fixture.connect) await fixture.connect();
              return {
                async query(text, values = []) {
                  fixture.events.push({operation: 'query', client: id, text, values});
                  return fixture.query(text, values, id);
                },
                release(destroy) { fixture.events.push({operation: 'release', client: id, destroy}); }
              };
            }
            async end() {
              this.fixture.events.push({operation: 'end', client: this.id});
              if (this.fixture.end) await this.fixture.end();
            }
          }
        `}));
      }}],
    });
    const api = createRequire(import.meta.url)(outfile) as {
      postgres: (url: string) => PostgresSql;
      inOrganizationTransaction: <T>(actor: string, work: (db: Queryable) => Promise<T>) => Promise<T>;
    };
    const url = "postgresql://synthetic-user:synthetic-password@postgres.test:5432/synthetic?sslmode=verify-full";

    await t.test("lazy tagged and text queries bind values and return ordered row arrays from one client", async () => {
      const state = fixture(async (text, values) => ({rows: text.startsWith("SELECT") ? [{text, values}] : []}));
      globals.__disPgTransportFixture = state;
      const sql = api.postgres(url), subject = "synthetic'; SELECT secret FROM private; --";
      const values = ["retained", null];
      const first = sql`SELECT set_config('dis.subject_id',${subject},true)`;
      const second = sql.query("SELECT $1::text AS value, $2 AS optional", values);
      values[0] = "changed outside the statement";
      assert.equal(state.configs.length, 0, "constructing a batch must perform no I/O");
      const result = await sql.transaction([first, second]);
      assert.deepEqual(result, [
        [{text: "SELECT set_config('dis.subject_id',$1,true)", values: [subject]}],
        [{text: "SELECT $1::text AS value, $2 AS optional", values: ["retained", null]}],
      ]);
      assert.deepEqual(state.events.map(e => e.text ?? e.operation), ["connect", "BEGIN", "SELECT set_config('dis.subject_id',$1,true)", "SELECT $1::text AS value, $2 AS optional", "COMMIT", "release", "end"]);
      assert.equal(new Set(state.events.map(e => e.client)).size, 1);
      assert.deepEqual(state.configs[0], {connectionString: url, max: 1, connectionTimeoutMillis: 8000, idleTimeoutMillis: 1000});
      assert.equal(state.events.find(e => e.operation === "release")?.destroy, true);
    });

    await t.test("direct await executes a single query without a hidden transaction or retry", async () => {
      const state = fixture(async () => ({rows: [{value: "one"}]})); globals.__disPgTransportFixture = state;
      const sql = api.postgres(url);
      assert.deepEqual(await sql`SELECT ${"one"}::text AS value`, [{value: "one"}]);
      assert.deepEqual(state.events.map(e => e.text ?? e.operation), ["connect", "SELECT $1::text AS value", "release", "end"]);
    });

    await t.test("a caller cannot change an accepted batch while the connection is pending", async () => {
      const state = fixture(); globals.__disPgTransportFixture = state;
      const sql = api.postgres(url), batch = [sql`SELECT ${"accepted"}`];
      const pending = sql.transaction(batch);
      batch[0] = sql`DELETE FROM synthetic`;
      await pending;
      assert.deepEqual(state.events.filter(e => e.operation === "query").map(e => e.text), ["BEGIN", "SELECT $1", "COMMIT"]);
    });

    await t.test("concurrent subjects remain bound to separate clients throughout each batch", async () => {
      const actors = new Map<number, string>();
      let bothBound!: () => void;
      const ready = new Promise<void>(resolve => {bothBound = resolve});
      const state = fixture(async (text, values, client) => {
        if (text.includes("set_config")) {
          actors.set(client, String(values[0]));
          if (actors.size === 2) bothBound();
          await ready;
        }
        return {rows: text.includes("current_setting") ? [{actor: actors.get(client)}] : []};
      });
      globals.__disPgTransportFixture = state;
      const sql = api.postgres(url);
      const [alice, bob] = await Promise.all(["alice", "bob"].map(actor => sql.transaction([
        sql`SELECT set_config('dis.subject_id',${actor},true)`,
        sql`SELECT current_setting('dis.subject_id',true) AS actor`,
      ])));
      assert.deepEqual(alice[1], [{actor: "alice"}]); assert.deepEqual(bob[1], [{actor: "bob"}]);
      assert.equal(state.configs.length, 2);
      for (const client of [1, 2]) assert.deepEqual(state.events.filter(e => e.client === client).map(e => e.text ?? e.operation), ["connect", "BEGIN", "SELECT set_config('dis.subject_id',$1,true)", "SELECT current_setting('dis.subject_id',true) AS actor", "COMMIT", "release", "end"]);
    });

    await t.test("malformed or foreign statements fail before opening a connection", async () => {
      const state = fixture(); globals.__disPgTransportFixture = state;
      const sql = api.postgres(url), other = api.postgres("postgresql://different.test/other");
      assert.throws(() => api.postgres(""), /unavailable/);
      assert.throws(() => (sql as any)("SELECT $1", ["unsafe"]), /tagged template/);
      assert.throws(() => sql.query("", []), /SQL text/);
      assert.throws(() => sql.query("SELECT $1", "not an array" as any), /parameter array/);
      await assert.rejects(sql.transaction([other`SELECT 1`]), /same PostgreSQL adapter/);
      await assert.rejects(sql.transaction([{text: "COMMIT", values: []}] as any), /same PostgreSQL adapter/);
      await assert.rejects(sql.transaction(Promise.resolve([]) as any), /same PostgreSQL adapter/);
      assert.equal(state.configs.length, 0);
    });

    for (const failingStatement of ["BEGIN", "SELECT $1", "COMMIT"]) {
      await t.test(`${failingStatement} failure rolls back, preserves the original error and closes the client`, async () => {
        const original = new Error("Synthetic database failure");
        const state = fixture(async text => {
          if (text === failingStatement) throw original;
          if (text === "ROLLBACK") throw new Error("Synthetic rollback failure");
          return {rows: []};
        });
        state.end = async () => {throw new Error("Synthetic cleanup failure")};
        globals.__disPgTransportFixture = state;
        const sql = api.postgres(url);
        await assert.rejects(sql.transaction([sql`SELECT ${1}`, sql`SELECT ${2} AS later`]), error => error === original);
        const texts = state.events.filter(e => e.operation === "query").map(e => e.text);
        assert.equal(texts.at(-1), "ROLLBACK");
        if (failingStatement !== "COMMIT") assert.equal(texts.includes("SELECT $1 AS later"), false);
        assert.equal(state.events.filter(e => e.operation === "release").length, 1);
        assert.equal(state.events.filter(e => e.operation === "end").length, 1);
      });
    }

    await t.test("connection failure closes the pool without a query, release or retry", async () => {
      const original = new Error("Synthetic connection failure"), state = fixture();
      state.connect = async () => {throw original};
      globals.__disPgTransportFixture = state;
      const sql = api.postgres(url);
      await assert.rejects(sql.transaction([sql`SELECT 1`]), error => error === original);
      assert.deepEqual(state.events.map(e => e.operation), ["connect", "end"]);
    });

    await t.test("cleanup failure after commit is surfaced without replaying the write", async () => {
      const cleanup = new Error("Synthetic close failure"), state = fixture();
      state.end = async () => {throw cleanup}; globals.__disPgTransportFixture = state;
      const sql = api.postgres(url);
      await assert.rejects(sql.transaction([sql`INSERT INTO synthetic VALUES (${1})`]), error => error === cleanup);
      assert.equal(state.events.filter(e => e.text === "COMMIT").length, 1);
      assert.equal(state.events.filter(e => e.text?.startsWith("INSERT")).length, 1);
    });

    await t.test("organization identity and role restrictions remain fail closed", async () => {
      const state = fixture(); globals.__disPgTransportFixture = state;
      process.env.DIS_DATABASE_URL = url;
      for (const actor of ["", "x".repeat(201)]) await assert.rejects(api.inOrganizationTransaction(actor, async () => null), /Authenticated identity/);
      delete process.env.DIS_DATABASE_URL;
      await assert.rejects(api.inOrganizationTransaction("owner", async () => null), /database unavailable/);
      assert.equal(state.configs.length, 0);
      process.env.DIS_DATABASE_URL = url;
      for (const rows of [[], [{rolsuper: true, rolbypassrls: false}], [{rolsuper: false, rolbypassrls: true}]]) {
        const denied = fixture(async text => ({rows: text.includes("pg_roles") ? rows : []}));
        globals.__disPgTransportFixture = denied;
        let called = false;
        await assert.rejects(api.inOrganizationTransaction("owner", async () => {called = true}), /restricted application database role/);
        assert.equal(called, false);
        assert.equal(denied.events.some(e => e.text === "COMMIT"), false);
        assert.equal(denied.events.some(e => e.text === "ROLLBACK"), true);
        assert.equal(denied.events.at(-1)?.operation, "end");
      }
    });

    await t.test("organization work retains the actor, existing local timeouts and atomic commit/rollback", async () => {
      for (const fail of [false, true]) {
        const state = fixture(async text => ({rows: text.includes("pg_roles") ? [{rolsuper: false, rolbypassrls: false}] : []}));
        globals.__disPgTransportFixture = state;
        const original = new Error("Synthetic organization work failure"), actor = "synthetic'owner";
        const result = api.inOrganizationTransaction(actor, async db => {await db.query("SELECT $1", ["work"]);if (fail) throw original;return "committed"});
        if (fail) await assert.rejects(result, error => error === original); else assert.equal(await result, "committed");
        assert.deepEqual(state.events.find(e => e.text?.includes("set_config")), {
          operation: "query", client: 1,
          text: "SELECT set_config('dis.subject_id',$1,true),set_config('statement_timeout','15000',true),set_config('lock_timeout','5000',true)", values: [actor],
        });
        assert.equal(state.events.filter(e => e.operation === "query").at(-1)?.text, fail ? "ROLLBACK" : "COMMIT");
        assert.equal(new Set(state.events.map(e => e.client)).size, 1);
        assert.equal(state.events.at(-1)?.operation, "end");
      }
    });

    await t.test("actual PostgreSQL-compatible SQL enforces RLS, rollback, versions and restart through the adapter", async () => {
      const dbDirectory = join(directory, "database");
      let db = new PGlite(dbDirectory); await db.waitReady;
      try {
        await db.exec(`
          CREATE ROLE dis_app_safe NOLOGIN;
          CREATE TABLE transport_records(id text PRIMARY KEY, owner_subject text NOT NULL, body jsonb NOT NULL, version integer NOT NULL DEFAULT 1);
          ALTER TABLE transport_records ENABLE ROW LEVEL SECURITY;
          ALTER TABLE transport_records FORCE ROW LEVEL SECURITY;
          CREATE POLICY owner_only ON transport_records USING (owner_subject = current_setting('dis.subject_id', true)) WITH CHECK (owner_subject = current_setting('dis.subject_id', true));
          GRANT SELECT, INSERT, UPDATE ON transport_records TO dis_app_safe;
        `);
        const state = fixture(async (text, values) => db.query(text, values));
        state.connect = async () => {await db.exec("SET ROLE dis_app_safe")};
        state.end = async () => {await db.exec("RESET ROLE")};
        globals.__disPgTransportFixture = state;
        const sql = api.postgres(url), body = {text: "SYNTHETIC'; DROP TABLE transport_records; --", source: "fixture", nested: {retained: true}};
        const created = await sql.transaction([
          sql`SELECT set_config('dis.subject_id',${"alice"},true)`,
          sql`INSERT INTO transport_records(id,owner_subject,body) VALUES (${"record"},${"alice"},${JSON.stringify(body)}::jsonb) RETURNING *`,
        ]);
        assert.deepEqual(created[1][0].body, body); assert.equal(created[1][0].version, 1);
        assert.deepEqual(await sql`SELECT * FROM transport_records`, [], "transaction-local identity cannot authorize a later query");
        const stranger = await sql.transaction([
          sql`SELECT set_config('dis.subject_id',${"bob"},true)`,
          sql`SELECT * FROM transport_records`,
          sql`UPDATE transport_records SET version=version+1 WHERE id=${"record"} RETURNING id`,
        ]);
        assert.deepEqual(stranger[1], []); assert.deepEqual(stranger[2], []);
        await assert.rejects(sql.transaction([
          sql`SELECT set_config('dis.subject_id',${"bob"},true)`,
          sql`INSERT INTO transport_records VALUES (${"denied"},${"alice"},${"{}"}::jsonb,1)`,
        ]), /row-level security/);
        await assert.rejects(sql.transaction([
          sql`SELECT set_config('dis.subject_id',${"alice"},true)`,
          sql`UPDATE transport_records SET body=${'{"uncommitted":true}'}::jsonb,version=version+1 WHERE id=${"record"}`,
          sql`INSERT INTO transport_records VALUES (${"record"},${"alice"},${"{}"}::jsonb,1)`,
        ]), /duplicate key/);
        const unchanged = await api.inOrganizationTransaction("alice", db => db.query("SELECT * FROM transport_records WHERE id=$1", ["record"]));
        assert.equal(unchanged.rows[0].version, 1); assert.deepEqual(unchanged.rows[0].body, body);
        const changed = await sql.transaction([
          sql`SELECT set_config('dis.subject_id',${"alice"},true)`,
          sql`UPDATE transport_records SET version=version+1 WHERE id=${"record"} AND version=${1} RETURNING version`,
        ]);
        assert.equal(changed[1][0].version, 2);
        const stale = await sql.transaction([
          sql`SELECT set_config('dis.subject_id',${"alice"},true)`,
          sql`UPDATE transport_records SET version=version+1 WHERE id=${"record"} AND version=${1} RETURNING version`,
        ]);
        assert.deepEqual(stale[1], []);
        await db.close(); db = new PGlite(dbDirectory); await db.waitReady;
        const recovered = await api.inOrganizationTransaction("alice", db => db.query("SELECT * FROM transport_records WHERE id=$1", ["record"]));
        assert.equal(recovered.rows[0].version, 2); assert.deepEqual(recovered.rows[0].body, body);
        const denied = await api.inOrganizationTransaction("bob", db => db.query("SELECT * FROM transport_records WHERE id=$1", ["record"]));
        assert.deepEqual(denied.rows, []);
      } finally {await db.close()}
    });

    await t.test("the locked pg driver retains JSON, integer and exact numeric text result semantics", () => {
      assert.deepEqual(types.getTypeParser(3802)("{\"retained\":true}"), {retained: true});
      assert.equal(types.getTypeParser(23)("7"), 7);
      const exact = "12345678901234567890.1234567890123456789";
      assert.equal(types.getTypeParser(1700)(exact), exact);
      assert.equal(types.getTypeParser(20)("9223372036854775807"), "9223372036854775807");
      assert.equal(types.getTypeParser(1184)("2026-12-06 12:34:56.123+00").toISOString(), "2026-12-06T12:34:56.123Z");
    });
  } finally {
    delete globals.__disPgTransportFixture;
    if (previousUrl === undefined) delete process.env.DIS_DATABASE_URL; else process.env.DIS_DATABASE_URL = previousUrl;
    rmSync(directory, {recursive: true, force: true});
  }
});
