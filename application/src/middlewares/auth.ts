import type { NextFunction, Request, Response } from 'express';

import { config } from '../config/index.ts';
import { getPool } from '../database/connection.ts';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.ts';
import { verifyAccessToken } from '../lib/jwt.ts';
import type { AccessTokenPayload, Role } from '../lib/jwt.ts';
import { UserRepository } from '../repository/user.repository.ts';
import { CSRF_HEADER, CSRF_HEADER_VALUE, SESSION_COOKIE, readCookie } from '../lib/session-cookie.ts';

const BEARER_PREFIX = 'Bearer ';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** The one account test mode runs as. It has no password, so no sign-in route can ever open it. */
const TEST_EMAIL = 'test-user@test-mode.invalid';
let testClaims: Promise<AccessTokenPayload> | undefined;

function testUserClaims(): Promise<AccessTokenPayload> {
    testClaims ??= (async () => {
        const users = new UserRepository(getPool());
        const user =
            (await users.findByEmail(TEST_EMAIL)) ??
            (await users.create({ email: TEST_EMAIL, displayName: 'Test user' }));
        return { sub: user.id, role: 'user' };
    })();
    // A failed lookup must not be remembered for the life of the process.
    testClaims.catch(() => {
        testClaims = undefined;
    });
    return testClaims;
}

/** Test mode has no accounts to create or sign into: routes that would make or open one answer 403. */
export function refuseInTestMode(_req: Request, _res: Response, next: NextFunction): void {
    next(config.testMode ? new ForbiddenError('Sign-in is switched off in test mode.') : undefined);
}

/**
 * A signed token only says what was true when it was issued. Reading the account
 * on each request makes a suspension, demotion or deletion take effect at once
 * instead of when the token expires.
 */
async function currentClaims(claims: AccessTokenPayload): Promise<AccessTokenPayload | undefined> {
    const user = await new UserRepository(getPool()).findById(claims.sub);
    return user?.status === 'active' ? { sub: user.id, role: user.role } : undefined;
}

/**
 * Authenticates the caller from either the `Authorization: Bearer <token>`
 * header (API clients, tests) or the HttpOnly session cookie (the browser app)
 * and attaches the decoded claims to `req.user`. Mount this before any route
 * (or before {@link requireRole}) that needs to know who's calling.
 *
 * A request authenticated only by the cookie is sent by the browser on its own,
 * including from another site, so a state-changing one must also carry the
 * custom {@link CSRF_HEADER}. A Bearer header is never attached automatically
 * and needs no such check.
 *
 * @param req - The incoming request.
 * @param _res - Unused; failures are forwarded to the error handler.
 * @param next - Called with no argument on success, or an {@link UnauthorizedError}.
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
    if (config.testMode) {
        // Whatever the caller sent, in test mode they are the test user.
        testUserClaims().then((claims) => {
            req.user = claims;
            next();
        }, next);
        return;
    }
    const header = req.header('authorization');
    const bearer = header?.startsWith(BEARER_PREFIX) ? header.slice(BEARER_PREFIX.length) : undefined;
    const cookie = bearer === undefined ? readCookie(req, SESSION_COOKIE) : undefined;
    const token = bearer ?? cookie;

    if (!token) {
        next(new UnauthorizedError('Authentication required.'));
        return;
    }

    if (cookie !== undefined && !SAFE_METHODS.has(req.method) && req.header(CSRF_HEADER) !== CSRF_HEADER_VALUE) {
        next(new ForbiddenError('Missing request header.'));
        return;
    }

    let claims: AccessTokenPayload;
    try {
        claims = verifyAccessToken(token);
    } catch {
        next(new UnauthorizedError('Invalid or expired token.'));
        return;
    }

    currentClaims(claims).then((current) => {
        if (!current) {
            next(new UnauthorizedError('Invalid or expired token.'));
            return;
        }
        req.user = current;
        next();
    }, next);
}

/**
 * Restricts a route to the given roles. Must be mounted after
 * {@link requireAuth} — it trusts `req.user` rather than re-verifying the
 * token, so a route that skips `requireAuth` fails closed (403, not a
 * crash) rather than granting access.
 *
 * @param roles - The roles allowed through.
 * @returns Middleware that forwards a {@link ForbiddenError} for anyone else.
 */
export function requireRole(...roles: Role[]) {
    return function checkRole(req: Request, _res: Response, next: NextFunction): void {
        if (!req.user || !roles.includes(req.user.role)) {
            next(new ForbiddenError('You do not have permission to perform this action.'));
            return;
        }
        next();
    };
}
