import assert from 'node:assert/strict';
import { after, afterEach, before, describe, test } from 'node:test';

import { config, validateConfig } from '../../src/config/index.ts';
import type { TestServer } from '../common.ts';
import { startTestServer } from '../common.ts';

// config is read at start-up in production; here the flag is flipped per test and always put back.
describe('test mode', () => {
    let server: TestServer;
    const originalEnv = config.nodeEnv;

    before(async () => {
        server = await startTestServer();
    });
    after(async () => {
        await server.close();
    });
    afterEach(() => {
        config.testMode = false;
        config.nodeEnv = originalEnv;
    });

    test('every request is the one test user, with no token and no cookie', async () => {
        config.testMode = true;
        const first = await fetch(`${server.baseUrl}/users/me`);
        assert.equal(first.status, 200);
        const user = (await first.json()) as { id: string; email: string };
        assert.match(user.email, /@test-mode\.invalid$/);
        const second = (await (await fetch(`${server.baseUrl}/users/me`)).json()) as { id: string };
        assert.equal(second.id, user.id, 'the same account every time');
    });

    test('ignores a token that names somebody else', async () => {
        config.testMode = true;
        const reply = await fetch(`${server.baseUrl}/users/me`, {
            headers: { Authorization: 'Bearer not-a-real-token' },
        });
        assert.equal(reply.status, 200);
    });

    test('switches registration and sign-in off', async () => {
        config.testMode = true;
        const body = JSON.stringify({
            email: 'x@example.com',
            password: 'correct horse battery staple',
        });
        const headers = { 'Content-Type': 'application/json' };
        assert.equal(
            (await fetch(`${server.baseUrl}/users`, { method: 'POST', headers, body })).status,
            403,
        );
        assert.equal(
            (await fetch(`${server.baseUrl}/auth/login`, { method: 'POST', headers, body })).status,
            403,
        );
    });

    test('says so on /api/info, and only then', async () => {
        const off = (await (await fetch(`${server.baseUrl}/api/info`)).json()) as {
            testMode?: boolean;
        };
        assert.equal(off.testMode, undefined);
        config.testMode = true;
        const on = (await (await fetch(`${server.baseUrl}/api/info`)).json()) as {
            testMode?: boolean;
        };
        assert.equal(on.testMode, true);
    });

    test('is refused at start-up in production, so it can never open a real deployment', () => {
        config.testMode = true;
        config.nodeEnv = 'production';
        assert.throws(() => validateConfig(), /TEST_MODE=true is not allowed in production/);
    });

    test('does nothing while it is off: no session is still a 401', async () => {
        assert.equal((await fetch(`${server.baseUrl}/users/me`)).status, 401);
    });
});
