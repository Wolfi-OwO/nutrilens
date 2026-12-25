import pg from 'pg';

import { config } from '../config/index.ts';
import { ServiceUnavailableError } from '../lib/errors.ts';
import { logger } from '../lib/logger.ts';

/** A row shape returned by a query. */
export type DatabaseRow = Record<string, unknown>;

/**
 * The subset of pg's client surface a repository depends on. Both `Pool` and
 * a transaction-bound `PoolClient` satisfy it, which is what lets a
 * repository accept either and so be composed into a transaction without
 * changing.
 */
export interface Queryable {
    /**
     * Run a parameterised SQL query.
     *
     * @param sql - The SQL statement, with `$1`, `$2`, ... placeholders.
     * @param values - Values bound to the statement's placeholders, in order.
     * @returns The matched rows and the row count.
     */
    query<Row extends DatabaseRow>(
        sql: string,
        values?: readonly unknown[],
    ): Promise<{ rows: Row[]; rowCount: number | null }>;
}

/**
 * "No connection to be had right now", as opposed to a broken query or a wrong password. pg-pool's queue timeout is
 * a plain Error without a code, so it can only be recognised by its message.
 */
function isUnavailable(error: unknown): boolean {
    const { code, message } = error as { code?: string; message?: string };
    return (
        // too_many_connections, cannot_connect_now
        ['53300', '57P03', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT'].includes(code ?? '') ||
        message === 'timeout exceeded when trying to connect' ||
        message === 'Connection terminated due to connection timeout'
    );
}

export class DatabaseConnectionPool implements Queryable {
    readonly #pool: pg.Pool;

    /**
     * @param connectionString - A PostgreSQL connection URI
     *   (`postgresql://user:pass@host:port/db`).
     */
    public constructor(
        connectionString: string,
        max = config.databasePoolMax,
        connectionTimeoutMillis = config.databaseConnectTimeoutMs,
    ) {
        this.#pool = new pg.Pool({ connectionString, max, connectionTimeoutMillis });

        // An idle client erroring means the server dropped it (restart, network,
        // idle timeout). pg surfaces this on the pool; unhandled, it terminates
        // the process.
        this.#pool.on('error', (error: Error) => {
            logger.error({ err: error }, 'idle database client errored');
        });

        // The pool's listener above covers idle clients only. A checked-out client whose connection drops (database
        // restart) emits 'error' itself, and with nobody listening that ends the process. The running query still
        // rejects, so this only has to record it.
        this.#pool.on('connect', (client) => {
            client.on('error', (error: Error) => {
                logger.warn({ err: error }, 'database client errored');
            });
        });
    }

    /**
     * @param sql - The SQL statement, with `$1`, `$2`, ... placeholders.
     * @param values - Values bound to the statement's placeholders, in order.
     * @returns The matched rows and the row count.
     */
    public async query<Row extends DatabaseRow>(
        sql: string,
        values: readonly unknown[] = [],
    ): Promise<{ rows: Row[]; rowCount: number | null }> {
        const client = await this.#acquire();
        try {
            const result = await client.query(sql, values as unknown[]);
            client.release();
            return { rows: result.rows as Row[], rowCount: result.rowCount };
        } catch (error) {
            // Like pg.Pool#query: a client whose query failed is discarded, not reused.
            client.release(error as Error);
            throw error;
        }
    }

    /** Waits in the pool's queue for a connection; turns "none to be had" into a 503. */
    async #acquire(): Promise<pg.PoolClient> {
        try {
            return await this.#pool.connect();
        } catch (error) {
            if (!isUnavailable(error)) {
                throw error;
            }
            logger.warn({ err: error }, 'no database connection available');
            throw new ServiceUnavailableError();
        }
    }

    /**
     * Run `work` inside a transaction, committing on success and rolling back on
     * any thrown error. The client is released in `finally`, so it returns to
     * the pool even if both the work and the rollback throw.
     *
     * @param work - Receives a transaction-scoped `Queryable` and returns the
     *   result to commit.
     * @returns Whatever `work` resolved to, once the transaction has committed.
     */
    public async transaction<Result>(
        work: (client: Queryable) => Promise<Result>,
    ): Promise<Result> {
        const client = await this.#acquire();
        try {
            await client.query('BEGIN');
            const result = await work(client);
            await client.query('COMMIT');
            return result;
        } catch (error) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                logger.error({ err: rollbackError }, 'transaction rollback failed');
            }
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * True when the database answers. Backs a future readiness probe.
     *
     * @returns Whether a trivial query against the pool succeeded.
     */
    public async isReachable(): Promise<boolean> {
        try {
            await this.#pool.query('SELECT 1');
            return true;
        } catch {
            return false;
        }
    }

    /** Drain the pool. Called from the shutdown handler. */
    public async shutdown(): Promise<void> {
        await this.#pool.end();
    }
}

let sharedPool: DatabaseConnectionPool | undefined;

/**
 * Returns the process-wide connection pool, creating it on first call.
 *
 * @returns The shared {@link DatabaseConnectionPool} instance.
 */
export function getPool(): DatabaseConnectionPool {
    if (!sharedPool) {
        // Independent guard, not just a mirror of validateConfig(): routes
        // that construct their repository at module scope (e.g.
        // routes/users.routes.ts) call this during ES module import
        // evaluation, which happens before server.ts's own top-level
        // validateConfig() call runs.
        if (!config.databaseUrl) {
            throw new Error('DATABASE_URL is not set.');
        }
        sharedPool = new DatabaseConnectionPool(config.databaseUrl);
    }
    return sharedPool;
}
