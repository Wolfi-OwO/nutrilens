import assert from 'node:assert/strict';
import net from 'node:net';
import { after, before, describe, test } from 'node:test';

import pg from 'pg';

import { config } from '../../src/config/index.ts';
import { DatabaseConnectionPool } from '../../src/database/connection.ts';
import { ServiceUnavailableError } from '../../src/lib/errors.ts';
import { errorHandler } from '../../src/middlewares/error-handler.ts';

// Production's database: max_connections=40, of which 3 are reserved for superusers.
const USABLE_CONNECTIONS = 40 - 3;
// 4 autoscaled replicas of the old slot plus the new slot's container during a blue/green deploy.
const MOST_PROCESSES = 5;

/** The status and Retry-After the API would answer this error with. */
function answerFor(error: unknown): { status: number; retryAfter: string | undefined } {
    let status = 0;
    let retryAfter: string | undefined;
    const res = {
        set: (_name: string, value: string) => void (retryAfter = value),
        status(code: number) {
            status = code;
            return { json: () => undefined };
        },
    };
    errorHandler(error, {} as never, res as never, () => undefined);
    return { status, retryAfter };
}

describe('the connection pool under load', () => {
    const role = `pool_test_${process.pid}`;
    let admin: pg.Client;

    before(async () => {
        admin = new pg.Client({ connectionString: process.env.DATABASE_URL });
        await admin.connect();
    });

    after(async () => {
        await admin.query(`DROP ROLE IF EXISTS ${role}`);
        await admin.end();
    });

    test('all processes together stay below what the database hands out', () => {
        assert.ok(config.databasePoolMax * MOST_PROCESSES <= USABLE_CONNECTIONS);
    });

    test('waits in line for a connection instead of opening more', async () => {
        const pool = new DatabaseConnectionPool(process.env.DATABASE_URL as string, 1, 5000);
        const results = await Promise.all(
            Array.from({ length: 20 }, () => pool.query<{ one: number }>('SELECT 1 AS one')),
        );
        assert.equal(results.length, 20);
        await pool.shutdown();
    });

    test(
        'answers 503, not 500, when the wait for a connection times out',
        { timeout: 5000 },
        async () => {
            const pool = new DatabaseConnectionPool(process.env.DATABASE_URL as string, 1, 200);
            let release = (): void => undefined;
            let holding = (): void => undefined;
            const held = new Promise<void>((resolve) => (holding = resolve));
            const busy = pool.transaction(async () => {
                holding();
                await new Promise<void>((resolve) => (release = resolve));
            });
            await held;

            try {
                for (const attempt of [
                    pool.query('SELECT 1'),
                    pool.transaction(() => Promise.resolve()),
                ]) {
                    const error = await attempt.then(
                        () => assert.fail('should have timed out'),
                        (e: unknown) => e,
                    );
                    assert.ok(error instanceof ServiceUnavailableError);
                    assert.deepEqual(answerFor(error), { status: 503, retryAfter: '1' });
                }
            } finally {
                release();
                await busy;
                await pool.shutdown();
            }
        },
    );

    test('answers 503 when the database has no connection slot left (53300)', async () => {
        await admin.query(`CREATE ROLE ${role} LOGIN PASSWORD 'pool-test' CONNECTION LIMIT 0`);
        const url = new URL(process.env.DATABASE_URL as string);
        url.username = role;
        url.password = 'pool-test';
        const pool = new DatabaseConnectionPool(url.href, 1, 5000);

        const error = await pool.query('SELECT 1').then(
            () => assert.fail('should be refused'),
            (e: unknown) => e,
        );

        assert.equal(answerFor(error).status, 503);
        await pool.shutdown();
    });

    // A database restart cuts the socket under a running query. Node ends the process when nobody listens for that.
    test(
        'survives a connection that drops while a query is running',
        { timeout: 10_000 },
        async () => {
            const target = new URL(process.env.DATABASE_URL as string);
            const sockets: net.Socket[] = [];
            const proxy = net.createServer((client) => {
                const server = net.connect(Number(target.port) || 5432, target.hostname);
                sockets.push(client, server);
                client.pipe(server).pipe(client);
                client.on('error', () => undefined);
                server.on('error', () => undefined);
            });
            await new Promise<void>((resolve) => proxy.listen(0, '127.0.0.1', resolve));
            const url = new URL(target.href);
            url.hostname = '127.0.0.1';
            url.port = String((proxy.address() as net.AddressInfo).port);
            const pool = new DatabaseConnectionPool(url.href, 1, 2000);

            const running = pool.query('SELECT pg_sleep(5)');
            const rejected = assert.rejects(running);
            await new Promise((resolve) => setTimeout(resolve, 300));
            for (const socket of sockets) socket.destroy();
            await rejected;

            assert.equal((await pool.query('SELECT 1')).rowCount, 1);
            await pool.shutdown();
            proxy.close();
        },
    );
});
