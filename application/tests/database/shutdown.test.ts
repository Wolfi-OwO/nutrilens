import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import net from 'node:net';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import pg from 'pg';

import { signAccessToken } from '../../src/lib/jwt.ts';

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A port nothing listens on right now. */
async function freePort(): Promise<number> {
    const probe = net.createServer().listen(0);
    await once(probe, 'listening');
    const { port } = probe.address() as net.AddressInfo;
    probe.close();
    return port;
}

describe('stopping the server (SIGTERM)', () => {
    let child: ChildProcess | undefined;

    after(() => {
        child?.kill('SIGKILL');
    });

    // What the autoscaler does when it removes a replica: the requests it is serving must still be answered.
    test(
        'finishes the request in flight, then exits cleanly within 8 s',
        { timeout: 30_000 },
        async () => {
            const port = await freePort();
            const base = `http://127.0.0.1:${String(port)}`;
            const server = spawn(
                process.execPath,
                ['--experimental-strip-types', 'src/server.ts'],
                {
                    cwd: fileURLToPath(new URL('../..', import.meta.url)),
                    env: { ...process.env, PORT: String(port) },
                    stdio: 'ignore',
                },
            );
            child = server;
            const exited = once(server, 'exit') as Promise<[number | null, string | null]>;
            while (
                !(await fetch(`${base}/readyz`).then(
                    (r) => r.ok,
                    () => false,
                ))
            )
                await sleep(100);

            // A table lock keeps the request in flight until the test lets go of it.
            const blocker = new pg.Client({ connectionString: process.env.DATABASE_URL });
            await blocker.connect();
            const account = await blocker.query<{ id: string }>(
                'INSERT INTO users (email, display_name) VALUES ($1, $2) RETURNING id',
                [`shutdown-${randomUUID()}@example.test`, 'Shutdown'],
            );
            // Commit it now; the lock below is what has to stay open.
            await blocker.query('COMMIT');
            await blocker.query('BEGIN');
            await blocker.query('LOCK TABLE weight_entries IN ACCESS EXCLUSIVE MODE');
            const token = signAccessToken({ sub: account.rows[0]?.id ?? '', role: 'user' });
            const request = fetch(`${base}/weight-entries`, {
                headers: { authorization: `Bearer ${token}` },
            }).then(
                (r) => r.status,
                (error: unknown) => `failed: ${String((error as Error).cause)}`,
            );
            await sleep(500);

            const stopped = Date.now();
            server.kill('SIGTERM');
            await sleep(500);
            await assert.rejects(fetch(`${base}/health`), 'no new connections while draining');
            await blocker.query('ROLLBACK');
            await blocker.end();

            assert.equal(await request, 200);
            assert.deepEqual(await exited, [0, null]);
            assert.ok(Date.now() - stopped < 8000, 'exited within 8 s');
        },
    );
});
