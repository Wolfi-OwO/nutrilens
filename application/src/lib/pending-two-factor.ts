import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';

import { config, isProduction } from '../config/index.ts';
import { readCookie } from './session-cookie.ts';

/**
 * Holds "this browser passed social sign-in, the code is still missing" for a few minutes. It carries no role,
 * so it is never accepted as an access token.
 */
const COOKIE = 'nutrilens_2fa';
const LIFETIME_SECONDS = 300;
const PURPOSE = '2fa';
const options = { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/auth' } as const;

export function setPendingTwoFactorCookie(res: Response, userId: string): void {
    const token = jwt.sign({ sub: userId, purpose: PURPOSE }, config.jwtSecret as string, {
        algorithm: 'HS256',
        expiresIn: LIFETIME_SECONDS,
    });
    res.cookie(COOKIE, token, { ...options, maxAge: LIFETIME_SECONDS * 1000 });
}

/** @returns The waiting user's id, or null when there is none or it ran out. */
export function readPendingTwoFactor(req: Request): string | null {
    const token = readCookie(req, COOKIE);
    if (!token) return null;
    try {
        const decoded = jwt.verify(token, config.jwtSecret as string, { algorithms: ['HS256'] });
        return typeof decoded === 'object' &&
            decoded.purpose === PURPOSE &&
            typeof decoded.sub === 'string'
            ? decoded.sub
            : null;
    } catch {
        return null;
    }
}

export function clearPendingTwoFactorCookie(res: Response): void {
    res.clearCookie(COOKIE, options);
}
