import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import { apiRequest, registerAndLogin, startTestServer } from '../common.ts';
import type { RegisteredUser, TestServer } from '../common.ts';
import { getPool } from '../../src/database/connection.ts';
import { registry } from '../../src/lib/metrics.ts';
import { newBrowserBinding, signOAuthState, verifyOAuthState } from '../../src/lib/oauth-state.ts';

const bearer = (user: RegisteredUser) => ({ authorization: `Bearer ${user.token}` });
const setStatus = (user: RegisteredUser, status: string) =>
    getPool().query('UPDATE users SET status = $2 WHERE email = $1', [user.email, status]);

describe('security hardening', () => {
    let server: TestServer;

    before(async () => {
        server = await startTestServer();
    });

    after(async () => {
        await server.close();
    });

    test('an unmatched path never becomes a metrics label', async () => {
        await apiRequest(server.baseUrl, '/food-catalog/made-up-by-an-attacker-4711');
        const metrics = await registry.metrics();
        assert.ok(!metrics.includes('made-up-by-an-attacker-4711'));
        assert.match(metrics, /route="unmatched"/);
    });

    test('a token stops working the moment its account is suspended', async () => {
        const user = await registerAndLogin(server.baseUrl, 'suspended-token');
        const me = () => apiRequest(server.baseUrl, '/users/me', { headers: bearer(user) });
        assert.equal((await me()).status, 200);
        await setStatus(user, 'suspended');
        assert.equal((await me()).status, 401);
    });

    test('a demotion takes the admin routes away from an already issued token', async () => {
        const user = await registerAndLogin(server.baseUrl, 'demoted-token');
        await getPool().query("UPDATE users SET role = 'admin' WHERE email = $1", [user.email]);
        const stats = () => apiRequest(server.baseUrl, '/admin/stats', { headers: bearer(user) });
        assert.equal((await stats()).status, 200);
        await getPool().query("UPDATE users SET role = 'user' WHERE email = $1", [user.email]);
        assert.equal((await stats()).status, 403);
    });

    test('an OAuth state is only accepted from the browser it was issued to', () => {
        const binding = newBrowserBinding();
        const state = signOAuthState('github', binding);
        verifyOAuthState(state, 'github', binding);
        assert.throws(() => verifyOAuthState(state, 'github', undefined), /this browser/);
        assert.throws(() => verifyOAuthState(state, 'github', newBrowserBinding()), /this browser/);
    });

    test('an avatar upload with extra multipart fields is refused', async () => {
        const user = await registerAndLogin(server.baseUrl, 'multipart-flood');
        const form = new FormData();
        for (let i = 0; i < 10; i += 1) form.append(`junk${String(i)}`, 'x');
        form.append('file', new Blob(['x']), 'a.png');
        const response = await fetch(`${server.baseUrl}/users/me/avatar`, {
            method: 'POST',
            headers: bearer(user),
            body: form,
        });
        assert.equal(response.status, 400);
    });
});
