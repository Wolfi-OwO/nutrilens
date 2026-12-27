import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { createApp } from '../src/app.ts';

/**
 * @param prefix - A label for readability in failure output.
 * @returns A unique email, so concurrently-running test files never
 *   collide on the `users.email` unique constraint.
 */
export function uniqueEmail(prefix: string): string {
    return `${prefix}-${randomUUID()}@example.test`;
}

export interface RegisteredUser {
    id: string;
    email: string;
    password: string;
    token: string;
}

/**
 * @param baseUrl - The running test server's base URL.
 * @param path - The request path, e.g. `/diet-plans`.
 * @param init - Standard fetch options.
 * @returns The parsed JSON body (or `undefined` for a 204) alongside the response.
 */
export async function apiRequest(
    baseUrl: string,
    path: string,
    init: RequestInit = {},
): Promise<{ status: number; body: unknown }> {
    const response = await fetch(`${baseUrl}${path}`, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...init.headers },
    });
    const status = response.status;
    const body = status === 204 ? undefined : await response.json();
    return { status, body };
}

/**
 * Registers a new user with a unique email and logs in, in one step —
 * the shape almost every other test needs before it can exercise an
 * authenticated route.
 *
 * @param baseUrl - The running test server's base URL.
 * @param prefix - A label folded into the generated email, for readability.
 * @returns The new user's id, credentials, and a ready-to-use bearer token.
 */
export async function registerAndLogin(baseUrl: string, prefix: string): Promise<RegisteredUser> {
    const email = uniqueEmail(prefix);
    const password = 'correct horse battery staple';

    const register = await apiRequest(baseUrl, '/users', {
        method: 'POST',
        body: JSON.stringify({ email, password, displayName: prefix }),
    });
    if (register.status !== 201) {
        throw new Error(
            `registerAndLogin: register failed with ${String(register.status)}: ${JSON.stringify(register.body)}`,
        );
    }

    const login = await apiRequest(baseUrl, '/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
    });
    if (login.status !== 200) {
        throw new Error(
            `registerAndLogin: login failed with ${String(login.status)}: ${JSON.stringify(login.body)}`,
        );
    }

    const loginBody = login.body as { token: string; user: { id: string } };
    return { id: loginBody.user.id, email, password, token: loginBody.token };
}

/**
 * @param user - A user returned by {@link registerAndLogin}.
 * @returns An `Authorization` header for that user's bearer token.
 */
export function authHeader(user: RegisteredUser): Record<string, string> {
    return { Authorization: `Bearer ${user.token}` };
}

let pool: pg.Pool | undefined;

/** @returns A test-only pg pool, separate from the app's own `getPool()` singleton. */
function testPool(): pg.Pool {
    pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL });
    return pool;
}

/**
 * Promotes a user to `admin` directly via SQL — there's no admin-creation
 * API yet, so tests that need an admin caller set one up this way rather
 * than reaching into application internals.
 *
 * @param userId - The user to promote.
 */
export async function promoteToAdmin(userId: string): Promise<void> {
    await testPool().query("UPDATE users SET role = 'admin' WHERE id = $1", [userId]);
}

/**
 * The last-active-admin guard (#101) counts every active admin in the
 * whole `users` table — a genuinely global invariant, which means any
 * *other* test file concurrently creating its own admin (several do, for
 * their own `requireRole('admin')` setup) can leave "zero remaining active
 * admins" unreachable no matter how the guard test's own two accounts are
 * arranged. This clears the field immediately before such a test's guarded
 * assertion, narrowing the race to "another file's admin-creating test
 * commits in this exact instant" rather than "any of the dozens already
 * sitting in the table."
 *
 * @param exceptUserIds - Active admins to leave untouched (the test's own).
 */
export async function suspendOtherActiveAdmins(exceptUserIds: string[]): Promise<void> {
    await testPool().query(
        "UPDATE users SET status = 'suspended' WHERE role = 'admin' AND status = 'active' AND id != ALL($1)",
        [exceptUserIds],
    );
}

export interface TestServer {
    baseUrl: string;
    close: () => Promise<void>;
}

/**
 * Starts `createApp()`'s Express app on an ephemeral port. Each call binds
 * a fresh server, so test files can run concurrently without port
 * collisions — `DATABASE_URL`/`JWT_SECRET` must already be set in the
 * environment (see package.json's `test` script) before this is called,
 * since the route modules resolve the connection pool at import time.
 *
 * @returns The bound server's base URL and a matching close function.
 */
export async function startTestServer(): Promise<TestServer> {
    const app = createApp();
    const server: Server = createServer(app);

    await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', resolve);
    });

    const address = server.address();
    if (typeof address !== 'object' || address === null) {
        throw new Error('Test server failed to bind to a port.');
    }

    return {
        baseUrl: `http://127.0.0.1:${String(address.port)}`,
        close: () =>
            new Promise<void>((resolve, reject) => {
                server.close((error) => {
                    if (error) reject(error);
                    else resolve();
                });
            }),
    };
}
