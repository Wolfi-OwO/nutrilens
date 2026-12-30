import type { NextFunction, Request, Response } from 'express';

import { BadRequestError } from '../lib/errors.ts';

function hasNul(value: unknown): boolean {
    if (typeof value === 'string') return value.includes('\u0000');
    if (value === null || typeof value !== 'object') return false;
    return Object.values(value).some(hasNul);
}

/** Postgres text columns cannot hold U+0000, so a body carrying one used to end in a 500 from the database. */
export function rejectNulBytes(req: Request, _res: Response, next: NextFunction): void {
    next(hasNul(req.body) ? new BadRequestError('Text must not contain NUL characters.') : undefined);
}
