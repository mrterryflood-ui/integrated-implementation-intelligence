import {Pool, type PoolClient} from "pg";

type Rows = Record<string, any>[];

/** A lazy, parameterized statement. Constructing a batch must not execute it. */
class Statement implements PromiseLike<Rows> {
  constructor(
    readonly owner: symbol,
    readonly text: string,
    readonly values: readonly unknown[],
    private readonly execute: (statement: Statement) => Promise<Rows>,
  ) {}

  then<TResult1 = Rows, TResult2 = never>(
    fulfilled?: ((rows: Rows) => TResult1 | PromiseLike<TResult1>) | null,
    rejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute(this).then(fulfilled, rejected);
  }
}

export interface PostgresSql {
  (strings: TemplateStringsArray, ...values: unknown[]): Statement;
  query(text: string, values?: readonly unknown[]): Statement;
  transaction(statements: readonly Statement[]): Promise<Rows[]>;
}

/**
 * Node PostgreSQL transport for the existing tagged-query route contract.
 * Each operation owns and closes its connection; a batch uses one client and
 * one transaction, so set_config(..., true) remains local to that batch.
 * The configured URL selects the database and its TLS settings. This adapter
 * does not select a provider, migrate data, change roles or retry writes.
 */
export function postgres(connectionString: string): PostgresSql {
  if (typeof connectionString !== "string" || !connectionString.trim()) {
    throw new Error("Database unavailable");
  }

  const owner = Symbol("postgres-query-owner");

  async function run(statements: readonly Statement[], transaction: boolean): Promise<Rows[]> {
    const pool = new Pool({
      connectionString,
      max: 1,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 1000,
    });
    let client: PoolClient | undefined;
    let failed = false;
    try {
      client = await pool.connect();
      try {
        if (transaction) await client.query("BEGIN");
        const rows: Rows[] = [];
        for (const statement of statements) {
          rows.push((await client.query(statement.text, [...statement.values])).rows);
        }
        if (transaction) await client.query("COMMIT");
        return rows;
      } catch (error) {
        if (transaction) await client.query("ROLLBACK").catch(() => {});
        throw error;
      }
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      // No idle client, subject setting or failed transaction escapes this operation.
      client?.release(true);
      try {
        await pool.end();
      } catch (error) {
        if (!failed) throw error;
      }
    }
  }

  function query(text: string, values: readonly unknown[] = []): Statement {
    if (typeof text !== "string" || !text.trim() || !Array.isArray(values)) {
      throw new TypeError("Expected SQL text and a parameter array");
    }
    const statement = new Statement(owner, text, Object.freeze([...values]), async statement =>
      (await run([statement], false))[0],
    );
    Object.freeze(statement);
    return statement;
  }

  const sql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
    if (!Array.isArray(strings) || !Array.isArray(strings.raw)) {
      throw new TypeError("Use a tagged template or sql.query(text, values)");
    }
    return query(strings.reduce((text, part, i) => text + part + (i < values.length ? `$${i + 1}` : ""), ""), values);
  }) as PostgresSql;

  sql.query = query;
  sql.transaction = async statements => {
    if (!Array.isArray(statements)) {
      throw new TypeError("A transaction requires queries from the same PostgreSQL adapter");
    }
    const batch = [...statements];
    if (batch.some(statement => !(statement instanceof Statement) || statement.owner !== owner)) {
      throw new TypeError("A transaction requires queries from the same PostgreSQL adapter");
    }
    return run(batch, true);
  };
  return sql;
}
