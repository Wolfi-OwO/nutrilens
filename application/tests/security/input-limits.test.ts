import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import { apiRequest, authHeader, registerAndLogin, startTestServer } from '../common.ts';
import type { TestServer } from '../common.ts';

// Found by the hostile-input run: an oversized number or a NUL byte used to reach Postgres and answer 500, and a
// meal dated 2999 was stored.
describe('input limits', () => {
    let server: TestServer;

    before(async () => {
        server = await startTestServer();
    });

    after(async () => {
        await server.close();
    });

    test('rejects impossible meal values with 400', async () => {
        const user = await registerAndLogin(server.baseUrl, 'limits');
        const item = { foodName: 'x', portionGrams: 100, calories: 1 };
        const post = (body: object) =>
            apiRequest(server.baseUrl, '/meal-logs', {
                method: 'POST',
                headers: authHeader(user),
                body: JSON.stringify({ source: 'manual_search', items: [item], ...body }),
            });
        for (const body of [
            { items: [{ ...item, calories: 1e12 }] },
            { items: [{ ...item, portionGrams: 1e12 }] },
            { items: [{ ...item, foodName: 'a\u0000b' }] },
            { items: [{ ...item, foodName: 'a'.repeat(201) }] },
            { loggedAt: '2999-01-01T00:00:00Z' },
            { loggedAt: '1800-01-01T00:00:00Z' },
        ]) {
            const { status } = await post(body);
            assert.equal(status, 400, JSON.stringify(body).slice(0, 80));
        }
    });

    test('rejects an overlong display name', async () => {
        const user = await registerAndLogin(server.baseUrl, 'long-name');
        const { status } = await apiRequest(server.baseUrl, '/users/me', {
            method: 'PATCH',
            headers: authHeader(user),
            body: JSON.stringify({ displayName: 'W'.repeat(101) }),
        });
        assert.equal(status, 400);
    });
    test('loads styles, fonts and requests from its own origin only', async () => {
        const csp = (await fetch(`${server.baseUrl}/health`)).headers.get('content-security-policy') ?? '';
        for (const directive of ["style-src 'self' 'unsafe-inline'", "font-src 'self'", "connect-src 'self'"])
            assert.ok(csp.split(';').includes(directive), directive);
    });
});
